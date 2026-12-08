---
id: agent-planning
title: Agent Planning: Workflows, HTN, Plan-Execute
code: AW
subtitle: Pick a workflow, an HTN or evolutionary planner, or a replanning executor. Stdlib Python from the lessons.
hue: 32
sources: phases/14-agent-engineering/11-planning-htn-and-evolutionary, phases/14-agent-engineering/12-anthropic-workflow-patterns, phases/19-capstone-projects/24-plan-execute-control-flow, phases/14-agent-engineering/44-plan-from-evidence
source_hash: 28f779dbd6acbd70
---

## Elige un planner
type: comparison
from: phases/14-agent-engineering/11-planning-htn-and-evolutionary/docs/en.md, phases/14-agent-engineering/12-anthropic-workflow-patterns/docs/en.md

| Factor | Workflow | HTN + ChatHTN | AlphaEvolve | ReAct / ReWOO |
|---|---|---|---|---|
|Quién decide | Los ingenieros | Capa simbólica | El evaluador selecciona | El modelo |
| Garantía | Cantidad de pasos acotada | Solidez demostrable | Mejor plan por fitness | Sin garantías formales |
| Necesita | Pasos que puedas enumerar | Schema de operadores | Fitness verificable por máquina | LLM en el loop |
| Encaja | Predecible, sujeto a compliance | Scheduling, sujeto a política | Optimización de compiladores | Research abierto |
| Rol del LLM | Llamadas sobre caminos de código fijos | Descomposición de fallback | Propone mutaciones | Elige cada paso |

## Cinco patrones de workflow en código
type: task-table
from: phases/14-agent-engineering/12-anthropic-workflow-patterns/code/main.py, phases/14-agent-engineering/12-anthropic-workflow-patterns/docs/en.md
span: 2

| Tarea | Código |
|---|---|
| Prompt chaining: el output N es input N+1 | `prompt_chain(input_text, llm, steps)` |
| Routing: clasificar, y luego despachar | `route(input_text, classifier, handlers)` |
| Parallelization: N corridas, voto mayoritario | `parallel_vote(prompt, llm, n=5)` |
| Orchestrator-workers: elegir especialistas | `orchestrator_workers(task, workers, synth)` |
| Evaluator-optimizer: loop hasta PASS | `evaluator_optimizer(task, proposer, evaluator, max_iter=5)` |
| Etiqueta de ruta desconocida | `handlers.get("default")` da "escalate to human" |
| Corre las cinco demos | `python3 code/main.py` |

## Executor plan-execute
type: flow
from: phases/19-capstone-projects/24-plan-execute-control-flow/docs/en.md, phases/19-capstone-projects/24-plan-execute-control-flow/code/main.py

1. **Planner**: `planner(goal, history, None)` devuelve el primer plan. Evento `plan.commit`.
2. **Executor**: corre `plan[cursor]` a través del dispatcher. Eventos `step.start` y `step.end`.
3. **Executor**: en éxito, agrega al historial y mueve el cursor al siguiente paso.
4. **Executor**: en una excepción, guarda `step.error` y fija `last_error`.
5. **Chequeo de budget**: `replans_used >= self.max_replans` devuelve failed con `replan_budget`.
6. **Planner**: `planner(goal, history, last_error)` da un nuevo plan. Evento `plan.draft`.
7. **Executor**: emite `plan.diff`, commitea el nuevo plan y fija `cursor = 0`.
8. **Executor**: el último paso tiene éxito. Evento `session.complete` con `goal_met`.

## Oleadas del plan de evidencia
type: architecture
from: phases/14-agent-engineering/44-plan-from-evidence/docs/en.md, phases/14-agent-engineering/44-plan-from-evidence/code/main.py

```arch
node | contract | 1,1 | contract | wave 1, review contract | process
node | impl | 2,1 | implementation | wave 2, unittest | process
node | docs | 2,2 | docs | wave 2, check_links.py | process
node | integ | 3,1 | integration | wave 3, acceptance gate | process
edge | contract | impl | depends_on
edge | contract | docs | depends_on
edge | impl | integ |
edge | docs | integ |
```

## Corre un agente de replanning
type: annotated-code
lang: python
from: phases/19-capstone-projects/24-plan-execute-control-flow/code/main.py

```python
agent = PlanExecuteAgent(
    planner=make_deterministic_planner(fail_step_id=2, recovery="route_around"),
    executor=executor,              # (tool_name, args) -> result, raises ToolFailure
    max_steps=12, max_replans=5,    # both budgets are hard
)
res = agent.run("ship the report")
res.status, res.reason              # "completed" and "goal_met"
res.revisions                       # list of PlanDiff
r.to_dict()                         # revision, removed, added, revised
Step(2, "transform", {"mode": "v2"}, "computed via fallback")
```

## Planner HTN con fallback de LLM
type: annotated-code
lang: python
from: phases/14-agent-engineering/11-planning-htn-and-evolutionary/code/main.py

```python
op = Operator("open_editor", ("logged_in",), ("editor_open",))
m = Method("ship_change_m1", "ship_change", ("logged_in",),
           ("open_editor", "write_tests", "run_tests", "open_pr"))
planner = HTNPlanner(operators=operators, methods=methods, llm=llm)
plan = planner.plan("ship_change", {"logged_in"})  # list of operators or None
planner.cached_methods      # LLM decompositions kept for the next call
planner.llm.calls           # 0 new calls on a cache hit
```

