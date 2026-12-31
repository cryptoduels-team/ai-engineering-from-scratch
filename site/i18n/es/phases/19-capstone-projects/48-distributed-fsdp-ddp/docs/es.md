# Distributed Data Parallel y FSDP desde cero

> El entrenamiento multi-rank son dos colectivas y una regla. Haz broadcast de los parámetros al arrancar, promedia los gradientes tras el backward y nunca dejes que los ranks discrepen sobre el paso en el que están.

**Tipo:** Construir
**Lenguajes:** Python
**Prerrequisitos:** Fase 19, lecciones 42 a 45
**Tiempo:** ~90 minutos

## Objetivos de aprendizaje

- Levantar un grupo de procesos entre N ranks con el backend `gloo`, sin hardware especial.
- Implementar un wrapper DDP mínimo que haga broadcast de los parámetros en la construcción y aplique all-reduce a los gradientes después del backward.
- Demostrar que el all-reduce de los gradientes por rank coincide con el gradiente de un solo proceso sobre la entrada concatenada.
- Esbozar el sharding de parámetros de FSDP: cada rank guarda un fragmento, el tensor completo se reúne para el paso forward y se descarta después.

## El problema

El modelo cabe en un dispositivo. El dataset no. El presupuesto de optimización dice que quieres ver N veces los ejemplos por segundo de tiempo de reloj. La primera palanca es el paralelismo de datos (data parallel): cada rank ejecuta el mismo modelo sobre una porción distinta del batch y luego promedia los gradientes antes del paso del optimizador. La segunda palanca es FSDP: el modelo tampoco cabe en un dispositivo, así que cada rank guarda una fracción de cada parámetro y reconstruye los tensores completos capa por capa durante el paso forward.

El dolor está en la contabilidad. Si los parámetros divergen entre ranks, la ejecución queda corrupta en silencio. Si promedias los gradientes pero no la loss, el dashboard miente. Si el backend colectivo no puede ponerse de acuerdo en una topología, la ejecución se cuelga indefinidamente. La solución es escribir las colectivas a mano una vez y jamás confiar en un wrapper que no puedas reproducir.

Esta lección corre en CPU. No se asume CUDA. El backend `gloo` viene incluido en cada build de PyTorch y acepta `torch.multiprocessing` workers; el mismo código cambia a `nccl` en un nodo multi-GPU sin cambiar la estructura.

## El concepto

```mermaid
flowchart TB
  init[proceso 0] --> seed[inicializar la semilla del modelo en el proceso 0]
  init --> spawn[lanzar ranks 1..N-1]
  spawn --> pg[init_process_group: backend, world_size, master_addr, master_port]
  pg --> bcast[distribuir los parámetros del modelo desde el proceso 0]
  bcast --> loop[bucle de entrenamiento por proceso]
  loop --> shard[cada proceso recibe su parte del lote]
  shard --> fwd[propagación hacia delante y retropropagación locales]
  fwd --> ar[all_reduce de gradientes, dividir por world_size]
  ar --> step[optimizer.step en cada proceso con el mismo gradiente]
  step --> loop
```

### Las dos colectivas que importan

| Colectiva | Qué hace | Cuándo |
|------------|--------------|------|
| `broadcast` | Copia un tensor de un rank a todos los demás | Inicialización de parámetros, estado del scheduler, cualquier sincronización de uno a todos |
| `all_reduce` | Suma (o promedia, o toma el máximo) un tensor entre todos los ranks; cada rank obtiene el resultado | Promedio de gradientes tras el backward |
| `all_gather` | Cada rank aporta un tensor; cada rank recibe la concatenación | Recolección de logits, unshard de parámetros de FSDP |

El contrato de DDP es `broadcast` en la construcción y `all_reduce` después del backward. El boceto de FSDP añade `all_gather` antes del paso forward de cada capa.

### El promedio de gradientes coincide con el gradiente de un solo proceso

