---
id: orchestration-patterns
title: Orchestration Patterns Compared
code: OP
subtitle: Pick supervisor, swarm, hierarchical, debate or a plain workflow. Stdlib Python from the lessons.
hue: 285
sources: phases/14-agent-engineering/28-orchestration-patterns, phases/16-multi-agent-and-swarms/05-supervisor-orchestrator-pattern, phases/16-multi-agent-and-swarms/06-hierarchical-architecture, phases/16-multi-agent-and-swarms/09-parallel-swarm-networks, phases/14-agent-engineering/12-anthropic-workflow-patterns
source_hash: c3f552bc4f7bff2a
---

## Cuatro topologías, lado a lado
type: comparison
span: 2
from: phases/14-agent-engineering/28-orchestration-patterns/docs/en.md, phases/16-multi-agent-and-swarms/09-parallel-swarm-networks/docs/en.md, phases/16-multi-agent-and-swarms/06-hierarchical-architecture/docs/en.md

| Factor | Supervisor-worker | Swarm | Hierarchical | Debate |
|---|---|---|---|---|
|Quién rutea | Un LLM central | Sin router central | Supervisores de supervisores | Proposers paralelos |
| Los agentes hablan | Solo a través del supervisor | Handoffs directos | Solo las hojas trabajan | Cross-critique |
| Trace de la demo | La más limpia | La más corta | La más profunda | La más cara |
| Encaja | 2-4 especialistas | Latencia sobre claridad de razonamiento | Poblaciones grandes de agentes | Precisión sobre costo |
| Punto débil | El supervisor es el bottleneck | Difícil de razonar | Decomposition drift | Costo |
| Frameworks | LangGraph `create_supervisor` | Topología swarm de LangGraph | Subgrafos anidados o crews | Custom |

## Orden de decisión
type: flow
from: phases/14-agent-engineering/28-orchestration-patterns/docs/en.md

1. **Agente único**: empieza con los workflow patterns de la Lección 12.
2. **Supervisor-worker**: cuando tienes 2-4 especialistas.
3. **Swarm**: cuando la latencia importa más que la claridad de razonamiento.
4. **Hierarchical**: solo cuando el budget de contexto del supervisor falla.
5. **Debate**: cuando la precisión importa más que el costo.

## Supervisor con workers paralelos
type: architecture
from: phases/16-multi-agent-and-swarms/05-supervisor-orchestrator-pattern/docs/en.md, phases/16-multi-agent-and-swarms/05-supervisor-orchestrator-pattern/code/main.py

```arch
node | q | 1,2 | User query | | client
node | plan | 2,2 | Lead.plan | 3 sub-questions | model
node | w0 | 3,1 | Worker 0 | fresh context | process
node | w1 | 3,2 | Worker 1 | fresh context | process
node | w2 | 3,3 | Worker 2 | fresh context | process
node | syn | 4,2 | Lead synthesizes | summaries only | model
edge | q | plan |
edge | plan | w0 | sub_q
edge | plan | w1 | sub_q
edge | plan | w2 | sub_q
edge | w0 | syn | summary
edge | w1 | syn | summary
edge | w2 | syn | summary
```

## Usa cada patrón cuando
type: tips
from: phases/14-agent-engineering/12-anthropic-workflow-patterns/docs/en.md, phases/16-multi-agent-and-swarms/05-supervisor-orchestrator-pattern/docs/en.md, phases/16-multi-agent-and-swarms/09-parallel-swarm-networks/docs/en.md, phases/16-multi-agent-and-swarms/06-hierarchical-architecture/docs/en.md, phases/14-agent-engineering/28-orchestration-patterns/docs/en.md

