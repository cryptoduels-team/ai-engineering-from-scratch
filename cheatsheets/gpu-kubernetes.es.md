---
id: gpu-kubernetes
title: GPU Autoscaling on Kubernetes
code: GP
subtitle: Nodes with Karpenter, gangs with KAI Scheduler, replicas on queue depth, cache-aware routing, event storyboards.
hue: 212
sources: phases/17-infrastructure-and-production/03-gpu-autoscaling-kubernetes, phases/17-infrastructure-and-production/10-cold-start-mitigation, phases/17-infrastructure-and-production/11-multi-region-kv-locality, projects/kubernetes-event-storyboard
source_hash: 70134a16f41f0991
---

## Tareas
type: task-table
from: phases/17-infrastructure-and-production/03-gpu-autoscaling-kubernetes, phases/17-infrastructure-and-production/10-cold-start-mitigation, phases/17-infrastructure-and-production/11-multi-region-kv-locality

| Tarea | Código |
|---|---|
| Detén la evicción de jobs GPU | `consolidationPolicy: WhenEmpty` |
| Consolida nodos vacíos tras una hora | `consolidateAfter: 1h` |
| Evita el default de evicción | no `WhenEmptyOrUnderutilized` |
| No escales por duty cycle | no `DCGM_FI_DEV_GPU_UTIL` |
| Mantén un replica listo | `min_workers=1` |
| Arranca nodos con pesos en NVMe | snapshot ID en `EC2NodeClass` |
| Ruta por prefijo en cache | `kv.cache.block_added` |
| Compara los tres scalers | `simulate(strategy, reqs)` |

## Disrupción segura para pools GPU
type: annotated-code
lang: yaml
from: phases/17-infrastructure-and-production/03-gpu-autoscaling-kubernetes/docs/en.md

```yaml
# Karpenter NodePool, GPU pool
disruption:
  consolidationPolicy: WhenEmpty  # never evict a running job
  consolidateAfter: 1h  # consolidate empty nodes after an hour
```

## Tres capas de autoscaling
type: architecture
from: phases/17-infrastructure-and-production/03-gpu-autoscaling-kubernetes

```arch
node | pend | 1,1 | Pending pods | need 8 H100s | client
node | karp | 2,1 | Karpenter | NodePool, ~45-60s | process
node | node | 3,1 | GPU node | NVLink domain | gpu
node | kai | 2,2 | KAI Scheduler | gang, topology, queues | process
node | app | 1,3 | Dynamo Planner / llm-d WVA | replicas | process
node | sig | 2,3 | Signals | queue depth, KV utilization | queue
node | vllm | 3,3 | vLLM replicas | serve requests | model
edge | pend | karp | provision
edge | karp | node | add node
edge | pend | kai | all or nothing
edge | kai | node | place
edge | sig | app | consume
edge | app | vllm | scale
edge | vllm | sig | publish
```

## Estrategias de scaling en main.py
type: comparison
span: 2
from: phases/17-infrastructure-and-production/03-gpu-autoscaling-kubernetes/code/main.py, phases/17-infrastructure-and-production/03-gpu-autoscaling-kubernetes/docs/en.md

| Factor | DUTY_CYCLE | QUEUE_DEPTH | KAI_GANG |
|---|---|---|---|
| Señal | `DCGM_FI_DEV_GPU_UTIL` | `len(queue)` | `len(queue)` |
| Escala arriba cuando | `util > TARGET_GPU_UTIL` | `qd > 5` | `qd > 3` |
| Paso hacia arriba | `replicas_target += 1` | `max(1, qd // 5)` | `max(2, qd // 3)` |
| Escala abajo cuando | `util < 20` | `qd == 0` | `qd == 0` |
| Resultado | Tira requests | Reacciona al backlog | Evita stalls de asignación parcial |

## Constantes del simulador
type: defaults
from: phases/17-infrastructure-and-production/03-gpu-autoscaling-kubernetes/code/main.py, phases/17-infrastructure-and-production/11-multi-region-kv-locality/code/main.py

| Ajuste | Valor por defecto | Nota |
|---|---|---|
| `NODE_PROVISION_SEC` | 50 | Karpenter ~45-60s |
| `CLUSTER_AUTOSCALER_SEC` | 110 | Comparación más lenta |
| `MODEL_LOAD_SEC` | 45 | Pesos 70B más init del engine |
| `HPA_TICK_SEC` | 15 | Intervalo del control loop |
| `TARGET_GPU_UTIL` | 70 | Objetivo de duty cycle |
| `MAX_REPLICAS` | 16 | Techo de replicas |
| `CACHE_HIT_MS` | 80 | TTFT con prefijo residente |
| `CACHE_MISS_MS` | 800 | TTFT con prefill en frío |

## Routing cache-aware
type: flow
from: phases/17-infrastructure-and-production/11-multi-region-kv-locality

1. **Router**: hashea el prefijo, por ejemplo los primeros 512 tokens.
2. **Replicas**: publican eventos de KV-cache conforme asignan y evictan bloques.
3. **vLLM Router**: indexa `kv.cache.block_added` de prefijo hash a replica.
4. **Router**: envía la request al replica con el match.
5. **Router**: sin match, elige el de menor queue depth.
6. **Router global**: agrega el RTT al costo del hit. Se queda local cuando el costo pasa `CACHE_MISS_MS`.
7. **Residencia**: particiona los routers por frontera de residencia antes del cache.

