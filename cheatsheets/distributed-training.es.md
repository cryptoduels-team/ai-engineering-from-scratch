---
id: distributed-training
title: DDP, FSDP, ZeRO and Pipeline Parallel
code: DF
subtitle: Elige el paralelismo, calcula la memoria, coordina operaciones colectivas y resuelve bloqueos con PyTorch y Gloo.
hue: 280
sources: phases/10-llms-from-scratch/05-scaling-distributed, phases/10-llms-from-scratch/19-dualpipe-parallelism, phases/19-capstone-projects/48-distributed-fsdp-ddp, phases/19-capstone-projects/76-collective-ops-from-scratch, phases/19-capstone-projects/77-data-parallel-ddp, phases/19-capstone-projects/78-zero-parameter-sharding, phases/19-capstone-projects/79-pipeline-parallel
source_hash: a601a24bdbc9c6e0
---

## Cuatro estrategias de paralelismo
type: comparison
span: 2
from: phases/10-llms-from-scratch/05-scaling-distributed/docs/en.md, phases/19-capstone-projects/48-distributed-fsdp-ddp/docs/en.md

| Factor | DDP | FSDP o ZeRO-3 | Pipeline | Tensorial |
|---|---|---|---|---|
| Reparto | lote | pesos, gradientes y optimizador | capas | matrices de pesos |
| Memoria por GPU | copia completa | 1/N por estado | varias capas | parte de cada capa |
| Tráfico | all-reduce de gradientes | all-gather y reduce-scatter por capa | activaciones entre capas | all-reduce tras multiplicar matrices |
| Enlace | solape con el cálculo | más tráfico que DP | entre nodos | NVLink local |
| Costo | memoria | reunir pesos en cada pasada | burbujas | latencia por capa |

## Cuándo usar cada estrategia
type: concepts
from: phases/19-capstone-projects/48-distributed-fsdp-ddp/docs/en.md, phases/19-capstone-projects/78-zero-parameter-sharding/docs/en.md, phases/10-llms-from-scratch/05-scaling-distributed/docs/en.md, phases/10-llms-from-scratch/19-dualpipe-parallelism/docs/en.md

- **DDP**: cabe el modelo, pero no los datos.
- **FSDP**: tampoco cabe el modelo.
- **ZeRO-1**: opción habitual. Ancho de banda de DDP, estado del optimizador dividido entre N.
- **ZeRO-2 o ZeRO-3**: reparte además gradientes o pesos.
- **Tensorial**: enlaces rápidos entre GPU del mismo nodo.
- **Pipeline**: enlaces lentos entre nodos.
- **DualPipe**: MoE con mucho paralelismo de expertos (EP) y miles de GPU.
- **DualPipeV**: modelos densos o poco EP. Una copia de los pesos.

## Etapas ZeRO
type: comparison
span: 2
from: phases/19-capstone-projects/78-zero-parameter-sharding/docs/en.md, phases/10-llms-from-scratch/05-scaling-distributed/docs/en.md

| Factor | DDP | ZeRO-1 | ZeRO-2 | ZeRO-3 |
|---|---|---|---|---|
| Reparto | nada | optimizador | añade gradientes | añade pesos |
| Memoria por proceso | params + grads + optim | params + grads + optim/N | params + grads/N + optim/N | params/N + grads/N + optim/N |
| Por paso | 1x allreduce | 1x reduce_scatter + 1x allgather | 1x reduce_scatter + 1x allgather | allgather y reduce_scatter por capa |
| Ahorro | ninguno | ~4x | ~8x | ~Nx |
| FSDP en PyTorch | — | — | `ShardingStrategy.SHARD_GRAD_OP` | `FULL_SHARD` |

## Números de memoria
type: concepts
from: phases/10-llms-from-scratch/05-scaling-distributed/docs/en.md, phases/19-capstone-projects/78-zero-parameter-sharding/docs/en.md

- **Estados de Adam**: m y v en FP32. 70B x 4 bytes x 2 = 560GB.
- **Precisión mixta sin partición**: 16P bytes por proceso.
- **ZeRO-1**: 4P + 12P/N bytes. A N=8 son 5.5P, 65% menos.
- **FSDP, 70B en 8 GPU**: 105 GB por GPU, más de 80 GB.
- **Precisión mixta, 7B**: de 112 GB a 84 GB. Optimizador en FP32.
- **Lote efectivo**: per_gpu_batch_size x N.

