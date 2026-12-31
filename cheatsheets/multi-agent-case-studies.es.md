---
id: multi-agent-case-studies
title: Multi-Agent Case Studies and Eval Farms
code: MF
subtitle: Tres sistemas de 2026, el proyecto final de un equipo de desarrollo y evaluaciones distribuidas con reanudación en Go.
hue: 210
sources: phases/16-multi-agent-and-swarms/25-case-studies-2026-sota, phases/19-capstone-projects/10-multi-agent-software-team, projects/distributed-eval-farm
source_hash: 75cf32b6d4c0f5e0
---

## Tres casos de referencia
type: comparison
from: phases/16-multi-agent-and-swarms/25-case-studies-2026-sota/docs/en.md, phases/16-multi-agent-and-swarms/25-case-studies-2026-sota/code/main.py

| Factor | Anthropic Research | MetaGPT / ChatDev | OpenClaw / Moltbook |
|---|---|---|---|
| Topología | Supervisor y trabajadores | Descomposición de roles por SOP | Sustrato a escala de población |
| Resultado clave | +90.2% sobre Opus 4 de un solo agente | MacNet: >1000 agentes vía DAGs | ~2.3M cuentas de agente en días |
| Señal de costo | 15x tokens por consulta | Presupuesto por rol | Precio por interacción |
| Patrón a copiar | Subagentes de contexto fresco | Handoffs de artefactos estructurados | Modelo de amenaza de inyección de prompts |
| Verificación | Rol de verificador explícito | QA Engineer | Validadores en la red |
| Framework | Claude Agent SDK o LangGraph | CrewAI o MetaGPT | Sustrato a medida + MCP + A2A |
| Elígelo para | Investigación y tareas de conocimiento | Cadenas de herramientas de ingeniería | Productos sociales de efecto de red |

## Patrones comunes
type: concepts
from: phases/16-multi-agent-and-swarms/25-case-studies-2026-sota/docs/en.md

- **Orquestador y trabajadores**: cada caso tiene un supervisor o efecto de red.
- **Contratos de traspaso**: los artefactos entre roles siguen un esquema.
- **Verificación**: un rol de primera clase en cada caso.
- **Escalado**: topología + sustrato, no solo más agentes.
- **Escalado de esfuerzo**: simple es 1 agente con 3-10 llamadas de herramienta. Complejo es 10+ subagentes.
- **Despliegue arcoíris**: mantén versiones viejas del entorno de ejecución vivas para agentes en vuelo.
- **Inyección de prompts**: trata perfiles de agente y mensajes entre agentes como entrada no confiable.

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
    return "anthropic_research"        # investigación y el valor por defecto
