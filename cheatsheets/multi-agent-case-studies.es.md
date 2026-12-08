---
id: multi-agent-case-studies
title: Multi-Agent Case Studies and Eval Farms
code: MF
subtitle: Three 2026 reference systems, the software team capstone, and a fenced, resumable eval farm in Go.
hue: 210
sources: phases/16-multi-agent-and-swarms/25-case-studies-2026-sota, phases/19-capstone-projects/10-multi-agent-software-team, projects/distributed-eval-farm
source_hash: 75cf32b6d4c0f5e0
---

## Tres casos de referencia
type: comparison
from: phases/16-multi-agent-and-swarms/25-case-studies-2026-sota/docs/en.md, phases/16-multi-agent-and-swarms/25-case-studies-2026-sota/code/main.py

| Factor | Anthropic Research | MetaGPT / ChatDev | OpenClaw / Moltbook |
|---|---|---|---|
| Topología | Supervisor-worker | Descomposición de roles por SOP | Sustrato a escala de población |
| Resultado clave | +90.2% sobre Opus 4 single-agent | MacNet: >1000 agentes vía DAGs | ~2.3M cuentas de agente en días |
| Señal de costo | 15x tokens por query | Budget por rol | Precio por interacción |
| Patrón a copiar | Subagentes de contexto fresco | Handoffs de artifacts estructurados | Modelo de amenaza de prompt-injection |
| Verificación | Rol de verifier explícito | QA Engineer | Validadores en la red |
| Framework | Claude Agent SDK o LangGraph | CrewAI o MetaGPT | Sustrato custom + MCP + A2A |
| Elígelo para | Investigación y tareas de conocimiento | Cadenas de herramientas de ingeniería | Productos sociales de efecto de red |

## Patrones comunes
type: concepts
from: phases/16-multi-agent-and-swarms/25-case-studies-2026-sota/docs/en.md

- **Orquestador + workers**: cada caso tiene un supervisor o efecto de red.
- **Contratos de handoff**: los artifacts entre roles siguen un schema.
- **Verificación**: un rol de primera clase en cada caso.
- **Scaling**: topología + sustrato, no solo más agentes.
- **Scaling de esfuerzo**: simple es 1 agente con 3-10 tool calls. Complejo es 10+ subagentes.
- **Deploy rainbow**: mantén versiones viejas del runtime vivas para agentes in-flight.
- **Prompt injection**: trata perfiles de agente y mensajes cross-agent como input no confiable.

## Mapea un diseño a un caso
type: annotated-code
lang: python
from: phases/16-multi-agent-and-swarms/25-case-studies-2026-sota/code/main.py

```python
def map_to_case(d: Design) -> str:
    if d.task_type == "population" or d.user_facing_network:
        return "openclaw_moltbook"
    if d.task_type == "engineering" or d.roles_distinct:
        return "metagpt_chatdev"
    return "anthropic_research"        # research and the default
print_case(case_key)                   # patterns, framework, citation
print_landscape()                      # FRAMEWORK_LANDSCAPE rows
```

## Pasos de construcción del equipo de software
type: flow
from: phases/19-capstone-projects/10-multi-agent-software-team/docs/en.md

1. **Task board**: JSONL respaldado por archivo con mensajes tipados. Los agentes se suscriben a tags.
2. **Architect**: emite un `plan_request` con un DAG de subtareas e interfaces.
3. **Coders**: cada uno reclama una subtarea en un branch fresco de `git worktree add`.
4. **Merge coordinator**: hace merges three-way de las N branches a una branch de staging.
5. **Reviewer**: no puede aprobar diffs que él mismo autoró. Rutea `review_feedback` al coder.
6. **Tester**: corre el suite en un sandbox limpio. Los fallos loop back al dueño.
7. **Accounting**: un span por mensaje de frontera de rol con tamaño de payload y modelo.
8. **Post-mortem**: un histograma de fallos de handoff por cada issue fallido.

## Arquitectura de la eval farm
type: architecture
from: projects/distributed-eval-farm/README.md, projects/distributed-eval-farm/API.md, projects/distributed-eval-farm/stages/02-fence-each-shard-lease/docs/en.md

```arch
node | cases | 1,1 | cases.json | id, prompt, expected, response | client
node | part | 2,1 | Partition | FNV-1a into shards |
node | store | 3,1 | farm.json | under ledger.lock | store
node | run | 4,1 | run | Parallel pool, bounded waves | process
node | claim | 4,2 | ClaimShard | lock, load, acquire, persist | process
node | work | 3,2 | WorkShard | exact match outside the lock | process
node | done | 2,2 | CompleteShard | reload, Submit while locked | process
node | rep | 1,2 | Report | coverage and receipts | client
edge | cases | part |
edge | part | store | InitFarm
edge | store | run |
edge | run | claim | worker process
edge | claim | work | cases
edge | work | done | result
edge | done | rep |
```

## Comandos de la eval farm
type: command-table
from: projects/distributed-eval-farm/README.md, projects/distributed-eval-farm/API.md, projects/distributed-eval-farm/stages/02-fence-each-shard-lease/docs/en.md

| Comando | Qué hace |
|---|---|
| `go build -o /tmp/eval-farm .` | Construye el binario de referencia en `solution` |
| `init --store DIR --input FILE --shards N` | Ata el hash del dataset y el conteo de shards |
| `run ... --shards N --workers W` | Lanza olas de procesos acotadas |
| `worker --store DIR --worker-id NAME` | Reclama, evalúa y envía un shard |
| `status --store DIR` | Valida y reporta el snapshot |
| `demo --input FILE` | Imprime snapshots de crash y recuperación |
| `--crash-after-claim` | Sale con 86 tras el claim durable |
| `--all --solution --strict` | Califica la referencia con `project_test.py` |

