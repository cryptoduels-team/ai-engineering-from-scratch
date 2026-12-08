---
id: emergent-agent-societies
title: Negotiation, Simulation and Agent Economies
code: NS
subtitle: Contract Net, OG-Narrator bargaining, Smallville memory, Theory of Mind tests, Shapley credit and second-price auctions.
hue: 30
sources: phases/16-multi-agent-and-swarms/16-negotiation-bargaining, phases/16-multi-agent-and-swarms/17-generative-agents-simulation, phases/16-multi-agent-and-swarms/18-theory-of-mind-coordination, phases/16-multi-agent-and-swarms/21-agent-economies
source_hash: 9c7a6188a8e515ae
---

## Mercado de tareas Contract Net
type: flow
from: phases/16-multi-agent-and-swarms/16-negotiation-bargaining/docs/en.md, phases/16-multi-agent-and-swarms/16-negotiation-bargaining/code/main.py

1. **Manager**: descompone la tarea en unidades.
2. **Manager**: difunde `cfp` con la descripción de la tarea a los workers.
3. **Bidder**: devuelve un **propose** con `(price, eta, confidence)`, o un **refuse**.
4. **Manager**: conserva los bids con precio dentro del presupuesto y eta dentro del deadline.
5. **Manager**: elige el máximo de conf/price y envía **accept-proposal**.
6. **Manager**: envía **reject-proposal** a los perdedores. Ellos hacen bid en otras tareas.

## Mecanismos de negociación
type: concepts
from: phases/16-multi-agent-and-swarms/16-negotiation-bargaining/docs/en.md

- **OG-Narrator**: un generador determinista de ofertas calcula el precio. El LLM solo narra.
- **Generador de ofertas**: bargaining de Rubinstein, estrategia de Zeuthen o tit-for-tat sobre el precio.
- **Regla**: deja que el LLM narre. No dejes que el LLM calcule la oferta.
- **Propuesta estructurada**: el LLM la redacta. Valídala contra un schema antes de enviarla.
- **Ocultamiento de CoT**: los ganadores calculan la estrategia en privado. El canal público muestra solo la oferta.
- **Manipulación de persona**: una persona desesperada da unos 20% más de payoff.

## Bargaining en el código
type: annotated-code
lang: python
from: phases/16-multi-agent-and-swarms/16-negotiation-bargaining/code/main.py

```python
state = BargainState(buyer_max=buyer_max, seller_min=seller_min)
og_narrator_bargain(state, rng, concession=0.35)  # buyer offer
seller_response(state, rng, concession=0.3)       # seller counter
move = max(1, int(concession * (state.seller_offer - prior)))
candidate = min(candidate, state.buyer_max)       # never past own max
naive_llm_bargain(state, rng)          # high variance, often outside ZOPA
bench_deal_rate(buyer_fn, label, trials=1000)     # deal rate in percent
winner = max(feasible, key=lambda b: b.confidence / max(b.price, 1))
```

## Loop del agente generativo
type: architecture
from: phases/16-multi-agent-and-swarms/17-generative-agents-simulation/docs/en.md, phases/16-multi-agent-and-swarms/17-generative-agents-simulation/code/main.py

```arch
node | obs | 1,1 | Observation | invitation from a neighbor | client
node | stream | 2,1 | Memory stream | append-only log | store
node | retr | 3,1 | Retrieval | top-k by combined score | process
node | refl | 2,2 | Reflection | new belief back into the stream | model
node | plan | 3,2 | Plan | day, hour, action | model
node | act | 4,2 | Act | move to HobbsCafe | process
edge | obs | stream | observe
edge | stream | retr | score
edge | stream | refl | important memories
edge | refl | stream | reflection entry
edge | retr | plan | top-k
edge | plan | act | tick
```

## Retrieval de memoria
type: annotated-code
lang: python
from: phases/16-multi-agent-and-swarms/17-generative-agents-simulation/code/main.py