- Usa un workflow cuando puedas enumerar los pasos.
- Usa un agente cuando el siguiente paso dependa de lo que devolvió el último.
- Usa supervisor para investigación: cada worker recibe su propia ventana de 200k tokens.
- Usa swarm para muchas tareas independientes con duración variable.
- Usa hierarchical cuando la tarea tenga sub-equipos verdaderamente independientes.
- Usa sequential cuando el paso 2 necesite el output del paso 1.
- Usa grafos estáticos cuando la auditoría y el replay importen más que la adaptabilidad.
- Usa CrewAI Flow como punto de partida en producción. Usa Crew para roles autónomos.

## Cinco patrones de workflow en el código
type: task-table
span: 2
from: phases/14-agent-engineering/12-anthropic-workflow-patterns/code/main.py, phases/14-agent-engineering/12-anthropic-workflow-patterns/docs/en.md

| Tarea | Código |
|---|---|
| Prompt chaining: el output N alimenta la llamada N+1 | `prompt_chain(input_text, llm, steps)` |
| Routing: clasifica, luego despacha | `route(input_text, classifier, handlers)` |
| Parallelization: N corridas, gana la mayoría | `parallel_vote(prompt, llm, n=5)` |
| Orchestrator-workers: elige workers, sintetiza | `orchestrator_workers(task, workers, synth)` |
| Evaluator-optimizer: loop hasta PASS | `evaluator_optimizer(task, proposer, evaluator, max_iter=5)` |
| Handler de fallback para un label desconocido | `handlers.get(label) or handlers.get("default")` |
| Corre las cinco demos | `python3 code/main.py` |

## El lead hace fan out a threads
type: annotated-code
lang: python
from: phases/16-multi-agent-and-swarms/05-supervisor-orchestrator-pattern/code/main.py

```python
sub_questions = self.plan(query)                  # 3 sub-questions
results: list[WorkerResult | None] = [None] * len(sub_questions)
threads: list[threading.Thread] = []
for i, sq in enumerate(sub_questions):
    w = Worker(worker_id=i, trace=self.trace)     # fresh worker per sub-question
    th = threading.Thread(target=w.run, args=(sq, results, i))
    threads.append(th)
    th.start()                                    # all workers run at once
for th in threads:
    th.join()                                     # wall time near max, not sum
synthesis = self.synthesize(query, [r for r in results if r is not None])
```

## Los workers swarm tiran de una queue
type: annotated-code
lang: python
from: phases/16-multi-agent-and-swarms/09-parallel-swarm-networks/code/main.py

```python
q: queue.Queue = queue.Queue()
for t in tasks:
    q.put(t)                          # no orchestrator assigns work
def worker(wid: int) -> None:
    while True:
        try:
            task = q.get_nowait()
        except queue.Empty:
            return                    # queue drained, worker exits
        fake_work(task)
        with lock:
            counts[wid] += 1          # fast workers pull more jobs
        q.task_done()
```

## Límites y budgets
type: defaults
from: phases/14-agent-engineering/28-orchestration-patterns/code/main.py, phases/14-agent-engineering/28-orchestration-patterns/docs/en.md, phases/14-agent-engineering/12-anthropic-workflow-patterns/code/main.py, phases/16-multi-agent-and-swarms/06-hierarchical-architecture/docs/en.md, phases/16-multi-agent-and-swarms/05-supervisor-orchestrator-pattern/docs/en.md

| Ajuste | Valor por defecto | Nota |
|---|---|---|
| Hops del swarm | 3 | `while hops < 3` detiene el rebote A a B a A |
| `n` de `parallel_vote` | 5 | Mismo prompt, voto mayoritario |
| `max_iter` | 5 | Evaluator-optimizer para tras 5 intentos |
| Profundidad del árbol | 2 | Tres niveles esconden la mayoría de errores |
| Rondas de reconciliación | 2 | Luego el manager top debe committing |
| Timeout del worker | 2× el runtime mediano | Mátalo, luego respawn más estrecho o salta |
| Cap de tokens del worker | 10× | Del input de síntesis esperado |
| Especialistas del supervisor | 2-4 | Paso 2 del orden de decisión |

