---
id: agent-planning
title: Agent Planning: Workflows, HTN, Plan-Execute
code: AW
subtitle: Elige un flujo, un planificador HTN o evolutivo o un ejecutor que revisa el plan. Biblioteca estándar de Python.
hue: 32
sources: phases/14-agent-engineering/11-planning-htn-and-evolutionary, phases/14-agent-engineering/12-anthropic-workflow-patterns, phases/19-capstone-projects/24-plan-execute-control-flow, phases/14-agent-engineering/44-plan-from-evidence
source_hash: 28f779dbd6acbd70
---

## Elige un planificador
type: comparison
from: phases/14-agent-engineering/11-planning-htn-and-evolutionary/docs/en.md, phases/14-agent-engineering/12-anthropic-workflow-patterns/docs/en.md

| Factor | Flujo de trabajo | HTN + ChatHTN | AlphaEvolve | ReAct / ReWOO |
|---|---|---|---|---|
|Quién decide | Los ingenieros | Capa simbólica | El evaluador selecciona | El modelo |
| Garantía | Pasos limitados | Corrección demostrable | Mejor plan según su aptitud | Sin garantía formal |
| Requiere | Pasos conocidos | Esquema de operadores | Aptitud verificable por código | LLM en el bucle |
| Uso | Tareas predecibles o reguladas | Planificación sujeta a reglas | Optimización de compiladores | Investigación abierta |
| Rol del LLM | Sigue rutas predefinidas | Descompone si faltan métodos | Propone mutaciones | Elige cada paso |

## Cinco flujos de trabajo en código
type: task-table
from: phases/14-agent-engineering/12-anthropic-workflow-patterns/code/main.py, phases/14-agent-engineering/12-anthropic-workflow-patterns/docs/en.md
span: 2

| Tarea | Código |
|---|---|
| Encadena la salida N con la entrada N+1 | `prompt_chain(input_text, llm, steps)` |
| Clasifica y elige una ruta | `route(input_text, classifier, handlers)` |
| N ejecuciones paralelas y voto mayoritario | `parallel_vote(prompt, llm, n=5)` |
| Selecciona agentes especializados | `orchestrator_workers(task, workers, synth)` |
| Evalúa y mejora hasta obtener PASS | `evaluator_optimizer(task, proposer, evaluator, max_iter=5)` |
| Etiqueta de ruta desconocida | `handlers.get("default")` da "escalate to human" |
| Ejecuta los cinco ejemplos | `python3 code/main.py` |

## Ejecución del plan
type: flow
from: phases/19-capstone-projects/24-plan-execute-control-flow/docs/en.md, phases/19-capstone-projects/24-plan-execute-control-flow/code/main.py

1. **Planificador**: `planner(goal, history, None)` devuelve el primer plan. Evento `plan.commit`.
2. **Ejecutor**: envía `plan[cursor]` al despachador. Eventos `step.start` y `step.end`.
3. **Ejecutor**: si el paso tiene éxito, lo añade al historial y avanza el cursor.
4. **Ejecutor**: si hay una excepción, registra `step.error` y actualiza `last_error`.
5. **Límite**: si `replans_used >= self.max_replans`, devuelve failed con `replan_budget`.
6. **Planificador**: `planner(goal, history, last_error)` da un nuevo plan. Evento `plan.draft`.
7. **Ejecutor**: emite `plan.diff`, confirma el nuevo plan y fija `cursor = 0`.
8. **Ejecutor**: el último paso tiene éxito. Evento `session.complete` con `goal_met`.

## Grupos de tareas del plan de evidencias
type: architecture
from: phases/14-agent-engineering/44-plan-from-evidence/docs/en.md, phases/14-agent-engineering/44-plan-from-evidence/code/main.py

```arch
node | contract | 1,1 | contrato | ola 1, contrato de revisión | process
node | impl | 2,1 | implementación | ola 2, unittest | process
node | docs | 2,2 | docs | ola 2, check_links.py | process
node | integ | 3,1 | integración | ola 3, puerta de aceptación | process
edge | contract | impl | depends_on
edge | contract | docs | depends_on
edge | impl | integ |
edge | docs | integ |
```

## Ejecuta un agente que revisa su plan
type: annotated-code
lang: python
from: phases/19-capstone-projects/24-plan-execute-control-flow/code/main.py

```python
agent = PlanExecuteAgent(
    planner=make_deterministic_planner(fail_step_id=2, recovery="route_around"),
    executor=executor,              # (tool_name, args) -> result, puede lanzar ToolFailure
    max_steps=12, max_replans=5,    # ambos límites son estrictos
)
res = agent.run("ship the report")
res.status, res.reason              # "completed" y "goal_met"
res.revisions                       # lista de PlanDiff
r.to_dict()                         # revision, removed, added, revised
Step(2, "transform", {"mode": "v2"}, "computed via fallback")
```

## Planificador HTN con un LLM de respaldo
type: annotated-code
lang: python
from: phases/14-agent-engineering/11-planning-htn-and-evolutionary/code/main.py

```python
op = Operator("open_editor", ("logged_in",), ("editor_open",))
m = Method("ship_change_m1", "ship_change", ("logged_in",),
           ("open_editor", "write_tests", "run_tests", "open_pr"))
planner = HTNPlanner(operators=operators, methods=methods, llm=llm)
plan = planner.plan("ship_change", {"logged_in"})  # lista de operadores o None
planner.cached_methods      # guarda los pasos propuestos por el LLM
planner.llm.calls           # 0 llamadas si hay acierto de caché
```

