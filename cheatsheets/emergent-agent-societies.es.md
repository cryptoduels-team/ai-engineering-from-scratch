---
id: emergent-agent-societies
title: Negotiation, Simulation and Agent Economies
code: NS
subtitle: Contract Net, negociación con OG-Narrator, memoria de Smallville, teoría de la mente, valor de Shapley y subastas.
hue: 30
sources: phases/16-multi-agent-and-swarms/16-negotiation-bargaining, phases/16-multi-agent-and-swarms/17-generative-agents-simulation, phases/16-multi-agent-and-swarms/18-theory-of-mind-coordination, phases/16-multi-agent-and-swarms/21-agent-economies
source_hash: 9c7a6188a8e515ae
---

## Mercado de tareas Contract Net
type: flow
from: phases/16-multi-agent-and-swarms/16-negotiation-bargaining/docs/en.md, phases/16-multi-agent-and-swarms/16-negotiation-bargaining/code/main.py

1. **Coordinador**: divide la tarea en unidades.
2. **Coordinador**: envía `cfp` con la descripción de la tarea a los agentes.
3. **Participante**: responde con **propose** y `(price, eta, confidence)` o con **refuse**.
4. **Coordinador**: conserva las ofertas que respetan el presupuesto y el plazo.
5. **Coordinador**: elige la mejor relación confianza/precio y envía **accept-proposal**.
6. **Coordinador**: envía **reject-proposal** a los demás. Pueden optar a otras tareas.

## Mecanismos de negociación
type: concepts
from: phases/16-multi-agent-and-swarms/16-negotiation-bargaining/docs/en.md

- **OG-Narrator**: un generador determinista de ofertas calcula el precio. El LLM solo narra.
- **Generador de ofertas**: negociación de Rubinstein, estrategia de Zeuthen o reciprocidad en el precio.
- **Regla**: deja que el LLM narre. No dejes que el LLM calcule la oferta.
- **Propuesta estructurada**: el LLM redacta la oferta. Comprueba que se ajuste al esquema antes de enviarla.
- **Ocultamiento de CoT**: los ganadores calculan la estrategia en privado. El canal público muestra solo la oferta.
- **Efecto del personaje**: un perfil de negociador desesperado produce cerca de un 20% más de beneficio.

## Negociación en código
type: annotated-code
lang: python
from: phases/16-multi-agent-and-swarms/16-negotiation-bargaining/code/main.py

```python
state = BargainState(buyer_max=buyer_max, seller_min=seller_min)
og_narrator_bargain(state, rng, concession=0.35)  # oferta del comprador
seller_response(state, rng, concession=0.3)       # contraoferta del vendedor
move = max(1, int(concession * (state.seller_offer - prior)))
candidate = min(candidate, state.buyer_max)       # respeta el máximo propio
naive_llm_bargain(state, rng)          # varianza alta, a menudo fuera de la ZOPA
bench_deal_rate(buyer_fn, label, trials=1000)     # porcentaje de acuerdos
winner = max(feasible, key=lambda b: b.confidence / max(b.price, 1))
```

## Bucle del agente generativo
type: architecture
from: phases/16-multi-agent-and-swarms/17-generative-agents-simulation/docs/en.md, phases/16-multi-agent-and-swarms/17-generative-agents-simulation/code/main.py

```arch
node | obs | 1,1 | Observación | invitación de un vecino | client
node | stream | 2,1 | Flujo de memoria | registro de solo adición | store
node | retr | 3,1 | Recuperación | los k con más puntos | process
node | refl | 2,2 | Reflexión | añade la nueva creencia al flujo | model
node | plan | 3,2 | Plan | día, hora, acción | model
node | act | 4,2 | Acción | ir a HobbsCafe | process
edge | obs | stream | observa
edge | stream | retr | puntúa
edge | stream | refl | recuerdos clave
edge | refl | stream | reflexión
edge | retr | plan | top-k
edge | plan | act | ciclo
```

## Recuperación de recuerdos
type: annotated-code
lang: python
from: phases/16-multi-agent-and-swarms/17-generative-agents-simulation/code/main.py

```python
top = retrieve_top_k(stream, query="party cafe", tick=4, k=3)
recency = math.exp(-0.3 * (tick - m.ts))     # decaimiento exponencial por antigüedad
importance = m.importance / 10.0              # autoevaluación del 1 al 10
relevance = 0.6 if any(w in m.content.lower() for w in query.lower().split()) else 0.1
score = recency + importance + relevance  # ordena y conserva [:k]
a.reflect(tick)          # importancia >= 6 en los últimos 5 ciclos
a.update_plan(tick)      # la creencia añade Plan(tick=5, where="HobbsCafe")
action = a.act(tick)     # actúa en el ciclo previsto
```

## Teoría de la mente y coordinación
type: concepts
from: phases/16-multi-agent-and-swarms/18-theory-of-mind-coordination/docs/en.md, phases/16-multi-agent-and-swarms/18-theory-of-mind-coordination/code/main.py

- **Orden cero**: sin modelo de los otros. El agente actúa solo con sus propias observaciones.
- **Primer orden**: representa lo que cree cada agente. «Alice cree X».
- **Segundo orden**: representa creencias anidadas. «Alice cree que Bob cree X».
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
| Registro de reputación | `Reputation(alpha=0.95, floor=0.1)` |
| Actualiza tras una tarea | `rep.update(agent, quality)` |
| Elige según la reputación | `weighted_choice(agents, rep.weights(agents), rng)` |

