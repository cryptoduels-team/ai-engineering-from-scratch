---
id: agent-reasoning-patterns
title: ReAct, ReWOO, Reflexion and Tree of Thoughts
code: RR
subtitle: Pick, build and stop an agent reasoning loop. ReAct, ReWOO, Reflexion, ToT, LATS, Self-Refine, CRITIC and CoT.
hue: 280
sources: phases/14-agent-engineering/01-the-agent-loop, phases/14-agent-engineering/02-rewoo-plan-and-execute, phases/14-agent-engineering/03-reflexion-verbal-rl, phases/14-agent-engineering/04-tree-of-thoughts-lats, phases/14-agent-engineering/05-self-refine-and-critic, phases/11-llm-engineering/02-few-shot-cot
source_hash: f39d998186f057e3
---

## Cuatro patrones lado a lado
type: comparison
span: 2
from: phases/14-agent-engineering/01-the-agent-loop/docs/en.md, phases/14-agent-engineering/02-rewoo-plan-and-execute/docs/en.md, phases/14-agent-engineering/03-reflexion-verbal-rl/docs/en.md, phases/14-agent-engineering/04-tree-of-thoughts-lats/docs/en.md, phases/11-llm-engineering/02-few-shot-cot/docs/en.md

| Factor | ReAct | ReWOO | Reflexion | ToT / LATS |
|---|---|---|---|---|
| Roles | Thought, Action, Observation | Planner, Workers, Solver | Actor, Evaluator, Self-Reflector | Policy, función de valor, búsqueda |
| Llamadas al LLM | Una por cada paso | Un plan, una resolución | Una corrida por cada ensayo | Una por cada nodo |
| Observaciones | En cada paso | No en el planner | Como reflexiones en el siguiente ensayo | Mezcladas en la función de valor |
| Costo de tokens | Crece con la profundidad | ~5x menos en HotpotQA | Crece con el buffer | 100-1000x CoT |
| Resultado del paper | ALFWorld +34 puntos | HotpotQA +4 de accuracy | Supera a ReAct en ALFWorld | Game of 24: de 4% a 74% |
| Fallo principal | Explosión de longitud del loop | Plan estático | Podredumbre de memoria | Evaluador ruidoso |

## Cuándo usar cada patrón
type: concepts
from: phases/14-agent-engineering/02-rewoo-plan-and-execute/docs/en.md, phases/14-agent-engineering/03-reflexion-verbal-rl/docs/en.md, phases/14-agent-engineering/04-tree-of-thoughts-lats/docs/en.md, phases/14-agent-engineering/05-self-refine-and-critic/docs/en.md

- **ReAct**: tareas cortas, entorno desconocido, manejo reactivo de excepciones.
- **ReWOO**: tareas estructuradas con herramientas conocidas y evidencia en paralelo.
- **Plan-and-Execute**: como ReWOO, con replanning tras ejecución parcial.
- **Plan-and-Act**: largo horizonte (>30 pasos), web, móvil o uso de computadora.
- **Reflexion**: una señal de fallo clara y una clase de tarea que se repite.
- **ToT / LATS**: una función de valor barata y confiable. La correctitud gana sobre el wall-clock.
- **Self-Refine**: sin verifier externo. Un modelo genera y critica.
- **CRITIC**: existe un verifier externo: búsqueda, código, calculadora, tests.

## Loop ReAct: AgentLoop.run
type: flow
from: phases/14-agent-engineering/01-the-agent-loop/code/main.py, phases/14-agent-engineering/01-the-agent-loop/docs/en.md

1. **User**: el mensaje entra al historial como un turn `user`.
2. **LLM**: `respond(history)` devuelve un thought y una action, o `finish`.
3. **ToolRegistry**: `dispatch(call)` corre la herramienta por nombre.
4. **Formatter**: una herramienta o args malos devuelve un string `error:`, no un crash.
5. **Loop**: el turn de la action y su observación entran al historial. Ve al paso 2.
6. **Parar**: `finish`, sin llamadas de herramienta, turns máximos, tokens máximos o un guardrail que salta.
7. **Budget**: tras `max_turns` el loop devuelve "budget exhausted".

## ReWOO: plan, fetch, solve
type: architecture
from: phases/14-agent-engineering/02-rewoo-plan-and-execute/code/main.py, phases/14-agent-engineering/02-rewoo-plan-and-execute/docs/en.md