## Planificación del pipeline
type: comparison
from: phases/10-llms-from-scratch/19-dualpipe-parallelism/docs/en.md, phases/10-llms-from-scratch/19-dualpipe-parallelism/code/main.py

| Factor | 1F1B | Zero Bubble | DualPipe | DualPipeV |
|---|---|---|---|---|
| Copias de parámetros | 1 | 1 | 2 | 1 |
| Burbuja según microlotes | crece | crece | constante | poco crecimiento |
| Solape | mínimo | parcial | completo | parcial |
| Simulador | `bubble_1f1b` | `bubble_zero_bubble` | `bubble_dualpipe` | `bubble_dualpipev` |

## Operaciones colectivas
type: comparison
from: phases/19-capstone-projects/76-collective-ops-from-scratch/docs/en.md

| Factor | Ring allreduce | Tree allreduce | Allgather | Reduce_scatter |
|---|---|---|---|---|
| Bytes por proceso | 2T(N-1)/N | T log2(N) | T(N-1)/N | T(N-1)/N |
| Pasos | 2(N-1) | 2 log2(N) | N-1 | N-1 |
| Uso | T grande | T pequeño, latencia alta | reunir partes | repartir gradientes |
| Tamaño de mensaje | sobre ~1 MB | bajo ~1 MB | cualquiera | cualquiera |

## Allreduce en anillo con colas
type: architecture
from: phases/19-capstone-projects/76-collective-ops-from-scratch/docs/en.md, phases/19-capstone-projects/76-collective-ops-from-scratch/code/main.py

```arch
node | r0 | 1,1 | Proceso 0 | gestiona el fragmento 0 | process
node | r1 | 2,1 | Proceso 1 | gestiona el fragmento 1 | process
node | r2 | 2,2 | Proceso 2 | gestiona el fragmento 2 | process
node | r3 | 1,2 | Proceso 3 | gestiona el fragmento 3 | process
edge | r0 | r1 | cola 0 a 1
edge | r1 | r2 | cola 1 a 2
edge | r2 | r3 | cola 2 a 3
edge | r3 | r0 | cola 3 a 0
```

## Bucle de cada proceso DDP
type: annotated-code
lang: python
from: phases/19-capstone-projects/77-data-parallel-ddp/code/main.py

```python
dist.init_process_group(
    backend="gloo",
    init_method=f"file://{init_file}",  # coordinación por archivo
    rank=rank,
    world_size=world_size,
)
torch.manual_seed(SEED)  # inicio idéntico en cada proceso
ddp = DistributedDataParallel(model, world_size=world_size)  # difunde parámetros
for step in range(steps):
    offset = step * world_size * batch + rank * batch  # parte asignada
    optim.zero_grad(set_to_none=True)
    loss.backward()
    ddp.sync_grads()  # all_reduce SUM y luego div_ por world_size
    optim.step()
```

## Llamadas colectivas
type: task-table
span: 2
from: phases/19-capstone-projects/48-distributed-fsdp-ddp/docs/en.md, phases/19-capstone-projects/77-data-parallel-ddp/code/main.py, phases/19-capstone-projects/78-zero-parameter-sharding/code/main.py, phases/19-capstone-projects/79-pipeline-parallel/code/main.py, phases/19-capstone-projects/77-data-parallel-ddp/docs/en.md

| Tarea | Código |
|---|---|
| Fijar el puerto de coordinación | `os.environ["MASTER_PORT"] = str(port)` |
| Arrancar un grupo CPU | `dist.init_process_group(backend="gloo", rank=rank, world_size=world_size)` |
| Replicar los parámetros | `dist.broadcast(p.data, src=0)` |
| Sumar gradientes | `dist.all_reduce(p.grad.data, op=dist.ReduceOp.SUM)` |
| Media de gradientes | `p.grad.data.div_(world_size)` |
| Repartir gradientes en ZeRO-1 | `dist.reduce_scatter(local_grad, chunks, op=dist.ReduceOp.SUM)` |
| Reunir parámetros en ZeRO-1 | `dist.all_gather(gathered, self.master_shard)` |
| Burbuja GPipe | `bubble_fraction(num_stages, num_microbatches)` |