Un modelo entrenado con un batch de B ejemplos distribuido entre N ranks debe producir el mismo gradiente que un solo proceso entrenando con un batch de N*B. El truco está en que sumar los gradientes por rank y dividir por N da el gradiente medio de la loss, que es lo que la cross entropy con reducción media produciría sobre el batch completo. El código de la lección lo comprueba con `max-abs-diff < 1e-3` entre el gradiente del all-reduce manual y el gradiente de referencia de un solo proceso.

### Boceto de FSDP

```mermaid
flowchart LR
  param[parámetro completo] --> split[dividir en N fragmentos planos iguales]
  split --> r0[proceso 0 tiene el fragmento 0]
  split --> r1[proceso 1 tiene el fragmento 1]
  split --> rN[proceso N-1 tiene el fragmento N-1]
  r0 --> gather[all_gather antes de la propagación hacia delante]
  r1 --> gather
  rN --> gather
  gather --> full[tensor completo en cada proceso]
  full --> fwd[propagación hacia delante por esta capa]
  fwd --> drop[descartar el tensor completo, conservar solo el fragmento]
```

La ganancia de memoria es exacta: la memoria por rank para los parámetros cae a 1/N. El coste es el gather, que se paga en cada paso forward. El FSDP de producción solapa el gather con el cómputo de la capa anterior, de modo que el coste en tiempo de reloj es mucho menor de lo que predice la contabilidad ingenua. La lección hace la ida y vuelta sobre cada parámetro y comprueba que la reconstrucción es idéntica bit a bit al original.

### CPU y el backend gloo

CUDA es el objetivo de producción, pero las mismas rutas de código existen en CPU. `gloo` es el backend colectivo de CPU. Es órdenes de magnitud más lento que `nccl` en GPUs, pero la superficie de la API es idéntica. El grupo de procesos de la lección se inicializa con `backend="gloo"` y los ranks se lanzan con `torch.multiprocessing` en lugar de `torchrun`; ambos terminan en las mismas llamadas a `torch.distributed`. En un nodo multi-GPU, los únicos cambios son `backend="nccl"`, los tensores en el dispositivo y `torchrun` para el lanzamiento.

```figure
cg-allreduce-ring
```

## Constrúyelo

`code/main.py` es el artefacto ejecutable.

### Paso 1: levantar el grupo de procesos

```python
os.environ["MASTER_ADDR"] = "127.0.0.1"
os.environ["MASTER_PORT"] = str(port)
dist.init_process_group(backend="gloo", rank=rank, world_size=world_size)
```

`MASTER_ADDR` y `MASTER_PORT` son el rendezvous: cada rank se conecta al mismo puerto en el mismo host. La lección elige un puerto libre mediante un truco de bind-and-close para evitar colisiones cuando varias ejecuciones comparten una máquina.

### Paso 2: broadcast en la construcción

`MinimalDDP.__init__` recorre cada parámetro y buffer y llama a `dist.broadcast(tensor, src=0)`. Los valores del rank 0 se convierten en la inicialización canónica. Sin esto, cada rank se inicializa con su propia semilla y los ranks divergen desde el primer paso.

### Paso 3: all-reduce de gradientes después del backward

```python
def all_reduce_grads_(module, world_size):
    for p in module.parameters():
        if p.grad is None:
            p.grad = torch.zeros_like(p.data)
        dist.all_reduce(p.grad.data, op=dist.ReduceOp.SUM)
        p.grad.data.div_(world_size)
```

Cada rank acaba con el mismo gradiente promediado. El paso del optimizador es ahora una función de la misma entrada en cada rank, por eso los parámetros permanecen sincronizados durante toda la ejecución.

### Paso 4: demostrar la equivalencia

`manual_all_reduce_matches_single_process` construye el mismo modelo en el rank 0 y compara el gradiente posterior al all-reduce con el que un solo proceso calcularía sobre la entrada concatenada. El max-abs-diff ronda 1e-8.

