# MARL — MADDPG, QMIX, MAPPO

> La herencia del aprendizaje por refuerzo en la coordinación multiagente, que sigue guiando a los sistemas de agentes LLM en 2026. **MADDPG** (Lowe et al., NeurIPS 2017, arXiv:1706.02275) introdujo el Entrenamiento Centralizado con Ejecución Descentralizada (CTDE): durante el entrenamiento, cada crítico ve los estados y las acciones de todos los agentes; en tiempo de test solo corren los actores locales. Funciona en escenarios cooperativos, competitivos y mixtos. **QMIX** (Rashid et al., ICML 2018, arXiv:1803.11485) es descomposición de valor con una red de mezcla monótona; los Q por agente se combinan en un Q conjunto, de modo que `argmax` se distribuye limpiamente — dominante en StarCraft Multi-Agent Challenge (SMAC). **MAPPO** (Yu et al., NeurIPS 2022, arXiv:2103.01955) es PPO con una función de valor centralizada; "sorprendentemente efectivo" en particle-world, SMAC, Google Research Football, Hanabi, con un ajuste mínimo. Estos algoritmos sustentan el entrenamiento de políticas para equipos de agentes que deben actuar de forma descentralizada. MAPPO es el **baseline cooperativo por defecto de MARL en 2026**. Esta lección construye cada uno a partir de un pequeño grid-world de juguete y fija las tres ideas en la memoria muscular antes de tocar el entrenamiento de agentes LLM.

**Tipo:** Aprender
**Lenguajes:** Python (stdlib, implementaciones pequeñas sin NumPy), TypeScript
**Prerrequisitos:** Fase 09 (Aprendizaje por Refuerzo), Fase 16 · 09 (Redes de Enjambre en Paralelo)
**Tiempo:** ~90 minutos

## Problema

Los sistemas de agentes LLM entrenan cada vez más políticas para la coordinación entre agentes: cuándo ceder el turno, cuándo actuar, a qué par invocar. La literatura que te dice cómo entrenar tales políticas es el Aprendizaje por Refuerzo Multiagente (MARL), que precede a la ola de los LLM y tiene un pequeño conjunto de algoritmos dominantes.

Leer artículos de MARL sin el vocabulario de patrones es doloroso. El entrenamiento centralizado con ejecución descentralizada (CTDE), la descomposición de valor y los críticos centralizados no son términos de moda — son respuestas específicas a problemas específicos:

- El RL independiente (cada agente aprende solo) es no estacionario desde la perspectiva de cada agente. Malo.
- El RL centralizado (un agente controla todo) no escala y viola las restricciones de ejecución.
- CTDE obtiene lo mejor de ambos: entrenar con información global, desplegar con políticas locales.

## Concepto

### Los tres entornos que usan los artículos

- **Particle World (entorno de partículas multiagente).** Física 2D simple con tareas cooperativas/competitivas. El banco de pruebas original de MADDPG.
- **StarCraft Multi-Agent Challenge (SMAC).** Micromanejo cooperativo, observación parcial. El banco de pruebas de QMIX. Acciones discretas, estados continuos.
- **Google Research Football, Hanabi, MPE.** Baselines de MAPPO.

Distintos entornos tienen distintos tipos de acciones/observaciones. Los algoritmos eligen en consecuencia.

### MADDPG (2017) — el patrón CTDE

Cada agente `i` tiene un actor `mu_i(o_i)` que mapea su propia observación a una acción. Cada agente también tiene un crítico `Q_i(x, a_1, ..., a_n)` que ve todas las observaciones y todas las acciones durante el entrenamiento. El actor se actualiza mediante gradiente de política contra la evaluación del crítico.

```
actor update:    grad_theta_i J = E[grad_theta mu_i(o_i) * grad_a_i Q_i(x, a_1..n) at a_i=mu_i(o_i)]
critic update:   TD on Q_i(x, a_1..n) given next-state joint estimate
```

Por qué CTDE: en tiempo de entrenamiento conocemos las acciones de todos; usamos eso para reducir la varianza en cada crítico. En tiempo de despliegue, cada agente solo ve `o_i` e invoca a `mu_i(o_i)`.

Modo de fallo: los críticos crecen con N agentes (la entrada incluye todas las acciones). No escala más allá de ~10 agentes sin aproximaciones.

### QMIX (2018) — descomposición de valor

Solo cooperativo. El valor de acción conjunto `Q_tot` es una función de mezcla monótona de los valores Q por agente:

```math
Q_{\text{tot}}(\tau, a) = f\big(Q_1(\tau_1, a_1), \ldots, Q_n(\tau_n, a_n)\big), \quad \frac{\partial f}{\partial Q_i} \ge 0
```

La monotonía garantiza que `argmax_a Q_tot` pueda calcularse con cada agente eligiendo `argmax_{a_i} Q_i` de forma independiente. Esa es **exactamente la propiedad de ejecución descentralizada** que necesitas. En tiempo de entrenamiento, una red de mezcla produce `Q_tot` a partir de los Q por agente.

