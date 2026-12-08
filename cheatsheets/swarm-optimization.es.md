---
id: swarm-optimization
title: Swarm Optimization and MARL for Agents
code: SM
subtitle: PSO and ACO for prompts and routing, queue swarms, and MADDPG, QMIX, MAPPO and self-play set side by side.
hue: 160
sources: phases/16-multi-agent-and-swarms/19-swarm-optimization-pso-aco, phases/16-multi-agent-and-swarms/20-marl-maddpg-qmix-mappo, phases/16-multi-agent-and-swarms/09-parallel-swarm-networks, phases/09-reinforcement-learning/10-multi-agent-rl
source_hash: 9890d657357bead1
---

## PSO vs ACO
type: comparison
from: phases/16-multi-agent-and-swarms/19-swarm-optimization-pso-aco/docs/en.md, phases/16-multi-agent-and-swarms/19-swarm-optimization-pso-aco/code/main.py

| Factor | PSO | ACO |
|---|---|---|
| Problema | Espacio de búsqueda continuo | Routing o selección de ruta |
| Memoria | `p_best` y `g_best` | Pheromone por tipo-de-tarea × agente |
| Uso del agente | LMPSO, Model Swarms | Routing AMRO-S |
| Ganancia reportada | 13.3% sobre 12 baselines | Speedup 4.7x |
| Población | 10-30 partículas | 3 agentes, 4 tipos de tarea en el demo |
| Regla de actualización | Inercia + cognitiva + social | Decaimiento, luego depósito con gate |
| Función del demo | `run_lmpso()` | `run_amro_s()` |

## Algoritmos MARL
type: comparison
from: phases/16-multi-agent-and-swarms/20-marl-maddpg-qmix-mappo/docs/en.md, phases/16-multi-agent-and-swarms/20-marl-maddpg-qmix-mappo/code/main.py

| Factor | MADDPG | QMIX | MAPPO |
|---|---|---|---|
| Año, sede | NeurIPS 2017 | ICML 2018 | NeurIPS 2022 |
| Setting | Coop, competitivo, mixto | Solo cooperativo | Cooperativo |
| Señal de entrenamiento | El critic por agente ve todas las acciones | Mixer monotono de Qs por agente | Función de valor centralizada |
| Tipo de política | Off-policy | Off-policy | PPO on-policy |
| Testbed | Particle World | SMAC | Football, Hanabi, MPE |
| Límite | Pasados ~10 agentes los crecen los critics | La recompensa debe ser monotona | Baseline por defecto a batir |
| Demo | `run_maddpg_style` | `run_qmix_style` | `run_mappo_style` |

## Regímenes MARL
type: comparison
from: phases/09-reinforcement-learning/10-multi-agent-rl/docs/en.md

| Factor | IQL / IPPO | CTDE | Self-play | League play |
|---|---|---|---|---|
| Idea | Los demás son el entorno | Critic central, política local | Copia del yo pasado | Población de políticas pasadas |
| Encaja | Tareas débilmente acopladas | Navegación cooperativa | Juegos de suma cero | Ciclos de estrategia |
| Ejemplos | Independent Q | MADDPG, COMA, MAPPO, QMIX | AlphaZero | AlphaStar |
| Nota | Convergencia teórica: ninguna | Paradigma moderno más común | Puede quedarse en un ciclo de dominancia | Añade exploiters y main exploiters |

## Swarm de colas vs asignación fija
type: comparison
from: phases/16-multi-agent-and-swarms/09-parallel-swarm-networks/docs/en.md, phases/16-multi-agent-and-swarms/09-parallel-swarm-networks/code/main.py

| Factor | Secuencial | Asignación fija | Swarm |
|---|---|---|---|
| Quién elige trabajo | Un worker | Id de worker pre-asignado | Los workers tiran de una cola compartida |
| Función | `run_sequential` | `run_fixed_assignment` | `run_swarm` |
| Balance de carga | Ninguno | Los workers rápidos quedan ociosos | Automático |
| Encaja | Solo baseline | Duraciones conocidas por adelantado | Muchas tareas independientes |
| Punto débil | Wall-clock time | El worker 0 recibe todas las tareas lentas | Ordenación y debugging |

