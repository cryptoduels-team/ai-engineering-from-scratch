---
id: orchestration-patterns
title: Orchestration Patterns Compared
code: OP
subtitle: Elige entre supervisor, enjambre, jerarquía, debate y flujo de trabajo. Ejemplos con la biblioteca estándar de Python.
hue: 285
sources: phases/14-agent-engineering/28-orchestration-patterns, phases/16-multi-agent-and-swarms/05-supervisor-orchestrator-pattern, phases/16-multi-agent-and-swarms/06-hierarchical-architecture, phases/16-multi-agent-and-swarms/09-parallel-swarm-networks, phases/14-agent-engineering/12-anthropic-workflow-patterns
source_hash: c3f552bc4f7bff2a
---

## Cuatro formas de coordinación
type: comparison
span: 2
from: phases/14-agent-engineering/28-orchestration-patterns/docs/en.md, phases/16-multi-agent-and-swarms/09-parallel-swarm-networks/docs/en.md, phases/16-multi-agent-and-swarms/06-hierarchical-architecture/docs/en.md

| Factor | Supervisor y ejecutores | Enjambre | Jerarquía | Debate |
|---|---|---|---|---|
|Quién enruta | Un LLM central | Sin router central | Supervisores de supervisores | Proponentes paralelos |
| Comunicación | Vía supervisor | Traspasos directos | Solo las hojas ejecutan | Crítica mutua |
| Traza de la demo | La más limpia | La más corta | La más profunda | La más cara |
| Ventaja | 2-4 especialistas | Menor latencia | Muchos agentes | Precisión antes que costo |
| Debilidad | Supervisor saturado | Difícil de seguir | Desviación al dividir tareas | Costo |
| Implementación | LangGraph `create_supervisor` | Enjambre en LangGraph | Subgrafos o equipos anidados | A medida |

## Orden de decisión
type: flow
from: phases/14-agent-engineering/28-orchestration-patterns/docs/en.md

1. **Un agente**: empieza con los flujos de la lección 12.
2. **Supervisor**: para coordinar de 2 a 4 especialistas.
3. **Enjambre**: si importa más la latencia que la claridad del razonamiento.
4. **Jerarquía**: solo si se agota el contexto del supervisor.
5. **Debate**: cuando la precisión importa más que el costo.

## Supervisor con ejecutores en paralelo
type: architecture
from: phases/16-multi-agent-and-swarms/05-supervisor-orchestrator-pattern/docs/en.md, phases/16-multi-agent-and-swarms/05-supervisor-orchestrator-pattern/code/main.py

```arch
node | q | 1,2 | Consulta del usuario | | client
node | plan | 2,2 | Lead.plan | 3 subpreguntas | model
node | w0 | 3,1 | Worker 0 | contexto fresco | process
node | w1 | 3,2 | Worker 1 | contexto fresco | process
node | w2 | 3,3 | Worker 2 | contexto fresco | process
node | syn | 4,2 | El lead sintetiza | solo resúmenes | model
edge | q | plan |
edge | plan | w0 | sub_q
edge | plan | w1 | sub_q
edge | plan | w2 | sub_q
edge | w0 | syn | resumen
edge | w1 | syn | resumen
edge | w2 | syn | resumen
```

## Cuándo elegir cada patrón
type: tips
from: phases/14-agent-engineering/12-anthropic-workflow-patterns/docs/en.md, phases/16-multi-agent-and-swarms/05-supervisor-orchestrator-pattern/docs/en.md, phases/16-multi-agent-and-swarms/09-parallel-swarm-networks/docs/en.md, phases/16-multi-agent-and-swarms/06-hierarchical-architecture/docs/en.md, phases/14-agent-engineering/28-orchestration-patterns/docs/en.md

