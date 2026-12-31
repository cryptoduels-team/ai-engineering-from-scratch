---
id: marl-sim-to-real
title: Multi-Agent RL and Sim-to-Real
code: MR
subtitle: CTDE, descomposición del valor, juego contra uno mismo, aleatorización del dominio y acciones de modelos VLA.
hue: 60
sources: phases/09-reinforcement-learning/10-multi-agent-rl, phases/09-reinforcement-learning/11-sim-to-real-transfer, phases/16-multi-agent-and-swarms/20-marl-maddpg-qmix-mappo, phases/12-multimodal-ai/21-embodied-vlas-openvla-pi0-groot
source_hash: 8c321f58504cb71c
---

## Ideas centrales y fórmulas
type: concepts
from: phases/09-reinforcement-learning/10-multi-agent-rl/docs/en.md, phases/16-multi-agent-and-swarms/20-marl-maddpg-qmix-mappo/docs/en.md, phases/09-reinforcement-learning/11-sim-to-real-transfer/docs/en.md, phases/12-multimodal-ai/21-embodied-vlas-openvla-pi0-groot/docs/en.md

- **Juego de Markov**: $(S, A_1, \ldots, A_n, P, R_1, \ldots, R_n)$. Cada agente tiene su recompensa.
- **Tipos de recompensa**: idéntico es cooperativo, suma cero es adversarial, mixto es de suma general.
- **No-estacionariedad**: $P(s' \mid s, a_i)$ depende de $\pi_{-i}$, que cambia.
- **CTDE**: crítico $Q(s, a_1, \ldots, a_n)$ en entrenamiento; la política $\pi_i$ solo lee $o_i$.
- **QMIX**: $Q_{\text{tot}} = f(Q_1, \ldots, Q_n)$ con $\partial f / \partial Q_i \ge 0$.
- **COMA**: ventaja = mi Q menos el Q esperado sobre mi propia acción.
- **Brecha de realidad**: diferencia entre la física o la sensórica de la simulación y la real.
- **Presupuesto de control**: un bucle a 30 Hz da 33 ms por acción.

## MADDPG, QMIX, MAPPO
type: comparison
from: phases/16-multi-agent-and-swarms/20-marl-maddpg-qmix-mappo/docs/en.md, phases/09-reinforcement-learning/10-multi-agent-rl/docs/en.md

| Factor | MADDPG | QMIX | MAPPO |
|---|---|---|---|
| Año | 2017 | 2018 | 2022 |
| Idea | Crítico por agente ve todas las obs y acciones | Mezcla monótona de Qs | PPO con valor centralizado |
| Entorno | Cooperativo, competitivo, mixto | Solo cooperativo | Cooperativo |
| Testbed | Particle World | SMAC | Particle-world, SMAC, Football, Hanabi, MPE |
| Aprendizaje | Off-policy, DDPG | Descomposición de valor | On-policy, PPO |
| Rasgo clave | El crítico crece con N, ~10 agentes | Monótono estricto | Estable, ajuste mínimo |
| Estado | Introdujo CTDE | Dominante en SMAC | Línea base cooperativa por defecto |

## CTDE: entrena central, actúa local
type: architecture
from: phases/16-multi-agent-and-swarms/20-marl-maddpg-qmix-mappo/docs/en.md, phases/09-reinforcement-learning/10-multi-agent-rl/docs/en.md

```arch
node | o1 | 1,1 | Obs del agente 1 | solo local | client
node | o2 | 1,2 | Obs del agente 2 | solo local | client
node | act1 | 2,1 | Actor 1 | mapea su obs a acción | model
node | act2 | 2,2 | Actor 2 | mapea su obs a acción | model
node | env | 3,1 | Entorno | acción conjunta, recompensa compartida
node | critic | 3,2 | Crítico centralizado | todas las obs y acciones, solo entrenamiento | process
edge | o1 | act1 |
edge | o2 | act2 |
edge | act1 | env | acción
edge | act2 | env | acción
edge | env | critic | recompensa
edge | critic | act1 | gradiente
edge | critic | act2 | gradiente
```

## Receta sim-to-real (cuadrúpedo)
type: flow
from: phases/09-reinforcement-learning/11-sim-to-real-transfer/docs/en.md

1. **Simulación**: simulador masivamente paralelo; gravedad, fricción, ganancias de motor y carga aleatorizadas.
2. **Teacher**: entrena con información privilegiada, mapa de terreno y velocidad verdadera del cuerpo.
3. **Student**: destila del teacher solo con propiocepción.
4. **Adapta**: adaptación de observación opcional con autoencoder sobre IMU real.
5. **Despliegue**: sin ajuste en 10+ entornos.
6. **Respaldo**: minutos de ajuste fino real con PPO restringido por seguridad.

## Independiente contra Q conjunto
type: annotated-code
lang: python
from: phases/09-reinforcement-learning/10-multi-agent-rl/code/main.py

```python
a1 = epsilon_greedy(Q1, s, rng, epsilon)       # cada agente elige solo
a2 = epsilon_greedy(Q2, s, rng, epsilon)
s_next, r, done = step(s, (a1, a2))            # paso conjunto, recompensa compartida
target1 = r + gamma * max(Q1[s_next].values())
Q1[s][a1] += alpha * (target1 - Q1[s][a1])     # tabla Q propia
reward = 10.0 if done else -1.0                # +10 cuando llegan los dos
joint_actions = [(a, b) for a in ACTIONS for b in ACTIONS]  # 16 pares
ja = max(joint_actions, key=lambda a: Q[s][a]) # una elección conjunta codiciosa
```

## Aleatorización de dominio en el código
type: annotated-code
lang: python
from: phases/09-reinforcement-learning/11-sim-to-real-transfer/code/main.py

```python
slip_ep = rng.uniform(slip_low, slip_high)     # nueva simulación por episodio
s_next, r, done = step(s, a, slip_ep, rng)     # el deslizamiento va perpendicular
Q_fixed = train_fixed(0.0, rng=rng)            # política A, sin DR
Q_dr = train_dr(0.0, 0.3, rng=rng)             # política B, con DR
for slip in (0.0, 0.1, 0.2, 0.3, 0.5, 0.7):    # 0.5 y 0.7 están fuera de distribución
    r_fixed = evaluate(Q_fixed, slip)
    r_dr = evaluate(Q_dr, slip)
```

## Cuatro VLAs, lado a lado
type: comparison
span: 2
from: phases/12-multimodal-ai/21-embodied-vlas-openvla-pi0-groot/docs/en.md

| Factor | RT-2 | OpenVLA | π0 | GR00T N1 |
|---|---|---|---|---|
| Formato de acción | Tokens de texto, 256 bins | Tokens de 256 bins | Experto de acción con flow-matching | Cabeza de acción System 1 |
| Backbone | VLM PaLM-X | Llama 7B, DINOv2 + SigLIP | VLM más transformer pequeño | VLM grande más cabeza pequeña |
| Velocidad | 3-5 Hz | 4-5 Hz en una A100 | ~5 pasos de eliminación de ruido, ~50 Hz | System 1 a 50-100 Hz, System 2 ~1 Hz |
| Detalle | 10 tokens por paso, 10 DOF | LoRA para robots nuevos | Secuencia de acción de 50 pasos | Comandos articulares, >30 DOF |
| Datos | Web más robot, ~1:1 | Open X-Embodiment, ~0.5:1 | Open X-Embodiment, proporción similar | Datos sim-to-real de Omniverse |

## Tareas en el código
type: task-table
from: phases/09-reinforcement-learning/10-multi-agent-rl/code/main.py, phases/09-reinforcement-learning/11-sim-to-real-transfer/code/main.py, phases/16-multi-agent-and-swarms/20-marl-maddpg-qmix-mappo/code/main.py, phases/16-multi-agent-and-swarms/20-marl-maddpg-qmix-mappo/docs/en.md, phases/12-multimodal-ai/21-embodied-vlas-openvla-pi0-groot/code/main.py

| Tarea | Código |
|---|---|
| Q independiente para dos agentes | `independent_q(episodes=1500)` |
| Un Q sobre 16 acciones conjuntas | `joint_q_learning(episodes=1500)` |
| Entrena con DR | `train_dr(0.0, 0.3, rng=rng)` |
| Evaluación sin ajuste en un deslizamiento | `evaluate(Q_dr, slip)` |
| Benchmark de un patrón CTDE | `bench(label, run_mappo_style)` |
| Corre la demo MARL | `python3 code/main.py` |
| Acción a 256 bins | `discretize(action, bins=256)` |
| Compresión estilo FAST | `fast_compress(trajectory, keep_coeff=4)` |

## Valores por defecto en el código de la lección
type: defaults
from: phases/09-reinforcement-learning/10-multi-agent-rl/code/main.py, phases/09-reinforcement-learning/11-sim-to-real-transfer/code/main.py, phases/16-multi-agent-and-swarms/20-marl-maddpg-qmix-mappo/code/main.py, phases/12-multimodal-ai/21-embodied-vlas-openvla-pi0-groot/code/main.py

| Ajuste | Valor por defecto | Nota |
|---|---|---|
| `alpha` | 0.1 | juguetes MARL y DR |
| `gamma` | 0.95 | juguetes de MARL y DR |
| `epsilon`, `eps` | 0.15 | exploración ε-greedy |
| `episodes` de MARL | 1500 | 3000 en el DR |
| Rango de deslizamiento DR | Uniform[0.0, 0.3] | Policy B |
| `max_steps` | 50 | Demo CTDE, 500 trials |
| `bins` | 256 | Ancho de bin 2/255 |
| `keep_coeff` | 4 | Términos DCT de baja frecuencia |

## Solución de problemas
type: troubleshooting
from: phases/09-reinforcement-learning/10-multi-agent-rl/docs/en.md, phases/09-reinforcement-learning/11-sim-to-real-transfer/docs/en.md

| Síntoma | Causa | Arreglo |
|---|---|---|
| Los agentes se persiguen | Cada mejor respuesta se mueve | Crítico central, LR lento, congela |
| El replay lo empeora | Oponentes obsoletos en datos viejos | Reetiqueta o pondera por antigüedad |
| Sin crédito pese a la recompensa compartida | Asignación de crédito | Línea base COMA o shaping |
| El juego contra uno mismo queda en un ciclo | Ciclo de dominancia | Juego de liga con oponentes variados |
| La política DR queda cautelosa | Demasiada aleatorización | Iguala con la distribución real |
| El DR no ayuda | Aleatorizó mal el parámetro | Perfila el robot real antes |
| El student no iguala al teacher | Fuga de info privilegiada | Haz el teacher realizable con las obs |
| La política rompe el hardware | Sin envoltorio de seguridad | Límites de velocidad, torque y articulación fuera |

## Abreviaturas
type: glossary
from: phases/09-reinforcement-learning/10-multi-agent-rl/docs/en.md, phases/09-reinforcement-learning/11-sim-to-real-transfer/docs/en.md, phases/12-multimodal-ai/21-embodied-vlas-openvla-pi0-groot/docs/en.md

- **CTDE**: entrenamiento centralizado, ejecución descentralizada.
- **IPPO**: PPO independiente; cada agente corre PPO solo.
- **COMA**: multi-agente contrafactual; aísla mi contribución.
- **DR**: aleatorización de dominio; parámetros de simulación aleatorios en entrenamiento.
- **SI**: identificación de sistemas; mide el robot real y ajusta la simulación.
- **ADR**: aleatorización automática de dominio; ensancha el DR conforme mejora la política.
- **VLA**: vision-language-action; imagen e instrucción entran, acciones salen.
- **FAST**: Frequency-domain Action Sequence Tokenizer; DCT, luego cuantiza.

## Reglas prácticas
type: tips
from: phases/16-multi-agent-and-swarms/20-marl-maddpg-qmix-mappo/docs/en.md, phases/09-reinforcement-learning/10-multi-agent-rl/docs/en.md, phases/09-reinforcement-learning/11-sim-to-real-transfer/docs/en.md, phases/12-multimodal-ai/21-embodied-vlas-openvla-pi0-groot/docs/en.md

- Empieza con MAPPO para MARL cooperativo.
- Usa Q independiente solo en tareas débilmente acopladas.
- Usa juego contra uno mismo para suma cero y juego de liga para ciclos de estrategia.
- Registra el flujo de observación y acción de cada agente.
- Prueba en una variante de simulación reservada antes del despliegue.
- Fija un rango DR mayor que 3× la variabilidad real medida.
- Cierra una brecha de dominio VLA con LoRA sobre 100-1000 demos de tarea.

## Preguntas
type: qa
from: phases/09-reinforcement-learning/10-multi-agent-rl/docs/en.md, phases/16-multi-agent-and-swarms/20-marl-maddpg-qmix-mappo/docs/en.md, phases/09-reinforcement-learning/11-sim-to-real-transfer/docs/en.md, phases/12-multimodal-ai/21-embodied-vlas-openvla-pi0-groot/docs/en.md

- **¿Dónde falla Q independiente?** En tareas fuertemente acopladas, donde un agente debe esperar.
- **¿Por qué QMIX permite argmax local?** El mezclador es monótono en cada Q por agente.
- **¿Qué hace el entrenamiento estrecho?** Solo slip 0.0: cae en seco si el slip real supera 0.
- **¿Por qué co-ajustar un VLA?** Los modelos solo de robot fallan en instrucciones nuevas.
- **¿Por qué el split de GR00T?** El planeo lento no bloquea el control rápido.
