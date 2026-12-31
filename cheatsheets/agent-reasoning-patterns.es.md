---
id: agent-reasoning-patterns
title: ReAct, ReWOO, Reflexion and Tree of Thoughts
code: RR
subtitle: Elige, implementa y detén un bucle de razonamiento. ReAct, ReWOO, Reflexion, ToT, LATS, Self-Refine, CRITIC y CoT.
hue: 280
sources: phases/14-agent-engineering/01-the-agent-loop, phases/14-agent-engineering/02-rewoo-plan-and-execute, phases/14-agent-engineering/03-reflexion-verbal-rl, phases/14-agent-engineering/04-tree-of-thoughts-lats, phases/14-agent-engineering/05-self-refine-and-critic, phases/11-llm-engineering/02-few-shot-cot
source_hash: f39d998186f057e3
---

## Valores por defecto en el código de las lecciones
type: defaults
from: phases/14-agent-engineering/01-the-agent-loop/code/main.py, phases/14-agent-engineering/03-reflexion-verbal-rl/code/main.py, phases/14-agent-engineering/04-tree-of-thoughts-lats/code/main.py, phases/14-agent-engineering/05-self-refine-and-critic/code/main.py, phases/11-llm-engineering/02-few-shot-cot/code/advanced_prompting.py, phases/11-llm-engineering/02-few-shot-cot/docs/en.md

| Ajuste | Valor por defecto | Nota |
|---|---|---|
| `max_turns` | 12 | Turnos de AgentLoop. El ejemplo usa 10 |
| `max_len` | 6 | Tamaño de EpisodicMemory |
| `max_iters` | 4 | Límite de iteraciones de mejora en `run_loop` |
| `c` en `uct` | 1.4 | Peso de exploración |
| `max_expansions_per_level` | 8 | Ancho de la frontera BFS de ToT |
| `max_depth` | 3 | Profundidad BFS de ToT |
| `n_samples` | 5 | Votos de autoconsistencia |
| `temperature` | 0.7 | Caminos muestreados. En 0.0 todas las muestras coinciden |

## Cuándo usar cada patrón
type: concepts
from: phases/14-agent-engineering/02-rewoo-plan-and-execute/docs/en.md, phases/14-agent-engineering/03-reflexion-verbal-rl/docs/en.md, phases/14-agent-engineering/04-tree-of-thoughts-lats/docs/en.md, phases/14-agent-engineering/05-self-refine-and-critic/docs/en.md

- **ReAct**: tareas cortas, entorno desconocido, manejo reactivo de excepciones.
- **ReWOO**: tareas estructuradas con herramientas conocidas y evidencia en paralelo.
- **Plan-and-Execute**: como ReWOO, pero permite revisar el plan tras ejecutar una parte.
- **Plan-and-Act**: tareas largas (>30 pasos) en la web, el móvil o el escritorio.
- **Reflexion**: una señal de fallo clara y una clase de tarea que se repite.
- **ToT / LATS**: si la función de valor es barata y fiable y acertar importa más que el tiempo.
- **Self-Refine**: sin verificador externo. Un modelo genera y critica.
- **CRITIC**: hay verificación externa mediante búsquedas, código, cálculos o pruebas.

## Bucle ReAct: AgentLoop.run
type: flow
from: phases/14-agent-engineering/01-the-agent-loop/code/main.py, phases/14-agent-engineering/01-the-agent-loop/docs/en.md

1. **Usuario**: el mensaje se registra como un turno `user`.
2. **LLM**: `respond(history)` devuelve un razonamiento y una acción, o `finish`.
3. **ToolRegistry**: `dispatch(call)` invoca la herramienta por su nombre.
4. **Formato**: si la herramienta o sus argumentos no son válidos, devuelve `error:` sin interrumpir el proceso.
5. **Bucle**: registra la acción y su resultado en el historial. Vuelve al paso 2.
6. **Fin**: `finish`, ausencia de llamadas, límite de turnos o tokens, o activación de una salvaguarda.
7. **Presupuesto**: tras `max_turns`, el bucle devuelve "budget exhausted".

## ReWOO: planifica, consulta y resuelve
type: architecture
from: phases/14-agent-engineering/02-rewoo-plan-and-execute/code/main.py, phases/14-agent-engineering/02-rewoo-plan-and-execute/docs/en.md