## Solución de problemas
type: troubleshooting
from: phases/17-infrastructure-and-production/03-gpu-autoscaling-kubernetes, phases/17-infrastructure-and-production/11-multi-region-kv-locality, phases/17-infrastructure-and-production/10-cold-start-mitigation

| Síntoma | Causa | Arreglo |
|---|---|---|
| El HPA nunca escala al 100% | El duty cycle esconde 10 o 100 requests | Escala por queue depth o KV utilization |
| Un HPA de memoria nunca escala abajo | vLLM pre-asigna la cache KV | Quita la memoria como señal |
| 7 de 8 pods esperan y queman dinero | Sin gang scheduling | KAI Scheduler, todo o nada |
| Inferencia en marcha es evictada | `WhenEmptyOrUnderutilized` | `WhenEmpty` más `consolidateAfter: 1h` |
| La request hace timeout a las 2 a.m. | El provisioning del nodo tomó 3 minutos | Karpenter más un pool caliente |
| El cache hit rate cae a 8% | Load balancer round-robin | Router cache-aware |
| El replica se niega a arrancar en DR | Config de tokenizer o quantization no sincronizada | Respalda el manifest DR de tres archivos |
| Un HPA para prefill y decode | Dos clases de pod, dos triggers | HPA por rol en `Services` separados |

## Proyecto de storyboard de eventos
type: annotated-code
lang: bash
span: 2
from: projects/kubernetes-event-storyboard/README.md, projects/kubernetes-event-storyboard/stages/01-parse-snapshots/docs/en.md

```bash
python3 scripts/project_test.py kubernetes-event-storyboard --init /tmp/kubernetes-event-storyboard-work
python3 scripts/project_test.py kubernetes-event-storyboard --stage 1 --path /tmp/kubernetes-event-storyboard-work --strict
python3 scripts/project_test.py kubernetes-event-storyboard --all --solution --strict
cd projects/kubernetes-event-storyboard/solution
go run . --input fixtures/rollout.json --out /tmp/context-pack.json  # Go pack
node --experimental-strip-types cli.ts /tmp/context-pack.json /tmp/timeline.html  # HTML
kubectl get events -A -o json  # export your own snapshot
```

## Etapas del storyboard
type: flow
from: projects/kubernetes-event-storyboard/solution/main.go, projects/kubernetes-event-storyboard/solution/main.ts, projects/kubernetes-event-storyboard/stages

1. **Parse**: `Parse([]byte)(Bundle,error)` verifica `observedAt` y ambos arrays de items.
2. **Group**: `Group(Bundle)([]Row,error)` conserva el máximo conteo por event UID, luego suma.
3. **Connect**: camina ownerReferences hasta `deployment.kubernetes.io/revision`.
4. **Export**: `Export(Bundle)(Pack,error)` escribe `schemaVersion` 1 con redacciones.
5. **parsePack**: `parsePack(text)` verifica versión, conteos y orden temporal.
6. **timeline**: `timeline(pack)` devuelve HTML escapado con un filtro de Warning.

## Errores del storyboard
type: command-table
from: projects/kubernetes-event-storyboard/solution/main.go, projects/kubernetes-event-storyboard/solution/main.ts

| Comando | Qué hace |
|---|---|
| `bundle exceeds one MiB` | El input pasa 1<<20 bytes |
| `trailing JSON` | Datos extra tras el bundle |
| `observedAt must be RFC3339` | Timestamp de captura inválido |
| `invalid occurrence range or count` | Último antes que primero, o conteo bajo 1 |
| `event UID changed identity` | UID reusado para otro objeto o reason |
| `invalid or duplicate workload UID` | Workload UID vacío o repetido |
| `invalid context pack` | TypeScript rechaza el pack de Go |

## Preguntas y respuestas
type: qa
from: phases/17-infrastructure-and-production/03-gpu-autoscaling-kubernetes, phases/17-infrastructure-and-production/11-multi-region-kv-locality, projects/kubernetes-event-storyboard/stages

- **¿Karpenter o Cluster Autoscaler?** Karpenter es ~45-60s. Cluster Autoscaler es ~90-120s para nodos GPU.
- **¿Qué señal para pods de prefill?** Queue depth. Los pods de decode escalan con la presión de la cache KV.
- **¿Rutear entre regiones?** Rara vez. El round trip de 440 ms se come el ahorro de 800 a 80 ms.
- **¿Cuánto cuesta el round-robin?** Cache hit es ~80 ms, miss es ~800 ms. Brecha de 10x.
- **¿Dos snapshots con conteos 2 y 4?** Una serie. El conteo es 4, no 6.
- **¿Dos revisiones encontradas?** La revisión queda unknown. Nunca adivines por nombres.

## Consejos
type: tips
from: phases/17-infrastructure-and-production/11-multi-region-kv-locality, phases/17-infrastructure-and-production/03-gpu-autoscaling-kubernetes, phases/17-infrastructure-and-production/10-cold-start-mitigation

- Respalda `tokenizer.json` o `tokenizer.model` con los pesos.
- Respalda `quantize_config.json` y `vllm_config.yaml`.
- Corre un drill de DR trimestralmente.
- Corre KAI como scheduler secundario. Annota workloads para usarlo.
- Mantén un workload de tensor-parallel en un solo dominio NVLink.
- Da `min_workers=1-2` solo a rutas vivas de chat y voz.