Por qué QMIX gana en SMAC: el micromanejo cooperativo de StarCraft tiene agentes homogéneos, observaciones locales, recompensa global — un encaje perfecto para la descomposición de valor.

Modo de fallo: la restricción de monotonía es limitante; algunas tareas tienen estructuras de recompensa que no son descomponibles de forma monótona (un agente se sacrifica por el equipo). Las extensiones (QTRAN, QPLEX) relajan esto.

### MAPPO (2022) — el default pasado por alto

PPO Multiagente: PPO con una función de valor centralizada. Cada agente tiene su propia política; todos los agentes comparten (o tienen por agente) funciones de valor que ven el estado completo. Yu et al. 2022 compararon MAPPO contra MADDPG, QMIX y sus extensiones en cinco benchmarks y encontraron:

- MAPPO iguala o supera a los métodos MARL off-policy en particle-world, SMAC, Google Research Football, Hanabi, MPE.
- Se requiere un ajuste mínimo de hiperparámetros.
- Entrenamiento estable; reproducible entre semillas.

La comunidad subestimó el MARL on-policy hasta este artículo. En 2026, MAPPO es el baseline por defecto para el MARL cooperativo; cualquier método nuevo debe superarlo.

### Por qué debería importarles a los ingenieros de agentes LLM

Tres usos directos:

1. **Entrenamiento del router.** Un metaagente elige qué subagente atiende una tarea. Este es un problema de MARL con N subagentes descentralizados y un router centralizado. MAPPO encaja.
2. **Emergencia de roles.** En simulaciones de agentes generativos, entrenar a los agentes para adoptar roles complementarios con el tiempo es un problema de MARL disfrazado. La descomposición de valor estilo QMIX fuerza la complementariedad por construcción.
3. **Uso de herramientas multiagente.** Cuando los agentes comparten herramientas y compiten por presupuesto, entrenarlos vía CTDE produce políticas locales desplegables que respetan las restricciones de recursos.

Advertencia práctica: en 2026, la mayoría de los sistemas de agentes LLM en producción dirigen sus políticas con prompts en lugar de entrenarlas. MARL entra en escena cuando tienes (a) muchos datos de interacción, (b) una señal de recompensa clara y (c) disposición a invertir en infraestructura de entrenamiento.

### CTDE como patrón de diseño más allá de RL

Incluso sin entrenamiento, CTDE es un patrón arquitectónico útil:

- Durante el *diseño*, asume visibilidad completa del equipo.
- En *runtime*, haz cumplir la ejecución descentralizada: cada agente solo ve `o_i`.

El patrón te obliga a mantener explícito el estado por agente y a pensar en la observabilidad parcial desde el principio. Muchos sistemas multiagente de producción asumen silenciosamente un estado compartido en todas partes — la disciplina de CTDE evita eso.

### El problema de la no estacionariedad

Cuando múltiples agentes aprenden simultáneamente, el entorno de cada agente (que incluye las políticas de los demás) es no estacionario. Las demostraciones clásicas de RL de un solo agente se rompen. Los algoritmos de MARL de esta lección abordan todos esto:

- MADDPG: el crítico global ve todas las acciones, así que su estimación de valor es estacionaria.
- QMIX: la descomposición de valor mueve el aprendizaje a un espacio de Q conjunto donde la optimalidad está bien definida.
- MAPPO: la función de valor centralizada amortigua la varianza de los cambios de política de los demás.

En los sistemas de agentes LLM, la no estacionariedad se manifiesta como "mi agente funcionaba el mes pasado; ahora que aquel agente aguas arriba cambió, el mío se comporta mal". Entrenar MARL con CTDE es la solución con fundamento en principios; las correcciones a nivel de prompt son más rápidas pero menos duraderas.

### Lo que esta lección NO cubre

Entrenar redes reales es un tema de la Fase 09. Esta lección construye versiones con políticas predefinidas que demuestran los patrones de CTDE, descomposición de valor y valor centralizado sin actualizaciones por gradiente. El objetivo es interiorizar los patrones antes de adoptar una biblioteca completa de MARL (PyMARL, MARLlib, RLlib multi-agent).

```figure
sw-ctde
```

## Constrúyelo

`code/main.py` implementa tres demostraciones de patrones, todas sobre un pequeño grid-world cooperativo de 2 agentes:

- Entorno: 2 agentes en una cuadrícula de 4x4, una sola pastilla de recompensa. Recompensa = 1 si cualquier agente alcanza la pastilla; la tarea termina.
- `IndependentAgents` — cada agente trata a los demás como parte del entorno. Baseline.
- `MADDPGStyle` — un crítico centralizado calcula un valor conjunto; las políticas actor se actualizan a partir de él. Mejora de política predefinida.
- `QMIXStyle` — descomposición de valor con un mezclador monótono.
- `MAPPOStyle` — función de valor centralizada; las políticas se actualizan contra el baseline compartido.