```arch
node | q | 1,2 | Pregunta | user_question | client
node | plan | 2,2 | Planificador | DAG de plan, sin observaciones | model
node | e1 | 3,1 | Worker E1 | buscar capital | process
node | e2 | 3,2 | Worker E2 | población de #E1 | process
node | e3 | 3,3 | Worker E3 | round_million #E2 | process
node | solve | 4,2 | Solver | pregunta, plan, evidencia | model
edge | q | plan |
edge | plan | e1 | topológica
edge | e1 | e2 | #E1
edge | e2 | e3 | #E2
edge | e3 | solve | evidencia
```

## Ensayo de Reflexion
type: flow
from: phases/14-agent-engineering/03-reflexion-verbal-rl/code/main.py, phases/14-agent-engineering/03-reflexion-verbal-rl/docs/en.md

1. **Actor**: `actor.act(memory)` devuelve una trayectoria candidata.
2. **Evaluador**: `binary_evaluator(attempt, TARGET)` devuelve el resultado y la diferencia.
3. **Reflexión**: escribe una línea, por ejemplo, «elige valores mayores».
4. **EpisodicMemory**: `memory.add` guarda la reflexión. Al superar `max_len`, elimina la más antigua.
5. **Ensayo siguiente**: empieza de nuevo con las reflexiones previas. Termina al tener éxito.

## LATS: una iteración de MCTS
type: flow
from: phases/14-agent-engineering/04-tree-of-thoughts-lats/docs/en.md, phases/14-agent-engineering/04-tree-of-thoughts-lats/code/main.py

1. **Selección**: camina desde la raíz hasta una hoja por `Q(s, a) + c * sqrt(ln N(s) / N(s, a))`.
2. **Expansión**: genera K hijos según la política.
3. **Simulación**: explora una trayectoria desde un hijo y puntúa la hoja con la función de valor.
4. **Propagación hacia atrás**: suma 1 a `visits` y la recompensa a `value_sum` a lo largo de la ruta.

## Tareas en código
type: task-table
from: phases/14-agent-engineering/01-the-agent-loop/code/main.py, phases/14-agent-engineering/02-rewoo-plan-and-execute/code/main.py, phases/14-agent-engineering/03-reflexion-verbal-rl/code/main.py, phases/14-agent-engineering/04-tree-of-thoughts-lats/code/main.py, phases/14-agent-engineering/05-self-refine-and-critic/code/main.py

| Tarea | Código |
|---|---|
| Registrar una herramienta | `tools.register("calculator", calculator)` |
| Ordenar un DAG de plan | `topological(plan)` |
| Resolver referencias #E | `resolve_references(value, evidence)` |
| Reflexion con memoria | `run_reflexion(max_trials=4, use_memory=True)` |
| ToT con búsqueda en anchura | `tot_bfs(root_tot)` |
| Búsqueda LATS | `mcts(root_lats, iterations=80, rng=rng)` |
| Bucle CRITIC | `run_loop("world facts", use_critic=True)` |

## Cuándo pasar a un método de razonamiento más complejo
type: annotated-code
lang: python
from: phases/11-llm-engineering/02-few-shot-cot/code/advanced_prompting.py, phases/11-llm-engineering/02-few-shot-cot/docs/en.md

```python
single_answer, _ = few_shot_cot_solve(question, examples, client, model)  # temperatura 0.0
sc_answer, confidence, reasonings, votes = self_consistency_solve(
    question, examples, client, model, n_samples=5
)                                                   # temperatura 0.7, mayoría
if confidence >= 0.8 and single_answer == sc_answer:
    return sc_answer                                # coinciden 4 de 5 muestras
tot_answer, tot_reasoning = tree_of_thought_solve(
    question, client, model, breadth=3, depth=2
)                                                   # reserva para problemas difíciles
```

## Métodos de razonamiento (GPT-5, GSM8K)
type: comparison
from: phases/11-llm-engineering/02-few-shot-cot/docs/en.md

| Factor | Zero-Shot CoT | Few-Shot CoT | Self-Consistency (N=5) | Tree-of-Thought |
|---|---|---|---|---|
| Llamadas a la API | 1 | 1 | 5 | 10-40+ |
| Costo adicional | 50-200 tokens | 300-600 tokens | 5x en tokens | 10-40x en tokens |
| Exactitud | 97% | 98% | 98.5% | 74% en Game of 24 |
| Uso ideal | Mejora rápida | Máxima exactitud en una llamada | Decisiones de alto riesgo | Búsqueda y planificación |