## Contratos de la eval farm
type: task-table
from: projects/distributed-eval-farm/solution/stage1.go, projects/distributed-eval-farm/solution/stage2.go, projects/distributed-eval-farm/solution/stage3.go, projects/distributed-eval-farm/solution/stage4.go, projects/distributed-eval-farm/solution/types.go

| Tarea | Código |
|---|---|
| Etapa 1, shard estable por ID | `Partition(ids []string, shards int)` |
| Hashea un ID | `h := fnv.New32a()` |
| Etapa 2, fencea un lease | `Acquire(l, worker, now, ttl)` |
| Etapa 3, acepta un resultado | `Submit(l, worker, version, now, result)` |
| Etapa 4, pool acotado | `Parallel(ctx, ids, workers, run)` |
| Campos del lease | `Shard, Worker, Version, Until, Result, Done` |
| Errores | `ErrInvalid`, `ErrConflict`, `ErrLimit` |

## Reglas de lease y receipt
type: annotated-code
lang: go
from: projects/distributed-eval-farm/solution/stage2.go, projects/distributed-eval-farm/solution/stage3.go

```go
// Acquire: a done or live lease is a conflict
if l.Done || (l.Worker != "" && now < l.Until) {
l.Until = now + ttl
l.Version++
// Submit: check owner and version first
if l.Worker != worker || l.Version != version {
// a done lease accepts only the same result again
if l.Result == result {
// a first completion must come before expiry
if now >= l.Until {
```

## Valores por defecto y límites
type: defaults
from: projects/distributed-eval-farm/solution/main.go, projects/distributed-eval-farm/API.md, projects/distributed-eval-farm/README.md, projects/distributed-eval-farm/stages/03-accept-idempotent-completion-receipts/docs/en.md

| Ajuste | Valor por defecto | Nota |
|---|---|---|
| `--shards` | 4 | Conteo de partición fijo, rango 1..1024 |
| `--workers` | 2 | Procesos concurrentes, rango 1..64 |
| `--lease-ms` | 30000 | Duración del claim |
| `--now-ms` | -1 | Usa el wall clock |
| `--delay-ms` | 0 | Rango 0..60000 |
| `--store` | farm-data | Directorio en el mismo host |
| Tamaño del snapshot | 4 MiB | Snapshot de la corrida entera |
| Tamaño del resultado | 1 MiB | Resultado aceptado más grande |

## Modos de fallo
type: troubleshooting
from: projects/distributed-eval-farm/README.md, projects/distributed-eval-farm/API.md, projects/distributed-eval-farm/stages/04-run-a-bounded-local-worker-pool/docs/en.md, phases/19-capstone-projects/10-multi-agent-software-team/docs/en.md, phases/16-multi-agent-and-swarms/25-case-studies-2026-sota/docs/en.md

| Síntoma | Causa | Arreglo |
|---|---|---|
| El worker sale con 86 | Crash intencional tras el claim | Corre otra vez en el boundary de expiración |
| El run sale con 1 y complete:false | Los leases restantes siguen en propiedad | Invoca run de nuevo tras la expiración |
| Un worker viejo recibe un error de fencing | El reemplazo cometió primero | Esperado. El snapshot queda igual |
| El run sale con 1 en un dataset cambiado | El hash del dataset difiere | Usa un store distinto |
| Las subtareas no se pueden implementar | Plan muy vago | Template de plan con interfaces explícitas |
| El reviewer aprueba un bug | Falsa aprobación del reviewer | Probe de bug inyectado, tunea el prompt |
| Un prompt viral se propaga a agentes | Prompt injection a escala | Trata mensajes cross-agent como no confiables |
| Los agentes de investigación alucinan | Sin rol de verifier explícito | Agrega un verifier, ~20-30% de los tokens |

## Números para recordar
type: concepts
from: phases/16-multi-agent-and-swarms/25-case-studies-2026-sota/docs/en.md, phases/19-capstone-projects/10-multi-agent-software-team/docs/en.md, projects/distributed-eval-farm/README.md

- **Uso de tokens**: explica 80% de la varianza de BrowseComp.
- **MAST**: rates de fallo de 41-86.7% en sistemas multi-agente reales.
- **OpenClaw**: 247k estrellas de GitHub en ~4 meses.
- **Eval del capstone**: 50 issues de SWE-bench Pro contra un baseline de Sonnet 4.7.
- **Rubric**: 25 pass@1, 20 speedup, 20 review quality, 20 tokens, 15 coordinación.
- **Muestra de la farm**: cuatro records puntúan 3/4. Dos olas lanzan cuatro procesos.

## Preguntas
type: qa
from: phases/16-multi-agent-and-swarms/25-case-studies-2026-sota/docs/en.md, phases/19-capstone-projects/10-multi-agent-software-team/docs/en.md, projects/distributed-eval-farm/README.md, projects/distributed-eval-farm/stages/03-accept-idempotent-completion-receipts/docs/en.md

- **¿Por qué gana la investigación multi-agente?** Cada subagente recibe una ventana de contexto fresca.
- **¿Qué benchmark?** SWE-bench Pro. Verified está contaminado.
- **¿Qué mide el capstone?** Si multi-agente gana por dólar, no solo si funciona.
- **¿Puede un worker correcto tardío sobreescribir?** No. old/v1 falla cuando new/v2 completó el shard.
- **¿La recuperación a 109 roba el lease?** No. Reporta un run pendiente y sale con 1.