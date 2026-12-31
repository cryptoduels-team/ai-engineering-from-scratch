# Data Parallel DDP desde cero

> DistributedDataParallel es un hook sobre allreduce. Envuelve un modelo, haz broadcast de los parámetros iniciales desde el rank 0 para que cada rank empiece idéntico, instala en cada parámetro un hook de backward que emita un allreduce del gradiente, y el resto es descenso de gradiente. Todo el patrón son 200 líneas.

**Tipo:** Construir
**Lenguajes:** Python
**Prerrequisitos:** Fase 19 Pista C, lecciones 42-49
**Tiempo:** ~90 min

## Objetivos de aprendizaje

- Cablear un wrapper con la forma de `DistributedDataParallel` que hace broadcast de los parámetros iniciales y hace allreduce de los gradientes tras el backward.
- Lanzar N ranks de CPU con `torch.multiprocessing.spawn` sobre el backend gloo, con rendezvous basado en ficheros.
- Demostrar la corrección de la sincronización de gradientes entrenando el mismo modelo con los mismos datos de forma secuencial y mostrando la equivalencia de parámetros paso a paso.
- Defender el uso de buckets (fusión de gradientes) y de overlap (comunicación durante el backward) como los dos cambios que convierten un DDP que funciona en un DDP de producción.

## El problema

Un modelo de 1.000 millones de parámetros con 12 GB de activaciones no cabe en una GPU de consumo. Incluso cuando cabe, el entrenamiento tarda semanas. Data parallel divide el batch entre N ranks, cada rank computa el forward y el backward sobre su shard, y en cada paso se suman los gradientes de todos los ranks para que las N copias sigan idénticas. El gradiente sumado es sobre el que da el paso el optimizador.

Sin sincronización de gradientes, las N réplicas divergen en el paso 2. El modelo ya no es "un modelo entrenado con más datos": son N modelos separados que casualmente comparten los pesos iniciales. Con una sincronización de gradientes mal hecha (un allreduce por parámetro, sin overlap, sin bucketing), la red es el cuello de botella y las GPUs se quedan ociosas esperando por la red. El oficio de DDP consiste en hacer que la sincronización de gradientes sea casi gratuita respecto al cómputo. El DDP canónico de PyTorch lo consigue agrupando los gradientes en buckets, solapando el allreduce con el backward de la capa siguiente, y usando NCCL sobre NVLink. Podemos hacer las tres cosas en CPU con gloo y aprender las mismas lecciones.

## El concepto

```mermaid
sequenceDiagram
  participant R0 as rank 0
  participant R1 as rank 1
  participant R2 as rank 2
  participant R3 as rank 3
  R0->>R1: difundir parámetros
  R0->>R2: difundir parámetros
  R0->>R3: difundir parámetros
  Note over R0,R3: forward + backward sobre el fragmento propio
  R0->>R1: allreduce del bucket de gradientes
  R1->>R2: allreduce del bucket de gradientes
  R2->>R3: allreduce del bucket de gradientes
  R3->>R0: allreduce del bucket de gradientes
  Note over R0,R3: optimizer.step sobre gradientes idénticos
```

### Las tres operaciones que DDP necesita

| Etapa | Colectiva | Por qué |
|-------|-----------|---------|
| Init | broadcast desde el rank 0 | Todos los ranks empiezan con los mismos parámetros |
| Tras el backward | allreduce de cada gradiente | El gradiente medio es sobre el que da el paso el optimizador |
| A veces | broadcast de buffers | Las estadísticas running de Batchnorm se mantienen sincronizadas |

### Por qué la media y no la suma

Allreduce-SUM dividido por world_size da el gradiente medio. La media es invariante a world_size: un learning rate ajustado con un rank funciona con cuatro ranks porque la magnitud del gradiente por paso no cambia. Allreduce-SUM sin la división te obliga a reajustar el learning rate cada vez que cambias el tamaño del clúster. DDP envuelve la SUM y divide; haz lo mismo en la lección.

### Por qué agrupar los gradientes en buckets

Un transformer tiene miles de tensores de parámetros. Un allreduce por tensor paga miles de veces el suelo de latencia de gloo. DDP agrupa los gradientes en buckets de ~25 MB y emite un allreduce por bucket. Se mueven los mismos bytes totales por la red, pero la latencia se amortiza sobre el bucket. Para el modelo diminuto de la lección agrupamos todo en un solo bucket; lo que se traslada es la estructura.

### Por qué fijar la semilla

Cada rank debe llamar a `torch.manual_seed(seed + rank)` para el shuffling pero a `torch.manual_seed(seed)` para la inicialización de los parámetros. Una única semilla compartida para el shuffling significa que todos los ranks ven el mismo orden de batches (lo que anula el data parallel). Para los parámetros, el broadcast desde el rank 0 en la construcción es lo que hace idénticas las réplicas, y sobrescribe lo que cada rank haya inicializado. La semilla compartida de inicialización es la salvaguarda: si el broadcast se omite o se rompe, la inicialización específica por rank da a cada réplica pesos iniciales distintos, y la sincronización de gradientes por sí sola nunca los vuelve a juntar. Haz bien el patrón de semillas o el test de equivalencia de parámetros falla en el paso 1.

