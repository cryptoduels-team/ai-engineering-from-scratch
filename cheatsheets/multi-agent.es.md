---
id: multi-agent
title: Multi-Agent Systems
code: MA
subtitle: Coordina agentes, transfiere el control, comparte el estado, combina votos y recupera puntos de control.
hue: 290
sources: phases/16-multi-agent-and-swarms/01-why-multi-agent, phases/16-multi-agent-and-swarms/04-primitive-model, phases/16-multi-agent-and-swarms/05-supervisor-orchestrator-pattern, phases/16-multi-agent-and-swarms/06-hierarchical-architecture, phases/16-multi-agent-and-swarms/10-group-chat-speaker-selection, phases/16-multi-agent-and-swarms/11-handoffs-and-routines, phases/16-multi-agent-and-swarms/13-shared-memory-blackboard, phases/16-multi-agent-and-swarms/14-consensus-and-bft, phases/16-multi-agent-and-swarms/15-voting-debate-topology, phases/16-multi-agent-and-swarms/22-production-scaling-queues-checkpoints, phases/16-multi-agent-and-swarms/23-failure-modes-mast-groupthink, phases/16-multi-agent-and-swarms/24-evaluation-coordination-benchmarks
source_hash: a1efdb13bbf6ade7
---

## Cuatro primitivas
type: architecture
from: phases/16-multi-agent-and-swarms/04-primitive-model/docs/en.md, phases/16-multi-agent-and-swarms/04-primitive-model/code/main.py, phases/16-multi-agent-and-swarms/13-shared-memory-blackboard/docs/en.md, phases/16-multi-agent-and-swarms/22-production-scaling-queues-checkpoints/docs/en.md, phases/16-multi-agent-and-swarms/22-production-scaling-queues-checkpoints/code/main.py

```arch
node | orch | 2,1 | Orquestador | estático, traspaso, selector
node | ckpt | 4,1 | CheckpointStore | thread_id, super_step
node | a | 1,2 | Agente: investigador | prompt + herramientas
node | b | 2,2 | Agente: redactor | sin estado
node | c | 3,2 | Agente: revisor | sin estado
node | pool | 2,3 | SharedState | pool de mensajes
node | bb | 1,3 | Pizarra | pub/sub por tema
node | ver | 3,3 | Verificador | solo lectura
edge | orch | b | ejecuta
edge | orch | ckpt | en cada paso
edge | a | b | traspaso
edge | b | c | traspaso
edge | b | pool | agregar
edge | a | bb | publicar
edge | pool | ver | leer
```

## Coordina agentes
type: task-table
from: phases/16-multi-agent-and-swarms/04-primitive-model/code/main.py, phases/16-multi-agent-and-swarms/05-supervisor-orchestrator-pattern/code/main.py, phases/16-multi-agent-and-swarms/10-group-chat-speaker-selection/code/main.py, phases/16-multi-agent-and-swarms/11-handoffs-and-routines/code/main.py, phases/16-multi-agent-and-swarms/13-shared-memory-blackboard/code/main.py

| Tarea | Código |
|---|---|
| Comparte un pool de mensajes | `state = SharedState()` y luego `state.append(<msg>)` |
| Corre un orden fijo | `StaticOrchestrator(<order>).run(team, state)` |
| Deja que el agente elija el siguiente | `HandoffOrchestrator("<start>").run(team, state)` |
| Deja que un selector elija el siguiente | `LLMSelectorOrchestrator("<start>", round_robin_selector)` |
| Traspasa con una herramienta | `def transfer_to_refunds() -> "Agent": return refund_agent` |
| Corre un chat grupal | `run_groupchat(AGENTS, <selector>, max_rounds=8, label="<label>")` |
| Reparte trabajo entre agentes | `threading.Thread(target=w.run, args=(sq, results, i))` |
| Publica a un topic | `bb.publish("<writer>", "<topic>", "<content>", "<prompt>")` |

## Vota, persiste y protege
type: task-table
from: phases/16-multi-agent-and-swarms/14-consensus-and-bft/code/main.py, phases/16-multi-agent-and-swarms/22-production-scaling-queues-checkpoints/code/main.py, phases/16-multi-agent-and-swarms/23-failure-modes-mast-groupthink/code/main.py

| Tarea | Código |
|---|---|
| Cuenta votos | `plurality(votes)` |
| Pondera votos por confianza | `cp_wbft(votes, threshold=0.5)` |
| Elección sin líder | `decentllms(votes)` |
| Guarda un checkpoint | `store.write(thread_id, super_step, dict(state))` |
| Reanuda tras una caída | `store.latest(thread_id)` |
| Dale una cola a un agente | `AgentQueue("<agent_id>").enqueue(<msg>)` |
| Detén una tormenta de reintentos | `if not breaker.allow(): ...` y luego `breaker.record(ok)` |