## Números que importan
type: concepts
from: phases/16-multi-agent-and-swarms/05-supervisor-orchestrator-pattern/docs/en.md, phases/16-multi-agent-and-swarms/09-parallel-swarm-networks/code/main.py, phases/14-agent-engineering/12-anthropic-workflow-patterns/docs/en.md

- **Ganancia en research**: +90.2% sobre Opus 4 single-agent en evals de investigación internas.
- **Share de tokens**: 80% de la varianza de BrowseComp viene solo del uso de tokens.
- **Costo en tokens**: multi-agente es ~15× los tokens de single-agent.
- **Escala de esfuerzo**: queries simples usan un agente y 3-10 tool calls. Las complejas usan 10+ agentes.
- **Wall clock**: tres workers de 0.3 segundos terminan en ~0.35 segundos, no 0.9.
- **Demo del swarm**: 8 tareas, 4 lentas (0.4s) y 4 rápidas (0.1s), 4 workers.
- **Tamaño del patrón**: cada workflow pattern son ~10-15 líneas de código.

## Fallos y arreglos
type: troubleshooting
col: 3
from: phases/14-agent-engineering/28-orchestration-patterns/docs/en.md, phases/16-multi-agent-and-swarms/05-supervisor-orchestrator-pattern/docs/en.md, phases/16-multi-agent-and-swarms/06-hierarchical-architecture/docs/en.md, phases/16-multi-agent-and-swarms/09-parallel-swarm-networks/docs/en.md

| Síntoma | Causa | Arreglo |
|---|---|---|
| Respuestas precisas a la pregunta equivocada | El lead alucina el plan | Loggea el plan, compáralo con la query |
| La síntesis se contamina | Los workers sobre-exploran | Pon boundaries de scope explícitos |
| El usuario nunca ve un conflicto | El lead elige un lado en silencio | Re-pregunta o declara la discrepancia |
| Una branch responde al topic equivocado | El manager mal etiqueta una branch | Agrega un worker canary con la query original |
| Los sub-managers entran en loop | Loop de consenso | Pon un budget de reconciliación |
| Tareas largas nunca corren | Hambruna de queue | Priority queue con aging |
| La tarea corre dos veces tras un crash | El worker crasheó a mitad | Haz workers idempotentes, usa una queue durable |

## Workflow o agente
type: comparison
from: phases/14-agent-engineering/12-anthropic-workflow-patterns/docs/en.md

| Factor | Workflow | Agente |
|---|---|---|
|Quién es dueño del grafo | Los ingenieros | El modelo |
| Conteo de pasos | Acotado | Puede en espiral |
| Depuración | Más fácil | Modos de fallo más duros |
| Auditoría | Los auditores leen el grafo | Inferido de trayectorias |
| Encaja | Tareas predecibles | Investigación abierta |

## Preguntas
type: qa
from: phases/14-agent-engineering/28-orchestration-patterns/docs/en.md, phases/16-multi-agent-and-swarms/05-supervisor-orchestrator-pattern/docs/en.md, phases/16-multi-agent-and-swarms/06-hierarchical-architecture/docs/en.md, phases/16-multi-agent-and-swarms/09-parallel-swarm-networks/docs/en.md

- **¿Por qué supervisar vía tool calls?** Tú decides exactamente qué ve cada especialista.
- **¿Por qué el supervisor gana en research?** El contexto fresco por subagente es el mecanismo principal.
- **¿Por qué deployments rainbow?** Los agentes son long-running y stateful. Blue-green no funciona.
- **¿Dónde se muestra un error de jerarquía?** En la síntesis top, un nivel lejos de donde un humano podría atraparlo.
- **¿Por qué no swarm para un reporte?** Un swarm de investigadores da hechos independientes, no un reporte coherente.
- **¿Cómo depuras un swarm?** Dale un trace ID a cada tarea. Loggea inicio y fin con él.