## Cuándo usar cada método
type: concepts
from: phases/16-multi-agent-and-swarms/19-swarm-optimization-pso-aco/docs/en.md, phases/16-multi-agent-and-swarms/20-marl-maddpg-qmix-mappo/docs/en.md, phases/16-multi-agent-and-swarms/09-parallel-swarm-networks/docs/en.md, phases/09-reinforcement-learning/10-multi-agent-rl/docs/en.md

- **PSO**: parámetros continuos, fitness automática barata, población 10-30.
- **ACO**: routing que se repite en el tiempo y necesita evidencia interpretable.
- **Ninguno**: la fitness requiere revisión humana, o la latencia debe ser estricta.
- **Algoritmo genético**: espacio combinatorio discreto que PSO no cubre.
- **Swarm**: muchas tareas independientes con duración variable.
- **Supervisor**: la tarea necesita un plan global coherente.
- **MAPPO**: empieza aquí para MARL cooperativo.
- **Self-play**: juegos de suma cero. League play cuando las estrategias ciclan.

## Ejecutar los patrones
type: task-table
from: phases/16-multi-agent-and-swarms/19-swarm-optimization-pso-aco/code/main.py, phases/16-multi-agent-and-swarms/20-marl-maddpg-qmix-mappo/code/main.py, phases/16-multi-agent-and-swarms/09-parallel-swarm-networks/code/main.py, phases/09-reinforcement-learning/10-multi-agent-rl/code/main.py, phases/16-multi-agent-and-swarms/19-swarm-optimization-pso-aco/docs/en.md

| Tarea | Código |
|---|---|
| Ejecutar el demo de cualquier lección | `python3 code/main.py` |
| PSO sobre 2 parámetros de prompt | `history = run_lmpso()` |
| Routing ACO vs aleatorio | `run_amro_s(n_tasks=200, seed=0)` |
| Imprimir el rastro | `print_pheromone_table(router)` |
| Pasos-a-meta por estilo MARL | `bench(label, runner)` sobre 500 ensayos |
| Tirar de una cola compartida | `run_swarm(tasks, n_workers)` |
| Independent Q en la grilla | `independent_q(episodes=1500)` |
| Q conjunta sobre 16 acciones | `joint_q_learning(episodes=1500)` |

## Actualización PSO
type: annotated-code
lang: python
from: phases/16-multi-agent-and-swarms/19-swarm-optimization-pso-aco/code/main.py

```python
w, c1, c2 = 0.6, 1.2, 1.2                  # inertia, cognitive, social
r1, r2 = rng.random(), rng.random()
cognitive = c1 * r1 * (p.p_best[d] - p.x[d])
social = c2 * r2 * (g_best_x[d] - p.x[d])
p.v[d] = w * p.v[d] + cognitive + social
p.x[d] += p.v[d]
p.x[d] = max(bounds[d][0], min(bounds[d][1], p.x[d]))  # clamp to bounds
f = fitness(p.x)                           # only an evaluator, no gradient
if f > p.p_best_fit:                       # then check g_best_fit
```

## Router ACO
type: annotated-code
lang: python
from: phases/16-multi-agent-and-swarms/19-swarm-optimization-pso-aco/code/main.py

```python
router = PheromoneRouter(task_types, agents)   # every trail starts at 1.0
aco_agent = router.choose(tt, rng)             # sample by pheromone weight
aq = simulate_task(aco_agent, tt, rng)
router.deposit(tt, aco_agent, aq)
self.pheromones[task_type][a] *= (1.0 - self.decay)    # all agents decay
if quality >= self.quality_threshold:                   # quality gate
    self.pheromones[task_type][agent] += self.reinforce * quality
```

## Patrón CTDE
type: architecture
from: phases/16-multi-agent-and-swarms/20-marl-maddpg-qmix-mappo/docs/en.md, phases/09-reinforcement-learning/10-multi-agent-rl/docs/en.md

```arch
node | state | 1,1 | Global state | all obs + joint action | store
node | critic | 2,1 | Centralized critic | training time only | model
node | o1 | 1,2 | Agent 1 obs | o_i |
node | a1 | 2,2 | Actor 1 | mu_i(o_i) | process
node | o2 | 3,2 | Agent 2 obs | o_i |
node | a2 | 4,2 | Actor 2 | mu_i(o_i) | process
edge | state | critic | train
edge | critic | a1 | gradient
edge | o1 | a1 | deploy
edge | o2 | a2 | deploy
edge | critic | a2 | gradient
```