## Una corrida del supervisor
type: flow
from: phases/16-multi-agent-and-swarms/05-supervisor-orchestrator-pattern/code/main.py, phases/16-multi-agent-and-swarms/05-supervisor-orchestrator-pattern/docs/en.md

1. **Lead**: `plan(query)` parte la consulta en subpreguntas.
2. **Lead**: inicia un hilo `Worker` por cada subpregunta.
3. **Worker**: arranca de un contexto fresco con una pregunta estrecha.
4. **Worker**: escribe un `WorkerResult` con resumen y `tokens_spent`.
5. **Lead**: hace join de todos los hilos. El tiempo de pared es ~el trabajador más lento.
6. **Lead**: `synthesize(query, results)` mezcla las respuestas.
7. **Lead**: reporta `wall_clock_seconds`, `total_tokens` y `worker_count`.

## Bucle de traspaso (estilo Swarm)
type: annotated-code
lang: python
from: phases/16-multi-agent-and-swarms/11-handoffs-and-routines/code/main.py

```python
def run_swarm(start_agent: Agent, user_messages: list[str]) -> list[Msg]:
    history: list[Msg] = []
    active = start_agent                      # quién sostiene el chat
    for user in user_messages:
        history.append(Msg(role="user", content=user))
        out = scripted_router(active, user)   # sustituye a un LLM
        if isinstance(out, Agent):            # una herramienta devolvió un agente
            history.append(
                Msg(role="assistant", content=f"(handoff to {out.name})", sender=active.name)
            )
            active = out                      # cambia el agente activo
            out = scripted_router(active, user)
        history.append(Msg(role="assistant", content=str(out), sender=active.name))
    return history                            # nada persiste
```

## Voto ponderado por confianza
type: annotated-code
lang: python
from: phases/16-multi-agent-and-swarms/14-consensus-and-bft/code/main.py

```python
def cp_wbft(votes: list[Vote], threshold: float = 0.5):
    weights: dict[str, float] = {}
    rep: dict[str, str] = {}
    for v in votes:
        key = v.canonical()                   # agrupa respuestas iguales
        weights[key] = weights.get(key, 0.0) + v.confidence
        rep.setdefault(key, v.answer)
    total = sum(weights.values()) or 1.0
    winner_key = max(weights, key=weights.get)
    if weights[winner_key] / total < threshold:
        return None, weights                  # demasiado débil: reintenta o escala
    return rep[winner_key], weights
```

## Elige un patrón
type: concepts
from: phases/16-multi-agent-and-swarms/01-why-multi-agent/docs/en.md, phases/16-multi-agent-and-swarms/05-supervisor-orchestrator-pattern/docs/en.md, phases/16-multi-agent-and-swarms/06-hierarchical-architecture/docs/en.md, phases/16-multi-agent-and-swarms/10-group-chat-speaker-selection/docs/en.md, phases/16-multi-agent-and-swarms/11-handoffs-and-routines/docs/en.md, phases/16-multi-agent-and-swarms/13-shared-memory-blackboard/docs/en.md

- **Pipeline**: cada agente transforma y pasa. Una etapa fallida bloquea el resto.
- **Fan-out / fan-in**: parte en agentes paralelos, luego mezcla. Para subtareas independientes.
- **Supervisor**: el lead planea, delega y sintetiza. Incorrecto para tareas secuenciales.
- **Jerárquico**: supervisores sobre supervisores. Solo las hojas trabajan.
- **Chat grupal**: los peers comparten un pool. Un selector elige al siguiente hablante.
- **Traspaso**: el agente activo llama una herramienta que devuelve el siguiente agente.
- **Pizarra**: pub/sub por tema. Gana con muchos agentes en corridas largas.
- **Agente único**: bajo 20 llamadas de herramienta y 100k tokens, quédate con uno solo.

## Valores por defecto en el código
type: defaults
from: phases/16-multi-agent-and-swarms/04-primitive-model/code/main.py, phases/16-multi-agent-and-swarms/10-group-chat-speaker-selection/code/main.py, phases/16-multi-agent-and-swarms/14-consensus-and-bft/code/main.py, phases/16-multi-agent-and-swarms/15-voting-debate-topology/code/main.py, phases/16-multi-agent-and-swarms/23-failure-modes-mast-groupthink/code/main.py

| Ajuste | Valor por defecto | Nota |
|---|---|---|
| `max_steps` | 10 | En cada `run` del orquestador |
| `max_rounds` | 8 | Tope de la demo de chat grupal |
| `TERMINATE` | TERMINATE | Token que termina un chat grupal |
| `threshold` | 0.5 | Proporción de aceptación de `cp_wbft` |
| `rounds` | 2 | Rondas de debate de topología de grafo |
| `failure_threshold` | 0.5 | El breaker abre sobre esta tasa de error |
| `window_size` | 20 | Resultados del breaker en la ventana |
| `open_cooldown_s` | 0.5 | Segundos antes de semipararse |