```python
top = retrieve_top_k(stream, query="party cafe", tick=4, k=3)
recency = math.exp(-0.3 * (tick - m.ts))     # exponential decay by age
importance = m.importance / 10.0              # self-rated 1 to 10
relevance = 0.6 if any(w in m.content.lower() for w in query.lower().split()) else 0.1
score = recency + importance + relevance  # sorted, keep [:k]
a.reflect(tick)          # importance >= 6 in the last 5 ticks
a.update_plan(tick)      # belief adds Plan(tick=5, where="HobbsCafe")
action = a.act(tick)     # move when the plan tick arrives
```

## Theory of Mind y coordinación
type: concepts
from: phases/16-multi-agent-and-swarms/18-theory-of-mind-coordination/docs/en.md, phases/16-multi-agent-and-swarms/18-theory-of-mind-coordination/code/main.py

- **Orden cero**: sin modelo de los otros. El agente actúa solo con sus propias observaciones.
- **Primer orden**: un modelo de las creencias de cada otro agente. "Alice cree X."
- **Segundo orden**: creencias recursivas. "Alice cree que Bob cree X."
- **Estado ToM**: el atributo `other_models`. Guárdalo como `{agent_id: belief_list}`.
- **Métricas de Riedl**: diferenciación ligada a identidad, complementariedad dirigida a objetivos, sinergia de orden superior.
- **Señales reales**: complementariedad en el tiempo, anticipación y corrección hasta el turno T+2.
- **Demo**: `run_trial(n_agents, n_boxes, tom, seed, max_turns=10)` cuenta duplicaciones.

## Mecanismos de economía en el código
type: task-table
from: phases/16-multi-agent-and-swarms/21-agent-economies/code/main.py, phases/16-multi-agent-and-swarms/21-agent-economies/docs/en.md

| Tarea | Código |
|---|---|
| Shapley exacto, N pequeño | `shapley_exact(value_fn, agents)` |
| Shapley muestreado | `shapley_sampled(value_fn, agents, samples, rng)` |
| Subasta veraz | `second_price(bids)` |
| El ganador paga | `payment = sorted_bids[1].value` |
| Store de reputación | `Reputation(alpha=0.95, floor=0.1)` |
| Actualiza tras una tarea | `rep.update(agent, quality)` |
| Ruta por reputación | `weighted_choice(agents, rep.weights(agents), rng)` |

## Corre las demos
type: command-table
from: phases/16-multi-agent-and-swarms/16-negotiation-bargaining/docs/en.md, phases/16-multi-agent-and-swarms/17-generative-agents-simulation/docs/en.md, phases/16-multi-agent-and-swarms/18-theory-of-mind-coordination/docs/en.md, phases/16-multi-agent-and-swarms/21-agent-economies/docs/en.md

| Comando | Qué hace |
|---|---|
| `python3 code/main.py` en 16-16 | LLM ingenuo ~65-75% de deals, OG-Narrator ~85-95% |
| `python3 code/main.py` en 16-17 | 3 de 5 agentes convergen en la fiesta |
| `python3 code/main.py` en 16-18 | ToM duplica ~5%, orden cero ~35% |
| `python3 code/main.py` en 16-21 | El routing por reputación da 10-20% de ganancia de calidad |

## Valores por defecto en el código de la lección
type: defaults
from: phases/16-multi-agent-and-swarms/16-negotiation-bargaining/code/main.py, phases/16-multi-agent-and-swarms/17-generative-agents-simulation/code/main.py, phases/16-multi-agent-and-swarms/17-generative-agents-simulation/docs/en.md, phases/16-multi-agent-and-swarms/18-theory-of-mind-coordination/code/main.py, phases/16-multi-agent-and-swarms/21-agent-economies/code/main.py

| Ajuste | Valor por defecto | Nota |
|---|---|---|
| `max_rounds` | 5 | Rondas de bargaining por trial |
| `concession` del comprador | 0.35 | El vendedor usa 0.3 |
| `trials` del bargain | 1000 | El bench ToM usa 200 |
| `k` del retrieval | 3 | Memorias top-k en el prompt |
| Trigger de reflection | 150 | Suma de importancia de memorias no procesadas |
| `max_turns` | 10 | Presupuesto de recolección de tokens ToM |
| `alpha` | 0.95 | Decaimiento de la reputación |
| `floor` | 0.1 | Score de reputación más bajo |

