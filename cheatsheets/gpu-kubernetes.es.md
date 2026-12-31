---
id: gpu-kubernetes
title: GPU Autoscaling on Kubernetes
code: GP
subtitle: Nodos con Karpenter, grupos con KAI Scheduler, réplicas según la cola, rutas según la caché y secuencias de eventos.
hue: 212
sources: phases/17-infrastructure-and-production/03-gpu-autoscaling-kubernetes, phases/17-infrastructure-and-production/10-cold-start-mitigation, phases/17-infrastructure-and-production/11-multi-region-kv-locality, projects/kubernetes-event-storyboard
source_hash: 70134a16f41f0991
---

## Tareas
type: task-table
from: phases/17-infrastructure-and-production/03-gpu-autoscaling-kubernetes, phases/17-infrastructure-and-production/10-cold-start-mitigation, phases/17-infrastructure-and-production/11-multi-region-kv-locality

| Tarea | Código |
|---|---|
| Evita la expulsión de tareas de GPU | `consolidationPolicy: WhenEmpty` |
| Consolida nodos vacíos tras una hora | `consolidateAfter: 1h` |
| Evita el valor por defecto de expulsión | no `WhenEmptyOrUnderutilized` |
| No escales por ciclo de trabajo | no `DCGM_FI_DEV_GPU_UTIL` |
| Mantén una réplica lista | `min_workers=1` |
| Arranca nodos con los pesos en NVMe | id de snapshot en `EC2NodeClass` |
| Enruta por prefijo en caché | `kv.cache.block_added` |
| Compara los tres escaladores | `simulate(strategy, reqs)` |

## Disrupción segura para pools GPU
type: annotated-code
lang: yaml
from: phases/17-infrastructure-and-production/03-gpu-autoscaling-kubernetes/docs/en.md

```yaml
# Karpenter NodePool, GPU pool
disruption:
  consolidationPolicy: WhenEmpty  # no desalojes un trabajo en curso
  consolidateAfter: 1h  # consolida nodos vacíos tras una hora
```

## Tres capas de autoescalado
type: architecture
from: phases/17-infrastructure-and-production/03-gpu-autoscaling-kubernetes

```arch
node | pend | 1,1 | Pods pendientes | necesitan 8 H100 | client
node | karp | 2,1 | Karpenter | NodePool, ~45-60s | process
node | node | 3,1 | Nodo GPU | dominio NVLink | gpu
node | kai | 2,2 | KAI Scheduler | gang, topología, colas | process
node | app | 1,3 | Dynamo Planner / llm-d WVA | réplicas | process
node | sig | 2,3 | Señales | profundidad de cola, uso de KV | queue
node | vllm | 3,3 | Réplicas vLLM | atienden requests | model
edge | pend | karp | aprovisiona
edge | karp | node | agrega nodo
edge | pend | kai | todo o nada
edge | kai | node | coloca
edge | sig | app | consume
edge | app | vllm | escala
edge | vllm | sig | publica
```

## Estrategias de escalado en main.py
type: comparison
span: 2
from: phases/17-infrastructure-and-production/03-gpu-autoscaling-kubernetes/code/main.py, phases/17-infrastructure-and-production/03-gpu-autoscaling-kubernetes/docs/en.md

| Factor | DUTY_CYCLE | QUEUE_DEPTH | KAI_GANG |
|---|---|---|---|
| Señal | `DCGM_FI_DEV_GPU_UTIL` | `len(queue)` | `len(queue)` |
| Escala arriba cuando | `util > TARGET_GPU_UTIL` | `qd > 5` | `qd > 3` |
| Paso hacia arriba | `replicas_target += 1` | `max(1, qd // 5)` | `max(2, qd // 3)` |
| Escala abajo cuando | `util < 20` | `qd == 0` | `qd == 0` |
| Resultado | Descarta solicitudes | Reacciona a la cola | Evita bloqueos por asignación parcial |

## Constantes del simulador
type: defaults
from: phases/17-infrastructure-and-production/03-gpu-autoscaling-kubernetes/code/main.py, phases/17-infrastructure-and-production/11-multi-region-kv-locality/code/main.py

| Ajuste | Valor por defecto | Nota |
|---|---|---|
| `NODE_PROVISION_SEC` | 50 | Karpenter ~45-60s |
| `CLUSTER_AUTOSCALER_SEC` | 110 | Comparación más lenta |
| `MODEL_LOAD_SEC` | 45 | Pesos 70B más init del motor |
| `HPA_TICK_SEC` | 15 | Intervalo del bucle de control |
| `TARGET_GPU_UTIL` | 70 | Objetivo de ciclo de trabajo |
| `MAX_REPLICAS` | 16 | Techo de réplicas |
| `CACHE_HIT_MS` | 80 | TTFT con prefijo residente |
| `CACHE_MISS_MS` | 800 | TTFT con prefill en frío |