```figure
ci-ddp-grad-sync
```

## Constrúyelo

`code/main.py` implementa:

- `MiniMLP`: un MLP de 3 capas, lo bastante pequeño para converger en segundos y lo bastante grande para exponer el cableado.
- `DistributedDataParallel(model, world_size)`: hace broadcast de los parámetros en el momento de la construcción y devuelve un wrapper cuyo `sync_grads` divide los gradientes acumulados sumados por allreduce entre world_size.
- `worker(rank, world_size, ...)`: bucle de entrenamiento completo con inicialización `torch.distributed` sobre gloo, forward, backward, sync, step.
- `_reference_single_process_loop(...)`: entrena el mismo modelo con los mismos datos de forma secuencial en un solo rank; lo usa el test para la equivalencia de parámetros byte a byte tras cada paso.

Ejecútalo:

```bash
python3 code/main.py
```

Salida: una tabla de entrenamiento por paso que compara el loss y el checksum de parámetros de un solo proceso con la ejecución DDP en 4 ranks. Las dos rutas producen curvas de loss idénticas hasta el epsilon de float, demostrando que la sincronización de gradientes es correcta.

## Patrones de producción en la práctica

Tres patrones endurecen DDP lo suficiente como para llevarlo a producción.

**Encontrar los parámetros sin usar.** Algunas rutas de forward se saltan parámetros de forma condicional (early exit, router mixture-of-experts). Los parámetros omitidos no tienen gradiente, pero el hook de bucket-ready de DDP sigue esperándolos y el allreduce entra en deadlock. `find_unused_parameters=True` le indica a DDP que examine qué parámetros recibieron gradientes antes de reducir. El coste es un recorrido del grafo por paso, así que déjalo desactivado a menos que tu forward tenga ramas.

**Optimización de grafo estático.** Cuando el forward es estable entre pasos, `static_graph=True` permite a DDP precalcular la planificación de buckets. La optimización importa a escala: precalcular ahorra unos pocos ms por paso que se acumulan a lo largo de 10000 pasos.

**La acumulación de gradientes requiere cuidado.** Acumular gradientes sobre K microbatches sin sincronizar cada microbatch es una ganancia de rendimiento de 10x. DDP expone `no_sync()` como un context manager que pausa el allreduce posterior al backward. Olvida el manager y harás allreduce K veces en balde; el rendimiento se desploma.

## Úsalo

Patrones de producción:

- **PyTorch DDP.** La implementación canónica. `torch.nn.parallel.DistributedDataParallel(model)` conecta el bucketing, el overlap y el contexto no_sync.
- **HuggingFace Accelerate.** Añade un launcher que gestiona las variables de entorno `torchrun` y el wrap del modelo. El mismo DDP por debajo.
- **Megatron-LM data parallel.** Combina DDP con tensor parallel para modelos grandes; la parte de data parallel es el mismo patrón de allreduce tras el backward.

## Llévalo a producción

La Lección 78 (sharding ZeRO) sustituye el allreduce por parámetro con reduce_scatter para que cada rank solo almacene su shard del estado del optimizador. La Lección 81 compone DDP con ZeRO en la demo end-to-end.

## Ejercicios

1. Añade buckets de gradientes de tamaño configurable y mide el speedup frente a la variante de un allreduce por parámetro en un modelo más profundo.
2. Implementa `no_sync()` como context manager y verifica que la acumulación de gradientes coincide con una línea base de un solo proceso sobre K microbatches.
3. Añade un modo `find_unused_parameters` en el que el forward se salta a veces una de las capas del MLP; sin la flag, la ejecución debería entrar en deadlock.
4. Sustituye gloo por una sincronización basada solo en `torch.distributed.barrier()` para notar la diferencia entre la sync basada en allreduce y la basada en barrier.
5. Mide el overhead de la sincronización de gradientes como fracción del tiempo de paso para tamaños de batch 1, 16, 256 y explica el escalado.

## Términos clave

| Término | Lo que dice la gente | Lo que significa en realidad |
|---------|----------------------|------------------------------|
| DDP | "Data parallel" | Wrapper que hace broadcast de los parámetros y allreduce de los gradientes en cada paso |
| Bucket | "Fuse grads" | Agrupar N allreduces pequeños en uno grande |
| Overlap | "Hide comm" | Emitir el allreduce mientras las capas posteriores siguen computando el backward |
| no_sync | "Accumulate" | Omitir el allreduce posterior al backward para la acumulación de gradientes |
| find_unused | "Branchy forward" | Detectar los parámetros sin gradiente antes de reducir |

## Lecturas adicionales

- [Documentación de PyTorch DistributedDataParallel](https://pytorch.org/docs/stable/generated/torch.nn.parallel.DistributedDataParallel.html)
- [Tutorial de las internals de PyTorch DDP](https://pytorch.org/tutorials/intermediate/ddp_tutorial.html)
- [Li et al, PyTorch Distributed: Experiences on Accelerating Data Parallel Training](https://arxiv.org/abs/2006.15704)
- Fase 19, Lección 76 - las operaciones colectivas sobre las que se construye DDP
- Fase 19, Lección 78 - el sharding ZeRO sustituye el allreduce por parámetro con reduce_scatter