## Números para recordar
type: concepts
from: phases/16-multi-agent-and-swarms/16-negotiation-bargaining/docs/en.md, phases/16-multi-agent-and-swarms/17-generative-agents-simulation/docs/en.md, phases/16-multi-agent-and-swarms/21-agent-economies/docs/en.md

- **OG-Narrator**: deal rate de 26.67% a 88.88%.
- **Competencia**: ~180k negociaciones. Ganaron los agentes que ocultaban.
- **Pares simétricos**: resultados inequitativos en cerca del 40% de los escenarios.
- **Smallville**: 25 agentes. 24 no tenían conocimiento de la fiesta.
- **Costo de Shapley**: N=3 tiene 6 permutaciones. N=10 tiene 3.6M.
- **Muestreo de Shapley**: 100-1000 orderings.

## Modos de fallo
type: troubleshooting
from: phases/16-multi-agent-and-swarms/16-negotiation-bargaining/docs/en.md, phases/16-multi-agent-and-swarms/17-generative-agents-simulation/docs/en.md, phases/16-multi-agent-and-swarms/18-theory-of-mind-coordination/docs/en.md, phases/16-multi-agent-and-swarms/21-agent-economies/docs/en.md

| Síntoma | Causa | Arreglo |
|---|---|---|
| Ofertas fuera del ZOPA | El LLM calcula el precio | Generador determinista de ofertas |
| La contraparte conoce tu límite | Precio de reserva en un trace visible | Scratchpad privado separado |
| Los agentes entran a stores cerrados | Errores de norma espacial | Detecta violaciones de norma explícitamente |
| El costo del retrieval crece | Overflow de memoria | Sumariza-y-poda, decae la baja importancia |
| Relaciones inventadas | Alucinación de reflection | Pon los ids de memorias fuente en el prompt |
| Coordinación solo en demos | Prompt disfrazado, sin control | Condición de control y `p < 0.05` |
| Creencia atada al agente equivocado | Horizonte largo, límites de contexto | Store ToM explícito o externo |
| Un operador infla el crédito | Ataque Sybil | DIDs y costo de forja de la reputación |

## Preguntas
type: qa
from: phases/16-multi-agent-and-swarms/16-negotiation-bargaining/docs/en.md, phases/16-multi-agent-and-swarms/17-generative-agents-simulation/docs/en.md, phases/16-multi-agent-and-swarms/21-agent-economies/docs/en.md

- **¿Un modelo más grande negocia mejor?** No. Escribe mejor lenguaje con errores estratégicos similares.
- **¿Por qué Contract Net escala más allá de 100 workers?** Es broadcast-and-respond, no chat sincrónico.
- **¿Qué parte de Smallville puedes quitar?** Ninguna. Cada ablación daña la verosimilitud.
- **¿Por qué segunda precio?** Bajo agregación monótona, los agentes hacen bid por su valor verdadero.
- **¿Cuándo tienen sentido las economías de agentes?** Redes abiertas, outputs verificables, trabajo de horizonte largo.

## Checklist de ship
type: tips
from: phases/16-multi-agent-and-swarms/16-negotiation-bargaining/docs/en.md, phases/16-multi-agent-and-swarms/17-generative-agents-simulation/docs/en.md, phases/16-multi-agent-and-swarms/21-agent-economies/docs/en.md

- Acota el bargaining a 3-5 rondas. Escala a un mediador en deadlock.
- Rechaza ofertas fuera del ZOPA en la frontera del protocolo.
- La memoria es append-only. Las correcciones son entradas nuevas.
- Loggea las memorias top-k que impulsaron cada acción.
- Empieza con reputación, no con tokens.
- Verifica antes de recompensar.