## Ejecuta las demostraciones
type: command-table
from: phases/16-multi-agent-and-swarms/16-negotiation-bargaining/docs/en.md, phases/16-multi-agent-and-swarms/17-generative-agents-simulation/docs/en.md, phases/16-multi-agent-and-swarms/18-theory-of-mind-coordination/docs/en.md, phases/16-multi-agent-and-swarms/21-agent-economies/docs/en.md

| Comando | Qué hace |
|---|---|
| `python3 code/main.py` en 16-16 | Acuerdos: LLM sin estrategia ~65-75%, OG-Narrator ~85-95% |
| `python3 code/main.py` en 16-17 | 3 de 5 agentes convergen en la fiesta |
| `python3 code/main.py` en 16-18 | Duplicaciones: ~5% con ToM y ~35% con orden cero |
| `python3 code/main.py` en 16-21 | Elegir por reputación mejora la calidad un 10-20% |

## Valores por defecto en el código de la lección
type: defaults
from: phases/16-multi-agent-and-swarms/16-negotiation-bargaining/code/main.py, phases/16-multi-agent-and-swarms/17-generative-agents-simulation/code/main.py, phases/16-multi-agent-and-swarms/17-generative-agents-simulation/docs/en.md, phases/16-multi-agent-and-swarms/18-theory-of-mind-coordination/code/main.py, phases/16-multi-agent-and-swarms/21-agent-economies/code/main.py

| Ajuste | Valor por defecto | Nota |
|---|---|---|
| `max_rounds` | 5 | Rondas de negociación por ensayo |
| `concession` del comprador | 0.35 | El vendedor usa 0.3 |
| `trials` de negociación | 1000 | La prueba de ToM usa 200 |
| `k` de recuperación | 3 | Mejores recuerdos en el prompt |
| Umbral de reflexión | 150 | Suma de importancia de recuerdos pendientes |
| `max_turns` | 10 | Presupuesto de recolección de tokens ToM |
| `alpha` | 0.95 | Decaimiento de la reputación |
| `floor` | 0.1 | Reputación mínima |

## Números para recordar
type: concepts
from: phases/16-multi-agent-and-swarms/16-negotiation-bargaining/docs/en.md, phases/16-multi-agent-and-swarms/17-generative-agents-simulation/docs/en.md, phases/16-multi-agent-and-swarms/21-agent-economies/docs/en.md

- **OG-Narrator**: la tasa de acuerdos pasó del 26.67% al 88.88%.
- **Competencia**: en ~180k negociaciones ganaron los agentes que ocultaban su estrategia.
- **Pares simétricos**: resultados desiguales en cerca del 40% de los escenarios.
- **Smallville**: 25 agentes. 24 no tenían conocimiento de la fiesta.
- **Costo de Shapley**: N=3 tiene 6 permutaciones. N=10 tiene 3.6M.
- **Muestreo de Shapley**: 100-1000 permutaciones.

## Modos de fallo
type: troubleshooting
from: phases/16-multi-agent-and-swarms/16-negotiation-bargaining/docs/en.md, phases/16-multi-agent-and-swarms/17-generative-agents-simulation/docs/en.md, phases/16-multi-agent-and-swarms/18-theory-of-mind-coordination/docs/en.md, phases/16-multi-agent-and-swarms/21-agent-economies/docs/en.md

| Síntoma | Causa | Arreglo |
|---|---|---|
| Ofertas fuera de la zona de posible acuerdo (ZOPA) | El LLM calcula el precio | Generador determinista de ofertas |
| El rival conoce tu límite | Precio de reserva en una traza pública | Separa las notas privadas |
| Los agentes entran en tiendas cerradas | Incumplen reglas del entorno | Comprueba las reglas de forma explícita |
| Recuperación costosa | Exceso de recuerdos | Resume y elimina los menos importantes |
| Relaciones inventadas | Error en la reflexión | Incluye los ID de los recuerdos en el prompt |
| Coordinación solo en demos | Prompt disfrazado, sin control | Condición de control y `p < 0.05` |
| Creencia atribuida a otro agente | Contexto insuficiente | Guarda el estado ToM por separado |
| Un operador infla el crédito | Ataque Sybil | DIDs y costo de forja de la reputación |

## Preguntas
type: qa
from: phases/16-multi-agent-and-swarms/16-negotiation-bargaining/docs/en.md, phases/16-multi-agent-and-swarms/17-generative-agents-simulation/docs/en.md, phases/16-multi-agent-and-swarms/21-agent-economies/docs/en.md

- **¿Negocia mejor un modelo mayor?** No. Redacta mejor, pero comete errores estratégicos similares.
- **¿Por qué Contract Net admite más de 100 agentes?** Difunde tareas y recibe ofertas sin exigir un chat síncrono.
- **¿Qué parte de Smallville puedes quitar?** Ninguna. Cada ablación daña la verosimilitud.
- **¿Por qué una subasta de segundo precio?** Con agregación monótona, cada agente ofrece su valoración real.
- **¿Cuándo conviene una economía de agentes?** En redes abiertas con resultados verificables y tareas a largo plazo.

## Antes de entregar
type: tips
from: phases/16-multi-agent-and-swarms/16-negotiation-bargaining/docs/en.md, phases/16-multi-agent-and-swarms/17-generative-agents-simulation/docs/en.md, phases/16-multi-agent-and-swarms/21-agent-economies/docs/en.md

- Limita la negociación a 3-5 rondas. Si se estanca, recurre a un mediador.
- Rechaza al recibirlas las ofertas que queden fuera de la ZOPA.
- La memoria solo admite entradas nuevas, incluidas las correcciones.
- Registra los k recuerdos que más influyeron en cada acción.
- Empieza con reputación, no con tokens.
- Verifica antes de recompensar.