- Usa un flujo de trabajo si puedes enumerar los pasos.
- Usa un agente si cada resultado determina el siguiente paso.
- Investiga con un supervisor: cada ejecutor dispone de 200k tokens de contexto.
- Usa un enjambre para tareas independientes de duración variable.
- Usa una jerarquía para subequipos independientes.
- Encadena los pasos si el 2 depende del resultado del 1.
- Usa grafos estáticos si auditar y reproducir importa más que adaptarse.
- Empieza con CrewAI Flow en producción. Usa Crew para roles autónomos.

## Cinco patrones de flujo de trabajo
type: task-table
span: 2
from: phases/14-agent-engineering/12-anthropic-workflow-patterns/code/main.py, phases/14-agent-engineering/12-anthropic-workflow-patterns/docs/en.md

| Tarea | Código |
|---|---|
| Cadena de prompts: N→N+1 | `prompt_chain(input_text, llm, steps)` |
| Enrutamiento: clasifica y despacha | `route(input_text, classifier, handlers)` |
| Voto mayoritario tras N ejecuciones | `parallel_vote(prompt, llm, n=5)` |
| Orquestador: asignación y síntesis | `orchestrator_workers(task, workers, synth)` |
| Evaluación y mejora hasta PASS | `evaluator_optimizer(task, proposer, evaluator, max_iter=5)` |
| Alternativa para etiquetas desconocidas | `handlers.get(label) or handlers.get("default")` |
| Ejecuta los cinco ejemplos | `python3 code/main.py` |

## El coordinador asigna tareas a los hilos
type: annotated-code
lang: python
from: phases/16-multi-agent-and-swarms/05-supervisor-orchestrator-pattern/code/main.py

```python
sub_questions = self.plan(query)                  # 3 preguntas secundarias
results: list[WorkerResult | None] = [None] * len(sub_questions)
threads: list[threading.Thread] = []
for i, sq in enumerate(sub_questions):
    w = Worker(worker_id=i, trace=self.trace)     # un ejecutor nuevo por pregunta
    th = threading.Thread(target=w.run, args=(sq, results, i))
    threads.append(th)
    th.start()                                    # todos en paralelo
for th in threads:
    th.join()                                     # tiempo cercano al máximo, no a la suma
synthesis = self.synthesize(query, [r for r in results if r is not None])
```

## Los agentes toman tareas de una cola
type: annotated-code
lang: python
from: phases/16-multi-agent-and-swarms/09-parallel-swarm-networks/code/main.py

```python
q: queue.Queue = queue.Queue()
for t in tasks:
    q.put(t)                          # sin asignación central
def worker(wid: int) -> None:
    while True:
        try:
            task = q.get_nowait()
        except queue.Empty:
            return                    # cola vacía, el ejecutor termina
        fake_work(task)
        with lock:
            counts[wid] += 1          # los rápidos toman más tareas
        q.task_done()
```

## Límites y presupuestos
type: defaults
from: phases/14-agent-engineering/28-orchestration-patterns/code/main.py, phases/14-agent-engineering/28-orchestration-patterns/docs/en.md, phases/14-agent-engineering/12-anthropic-workflow-patterns/code/main.py, phases/16-multi-agent-and-swarms/06-hierarchical-architecture/docs/en.md, phases/16-multi-agent-and-swarms/05-supervisor-orchestrator-pattern/docs/en.md

| Ajuste | Valor por defecto | Nota |
|---|---|---|
| Saltos del enjambre | 3 | `while hops < 3` evita rebotes |
| `n` de `parallel_vote` | 5 | Mismo prompt, voto mayoritario |
| `max_iter` | 5 | Se detiene tras 5 intentos |
| Profundidad del árbol | 2 | Tres niveles esconden errores |
| Rondas de conciliación | 2 | Después decide el supervisor |
| Plazo por ejecutor | 2× la mediana | Detén la tarea, acótala o sáltala |
| Tokens por ejecutor | 10× | Respecto a la entrada de síntesis |
| Equipo del supervisor | 2-4 | Paso 2 de la decisión |