## Solución de problemas
type: troubleshooting
from: phases/16-multi-agent-and-swarms/05-supervisor-orchestrator-pattern/docs/en.md, phases/16-multi-agent-and-swarms/06-hierarchical-architecture/docs/en.md, phases/16-multi-agent-and-swarms/10-group-chat-speaker-selection/docs/en.md, phases/16-multi-agent-and-swarms/11-handoffs-and-routines/docs/en.md, phases/16-multi-agent-and-swarms/13-shared-memory-blackboard/docs/en.md, phases/16-multi-agent-and-swarms/14-consensus-and-bft/docs/en.md, phases/16-multi-agent-and-swarms/23-failure-modes-mast-groupthink/docs/en.md, phases/16-multi-agent-and-swarms/15-voting-debate-topology/docs/en.md, phases/16-multi-agent-and-swarms/04-primitive-model/code/main.py

| Síntoma | Causa | Arreglo |
|---|---|---|
| Un agente habla cada turno | Orador dominante en el selector | Agrega balance de hablantes al selector |
| El contexto crece cada turno | Cada agente lee cada mensaje | Dale proyecciones a los agentes |
| Dos agentes se pasan el traspaso | Bucle de traspaso | Pon un tope de `max_steps` en el orquestador |
| Un número equivocado se propaga a todos | Envenenamiento de memoria en el estado compartido | Procedencia, append only, verificador de solo lectura |
| La mayoría está equivocada juntos | Monocultura, mismo modelo base | Mezcla modelos base |
| Los trabajadores investigan el objetivo equivocado | La división del manager se desvió del objetivo | Agrega un trabajador de pregunta canaria |
| Los trabajadores discrepan, gana un lado | Conflicto silencioso en la síntesis | Re-pregunta o reporta la discrepancia |
| La carga downstream crece 10x | Tormenta de reintentos | Circuit breaker, reintentos con tope |

## Glosario
type: glossary
from: phases/16-multi-agent-and-swarms/14-consensus-and-bft/docs/en.md, phases/16-multi-agent-and-swarms/23-failure-modes-mast-groupthink/docs/en.md, phases/16-multi-agent-and-swarms/24-evaluation-coordination-benchmarks/docs/en.md, phases/16-multi-agent-and-swarms/22-production-scaling-queues-checkpoints/docs/en.md

- **BFT**: Byzantine fault tolerance. Tolera `f < n/3` nodos defectuosos.
- **CP-WBFT**: Confidence-Probed Weighted BFT. Votos ponderados por confianza.
- **MAST**: Taxonomía de fallos. Especificación, coordinación, verificación.
- **MARBLE**: MultiAgentBench. Topologías star, chain, tree y graph.
- **Super-paso**: Unidad de trabajo entre dos checkpoints.
- **Patrón outbox**: escribe primero la intención del efecto secundario. Un ejecutor separado la corre.

## Preguntas y respuestas
type: qa
from: phases/16-multi-agent-and-swarms/05-supervisor-orchestrator-pattern/docs/en.md, phases/16-multi-agent-and-swarms/13-shared-memory-blackboard/docs/en.md, phases/16-multi-agent-and-swarms/14-consensus-and-bft/docs/en.md, phases/16-multi-agent-and-swarms/15-voting-debate-topology/docs/en.md, phases/16-multi-agent-and-swarms/23-failure-modes-mast-groupthink/docs/en.md

- **¿Cuánto cuesta multi-agente?** Unas 15 veces los tokens de un agente único.
- **¿Por qué el verificador no puede escribir?** Un pool envenenado entonces no puede envenenarlo.
- **¿Qué umbral para 5 a 7 votantes?** 0.5 a 0.67. Por debajo, escala.
- **¿Más agentes u otros modelos?** Otros modelos. Tres modelos baten cinco copias de uno.
- **¿Cuál es el fallo más común?** Problemas de especificación, 41.77% de los fallos MAST.

## Consejos
type: tips
from: phases/16-multi-agent-and-swarms/04-primitive-model/docs/en.md, phases/16-multi-agent-and-swarms/06-hierarchical-architecture/docs/en.md, phases/16-multi-agent-and-swarms/14-consensus-and-bft/docs/en.md, phases/16-multi-agent-and-swarms/15-voting-debate-topology/docs/en.md, phases/16-multi-agent-and-swarms/22-production-scaling-queues-checkpoints/docs/en.md

- El estado compartido es la única parte con estado: busca bugs ahí.
- Mantén jerarquías de 2 niveles o menos.
- Acota las rondas de debate a 2 o 3.
- Con ~4 agentes en un grafo, sube el costo de coordinación.
- Usa E/S asíncrona para LLMs; los hilos cuestan ~1MB.
- Pon una clave de deduplicación en cada efecto secundario.