```arch
node | q | 1,2 | Question | user_question | client
node | plan | 2,2 | Planner | plan DAG, no observations | model
node | e1 | 3,1 | Worker E1 | search capital | process
node | e2 | 3,2 | Worker E2 | population of #E1 | process
node | e3 | 3,3 | Worker E3 | round_million #E2 | process
node | solve | 4,2 | Solver | question, plan, evidence | model
edge | q | plan |
edge | plan | e1 | topological
edge | e1 | e2 | #E1
edge | e2 | e3 | #E2
edge | e3 | solve | evidence
```

## Ensayo de Reflexion
type: flow
from: phases/14-agent-engineering/03-reflexion-verbal-rl/code/main.py, phases/14-agent-engineering/03-reflexion-verbal-rl/docs/en.md

1. **Actor**: `actor.act(memory)` devuelve una trayectoria candidata.
2. **Evaluator**: `binary_evaluator(attempt, TARGET)` devuelve éxito y delta.
3. **Self-Reflector**: escribe una línea, por ejemplo "pick larger values".
4. **EpisodicMemory**: `memory.add` lo guarda. El más viejo cae al pasar `max_len`.
5. **Siguiente ensayo**: arranca fresco pero ve las reflexiones. Un éxito termina la corrida.

## LATS: una iteración de MCTS
type: flow
from: phases/14-agent-engineering/04-tree-of-thoughts-lats/docs/en.md, phases/14-agent-engineering/04-tree-of-thoughts-lats/code/main.py

1. **Select**: camina desde la raíz hasta una hoja por `Q(s, a) + c * sqrt(ln N(s) / N(s, a))`.
2. **Expand**: genera K hijos con la policy.
3. **Simulate**: haz rollout desde un hijo. Pontúa la hoja con la función de valor.
4. **Backpropagate**: suma 1 a `visits` y la reward a `value_sum` en el camino.

## Tareas en código
type: task-table
from: phases/14-agent-engineering/01-the-agent-loop/code/main.py, phases/14-agent-engineering/02-rewoo-plan-and-execute/code/main.py, phases/14-agent-engineering/03-reflexion-verbal-rl/code/main.py, phases/14-agent-engineering/04-tree-of-thoughts-lats/code/main.py, phases/14-agent-engineering/05-self-refine-and-critic/code/main.py

| Tarea | Código |
|---|---|
| Registrar una herramienta | `tools.register("calculator", calculator)` |
| Ordenar un DAG de plan | `topological(plan)` |
| Resolver referencias #E | `resolve_references(value, evidence)` |
| Reflexion con memoria | `run_reflexion(max_trials=4, use_memory=True)` |
| ToT breadth first | `tot_bfs(root_tot)` |
| Búsqueda LATS | `mcts(root_lats, iterations=80, rng=rng)` |
| Loop CRITIC | `run_loop("world facts", use_critic=True)` |

## Pipeline de escalación CoT
type: annotated-code
lang: python
from: phases/11-llm-engineering/02-few-shot-cot/code/advanced_prompting.py, phases/11-llm-engineering/02-few-shot-cot/docs/en.md

```python
single_answer, _ = few_shot_cot_solve(question, examples, client, model)  # temperature 0.0
sc_answer, confidence, reasonings, votes = self_consistency_solve(
    question, examples, client, model, n_samples=5
)                                                   # temperature 0.7, majority vote
if confidence >= 0.8 and single_answer == sc_answer:
    return sc_answer                                # 4 of 5 samples agree
tot_answer, tot_reasoning = tree_of_thought_solve(
    question, client, model, breadth=3, depth=2
)                                                   # escalate hard problems
```

## Escalera de prompts de razonamiento (GPT-5, GSM8K)
type: comparison
from: phases/11-llm-engineering/02-few-shot-cot/docs/en.md

| Factor | Zero-Shot CoT | Few-Shot CoT | Self-Consistency (N=5) | Tree-of-Thought |
|---|---|---|---|---|
| Llamadas a la API | 1 | 1 | 5 | 10-40+ |
| Overhead de tokens | 50-200 tokens | 300-600 tokens | 5x de costo de tokens | 10-40x de costo de tokens |
| Accuracy | 97% | 98% | 98.5% | 74% en Game of 24 |
| Mejor para | Boost rápido de razonamiento | Máxima accuracy en una sola llamada | Razonamiento de alto riesgo | Problemas de búsqueda/planificación |

