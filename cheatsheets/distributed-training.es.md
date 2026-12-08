---
id: distributed-training
title: DDP, FSDP, ZeRO and Pipeline Parallel
code: DF
subtitle: Pick a parallelism, size the memory, wire the collectives and fix the hangs. PyTorch gloo on CPU.
hue: 280
sources: phases/10-llms-from-scratch/05-scaling-distributed, phases/10-llms-from-scratch/19-dualpipe-parallelism, phases/19-capstone-projects/48-distributed-fsdp-ddp, phases/19-capstone-projects/76-collective-ops-from-scratch, phases/19-capstone-projects/77-data-parallel-ddp, phases/19-capstone-projects/78-zero-parameter-sharding, phases/19-capstone-projects/79-pipeline-parallel
source_hash: a601a24bdbc9c6e0
---

## Cuatro estrategias en paralelo
type: comparison
span: 2
from: phases/10-llms-from-scratch/05-scaling-distributed/docs/en.md, phases/19-capstone-projects/48-distributed-fsdp-ddp/docs/en.md

| Factor | DDP | FSDP o ZeRO-3 | Pipeline | Tensor parallel |
|---|---|---|---|---|
| Divide | el batch | params, grads, optimizer | el modelo por capas | cada matriz de pesos |
| Memoria por GPU | copia completa, nada cae | 1/N de cada estado | un grupo de capas | una rebanada de cada capa |
| Tráfico | all-reduce de gradientes | all-gather por capa, reduce-scatter | activaciones en los límites de capa | all-reduce tras cada matmul |
| Enlace | se solapa con el cómputo | más que el DP plano | ancho bajo, entre nodos | NVLink dentro de un nodo |
| Coste principal | memoria | gather en cada forward | burbujas de pipeline | latencia tras cada capa |

## Usa cada una cuando
type: concepts
from: phases/19-capstone-projects/48-distributed-fsdp-ddp/docs/en.md, phases/19-capstone-projects/78-zero-parameter-sharding/docs/en.md, phases/10-llms-from-scratch/05-scaling-distributed/docs/en.md, phases/10-llms-from-scratch/19-dualpipe-parallelism/docs/en.md

- **DDP**: el modelo cabe en un dispositivo. El dataset no.
- **FSDP**: el modelo tampoco cabe en un solo dispositivo.
- **ZeRO-1**: el defecto. Mismo ancho de banda que DDP, memoria cae lineal con N.
- **ZeRO-2 o ZeRO-3**: la memoria del shard de parámetros también es un problema.
- **Tensor parallel**: dentro de un nodo. Necesita enlaces inter-GPU rápidos.
- **Pipeline**: entre nodos. Necesidades de ancho de banda bajas.
- **DualPipe**: MoE con mucho EP a escala de miles de GPUs.
- **DualPipeV**: modelos dense o con EP ligero. Una copia de parámetros.

## Etapas ZeRO
type: comparison
span: 2
from: phases/19-capstone-projects/78-zero-parameter-sharding/docs/en.md, phases/10-llms-from-scratch/05-scaling-distributed/docs/en.md

| Factor | DDP | ZeRO-1 | ZeRO-2 | ZeRO-3 |
|---|---|---|---|---|
| Shard | nada | optimiser state | optim + grads | optim + grads + params |
| Memoria por rank | params + grads + optim | params + grads + optim/N | params + grads/N + optim/N | params/N + grads/N + optim/N |
| Comms por step | 1x allreduce | 1x reduce_scatter + 1x allgather | 1x reduce_scatter + 1x allgather | allgather y reduce_scatter por capa |
| Ahorro | ninguno | ~4x | ~8x | ~Nx |
| Nombre de FSDP de PyTorch | no listado | no listado | `ShardingStrategy.SHARD_GRAD_OP` | `FULL_SHARD` |

## Números de memoria
type: concepts
from: phases/10-llms-from-scratch/05-scaling-distributed/docs/en.md, phases/19-capstone-projects/78-zero-parameter-sharding/docs/en.md

- **Estados de Adam**: m y v en FP32. 70B x 4 bytes x 2 = 560GB.
- **Vanilla, mixed precision**: 16P bytes por rank.
- **ZeRO-1**: 4P + 12P/N bytes. A N=8 son 5.5P, un 65% menos.
- **FSDP, 70B en 8 GPUs**: 105 GB por GPU. Sobra de 80GB.
- **Mixed precision, 7B**: de 112 GB a 84 GB. El optimizer sigue en FP32.
- **Tamaño de batch efectivo**: per_gpu_batch_size x N.