Las cuatro ejecutan los mismos episodios e informan el promedio de pasos hasta la meta. Las variantes CTDE convergen a caminos más cortos que el baseline independiente.

Ejecuta:

```
python3 code/main.py
npx tsx code/main.ts
```

Salida esperada: los agentes independientes tardan ~6 pasos en promedio; las variantes CTDE convergen hacia ~3.5 pasos (el óptimo para la cuadrícula de 4x4 es 3). La diferencia de patrones se manifiesta a pesar de usar políticas predefinidas.

## Úsalo

`outputs/skill-marl-picker.md` es una skill que elige un algoritmo de MARL para una tarea multiagente dada: cooperativa vs competitiva, homogénea vs heterogénea, tipo de espacio de acciones, escala, señal de recompensa.

## Ponlo en producción

MARL en producción es poco común. Cuando sí lo uses:

- **Empieza con MAPPO.** El artículo de 2022 lo estableció como baseline; reproducirlo primero te ahorra semanas de perseguir métodos más sofisticados.
- **Registra el flujo de observaciones y acciones de cada agente.** Depurar MARL sin trazas por agente es desesperante.
- **Separa el código de entrenamiento del código de ejecución.** CTDE es una disciplina; haz que el camino de ejecución realmente solo vea `o_i`.
- **Advertencia sobre reward shaping.** MARL es exquisitamente sensible al diseño de recompensas. Un solo bug de coordinación en el shaping y los agentes aprenden a explotarlo. Ejecuta pruebas adversariales.
- **Para agentes LLM**, considera primero políticas a nivel de prompt. Invierte en entrenamiento de MARL solo cuando estén presentes los datos de interacción + señal de recompensa + infraestructura.

## Ejercicios

1. Ejecuta `code/main.py`. Mide la brecha de pasos hasta la meta entre los agentes independientes y los de estilo MAPPO. ¿La brecha crece o se reduce en una cuadrícula de 6x6?
2. Implementa una variante competitiva: dos agentes, una pastilla, solo el primero que llega obtiene la recompensa. ¿Qué patrón maneja la competencia de forma limpia? Históricamente, MADDPG.
3. Lee la Sección 3 de MADDPG (arXiv:1706.02275). Implementa simbólicamente, en pseudocódigo y con tus propias palabras, la regla exacta de actualización del crítico.
4. Lee MAPPO (arXiv:2103.01955). ¿Por qué argumentan los autores que valor centralizado + PPO supera al MARL off-policy en sus benchmarks? Enumera las tres afirmaciones más fuertes.
5. Aplica CTDE como patrón de diseño a un hipotético sistema de agentes LLM (p. ej., agente de investigación + resumidor + programador). ¿Cuál es la información conjunta disponible en tiempo de diseño que no está disponible en runtime?

## Términos clave

| Término | Lo que la gente dice | Lo que realmente significa |
|------|----------------|------------------------|
| MARL | "Multi-Agent RL" | Aprendizaje por refuerzo para sistemas multiagente. |
| CTDE | "Entrenamiento Centralizado, Ejecución Descentralizada" | Entrenar con información global; desplegar con políticas locales. |
| MADDPG | "Multi-Agent DDPG" | CTDE con un crítico por agente que ve todas las observaciones + acciones. |
| QMIX | "Descomposición de valor" | Mezcla monótona de los Q por agente. Cooperativo. |
| MAPPO | "Multi-Agent PPO" | PPO con función de valor centralizada. Baseline por defecto de 2026. |
| Descomposición de valor | "Suma de las Q individuales" | Q conjunto representado como una función monótona de los Q por agente. |
| No estacionariedad | "Objetivos que se mueven" | El entorno de cada agente cambia mientras los demás aprenden. El problema central de MARL. |
| On-policy / off-policy | "Aprender de lo actual / del replay" | PPO es on-policy (MAPPO); DDPG y Q-learning son off-policy. |
| SMAC | "StarCraft Multi-Agent Challenge" | Benchmark cooperativo de micromanejo; el terreno natural de QMIX. |

## Lecturas adicionales

- [Lowe et al. — Multi-Agent Actor-Critic for Mixed Cooperative-Competitive Environments](https://arxiv.org/abs/1706.02275) — MADDPG; NeurIPS 2017
- [Rashid et al. — QMIX: Monotonic Value Function Factorisation for Deep Multi-Agent Reinforcement Learning](https://arxiv.org/abs/1803.11485) — QMIX; ICML 2018
- [Yu et al. — The Surprising Effectiveness of PPO in Cooperative Multi-Agent Games](https://arxiv.org/abs/2103.01955) — MAPPO; NeurIPS 2022
- [Entrada de blog de BAIR sobre MAPPO](https://bair.berkeley.edu/blog/2021/07/14/mappo/) — un encuadre accesible del resultado de MAPPO
- [Repositorio de SMAC](https://github.com/oxwhirl/smac) — StarCraft Multi-Agent Challenge