print_case(case_key)                   # patrones, framework, cita
print_landscape()                      # filas de FRAMEWORK_LANDSCAPE
```

## Pasos de construcción del equipo de software
type: flow
from: phases/19-capstone-projects/10-multi-agent-software-team/docs/en.md

1. **Tablero de tareas**: JSONL respaldado por archivo con mensajes tipados. Los agentes se suscriben a etiquetas.
2. **Architect**: emite un `plan_request` con un DAG de subtareas e interfaces.
3. **Coders**: cada uno reclama una subtarea en una rama fresca de `git worktree add`.
4. **Coordinador de fusión**: hace fusiones a tres vías de las N ramas a una rama de staging.
5. **Revisor**: no puede aprobar diffs que él mismo escribió. Enruta `review_feedback` al coder.
6. **Tester**: corre la suite en un sandbox limpio. Los fallos vuelven al dueño.
7. **Contabilidad**: un span por mensaje de frontera de rol con tamaño de carga útil y modelo.
8. **Post-mortem**: un histograma de fallos de traspaso por cada issue fallido.

## Arquitectura de la granja de evaluaciones
type: architecture
from: projects/distributed-eval-farm/README.md, projects/distributed-eval-farm/API.md, projects/distributed-eval-farm/stages/02-fence-each-shard-lease/docs/en.md

```arch
node | cases | 1,1 | cases.json | id, prompt, expected, response | client
node | part | 2,1 | Partición | FNV-1a en fragmentos |
node | store | 3,1 | farm.json | bajo ledger.lock | store
node | run | 4,1 | run | pool paralelo, tandas acotadas | process
node | claim | 4,2 | ClaimShard | bloqueo, carga, adquisición, persistencia | process
node | work | 3,2 | WorkShard | coincidencia exacta fuera del bloqueo | process
node | done | 2,2 | CompleteShard | recarga, envío con bloqueo | process
node | rep | 1,2 | Informe | cobertura y recibos | client
edge | cases | part |
edge | part | store | InitFarm
edge | store | run |
edge | run | claim | proceso trabajador
edge | claim | work | cases
edge | work | done | resultado
edge | done | rep |
```

## Comandos de la granja de evaluaciones
type: command-table
from: projects/distributed-eval-farm/README.md, projects/distributed-eval-farm/API.md, projects/distributed-eval-farm/stages/02-fence-each-shard-lease/docs/en.md

| Comando | Qué hace |
|---|---|
| `go build -o /tmp/eval-farm .` | Construye el binario de referencia en `solution` |
| `init --store DIR --input FILE --shards N` | Ata el hash del conjunto de datos y el conteo de fragmentos |
| `run ... --shards N --workers W` | Lanza tandas de procesos acotadas |
| `worker --store DIR --worker-id NAME` | Reclama, evalúa y envía un fragmento |
| `status --store DIR` | Valida y reporta la instantánea |
| `demo --input FILE` | Imprime instantáneas de caída y recuperación |
| `--crash-after-claim` | Sale con 86 tras el reclamo duradero |
| `--all --solution --strict` | Califica la referencia con `project_test.py` |

## Contratos de la granja de evaluaciones
type: task-table
from: projects/distributed-eval-farm/solution/stage1.go, projects/distributed-eval-farm/solution/stage2.go, projects/distributed-eval-farm/solution/stage3.go, projects/distributed-eval-farm/solution/stage4.go, projects/distributed-eval-farm/solution/types.go

| Tarea | Código |
|---|---|
| Etapa 1, fragmento estable por ID | `Partition(ids []string, shards int)` |
| Hashea un ID | `h := fnv.New32a()` |
| Etapa 2, cerca un lease | `Acquire(l, worker, now, ttl)` |
| Etapa 3, acepta un resultado | `Submit(l, worker, version, now, result)` |
| Etapa 4, pool acotado | `Parallel(ctx, ids, workers, run)` |
| Campos del lease | `Shard, Worker, Version, Until, Result, Done` |
| Errores | `ErrInvalid`, `ErrConflict`, `ErrLimit` |

## Reglas de lease y recibo
type: annotated-code
lang: go
from: projects/distributed-eval-farm/solution/stage2.go, projects/distributed-eval-farm/solution/stage3.go

```go
// Acquire: un lease terminado o vigente es un conflicto
if l.Done || (l.Worker != "" && now < l.Until) {
l.Until = now + ttl
l.Version++
// Submit: verifica dueño y versión primero
if l.Worker != worker || l.Version != version {
// un lease terminado acepta solo el mismo resultado otra vez
if l.Result == result {
// una primera finalización debe llegar antes del vencimiento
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
| `--now-ms` | -1 | Usa el reloj de pared |
| `--delay-ms` | 0 | Rango 0..60000 |
| `--store` | farm-data | Directorio en el mismo host |
| Tamaño del snapshot | 4 MiB | Snapshot de la corrida entera |
| Tamaño del resultado | 1 MiB | Resultado aceptado más grande |

## Modos de fallo
type: troubleshooting
from: projects/distributed-eval-farm/README.md, projects/distributed-eval-farm/API.md, projects/distributed-eval-farm/stages/04-run-a-bounded-local-worker-pool/docs/en.md, phases/19-capstone-projects/10-multi-agent-software-team/docs/en.md, phases/16-multi-agent-and-swarms/25-case-studies-2026-sota/docs/en.md

| Síntoma | Causa | Arreglo |
|---|---|---|
| El trabajador sale con 86 | Caída intencional tras el reclamo | Corre otra vez en el límite de expiración |
| El run sale con 1 y complete:false | Los leases restantes siguen en propiedad | Invoca run de nuevo tras la expiración |
| Un trabajador viejo recibe un error de cerca | El reemplazo cometió primero | Esperado. La instantánea queda igual |
| El run sale con 1 en un conjunto de datos cambiado | El hash del conjunto difiere | Usa un almacén distinto |
| Las subtareas no se pueden implementar | Plan muy vago | Plantilla de plan con interfaces explícitas |
| El revisor aprueba un bug | Falsa aprobación del revisor | Sonda de bug inyectado, ajusta el prompt |
| Un prompt viral se propaga a agentes | Inyección de prompts a escala | Trata mensajes entre agentes como no confiables |
| Los agentes de investigación alucinan | Sin rol de verificador explícito | Agrega un verificador, ~20-30% de los tokens |

## Números para recordar
type: concepts
from: phases/16-multi-agent-and-swarms/25-case-studies-2026-sota/docs/en.md, phases/19-capstone-projects/10-multi-agent-software-team/docs/en.md, projects/distributed-eval-farm/README.md

- **Uso de tokens**: explica 80% de la varianza de BrowseComp.
- **MAST**: fallos del 41-86.7% en multi-agente.
- **OpenClaw**: 247k estrellas de GitHub en ~4 meses.
- **Evaluación del capstone**: 50 issues de SWE-bench Pro contra Sonnet 4.7.
- **Rúbrica**: 25 pass@1, 20 speedup, 20 calidad de revisión, 20 tokens, 15 coordinación.
- **Muestra de la granja**: cuatro registros puntúan 3/4; dos tandas lanzan 4 procesos.

## Preguntas
type: qa
from: phases/16-multi-agent-and-swarms/25-case-studies-2026-sota/docs/en.md, phases/19-capstone-projects/10-multi-agent-software-team/docs/en.md, projects/distributed-eval-farm/README.md, projects/distributed-eval-farm/stages/03-accept-idempotent-completion-receipts/docs/en.md

- **¿Por qué gana la investigación multi-agente?** Cada subagente recibe una ventana de contexto fresca.
- **¿Qué benchmark?** SWE-bench Pro. Verified está contaminado.
- **¿Qué mide el capstone?** Si multi-agente gana por dólar, no solo si funciona.
- **¿Puede un trabajador correcto tardío sobreescribir?** No. old/v1 falla cuando new/v2 completó el fragmento.
- **¿La recuperación a 109 roba el lease?** No. Reporta un run pendiente y sale con 1.