## Valores por defecto en el código de las lecciones
type: defaults
from: phases/14-agent-engineering/01-the-agent-loop/code/main.py, phases/14-agent-engineering/03-reflexion-verbal-rl/code/main.py, phases/14-agent-engineering/04-tree-of-thoughts-lats/code/main.py, phases/14-agent-engineering/05-self-refine-and-critic/code/main.py, phases/11-llm-engineering/02-few-shot-cot/code/advanced_prompting.py, phases/11-llm-engineering/02-few-shot-cot/docs/en.md

| Ajuste | Valor por defecto | Nota |
|---|---|---|
| `max_turns` | 12 | Budget de turns de AgentLoop. La demo fija 10 |
| `max_len` | 6 | Tamaño de EpisodicMemory |
| `max_iters` | 4 | Tope del loop de refine en `run_loop` |
| `c` en `uct` | 1.4 | Peso de exploración |
| `max_expansions_per_level` | 8 | Ancho de la frontera BFS de ToT |
| `max_depth` | 3 | Profundidad BFS de ToT |
| `n_samples` | 5 | Votos de self-consistency |
| `temperature` | 0.7 | Caminos muestreados. En 0.0 todas las muestras coinciden |

## Solución de problemas
type: troubleshooting
from: phases/14-agent-engineering/01-the-agent-loop/docs/en.md, phases/14-agent-engineering/02-rewoo-plan-and-execute/code/main.py, phases/14-agent-engineering/03-reflexion-verbal-rl/docs/en.md, phases/14-agent-engineering/04-tree-of-thoughts-lats/docs/en.md, phases/14-agent-engineering/05-self-refine-and-critic/docs/en.md

| Síntoma | Causa | Arreglo |
|---|---|---|
| El agente alucina éxito con errores 400 | El error no se realimenta | Convierte cada error en un string de observación |
| Una página web le da órdenes al agente | Colapso de la frontera de confianza | Solo las instrucciones directas del usuario cuentan como permiso |
| "cyclic plan or unresolved reference" | Un paso referencia un nodo faltante | Corrige las referencias #E en el plan |
| Los re-runs se vuelven lentos, consejo rancio | Podredumbre de memoria | Compactación o TTL sobre las reflexiones |
| La reflexión no ayuda | Fallo externo, red caída | No guardes corridas flaky de una sola vez |
| La crítica siempre dice "looks good" | Loop de sello de goma | Usa prompts estructuralmente distintos |
| La búsqueda encuentra una respuesta incorrecta bien puntuada | Evaluador ruidoso | Usa búsqueda solo con una función de valor confiable |

## Preguntas
type: qa
from: phases/14-agent-engineering/02-rewoo-plan-and-execute/docs/en.md, phases/14-agent-engineering/04-tree-of-thoughts-lats/docs/en.md, phases/14-agent-engineering/05-self-refine-and-critic/docs/en.md, phases/11-llm-engineering/02-few-shot-cot/docs/en.md

- **¿Por qué ReWOO usa menos tokens?** Los prompts de ReAct llevan cada paso previo. Los workers de ReWOO reciben solo la llamada de herramienta.
- **¿Por qué un modelo 7B puede planear?** El planner no ve observaciones. Aprende de planes profesor de 175B.
- **¿Qué agrega LATS a ToT?** MCTS. El LLM es policy, función de valor y self-reflector.
- **¿Por qué Self-Refine conserva el historial?** Refine ve los outputs previos y las críticas. Sin historial, la calidad cae de golpe.
- **¿Por qué CRITIC sobre Self-Refine?** Una alucinación suele convencer al modelo que la produjo.
- **¿Agregar CoT a un modelo de razonamiento?** No. La serie o y DeepSeek-R1 corren CoT internamente.

## Consejos
type: tips
from: phases/14-agent-engineering/02-rewoo-plan-and-execute/docs/en.md, phases/14-agent-engineering/04-tree-of-thoughts-lats/outputs/skill-search-policy.md, phases/14-agent-engineering/05-self-refine-and-critic/docs/en.md

- Empieza con el patrón más simple. Una llamada de herramienta más un resumen no necesitan ReWOO.
- Detén un loop de refine cuando el verifier pase. Tolo también con `max_iterations`.
- Mantén el factor de ramificación K en 3-5. K=10 explota el costo.