## Términos de planificación
type: concepts
from: phases/14-agent-engineering/11-planning-htn-and-evolutionary/docs/en.md, phases/14-agent-engineering/12-anthropic-workflow-patterns/docs/en.md, phases/19-capstone-projects/24-plan-execute-control-flow/docs/en.md

- **Operator**: acción primitiva con precondiciones y efectos.
- **Method**: una manera de dividir una tarea compuesta en subtareas, con precondiciones.
- **ChatHTN**: el planner simbólico consulta al LLM cuando ningún método coincide.
- **Función de fitness**: score determinista y verificable por máquina sobre los outputs.
- **Augmented LLM**: LLM más búsqueda, herramientas y memoria. La unidad atómica.
- **expected_outcome**: condición de éxito del planner. El executor no la impone.
- **Replan**: entrega el error al planner. Esto convierte un script en un agente.

## Valores por defecto
type: defaults
from: phases/19-capstone-projects/24-plan-execute-control-flow/code/main.py, phases/19-capstone-projects/24-plan-execute-control-flow/docs/en.md, phases/14-agent-engineering/11-planning-htn-and-evolutionary/code/main.py, phases/14-agent-engineering/12-anthropic-workflow-patterns/code/main.py

| Ajuste | Valor por defecto | Nota |
|---|---|---|
| `max_steps` | `12` | Todas las ejecuciones de pasos, replans incluidos |
| `max_replans` | `5` | Llamadas al planner después del primer plan |
| `max_depth` | `12` | Límite de recursión HTN, luego None |
| `max_iter` | `5` | Rondas del evaluator-optimizer |
| `n` | `5` | Votantes en `parallel_vote` |
| `generations` | `12` | Demo evolutiva, conserva los 3 mejores de 6 |

## Fallos y arreglos
type: troubleshooting
from: phases/19-capstone-projects/24-plan-execute-control-flow/code/main.py, phases/19-capstone-projects/24-plan-execute-control-flow/docs/en.md, phases/14-agent-engineering/44-plan-from-evidence/code/main.py, phases/14-agent-engineering/11-planning-htn-and-evolutionary/docs/en.md

| Síntoma | Causa | Arreglo |
|---|---|---|
| `failed`, razón `replan_budget` | El planner devuelve el mismo plan roto | Aliméntalo con `last_error` y rodea el fallo |
| `failed`, razón `step_budget` | Los replans agregan pasos más allá de `max_steps` | Planes más cortos o reusa el historial |
| `failed`, razón `no_plan` | El planner devolvió `[]` | Agrega un plan de recuperación para ese error |
| `dependency cycle among:` | Los items se esperan entre sí | Resuelve el desacuerdo que hay detrás |
| `has no repository evidence` | El item tiene `evidence` vacío | Cita un hecho del repositorio |
| `has no proof command` | `proof` vacío | Da un chequeo exacto |
| La solidez HTN colapsa | No hay schemas de precondición/efecto | Valida el output del LLM contra los operadores |
| La evolución no converge | Se le pregunta al LLM si el código es mejor | Usa un evaluador determinista y rápido |

## Comandos
type: command-table
from: phases/14-agent-engineering/44-plan-from-evidence/docs/en.md, phases/19-capstone-projects/24-plan-execute-control-flow/code/main.py, phases/14-agent-engineering/11-planning-htn-and-evolutionary/docs/en.md

| Comando | Qué hace |
|---|---|
| `python3 code/main.py` | Corre la demo de la lección e imprime el trace |
| `python3 -m unittest discover code/tests -v` | Corre los tests del plan de evidencia |
| `outputs/evidence-plan.json` | Escrito por la lección 44, estado ready o blocked |

## Preguntas
type: qa
from: phases/14-agent-engineering/12-anthropic-workflow-patterns/docs/en.md, phases/14-agent-engineering/11-planning-htn-and-evolutionary/docs/en.md, phases/19-capstone-projects/24-plan-execute-control-flow/docs/en.md, phases/14-agent-engineering/44-plan-from-evidence/docs/en.md

- **¿Workflow o agente?** Workflow cuando puedes enumerar los pasos. Agente cuando el siguiente paso depende del último resultado.
- **¿Por qué topar replans y pasos?** Un replan topeado falla más rápido con una razón más clara.
- **¿Por qué ChatHTN es sólido?** El output del LLM entra solo como descomposiciones candidatas. El schema rechaza las inválidas.
- **¿Qué pasos corren juntos?** Los pasos de la misma oleada. Integración espera a ambas ramas.

## Consejos
type: tips
from: phases/14-agent-engineering/11-planning-htn-and-evolutionary/docs/en.md, phases/14-agent-engineering/12-anthropic-workflow-patterns/docs/en.md, phases/19-capstone-projects/24-plan-execute-control-flow/docs/en.md, phases/14-agent-engineering/44-plan-from-evidence/docs/en.md

- Empieza con llamadas directas a la API. Recurre a ReAct o ReWOO antes que a HTN.
- Define el contrato antes que sus implementaciones.
- Dale a cada item de trabajo un id, cambio, evidencia, dependencias y prueba.
- Emite un plan diff en cada revisión. No reescribas el plan en silencio.
- Guarda el plan junto al trabajo, no en checkboxes del chat.