## Ejecuta las lecciones
type: command-table
from: phases/19-capstone-projects/48-distributed-fsdp-ddp/docs/en.md, phases/19-capstone-projects/48-distributed-fsdp-ddp/code/main.py, phases/19-capstone-projects/76-collective-ops-from-scratch/docs/en.md, phases/19-capstone-projects/77-data-parallel-ddp/docs/en.md, phases/19-capstone-projects/78-zero-parameter-sharding/docs/en.md, phases/19-capstone-projects/79-pipeline-parallel/docs/en.md

| Comando | Qué hace |
|---|---|
| `python3 code/main.py` | Lección 48: dos procesos con gloo, escribe `outputs/ddp-demo.json` |
| `--world-size 4` | Lección 48: 4 procesos; diferencia de pesos < 1e-3 |
| `--no-write` | Lección 48: omite el JSON |
| `python3 code/main.py` | Lección 76: bytes con colas y con gloo |
| `python3 code/main.py` | Lección 77: un proceso frente a 4 con DDP |
| `python3 code/main.py` | Lección 78: pérdida y memoria ZeRO-1 |
| `python3 code/main.py` | Lección 79: Gantt y % de burbuja |

## Valores por defecto en el código
type: defaults
from: phases/19-capstone-projects/48-distributed-fsdp-ddp/code/main.py, phases/19-capstone-projects/48-distributed-fsdp-ddp/docs/en.md, phases/19-capstone-projects/76-collective-ops-from-scratch/code/main.py, phases/19-capstone-projects/76-collective-ops-from-scratch/docs/en.md, phases/19-capstone-projects/79-pipeline-parallel/code/main.py

| Ajuste | Valor predeterminado | Nota |
|---|---|---|
| `--world-size` | 2 | procesos en la lección 48 |
| `--backend` | `gloo` | usa `nccl` en GPUs |
| `--num-steps` | 6 | pasos de entrenamiento (lección 48) |
| `--batch-size` | 8 | por proceso |
| `RECV_TIMEOUT_S` | 30.0 | plazo de recepción (malla de colas) |
| Tamaño del grupo en DDP | 25 MB | un allreduce por grupo |
| `NUM_STAGES` | 4 | pipeline de la lección 79 |
| `NUM_MICROBATCHES` | 8 | pipeline de la lección 79 |

## Solución de problemas
type: troubleshooting
from: phases/19-capstone-projects/48-distributed-fsdp-ddp/docs/en.md, phases/19-capstone-projects/77-data-parallel-ddp/docs/en.md, phases/19-capstone-projects/79-pipeline-parallel/docs/en.md, phases/10-llms-from-scratch/05-scaling-distributed/docs/en.md

| Síntoma | Causa | Arreglo |
|---|---|---|
| Divergencia inicial | Inicio independiente | `dist.broadcast(tensor, src=0)` |
| Lotes repetidos | Misma semilla | `torch.manual_seed(seed + rank)` al mezclar |
| Bloqueo en allreduce | Pesos sin gradiente | `find_unused_parameters=True` |
| Acumulación lenta | Allreduce por microlote | Agrupa con `no_sync()` |
| La tasa cambia al variar N | SUM sin promediar | Divide por world_size |
| Pipeline bloqueado | Todos envían primero | Pares: envían primero. Impares: reciben primero |
| Una etapa retrasa cada ciclo | Reparto por parámetros | Iguala los FLOP por etapa |
| 70B FSDP en 80GB, 8 GPUs | 105 GB por GPU | 16 GPUs o checkpointing |

## Preguntas
type: qa
from: phases/19-capstone-projects/77-data-parallel-ddp/docs/en.md, phases/10-llms-from-scratch/05-scaling-distributed/docs/en.md, phases/19-capstone-projects/79-pipeline-parallel/docs/en.md, phases/19-capstone-projects/78-zero-parameter-sharding/docs/en.md, phases/10-llms-from-scratch/19-dualpipe-parallelism/docs/en.md

- **¿Por qué promediar?** La tasa de un proceso sirve para cuatro.
- **¿La precisión mixta duplica la memoria?** No, ahorra un 25% aprox.
- **¿Burbuja GPipe a M=8, N=4?** 27%. A M=64, N=4 es 4.5%.
- **¿GPipe o 1F1B?** Igual burbuja. 1F1B limita la memoria de activaciones.
- **¿Por qué reduce_scatter?** Cada proceso recibe la suma de su parte.
- **¿ZeRO-3 y FSDP?** Usan el mismo mecanismo.
- **¿DualPipe con menos de 1k GPU?** Aporta poco: las burbujas cuestan menos.
