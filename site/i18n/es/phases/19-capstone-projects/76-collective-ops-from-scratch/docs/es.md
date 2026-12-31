# Operaciones colectivas desde cero

> Las cuatro operaciones colectivas que sostienen el entrenamiento distribuido son allreduce, broadcast, allgather y reduce_scatter. Todas las demás primitivas que ofrece un framework de entrenamiento son un envoltorio de estas. Constrúyelas una vez sobre una malla `multiprocessing.Queue`, verifícalas contra una implementación de referencia, y el resto del track se convierte en trabajo de fontanería.

**Tipo:** Construir
**Lenguajes:** Python
**Prerrequisitos:** Fase 19 Track C, lecciones 42-49
**Tiempo:** ~90 min

## Objetivos de aprendizaje

- Implementar allreduce en anillo en dos pasadas (reduce-scatter y después allgather) y demostrar que el volumen de comunicación por rango es de 2(N-1)/N bytes por elemento.
- Construir broadcast, allgather y reduce_scatter sobre envíos punto a punto a través de `multiprocessing.Queue`.
- Verificar cada primitiva contra una referencia `torch.distributed` gloo con la misma entrada.
- Defender la elección de anillo frente a árbol según la forma del clúster, el suelo de latencia y el techo de ancho de banda.

## El problema

Un allreduce ingenuo sobre N rangos envía N veces el tensor a una raíz y difunde N veces de vuelta. El ancho de banda escala como $O(N)$ por rango, la raíz se convierte en un cuello de botella, y el suelo del tiempo de reloj es el enlace más lento multiplicado por N. El allreduce en anillo aplana eso en $2(N-1)$ fragmentos de tamaño $T/N$, de modo que los bytes por rango caen a $2T(N-1)/N$, que se aproxima a $2T$ a medida que N crece y nunca lo supera, sea cual sea el tamaño del clúster. El allreduce en árbol gana con N pequeño y en enlaces de alta latencia porque la profundidad es de $\log_2(N)$ saltos en lugar de $2(N-1)$. Elige la topología equivocada para la forma del clúster y la GPU más lenta dicta el tiempo de paso.

Cada framework de entrenamiento distribuido que leerás en este track depende de estas cuatro primitivas. PyTorch DDP sincroniza los gradientes con un allreduce por bucket de parámetros. ZeRO fragmenta el estado del optimizador con reduce_scatter y difunde los parámetros actualizados con allgather. FSDP convierte el forward completo en allgather más reduce_scatter. El paralelismo por pipeline necesita broadcast para las activaciones entre grupos de etapas. Si no puedes implementar las cuatro colectivas, no puedes razonar por qué el entrenamiento se atasca, por qué el desajuste de gradientes aparece en el rango 3, o por qué la burbuja del pipeline se duplica al cambiar de topología.

## El concepto

```mermaid
flowchart LR
  R0[proceso 0] --> Q01[(cola 0 a 1)]
  Q01 --> R1[proceso 1]
  R1 --> Q12[(cola 1 a 2)]
  Q12 --> R2[proceso 2]
  R2 --> Q23[(cola 2 a 3)]
  Q23 --> R3[proceso 3]
  R3 --> Q30[(cola 3 a 0)]
  Q30 --> R0
```

### Allreduce en anillo en dos pasadas

Divide el tensor en N fragmentos iguales indexados 0..N-1. Cada rango posee el fragmento cuyo índice coincide con su rango. La pasada 1, reduce-scatter, ejecuta N-1 pasos. En el paso s, el rango r envía el fragmento (r - s) mod N al rango (r + 1) mod N y recibe el fragmento (r - s - 1) mod N del rango (r - 1) mod N, acumulando el fragmento recibido en su copia local. Tras N-1 pasos, el rango r posee la suma completa del fragmento r. La pasada 2, allgather, ejecuta otros N-1 pasos y rota los fragmentos terminados alrededor del anillo hasta que cada rango tiene la suma completa de cada fragmento.

| Primitiva | Bytes por rango | Pasos | Cuándo usarla |
|-----------|---------------|-------|-------------|
| Allreduce en anillo | 2T(N-1)/N | 2(N-1) | T grande, clúster homogéneo con enlaces gruesos |
| Allreduce en árbol | T log2(N) | 2 log2(N) | T pequeño o enlaces de alta latencia |
| Broadcast | T | árbol log2(N) | Inicialización de parámetros, configuración escalar |
| Allgather | T(N-1)/N | N-1 | Forward fragmentado, unshard de ZeRO |
| Reduce_scatter | T(N-1)/N | N-1 | Fragmentación de gradientes de ZeRO |

### Malla de colas como sustituto de NCCL

NCCL se ejecuta sobre PCIe y NVLink con reducciones descargadas al hardware. En CPU no tienes eso. Una `multiprocessing.Queue` por cada arista del anillo te da entrega punto a punto ordenada con un único productor y un único consumidor. La reducción ocurre en espacio de usuario, así que pagas la sobrecarga de Python, pero el patrón en el cable es idéntico al allreduce en anillo de NCCL. Razona sobre la corrección en la versión con colas y el comportamiento del clúster se deduce después.

### Verificar contra gloo

Cada primitiva llega acompañada de un test unitario que compara su salida contra `torch.distributed` inicializado con el backend gloo sobre el mismo tensor con el mismo world size. Si tu allreduce en anillo diverge de gloo por más que el épsilon de float32, el test falla. Verificar contra una implementación de referencia es innegociable; sin ello la primitiva parece correcta hasta el paso 10000 de un entrenamiento real.

```figure
ci-ring-allreduce
```