## Calendarios de pipeline
type: comparison
from: phases/10-llms-from-scratch/19-dualpipe-parallelism/docs/en.md, phases/10-llms-from-scratch/19-dualpipe-parallelism/code/main.py

| Factor | 1F1B | Zero Bubble | DualPipe | DualPipeV |
|---|---|---|---|---|
| Copias de params | 1 | 1 | 2 | 1 |
| Burbuja vs micro-batches | crece | crece | constante | poco crecimiento |
| Solape | mínimo | parcial | completo | parcial |
| Simulador | `bubble_1f1b` | `bubble_zero_bubble` | `bubble_dualpipe` | `bubble_dualpipev` |

## Colectivas
type: comparison
from: phases/19-capstone-projects/76-collective-ops-from-scratch/docs/en.md

| Factor | Ring allreduce | Tree allreduce | Allgather | Reduce_scatter |
|---|---|---|---|---|
| Bytes por rank | 2T(N-1)/N | T log2(N) | T(N-1)/N | T(N-1)/N |
| Steps | 2(N-1) | 2 log2(N) | N-1 | N-1 |
| Úsalo cuando | T grande | T pequeño, latencia alta | ZeRO unshard | sharding de gradiente ZeRO |
| Tamaño de mensaje | sobre ~1 MB | bajo ~1 MB | cualquiera | cualquiera |

## Ring allreduce en una malla de colas
type: architecture
from: phases/19-capstone-projects/76-collective-ops-from-scratch/docs/en.md, phases/19-capstone-projects/76-collective-ops-from-scratch/code/main.py

```arch
node | r0 | 1,1 | rank 0 | owns chunk 0 | process
node | r1 | 2,1 | rank 1 | owns chunk 1 | process
node | r2 | 2,2 | rank 2 | owns chunk 2 | process
node | r3 | 1,2 | rank 3 | owns chunk 3 | process
edge | r0 | r1 | queue 0 to 1
edge | r1 | r2 | queue 1 to 2
edge | r2 | r3 | queue 2 to 3
edge | r3 | r0 | queue 3 to 0
```

## Loop del worker DDP
type: annotated-code
lang: python
from: phases/19-capstone-projects/77-data-parallel-ddp/code/main.py

```python
dist.init_process_group(
    backend="gloo",
    init_method=f"file://{init_file}",  # file rendezvous
    rank=rank,
    world_size=world_size,
)
torch.manual_seed(SEED)  # same init on every rank
ddp = DistributedDataParallel(model, world_size=world_size)  # broadcasts params
for step in range(steps):
    offset = step * world_size * batch + rank * batch  # own slice
    optim.zero_grad(set_to_none=True)
    loss.backward()
    ddp.sync_grads()  # all_reduce SUM, then div_ by world_size
    optim.step()
```

## Llamadas colectivas
type: task-table
span: 2
from: phases/19-capstone-projects/48-distributed-fsdp-ddp/docs/en.md, phases/19-capstone-projects/77-data-parallel-ddp/code/main.py, phases/19-capstone-projects/78-zero-parameter-sharding/code/main.py, phases/19-capstone-projects/79-pipeline-parallel/code/main.py, phases/19-capstone-projects/77-data-parallel-ddp/docs/en.md

| Tarea | Código |
|---|---|
| Poner el puerto de rendezvous | `os.environ["MASTER_PORT"] = str(port)` |
| Arrancar un grupo CPU | `dist.init_process_group(backend="gloo", rank=rank, world_size=world_size)` |
| Mismos params en todos los ranks | `dist.broadcast(p.data, src=0)` |
| Sumar gradientes | `dist.all_reduce(p.grad.data, op=dist.ReduceOp.SUM)` |
| Media de gradientes | `p.grad.data.div_(world_size)` |
| Shard de gradiente ZeRO-1 | `dist.reduce_scatter(local_grad, chunks, op=dist.ReduceOp.SUM)` |
| Params ZeRO-1 de vuelta | `dist.all_gather(gathered, self.master_shard)` |
| Burbuja GPipe | `bubble_fraction(num_stages, num_microbatches)` |

## Corre las lecciones
type: command-table
from: phases/19-capstone-projects/48-distributed-fsdp-ddp/docs/en.md, phases/19-capstone-projects/48-distributed-fsdp-ddp/code/main.py, phases/19-capstone-projects/76-collective-ops-from-scratch/docs/en.md, phases/19-capstone-projects/77-data-parallel-ddp/docs/en.md, phases/19-capstone-projects/78-zero-parameter-sharding/docs/en.md, phases/19-capstone-projects/79-pipeline-parallel/docs/en.md