## Enrutamiento consciente de caché
type: flow
from: phases/17-infrastructure-and-production/11-multi-region-kv-locality

1. **Enrutador**: calcula el hash del prefijo, por ejemplo, los primeros 512 tokens.
2. **Réplicas**: publican eventos de caché KV conforme asignan y expulsan bloques.
3. **vLLM Router**: indexa `kv.cache.block_added` de hash de prefijo a réplica.
4. **Enrutador**: envía la solicitud a la réplica con el prefijo coincidente.
5. **Router**: sin match, elige el de menor profundidad de cola.
6. **Router global**: agrega el RTT al costo del acierto. Se queda local cuando el costo pasa `CACHE_MISS_MS`.
7. **Residencia**: particiona los routers por frontera de residencia antes de la caché.

## Solución de problemas
type: troubleshooting
from: phases/17-infrastructure-and-production/03-gpu-autoscaling-kubernetes, phases/17-infrastructure-and-production/11-multi-region-kv-locality, phases/17-infrastructure-and-production/10-cold-start-mitigation

| Síntoma | Causa | Arreglo |
|---|---|---|
| El HPA no escala al 100% | La utilización no distingue 10 de 100 solicitudes | Usa la longitud de cola o el uso de KV |
| Un HPA de memoria nunca escala abajo | vLLM pre-asigna la caché KV | Quita la memoria como señal |
| 7 de 8 pods esperan y generan costos | Falta planificación conjunta | Usa KAI Scheduler con asignación de todo o nada |
| Inferencia en marcha es expulsada | `WhenEmptyOrUnderutilized` | `WhenEmpty` más `consolidateAfter: 1h` |
| La solicitud caduca a las 2 a. m. | Crear el nodo tardó 3 minutos | Reserva nodos listos con Karpenter |
| Los aciertos de caché caen al 8% | Reparto por turnos | Enruta según el contenido de la caché |
| La réplica se niega a arrancar en DR | Config del tokenizador o quantization no sincronizada | Respalda el manifest DR de tres archivos |
| Un HPA para prefill y decode | Dos clases de pod, dos disparadores | HPA por rol en `Services` separados |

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
go run . --input fixtures/rollout.json --out /tmp/context-pack.json  # paquete de Go
node --experimental-strip-types cli.ts /tmp/context-pack.json /tmp/timeline.html  # HTML
kubectl get events -A -o json  # exporta tu propia instantánea
```

## Etapas del guion gráfico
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
| `bundle exceeds one MiB` | La entrada supera 1<<20 bytes |
| `trailing JSON` | Hay datos adicionales tras el paquete |
| `observedAt must be RFC3339` | Timestamp de captura inválido |
| `invalid occurrence range or count` | Último antes que primero, o conteo bajo 1 |
| `event UID changed identity` | UID reusado para otro objeto o reason |
| `invalid or duplicate workload UID` | Workload UID vacío o repetido |
| `invalid context pack` | TypeScript rechaza el pack de Go |

## Preguntas y respuestas
type: qa
from: phases/17-infrastructure-and-production/03-gpu-autoscaling-kubernetes, phases/17-infrastructure-and-production/11-multi-region-kv-locality, projects/kubernetes-event-storyboard/stages

- **¿Karpenter o Cluster Autoscaler?** Karpenter es ~45-60s. Cluster Autoscaler es ~90-120s para nodos GPU.
- **¿Qué señal para pods de prefill?** Profundidad de cola. Los pods de decode escalan con la presión de la caché KV.
- **¿Enrutar entre regiones?** Rara vez. El round trip de 440 ms se come el ahorro de 800 a 80 ms.
- **¿Cuánto cuesta el round-robin?** Un acierto de caché es ~80 ms, un fallo es ~800 ms. Brecha de 10x.
- **¿Dos snapshots con conteos 2 y 4?** Una serie. El conteo es 4, no 6.
- **¿Dos revisiones encontradas?** La revisión queda unknown. Nunca adivines por nombres.

## Consejos
type: tips
from: phases/17-infrastructure-and-production/11-multi-region-kv-locality, phases/17-infrastructure-and-production/03-gpu-autoscaling-kubernetes, phases/17-infrastructure-and-production/10-cold-start-mitigation

- Respalda `tokenizer.json` o `tokenizer.model` con los pesos.
- Respalda `quantize_config.json` y `vllm_config.yaml`.
- Simula una recuperación ante desastres cada trimestre.
- Usa KAI como planificador secundario y anota las cargas que lo necesiten.
- Mantén un workload de tensor-parallel en un solo dominio NVLink.
- Da `min_workers=1-2` solo a rutas activas de chat y voz.