## Constrúyelo

`code/main.py` implementa:

- Clase `Mesh` que conecta N instancias de `multiprocessing.Queue` en un anillo y expone `send(dst, tensor)` y `recv(src)` por rango.
- `ring_allreduce(mesh, rank, world_size, tensor)` que ejecuta el algoritmo de dos pasadas.
- `broadcast(mesh, rank, world_size, tensor, src)` sobre un árbol logarítmico.
- `allgather(mesh, rank, world_size, tensor)` usando N-1 rotaciones.
- `reduce_scatter(mesh, rank, world_size, tensor)` como la primera mitad de allreduce.
- `_gloo_reference(op, world_size, tensor)` que pasa la misma entrada por `torch.distributed` con gloo para una comparación de igualdad byte a byte.

Ejecútalo:

```bash
python3 code/main.py
```

Salida: tabla de verificación por primitiva que compara las salidas de la malla de colas y de gloo, seguida de un contador de bytes por rango que demuestra el escalado 2T(N-1)/N.

## Patrones de producción en el mundo real

Tres patrones endurecen las primitivas lo suficiente para ponerlas en producción.

**Agrupa los gradientes en buckets antes del allreduce.** Un modelo de 1B de parámetros tiene decenas de miles de tensores de gradiente. Un allreduce por tensor paga el suelo de latencia N veces. DDP agrupa los gradientes en buckets de ~25 MB y emite un allreduce por bucket; los tensores pequeños aprovechan el viaje de los grandes. Sin bucketing, la sobrecarga de latencia domina el paso.

**Solapa la comunicación con el cómputo.** El backward calcula los gradientes capa por capa en orden inverso. En el momento en que el gradiente de la última capa está listo, lanza su allreduce mientras la siguiente capa sigue computando. PyTorch DDP conecta esto con hooks de bucket listo. El solapamiento reduce a la mitad el tiempo de comunicación visible cuando la red tiene holgura.

**Elige anillo o árbol por tamaño de mensaje, no por fe.** NCCL incluye un detector de topología que elige anillo para mensajes por encima de ~1 MB y árbol por debajo. El punto de cruce es ancho de banda frente a latencia: por encima de 1 MB, el término de ancho de banda 2T(N-1)/N domina y gana el anillo; por debajo de 1 MB, el número de saltos log2(N) gana. Dejar una única topología fija en el código cuesta rendimiento con el tamaño de mensaje equivocado.

## Úsalo

Patrones en producción:

- **PyTorch DDP.** Llama a `dist.all_reduce` sobre los gradientes agrupados en buckets después del backward. El tamaño de bucket es ajustable; el valor por defecto de 25 MB es razonable para Ethernet de 100Gbit.
- **DeepSpeed ZeRO.** Emite reduce_scatter para fragmentar los gradientes y allgather para reconstruir los parámetros completos antes del forward. Las primitivas de la lección son exactamente las llamadas que hace ZeRO.
- **FSDP.** El forward empieza con allgather para desfragmentar (unshard) la capa, computa, luego reduce con reduce_scatter y descarta el unshard. Las mismas primitivas, otro calendario.

## Ponlo en producción

Usa las primitivas de la malla de colas en las lecciones 77-81. La lección 77 integra allreduce en DDP. La lección 78 integra reduce_scatter en ZeRO. La lección 79 mueve las activaciones del pipeline con send y recv punto a punto, no con una colectiva. La lección 81 compone las cuatro en la demo de extremo a extremo.

## Ejercicios

1. Añade una variante de allreduce en árbol y cambia entre anillo y árbol según el tamaño de mensaje. Mide el punto de cruce.
2. Añade un `recv_timeout_ms` para que un rango atascado genere un error de tiempo límite en lugar de quedarse colgado para siempre.
3. Sustituye `multiprocessing.Queue` por sockets TCP para las cuatro primitivas. Los mismos tests, cable real.
4. Añade un hook de instrumentación de ancho de banda para que el contador de bytes por rango registre en JSONL.
5. Compara el tiempo de reloj de anillo frente a árbol en 4 rangos para tensores de tamaño 1KB, 1MB, 16MB. Defiende el punto de cruce empíricamente.

## Términos clave

| Término | Lo que dice la gente | Lo que significa en realidad |
|------|----------------|------------------------|
| Allreduce | "Sumar entre rangos" | Tras la llamada, cada rango tiene el mismo tensor reducido |
| Ring | "La topología rápida" | N-1 fragmentos de tamaño T/N recorren el ciclo dos veces |
| Tree | "La topología logarítmica" | La reducción sigue un árbol binario; la profundidad es de log2(N) saltos |
| Allgather | "Concatenar fragmentos" | Cada rango termina con el fragmento de todos los demás rangos |
| Reduce_scatter | "Dividir la suma" | Cada rango termina solo con la suma de un fragmento |
| Bucket | "Fusionar tensores pequeños" | Coalescer N allreduces pequeños en uno grande |

## Lecturas adicionales

- [PyTorch Distributed: colectivas NCCL](https://pytorch.org/docs/stable/distributed.html#collective-functions)
- [Paper de allreduce en anillo de Horovod](https://arxiv.org/abs/1802.05799)
- [Selección de topología y algoritmo en NCCL](https://docs.nvidia.com/deeplearning/nccl/user-guide/docs/index.html)
- [Patarasuk y Yuan, Bandwidth optimal allreduce algorithms](https://www.cs.fsu.edu/~xyuan/paper/09jpdc.pdf)
- Fase 10 Lección 05 - visión general del entrenamiento distribuido
- Fase 19 Lección 77 - DDP montado sobre estas primitivas