## Cifras clave
type: concepts
from: phases/16-multi-agent-and-swarms/05-supervisor-orchestrator-pattern/docs/en.md, phases/16-multi-agent-and-swarms/09-parallel-swarm-networks/code/main.py, phases/14-agent-engineering/12-anthropic-workflow-patterns/docs/en.md

- **Investigación**: mejora del 90.2% frente a Opus 4 con un solo agente en pruebas internas.
- **BrowseComp**: el consumo de tokens explica el 80% de la varianza.
- **Consumo**: varios agentes usan ~15× los tokens de uno solo.
- **Esfuerzo**: un agente y 3-10 llamadas a herramientas para consultas simples. Más de 10 agentes para las complejas.
- **Tiempo real**: tres ejecutores de 0.3 s terminan en ~0.35 s, no en 0.9 s.
- **Enjambre**: 4 ejecutores y 8 tareas, 4 lentas (0.4 s) y 4 rápidas (0.1 s).
- **Tamaño**: cada patrón ocupa unas 10-15 líneas de código.

## Fallos y soluciones
type: troubleshooting
col: 3
span: 2
from: phases/14-agent-engineering/28-orchestration-patterns/docs/en.md, phases/16-multi-agent-and-swarms/05-supervisor-orchestrator-pattern/docs/en.md, phases/16-multi-agent-and-swarms/06-hierarchical-architecture/docs/en.md, phases/16-multi-agent-and-swarms/09-parallel-swarm-networks/docs/en.md

| Síntoma | Causa | Arreglo |
|---|---|---|
| Respuesta precisa a otra pregunta | El coordinador inventa el plan | Registra y contrasta el plan |
| Síntesis irrelevante | Exploración excesiva | Delimita el alcance |
| Se oculta el desacuerdo | El coordinador elige sin avisar | Pregunta o explica el conflicto |
| Una rama se desvía | Etiqueta incorrecta | Prueba la consulta original con un agente de control |
| Los supervisores no llegan a un acuerdo | Bucle de consenso | Limita las rondas |
| Las tareas largas no se ejecutan | Espera indefinida | Aumenta la prioridad con la espera |
| Tarea duplicada tras un fallo | Interrupción a mitad de tarea | Usa operaciones idempotentes y una cola persistente |

## Flujo de trabajo o agente
type: comparison
col: 1
from: phases/14-agent-engineering/12-anthropic-workflow-patterns/docs/en.md

| Factor | Flujo de trabajo | Agente |
|---|---|---|
|Quién es dueño del grafo | Los ingenieros | El modelo |
| Pasos | Acotados | Pueden multiplicarse |
| Depuración | Más sencilla | Fallos más difíciles de aislar |
| Auditoría | Lectura del grafo | Reconstrucción de trayectorias |
| Encaja | Tareas predecibles | Investigación abierta |

## Preguntas
type: qa
from: phases/14-agent-engineering/28-orchestration-patterns/docs/en.md, phases/16-multi-agent-and-swarms/05-supervisor-orchestrator-pattern/docs/en.md, phases/16-multi-agent-and-swarms/06-hierarchical-architecture/docs/en.md, phases/16-multi-agent-and-swarms/09-parallel-swarm-networks/docs/en.md

- **¿Por qué supervisar con llamadas a herramientas?** Controlas qué ve cada especialista.
- **¿Por qué investigar con un supervisor?** Cada agente parte de un contexto nuevo.
- **¿Por qué desplegar varias versiones en paralelo?** Los agentes conservan estado durante mucho tiempo. Dos versiones no bastan.
- **¿Dónde se nota un error jerárquico?** En la síntesis final, lejos de su origen.
- **¿Por qué no redactar con un enjambre?** Reúne datos aislados, no un informe coherente.
- **¿Cómo depurar un enjambre?** Asigna un ID de traza por tarea y registra inicio y fin.