## Términos de planificación
type: concepts
from: phases/14-agent-engineering/11-planning-htn-and-evolutionary/docs/en.md, phases/14-agent-engineering/12-anthropic-workflow-patterns/docs/en.md, phases/19-capstone-projects/24-plan-execute-control-flow/docs/en.md

- **Operador**: acción primitiva con precondiciones y efectos.
- **Método**: una manera de dividir una tarea compuesta en subtareas, con precondiciones.
- **ChatHTN**: el planificador simbólico consulta al LLM cuando ningún método coincide.
- **Función de aptitud**: calcula una puntuación determinista y verificable de los resultados.
- **LLM aumentado**: combina el modelo con búsqueda, herramientas y memoria.
- **expected_outcome**: condición de éxito del planificador. El ejecutor no la exige.
- **Replanificación**: devolver el error al planificador permite adaptar el plan.

## Valores por defecto
type: defaults
from: phases/19-capstone-projects/24-plan-execute-control-flow/code/main.py, phases/19-capstone-projects/24-plan-execute-control-flow/docs/en.md, phases/14-agent-engineering/11-planning-htn-and-evolutionary/code/main.py, phases/14-agent-engineering/12-anthropic-workflow-patterns/code/main.py

| Ajuste | Valor por defecto | Nota |
|---|---|---|
| `max_steps` | `12` | Todos los pasos, incluidas las revisiones del plan |
| `max_replans` | `5` | Llamadas al planificador después del primer plan |
| `max_depth` | `12` | Límite de recursión HTN, luego None |
| `max_iter` | `5` | Rondas de evaluación y mejora |
| `n` | `5` | Votantes en `parallel_vote` |
| `generations` | `12` | Ejemplo evolutivo, conserva los 3 mejores de 6 |

## Fallos y arreglos
type: troubleshooting
from: phases/19-capstone-projects/24-plan-execute-control-flow/code/main.py, phases/19-capstone-projects/24-plan-execute-control-flow/docs/en.md, phases/14-agent-engineering/44-plan-from-evidence/code/main.py, phases/14-agent-engineering/11-planning-htn-and-evolutionary/docs/en.md

| Síntoma | Causa | Arreglo |
|---|---|---|
| `failed`, motivo `replan_budget` | Se repite el plan fallido | Usa `last_error` para buscar otra ruta |
| `failed`, motivo `step_budget` | Se superó `max_steps` al revisar el plan | Acorta los planes o reutiliza el historial |
| `failed`, razón `no_plan` | El planificador devolvió `[]` | Agrega un plan de recuperación para ese error |
| `dependency cycle among:` | Dependencias circulares | Resuelve el desacuerdo que hay detrás |
| `has no repository evidence` | Falta contenido en `evidence` | Cita un hecho del repositorio |
| `has no proof command` | `proof` vacío | Indica la prueba exacta |
| El plan HTN no es válido | Faltan condiciones y efectos | Valida la propuesta del LLM con los operadores |
| La evolución no converge | Se le pregunta al LLM si el código es mejor | Usa un evaluador determinista y rápido |

## Comandos
type: command-table
from: phases/14-agent-engineering/44-plan-from-evidence/docs/en.md, phases/19-capstone-projects/24-plan-execute-control-flow/code/main.py, phases/14-agent-engineering/11-planning-htn-and-evolutionary/docs/en.md

| Comando | Qué hace |
|---|---|
| `python3 code/main.py` | Ejecuta el ejemplo e imprime la traza |
| `python3 -m unittest discover code/tests -v` | Ejecuta las pruebas del plan de evidencias |
| `outputs/evidence-plan.json` | Escrito por la lección 44, estado ready o blocked |

## Preguntas
type: qa
from: phases/14-agent-engineering/12-anthropic-workflow-patterns/docs/en.md, phases/14-agent-engineering/11-planning-htn-and-evolutionary/docs/en.md, phases/19-capstone-projects/24-plan-execute-control-flow/docs/en.md, phases/14-agent-engineering/44-plan-from-evidence/docs/en.md

- **¿Flujo de trabajo o agente?** Usa un flujo si conoces los pasos y un agente si cada paso depende del resultado anterior.
- **¿Por qué limitar las revisiones y los pasos?** Para detectar antes el fallo y saber qué límite se alcanzó.
- **¿Qué garantiza ChatHTN?** El LLM solo propone descomposiciones. El esquema rechaza las que no cumplen las reglas.
- **¿Qué tareas se ejecutan juntas?** Las del mismo grupo. La integración espera a ambas ramas.

## Consejos
type: tips
from: phases/14-agent-engineering/11-planning-htn-and-evolutionary/docs/en.md, phases/14-agent-engineering/12-anthropic-workflow-patterns/docs/en.md, phases/19-capstone-projects/24-plan-execute-control-flow/docs/en.md, phases/14-agent-engineering/44-plan-from-evidence/docs/en.md

- Empieza con llamadas directas a la API. Recurre a ReAct o ReWOO antes que a HTN.
- Define el contrato antes que sus implementaciones.
- Asigna a cada tarea un ID, un cambio, evidencia, dependencias y una prueba.
- Registra las diferencias en cada revisión. No sustituyas el plan en silencio.
- Guarda el plan junto al trabajo, no en las casillas del chat.