## Valores por defecto en el código de la lección
type: defaults
from: phases/16-multi-agent-and-swarms/19-swarm-optimization-pso-aco/code/main.py, phases/09-reinforcement-learning/10-multi-agent-rl/code/main.py

| Ajuste | Valor por defecto | Nota |
|---|---|---|
| `n_particles` | 20 | Población de `run_lmpso` |
| `iterations` | 30 | Iteraciones de PSO |
| `decay` | 0.05 | Decaimiento de pheromone por depósito |
| `reinforce` | 0.2 | El depósito es reinforce por calidad |
| `quality_threshold` | 0.6 | Sin depósito por debajo |
| `n_tasks` | 200 | Tareas ruteadas en `run_amro_s` |
| `epsilon` | 0.15 | Exploración en `independent_q` |
| `gamma` | 0.95 | Descuento, con `alpha` 0.1 |

## Modos de fallo
type: troubleshooting
from: phases/16-multi-agent-and-swarms/19-swarm-optimization-pso-aco/docs/en.md, phases/16-multi-agent-and-swarms/09-parallel-swarm-networks/docs/en.md, phases/09-reinforcement-learning/10-multi-agent-rl/docs/en.md, phases/16-multi-agent-and-swarms/20-marl-maddpg-qmix-mappo/docs/en.md

| Síntoma | Causa | Arreglo |
|---|---|---|
| El router se traba en un agente malo | Un agente rápido-malo consiguió pheromone | Gate de calidad en los depósitos |
| La mejor fitness diverge | Drift catastrófico tras un cambio de datos | Resetea o duplica la tasa de decaimiento |
| El swarm olvida buenas soluciones | Decaimiento demasiado rápido | Decaimiento más lento, monitoriza la mejor fitness |
| Las tareas largas nunca corren | Hambruna de cola | Cola de prioridad con aging |
| El output de una tarea aparece dos veces | El worker crasheó a mitad | Workers idempotentes, cola durable |
| Los agentes se persiguen entre sí | Drift de política, no estacionariedad | Critic centralizado, learning rates lentos |
| El replay viejo daña el aprendizaje | Transiciones de oponentes obsoletos | Reetiqueta o pondera por recencia |
| Los agentes de subasta pujan cero | Reward hacking vía coordinación | Diseño de recompensa cuidadoso, restricciones |

## Preguntas
type: qa
from: phases/16-multi-agent-and-swarms/19-swarm-optimization-pso-aco/docs/en.md, phases/16-multi-agent-and-swarms/20-marl-maddpg-qmix-mappo/docs/en.md, phases/09-reinforcement-learning/10-multi-agent-rl/docs/en.md

- **¿Por qué gradient-free para prompts?** Un prompt es un string discreto. PSO y ACO solo necesitan un evaluador.
- **¿Cuánto cuesta un PSO de 20 partículas y 50 iteraciones?** Unos $20 a ~$0.02 por llamada.
- **¿Por qué QMIX descentraliza?** El mixing monotono deja que cada agente tome su propio argmax.
- **¿Por qué no entrenar MARL para agentes LLM?** La mayoría de sistemas hacen prompt de políticas. Entrena solo con datos, recompensa e infraestructura.
- **¿Por qué el demo de Q conjunta escala lento?** Su espacio de acciones es `|A|² = 16` para dos agentes.

## Checklist de envío
type: tips
from: phases/16-multi-agent-and-swarms/19-swarm-optimization-pso-aco/docs/en.md, phases/16-multi-agent-and-swarms/20-marl-maddpg-qmix-mappo/docs/en.md, phases/16-multi-agent-and-swarms/09-parallel-swarm-networks/docs/en.md

- Empieza con 10-20 partículas y 20-50 iteraciones.
- Logea pheromones o g_best por iteración.
- Emite una métrica de coste por iteración.
- Da un trace ID a cada tarea del swarm. Aplica back-pressure cuando la cola crezca.
- Deja que la ruta de ejecución vea solo `o_i`.
- Logea el stream de observación y acción de cada agente.