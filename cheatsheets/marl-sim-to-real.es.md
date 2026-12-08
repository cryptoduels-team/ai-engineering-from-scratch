---
id: marl-sim-to-real
title: Multi-Agent RL and Sim-to-Real
code: MR
subtitle: CTDE, value decomposition, self-play, domain randomization and VLA action formats. Formulas, numbers and fixes.
hue: 60
sources: phases/09-reinforcement-learning/10-multi-agent-rl, phases/09-reinforcement-learning/11-sim-to-real-transfer, phases/16-multi-agent-and-swarms/20-marl-maddpg-qmix-mappo, phases/12-multimodal-ai/21-embodied-vlas-openvla-pi0-groot
source_hash: 8c321f58504cb71c
---

## Ideas centrales y fórmulas
type: concepts
from: phases/09-reinforcement-learning/10-multi-agent-rl/docs/en.md, phases/16-multi-agent-and-swarms/20-marl-maddpg-qmix-mappo/docs/en.md, phases/09-reinforcement-learning/11-sim-to-real-transfer/docs/en.md, phases/12-multimodal-ai/21-embodied-vlas-openvla-pi0-groot/docs/en.md

- **Markov game**: $(S, A_1, \ldots, A_n, P, R_1, \ldots, R_n)$. Cada agente tiene su propio reward.
- **Tipos de reward**: idéntico es cooperativo, suma cero es adversarial, mixto es general-sum.
- **No-estacionariedad**: $P(s' \mid s, a_i)$ depende de $\pi_{-i}$, y $\pi_{-i}$ cambia.
- **CTDE**: critic $Q(s, a_1, \ldots, a_n)$ en entrenamiento. La policy $\pi_i$ solo lee $o_i$.
- **QMIX**: $Q_{\text{tot}} = f(Q_1, \ldots, Q_n)$ con $\partial f / \partial Q_i \ge 0$.
- **COMA**: la ventaja es mi Q menos el Q esperado sobre mi propia acción.
- **Reality gap**: el shift entre física o sensing de sim y real.
- **Presupuesto de control**: un loop a 30 Hz da 33ms por acción.

## MADDPG, QMIX, MAPPO
type: comparison
from: phases/16-multi-agent-and-swarms/20-marl-maddpg-qmix-mappo/docs/en.md, phases/09-reinforcement-learning/10-multi-agent-rl/docs/en.md

| Factor | MADDPG | QMIX | MAPPO |
|---|---|---|---|
| Año | 2017 | 2018 | 2022 |
| Idea | Critic por agente ve todas las obs y acciones | Mezcla monótona de Qs por agente | PPO con función de valor centralizada |
| Setting | Cooperativo, competitivo, mixto | Solo cooperativo | Cooperativo |
| Testbed | Particle World | SMAC | Particle-world, SMAC, Football, Hanabi, MPE |
| Aprendizaje | Off-policy, DDPG | Value decomposition | On-policy, PPO |
| Rasgo clave | El critic crece con N, ~10 agentes | La restricción monótona es estricta | Estable, tuning mínimo |
| Estado | Introdujo CTDE | Dominante en SMAC | Baseline cooperativo por defecto |

## CTDE: entrena central, actúa local
type: architecture
from: phases/16-multi-agent-and-swarms/20-marl-maddpg-qmix-mappo/docs/en.md, phases/09-reinforcement-learning/10-multi-agent-rl/docs/en.md

```arch
node | o1 | 1,1 | Agent 1 obs | local only | client
node | o2 | 1,2 | Agent 2 obs | local only | client
node | act1 | 2,1 | Actor 1 | maps own obs to action | model
node | act2 | 2,2 | Actor 2 | maps own obs to action | model
node | env | 3,1 | Environment | joint action, shared reward
node | critic | 3,2 | Centralized critic | all obs and actions, training only | process
edge | o1 | act1 |
edge | o2 | act2 |
edge | act1 | env | action
edge | act2 | env | action
edge | env | critic | reward
edge | critic | act1 | gradient
edge | critic | act2 | gradient
```

## Receta sim-to-real (cuádrido)
type: flow
from: phases/09-reinforcement-learning/11-sim-to-real-transfer/docs/en.md

1. **Sim**: simulador masivamente paralelo, con gravedad, fricción, gains de motor y carga randomizados.
2. **Teacher**: entrena con info privilegiada, mapa de terreno y velocidad verdadera del cuerpo.
3. **Student**: destila del teacher solo con propiocepción.
4. **Adapta**: adaptación opcional de observación con un autoencoder sobre IMU real.
5. **Deploy**: zero-shot en 10+ entornos.
6. **Fallback**: minutos de fine-tuning real con PPO restringido por seguridad.

## Independiente contra Q conjunto
type: annotated-code
lang: python
from: phases/09-reinforcement-learning/10-multi-agent-rl/code/main.py

```python
a1 = epsilon_greedy(Q1, s, rng, epsilon)       # each agent picks alone
a2 = epsilon_greedy(Q2, s, rng, epsilon)
s_next, r, done = step(s, (a1, a2))            # joint step, shared reward
target1 = r + gamma * max(Q1[s_next].values())
Q1[s][a1] += alpha * (target1 - Q1[s][a1])     # own Q table
reward = 10.0 if done else -1.0                # +10 when both arrive
joint_actions = [(a, b) for a in ACTIONS for b in ACTIONS]  # 16 pairs
ja = max(joint_actions, key=lambda a: Q[s][a]) # one greedy joint pick
```

## Domain randomization en el código
type: annotated-code
lang: python
from: phases/09-reinforcement-learning/11-sim-to-real-transfer/code/main.py

```python
slip_ep = rng.uniform(slip_low, slip_high)     # new sim each episode
s_next, r, done = step(s, a, slip_ep, rng)     # slip moves perpendicular
Q_fixed = train_fixed(0.0, rng=rng)            # policy A, no DR
Q_dr = train_dr(0.0, 0.3, rng=rng)             # policy B, DR
for slip in (0.0, 0.1, 0.2, 0.3, 0.5, 0.7):    # 0.5 and 0.7 are OOD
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
| Backbone | VLM PaLM-X | Llama 7B, DINOv2 + SigLIP | VLM más transformer de acción pequeño | VLM grande más cabeza de acción pequeña |
| Velocidad | 3-5 Hz | 4-5 Hz en un A100 | ~5 pasos de denoising, ~50 Hz | System 1 a 50-100 Hz, System 2 ~1 Hz |
| Detalle | 10 tokens por paso para 10 DOF | Fine-tuning LoRA para robots nuevos | Secuencia de acción de 50 pasos | Comandos articulares, >30 DOF |
| Datos | Web más robot, ~1:1 | Open X-Embodiment, ~0.5:1 web-a-robot | Open X-Embodiment, ratio similar | Datos sim-to-real de Omniverse |

## Tareas en el código
type: task-table
from: phases/09-reinforcement-learning/10-multi-agent-rl/code/main.py, phases/09-reinforcement-learning/11-sim-to-real-transfer/code/main.py, phases/16-multi-agent-and-swarms/20-marl-maddpg-qmix-mappo/code/main.py, phases/16-multi-agent-and-swarms/20-marl-maddpg-qmix-mappo/docs/en.md, phases/12-multimodal-ai/21-embodied-vlas-openvla-pi0-groot/code/main.py

| Tarea | Código |
|---|---|
| Q independiente para dos agentes | `independent_q(episodes=1500)` |
| Un Q sobre 16 acciones conjuntas | `joint_q_learning(episodes=1500)` |
| Entrena con DR | `train_dr(0.0, 0.3, rng=rng)` |
| Eval zero-shot en un slip | `evaluate(Q_dr, slip)` |
| Benchmark de un patrón CTDE | `bench(label, run_mappo_style)` |
| Corre la demo del patrón MARL | `python3 code/main.py` |
| Acción a 256 bins | `discretize(action, bins=256)` |
| Compresión estilo FAST | `fast_compress(trajectory, keep_coeff=4)` |

## Valores por defecto en el código de la lección
type: defaults
from: phases/09-reinforcement-learning/10-multi-agent-rl/code/main.py, phases/09-reinforcement-learning/11-sim-to-real-transfer/code/main.py, phases/16-multi-agent-and-swarms/20-marl-maddpg-qmix-mappo/code/main.py, phases/12-multimodal-ai/21-embodied-vlas-openvla-pi0-groot/code/main.py

| Ajuste | Valor por defecto | Nota |
|---|---|---|
| `alpha` | 0.1 | juguetes MARL y DR |
| `gamma` | 0.95 | juguetes MARL y DR |
| `epsilon`, `eps` | 0.15 | exploración ε-greedy |
| `episodes` de MARL | 1500 | 3000 en el juguete DR |
| Rango de slip DR | Uniform[0.0, 0.3] | Policy B |
| `max_steps` | 50 | Demo del patrón CTDE, 500 trials |
| `bins` | 256 | Ancho de bin 2/255 |
| `keep_coeff` | 4 | Términos DCT de baja frecuencia por dim |

## Solución de problemas
type: troubleshooting
from: phases/09-reinforcement-learning/10-multi-agent-rl/docs/en.md, phases/09-reinforcement-learning/11-sim-to-real-transfer/docs/en.md

| Síntoma | Causa | Arreglo |
|---|---|---|
| Los agentes se persiguen | Cada best response se mueve | Critic centralizado, LR lento, congela uno |
| El replay lo empeora | Oponentes obsoletos en datos viejos | Relbela, o pondera por recencia |
| Sin crédito para el reward compartido | Asignación de crédito | Baseline COMA o shaping por agente |
| El self-play queda en un ciclo | Ciclo de dominancia | League play con oponentes diversos |
| La policy DR es demasiado cautelosa | Demasiada randomización | Empara con la distribución real esperada |
| El DR no ayuda | Randomizó el parámetro equivocado | Perfila el robot real primero |
| El student no iguala al teacher | Fuga de info privilegiada | Mantén el teacher realizable desde las obs |
| La policy rompe el hardware | Sin envoltorio de seguridad | Límites de rate, torque y articulación afuera |

## Abreviaturas
type: glossary
from: phases/09-reinforcement-learning/10-multi-agent-rl/docs/en.md, phases/09-reinforcement-learning/11-sim-to-real-transfer/docs/en.md, phases/12-multimodal-ai/21-embodied-vlas-openvla-pi0-groot/docs/en.md

- **CTDE**: entrenamiento centralizado, ejecución descentralizada.
- **IPPO**: PPO independiente. Cada agente corre PPO solo.
- **COMA**: multi-agente contrafactual. Aísla mi contribución.
- **DR**: domain randomization. Parámetros de sim aleatorios en entrenamiento.
- **SI**: system identification. Mide el robot real, ajusta la sim.
- **ADR**: Automatic Domain Randomization. Ensancha el DR conforme mejora la policy.
- **VLA**: vision-language-action. Imagen e instrucción entran, acciones salen.
- **FAST**: Frequency-domain Action Sequence Tokenizer. DCT, luego cuantiza.

## Reglas prácticas
type: tips
from: phases/16-multi-agent-and-swarms/20-marl-maddpg-qmix-mappo/docs/en.md, phases/09-reinforcement-learning/10-multi-agent-rl/docs/en.md, phases/09-reinforcement-learning/11-sim-to-real-transfer/docs/en.md, phases/12-multimodal-ai/21-embodied-vlas-openvla-pi0-groot/docs/en.md

- Empieza con MAPPO para MARL cooperativo.
- Usa Q independiente solo para tareas débilmente acopladas.
- Usa self-play para juegos de suma cero. Usa league play para ciclos de estrategia.
- Loggea el stream de observación y acción de cada agente.
- Testea en una variante de sim held-out antes de hacer deploy.
- Marca un rango DR más ancho que 3× la variabilidad real medida.
- Cierra un gap de dominio VLA con LoRA sobre 100-1000 demos de tarea.

## Preguntas
type: qa
from: phases/09-reinforcement-learning/10-multi-agent-rl/docs/en.md, phases/16-multi-agent-and-swarms/20-marl-maddpg-qmix-mappo/docs/en.md, phases/09-reinforcement-learning/11-sim-to-real-transfer/docs/en.md, phases/12-multimodal-ai/21-embodied-vlas-openvla-pi0-groot/docs/en.md

- **¿Dónde falla Q independiente?** En tareas fuertemente acopladas, donde un agente debe esperar.
- **¿Por qué QMIX permite argmax local?** El mixer es monótono en cada Q por agente.
- **¿Qué hace el entrenamiento estrecho?** Solo slip 0.0 cae duro en cuanto el slip real supera 0.
- **¿Por qué co-fine-tunear un VLA?** Los modelos solo de robot fallan en instrucciones nuevas.
- **¿Por qué el split de GR00T?** El planeo lento no bloquea el control rápido.