### Paso 5: ida y vuelta de FSDP

`fsdp_round_trip_sketch` aplana cada parámetro, rellena hasta un múltiplo de `world_size`, trocea, aplica all-gather y quita el relleno. La reconstrucción de cada rank es igual al original. Este es el paso de unshard; la inversa (re-shard después del forward) es un slice del tensor reunido.

Ejecútalo:

```bash
python3 code/main.py
```

El world size por defecto es 2. Dos procesos de CPU se lanzan, se comunican entre sí a través de `gloo` y terminan con código de salida cero. La salida `outputs/ddp-demo.json` captura las sumas de parámetros por rank, la norma del gradiente tras el all-reduce, el resultado de la ida y vuelta de FSDP y la diferencia entre el gradiente manual y el de referencia.

## Utilízalo

Los stacks de entrenamiento de producción llaman a las mismas primitivas. El `DistributedDataParallel` de PyTorch añade: hooks de gradiente posteriores al backward que solapan el all-reduce con el backward, un all-reduce por buckets que combina varios gradientes pequeños en una sola colectiva, y el contexto `no_sync` que usó la lección 46.

El FSDP de PyTorch añade: una vista plana de los parámetros por capa para que cada rank guarde un buffer contiguo, el solape del unshard de la siguiente capa con el cómputo de la capa actual, y un offload opcional a CPU de los shards.

La forma se mantiene: broadcast al arrancar, reduce después del backward, shard de los parámetros cuando ya no caben.

## Despliégalo

`outputs/skill-distributed-fsdp-ddp.md` trae la receta para un nuevo script de entrenamiento: levanta el grupo de procesos con `gloo` para CPU y `nccl` para GPU, envuelve el modelo en un wrapper DDP que hace broadcast en la construcción y reduce después del backward y, opcionalmente, aplica shard a los parámetros con el patrón all_gather del boceto de FSDP.

## Ejercicios

1. Ejecuta con `--world-size 4` y confirma que la dispersión de los parámetros se mantiene por debajo de 1e-3 durante toda la ejecución.
2. Sustituye el promedio manual por `dist.all_reduce(op=dist.ReduceOp.AVG)` y cronometra la diferencia.
3. Añade un hook post-backward al wrapper DDP para que el all-reduce se solape con el resto del backward; mide la mejora en tiempo de reloj.
4. Implementa el paso de re-shard de FSDP: después del paso forward, vuelve a sustituir el tensor completo por el shard local. Confirma que la memoria por rank disminuye.
5. Cambia el backend a `nccl` en una máquina con CUDA. Anota qué variables de entorno cambian y cuáles se mantienen.

## Términos clave

| Término | Lo que dice la gente | Lo que en realidad significa |
|------|-----------------|------------------------|
| Backend | "gloo o nccl" | La biblioteca que implementa las operaciones colectivas; gloo es CPU, nccl es GPU |
| World size | "Ranks totales" | Número de procesos del grupo; el grupo es la unidad sobre la que operan las colectivas |
| Rank | "Id de worker" | Identificador del proceso dentro del grupo, indexado desde cero |
| All-reduce | "Sumar los grads" | Sumar un tensor entre todos los ranks; cada rank termina con el mismo resultado |
| Unshard | "Juntar los params" | Reconstruir el tensor completo desde los fragmentos por rank mediante all_gather |

## Lecturas complementarias

- Documentación de `torch.distributed` de PyTorch para la semántica de las colectivas de la que depende esta lección.
- La lista de colectivas de la biblioteca `gloo`, idéntica en forma a las primitivas `nccl` basadas en CUDA.
- Fase 19, lección 46, para el patrón de acumulación de gradientes que envuelve el all-reduce de DDP en `no_sync`.
- Fase 19, lección 47, para la estructura de checkpoints que sobrevive a ejecuciones con DDP y FSDP.
- Documentación de FSDP de PyTorch para la implementación de producción del sharding de parámetros esbozado aquí.