## Cuatro patrones lado a lado
type: comparison
span: 2
from: phases/14-agent-engineering/01-the-agent-loop/docs/en.md, phases/14-agent-engineering/02-rewoo-plan-and-execute/docs/en.md, phases/14-agent-engineering/03-reflexion-verbal-rl/docs/en.md, phases/14-agent-engineering/04-tree-of-thoughts-lats/docs/en.md, phases/11-llm-engineering/02-few-shot-cot/docs/en.md

| Factor | ReAct | ReWOO | Reflexion | ToT / LATS |
|---|---|---|---|---|
| Funciones | Thought, Action, Observation | Planificar, ejecutar, resolver | Actuar, evaluar, reflexionar | Política, función de valor y búsqueda |
| Llamadas al LLM | Una por cada paso | Un plan, una resolución | Una ejecución por ensayo | Una por cada nodo |
| Observaciones | En cada paso | El planificador no las recibe | Como reflexiones en el siguiente ensayo | Mezcladas en la función de valor |
| Costo de tokens | Crece con la profundidad | ~5x menos en HotpotQA | Crece con la memoria | 100-1000x CoT |
| Resultados publicados | ALFWorld +34 puntos | HotpotQA +4 de exactitud | Supera a ReAct en ALFWorld | Game of 24: de 4% a 74% |
| Fallo principal | Bucle demasiado largo | Plan estático | Memoria desactualizada | Evaluador impreciso |

## Solución de problemas
type: troubleshooting
from: phases/14-agent-engineering/01-the-agent-loop/docs/en.md, phases/14-agent-engineering/02-rewoo-plan-and-execute/code/main.py, phases/14-agent-engineering/03-reflexion-verbal-rl/docs/en.md, phases/14-agent-engineering/04-tree-of-thoughts-lats/docs/en.md, phases/14-agent-engineering/05-self-refine-and-critic/docs/en.md

| Síntoma | Causa | Arreglo |
|---|---|---|
| Afirma haber tenido éxito pese a un error 400 | No recibe el error | Devuelve el error como observación |
| Una página web le da órdenes al agente | Colapso de la frontera de confianza | Solo las instrucciones directas del usuario dan permiso |
| "cyclic plan or unresolved reference" | Un paso referencia un nodo faltante | Corrige las referencias #E en el plan |
| Ejecuciones lentas y consejos obsoletos | Memoria desactualizada | Compacta las reflexiones o fija un TTL |
| La reflexión no ayuda | Fallo externo de red | No guardes fallos transitorios aislados |
| El crítico siempre aprueba | No cuestiona la solución | Cambia la estructura de los prompts |
| La búsqueda encuentra una respuesta incorrecta bien puntuada | Evaluador ruidoso | Usa búsqueda solo con una función de valor confiable |

## Preguntas
type: qa
from: phases/14-agent-engineering/02-rewoo-plan-and-execute/docs/en.md, phases/14-agent-engineering/04-tree-of-thoughts-lats/docs/en.md, phases/14-agent-engineering/05-self-refine-and-critic/docs/en.md, phases/11-llm-engineering/02-few-shot-cot/docs/en.md

- **¿Por qué ReWOO usa menos tokens?** ReAct incluye los pasos previos. Cada ejecutor de ReWOO solo recibe la llamada que le corresponde.
- **¿Cómo planifica un modelo de 7B?** Aprende de los planes de un modelo de 175B sin procesar las observaciones.
- **¿Qué añade LATS a ToT?** MCTS. El LLM propone acciones, estima su valor y reflexiona.
- **¿Por qué conservar el historial en Self-Refine?** Las respuestas y críticas previas orientan la mejora. Sin ellas, la calidad cae.
- **¿Qué ventaja tiene CRITIC?** Una respuesta inventada puede convencer al propio modelo que la generó.
- **¿Añadir CoT a modelos de razonamiento?** La serie o y DeepSeek-R1 ya usan CoT internamente.

## Consejos
type: tips
from: phases/14-agent-engineering/02-rewoo-plan-and-execute/docs/en.md, phases/14-agent-engineering/04-tree-of-thoughts-lats/outputs/skill-search-policy.md, phases/14-agent-engineering/05-self-refine-and-critic/docs/en.md

- Empieza con el patrón más simple. Una llamada de herramienta más un resumen no necesitan ReWOO.
- Detén el bucle de mejora cuando el verificador apruebe. Limita los intentos con `max_iterations`.
- Mantén el factor de ramificación K entre 3 y 5. Con K=10 el costo se dispara.