| Comando | Qué hace |
|---|---|
| `python3 code/main.py` | Lección 48: dos ranks gloo, escribe `outputs/ddp-demo.json` |
| `--world-size 4` | Lección 48: cuatro ranks. El reparto de params queda bajo 1e-3 |
| `--no-write` | Lección 48: omite el archivo JSON |
| `python3 code/main.py` | Lección 76: malla de colas contra gloo, contador de bytes |
| `python3 code/main.py` | Lección 77: un proceso contra DDP en 4 ranks |
| `python3 code/main.py` | Lección 78: loss y la tabla de memoria ZeRO-1 |
| `python3 code/main.py` | Lección 79: diagrama Gantt y porcentaje de burbuja |

## Valores por defecto en el código
type: defaults
from: phases/19-capstone-projects/48-distributed-fsdp-ddp/code/main.py, phases/19-capstone-projects/48-distributed-fsdp-ddp/docs/en.md, phases/19-capstone-projects/76-collective-ops-from-scratch/code/main.py, phases/19-capstone-projects/76-collective-ops-from-scratch/docs/en.md, phases/19-capstone-projects/79-pipeline-parallel/code/main.py

| Ajuste | Defecto | Nota |
|---|---|---|
| `--world-size` | 2 | ranks de la lección 48 |
| `--backend` | `gloo` | usa `nccl` en GPUs |
| `--num-steps` | 6 | steps de entrenamiento de la lección 48 |
| `--batch-size` | 8 | por rank |
| `RECV_TIMEOUT_S` | 30.0 | plazo de recepción de la malla de colas |
| Tamaño de bucket de DDP | 25 MB | un allreduce por bucket |
| `NUM_STAGES` | 4 | pipeline de la lección 79 |
| `NUM_MICROBATCHES` | 8 | pipeline de la lección 79 |

## Solución de problemas
type: troubleshooting
from: phases/19-capstone-projects/48-distributed-fsdp-ddp/docs/en.md, phases/19-capstone-projects/77-data-parallel-ddp/docs/en.md, phases/19-capstone-projects/79-pipeline-parallel/docs/en.md, phases/10-llms-from-scratch/05-scaling-distributed/docs/en.md

| Síntoma | Causa | Arreglo |
|---|---|---|
| Ranks divergen desde el primer step | Cada rank usa su propia init | `dist.broadcast(tensor, src=0)` en la construcción |
| Todos los ranks ven los mismos batches | Una semilla compartida para el shuffle | `torch.manual_seed(seed + rank)` para el shuffle |
| Allreduce en deadlock | Params sin gradiente saltados | `find_unused_parameters=True` |
| La acumulación es lenta | Allreduce en cada microbatch | Envuelve los microbatches en `no_sync()` |
| El LR se rompe al cambiar N | SUM sin la división | Divide por world_size |
| El pipeline se cuelga en el cable | Cada stage envía antes de recibir | Ranks pares envían primero, impares reciben primero |
| Un stage manda cada ciclo | Stages repartidos por número de parámetros | Iguala FLOPs por stage |
| 70B FSDP sobre 80GB en 8 GPUs | 105 GB por GPU | 16 GPUs o activation checkpointing |

## Preguntas
type: qa
from: phases/19-capstone-projects/77-data-parallel-ddp/docs/en.md, phases/10-llms-from-scratch/05-scaling-distributed/docs/en.md, phases/19-capstone-projects/79-pipeline-parallel/docs/en.md, phases/19-capstone-projects/78-zero-parameter-sharding/docs/en.md, phases/10-llms-from-scratch/19-dualpipe-parallelism/docs/en.md

- **¿Por qué media y no suma?** Un LR ajustado en un rank luego funciona en cuatro.
- **¿Mixed precision duplica la memoria?** No. Ahorra unos 25%.
- **¿Burbuja GPipe a M=8, N=4?** 27%. A M=64, N=4 es 4.5%.
- **¿GPipe o 1F1B?** Mismo burbuja. 1F1B limita la memoria de activaciones.
- **¿Por qué reduce_scatter en ZeRO?** Cada rank recibe solo la suma de su shard.
- **¿ZeRO-3 es lo mismo que FSDP?** Sí. El mecanismo es el mismo.
- **¿DualPipe bajo 1k GPUs?** De más. Las burbujas son una parte pequeña del coste.
