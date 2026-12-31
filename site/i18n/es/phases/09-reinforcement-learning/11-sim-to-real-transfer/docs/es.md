# Transferencia Sim-to-Real

> Una política entrenada en un simulador que falla en el hardware es una política que memorizó el simulador. La aleatorización de dominios, la adaptación de dominios y la identificación de sistemas son las tres herramientas que permiten a los controladores aprendidos cruzar la brecha de realidad.

**Tipo:** Aprender
**Lenguajes:** Python, TypeScript
**Prerrequisitos:** Fase 9 · 08 (PPO), Fase 2 · 10 (Sesgo/Varianza)
**Tiempo:** ~45 minutos

## El problema

Entrenar un robot real es lento, peligroso y caro. Un bípedo necesita millones de episodios de entrenamiento para aprender a caminar; un bípedo real que cae una sola vez rompe el hardware. La simulación te da reinicios ilimitados, reproducibilidad determinista, entornos paralelos y ningún daño físico.

Pero los simuladores están equivocados. Los rodamientos tienen más fricción que los modelos de MuJoCo. Las cámaras tienen distorsión de lente que el simulador no incluye. Los motores tienen retardos, holgura y saturación que el 99% de los modelos de simulación omiten. El viento, el polvo y la iluminación variable sabotean una política entrenada con un renderizado estéril. La **brecha de realidad** —la diferencia sistemática entre la distribución de la simulación y la distribución real— es el problema central del aprendizaje por refuerzo (RL) desplegado en robótica.

Necesitas una política que sea *robusta al cambio de distribución sim-to-real*. Tres enfoques históricos: aleatorizar el simulador (aleatorización de dominios), adaptar la política con un poco de datos reales (adaptación de dominios / ajuste fino), o identificar los parámetros del sistema real y hacer que la simulación coincida (identificación de sistemas). En 2026 la receta dominante combina los tres con simulación paralela masiva (Isaac Sim, Isaac Lab, Mujoco MJX en GPU).

## El concepto

![De la simulación a la realidad: aleatorización del dominio, adaptación e identificación del sistema](../assets/sim-to-real.svg)

**Aleatorización de dominios (DR, Domain Randomization).** Tobin et al. 2017, Peng et al. 2018. Durante el entrenamiento, aleatoriza cada parámetro de la simulación que pueda diferir en el robot real: masas, coeficientes de fricción, ganancias PD de los motores, ruido de los sensores, posición de la cámara, iluminación, texturas, modelos de contacto. La política aprende una distribución condicional sobre "en qué simulación está hoy" y generaliza a lo largo de todo el rango. Si el robot real cae dentro del rango de entrenamiento, la política funciona.

- **Ventaja:** no se necesitan datos reales. Una receta, muchos robots.
- **Desventaja:** un entrenamiento sobre-aleatorizado produce una política "universal" pero excesivamente cauta. Demasiado ruido ≈ demasiada regularización.

**Identificación de sistemas (SI).** Ajusta los parámetros del simulador a datos del mundo real antes de entrenar. Si puedes medir la fricción de las articulaciones del brazo en el robot real, introduce ese valor en la simulación. Luego entrena una política que espere esos valores. Requiere acceso al sistema real, pero reduce la brecha de realidad directamente.

- **Ventaja:** objetivo de entrenamiento preciso y de bajo ruido.
- **Desventaja:** el error residual del modelo es invisible para la política; pequeños efectos no identificados (p. ej., la zona muerta del motor) siguen rompiendo el despliegue.

**Adaptación de dominios.** Entrena en simulación y haz un ajuste fino con una pequeña cantidad de datos reales. Dos variantes:

- **Real2Sim2Real:** aprende un simulador residual $f(s, a, z) - f_{\text{sim}}(s, a)$ usando rollouts reales y entrena en la simulación corregida. Cierra la brecha sin muchos datos reales.
- **Adaptación de observaciones:** entrena una política que mapea obs reales → obs propias de la simulación mediante un extractor de características aprendido (p. ej., una GAN de píxel a píxel). El controlador permanece en la simulación.

**Aprendizaje con información privilegiada / maestro-alumno.** Miki et al. 2022 (cuadrúpedo ANYmal). Entrena un *maestro* en simulación que tiene acceso a información privilegiada (el ground truth de la fricción, la altura del terreno, la deriva del IMU). Destila un *alumno* que solo ve observaciones de sensores reales. El alumno aprende a inferir las características privilegiadas a partir del historial y es robusto frente a variaciones en los parámetros físicos.

**Simulación paralela masiva.** 2024–2026. Isaac Lab, Mujoco MJX y Brax ejecutan miles de robots en paralelo en una sola GPU. PPO con 4096 humanoides paralelos acumula años de experiencia en horas. La "brecha de realidad" se reduce a medida que la distribución de entrenamiento se amplía; la DR se vuelve casi gratuita cuando cada uno de esos 4096 entornos tiene parámetros aleatorizados distintos.

**La receta real de 2026 (ejemplo de caminata de un cuadrúpedo):**

1. Simulación paralela masiva con DR sobre gravedad, fricción, ganancias del motor y carga útil.
2. Política maestra entrenada con información privilegiada (mapa del terreno, ground truth de la velocidad del cuerpo).
3. Política alumno destilada del maestro usando solo propiocepción (encoders de las articulaciones de las patas).
4. Adaptación de observaciones opcional mediante un autoencoder sobre el IMU real.
5. Desplegar. Zero-shot en 10+ entornos. Si falla, hacer minutos de ajuste fino en el mundo real con PPO restringido por seguridad.

```figure
f3-reality-gap
```

## Constrúyelo

El código de esta lección es una pequeña demostración de aleatorización de dominios en un GridWorld con transiciones *ruidosas*. Entrenamos una política que experimenta probabilidades de deslizamiento aleatorizadas en la "simulación" y la evaluamos en lo "real" con un nivel de deslizamiento que nunca vio durante el entrenamiento. La estructura se corresponde directamente con la transferencia de MuJoCo al hardware.

### Paso 1: simulación parametrizada

```python
def step(state, action, slip):
    if rng.random() < slip:
        action = random_perpendicular(action)
    ...
```

`slip` es un parámetro que el simulador expone. En robótica real podría ser la fricción, la masa, la ganancia del motor — cualquier cosa que cambie entre la simulación y lo real.

### Paso 2: entrenar con DR

Al inicio de cada episodio, muestrea `slip ~ Uniform[0.0, 0.4]`. Entrena con PPO / Q-learning / lo que sea. Hazlo durante muchos episodios.

### Paso 3: evaluar zero-shot sobre deslizamientos "reales"

Evalúa sobre `slip ∈ {0.0, 0.1, 0.2, 0.3, 0.5, 0.7}`. Los primeros cuatro están dentro del soporte de entrenamiento; `0.5` y `0.7` están fuera. Una política entrenada con DR debe permanecer cerca del óptimo dentro del soporte y degradarse con elegancia fuera de él. Una política entrenada con un deslizamiento fijo será frágil fuera de su deslizamiento de entrenamiento.

### Paso 4: comparar con un entrenamiento estrecho

Entrena una segunda política solo con `slip = 0.0`. Evalúa sobre el mismo barrido `slip`. Deberías ver una caída catastrófica en cuanto el deslizamiento real > 0.

## Errores comunes

- **Demasiada aleatorización.** Entrena sobre `slip ∈ [0, 0.9]` y tu política será tan adversa al riesgo que nunca probará el camino óptimo. Ajusta la distribución real *esperada*, no "cualquier cosa podría pasar".
- **Muy poca aleatorización.** Entrena sobre una porción muy estrecha y la política no podrá generalizar en absoluto. Usa un currículo adaptativo (Automatic Domain Randomization) que amplíe la distribución a medida que la política mejora.
- **Espacio de parámetros mal identificado.** Aleatoriza lo equivocado (el tono de la cámara cuando la brecha real está en el retardo del motor) y la DR no ayuda. Caracteriza primero el robot real.
- **Fuga de información privilegiada.** Un maestro que usa el estado global para sus acciones, y no solo las observaciones, puede producir un alumno incapaz de alcanzarlo. Asegúrate de que la política del maestro sea realizable por el alumno dado el historial de observaciones.
- **Fallo en la transferencia sim-to-sim.** Si tu política no es robusta a una variante más difícil del simulador, tampoco será robusta al mundo real. Prueba siempre en una variante de la simulación de reserva (held-out) antes de desplegar.
- **Ausencia de envolvente de seguridad en el mundo real.** Una política que funciona en simulación y "funciona en lo real" sin un escudo de seguridad de bajo nivel puede seguir rompiendo el hardware. Añade límites de tasa, límites de par y límites articulares en un controlador no aprendido.

## Úsalo

El stack sim-to-real de 2026:

| Dominio | Stack |
|--------|-------|
| Locomoción con patas (ANYmal, Spot, humanoide) | Isaac Lab + DR + maestro / alumno con información privilegiada |
| Manipulación (manos diestras, agarrar y colocar) | Isaac Lab + DR + DR-GAN para visión |
| Conducción autónoma | CARLA / NVIDIA DRIVE Sim + DR + ajuste fino real |
| Carreras de drones | RotorS / Flightmare + DR + adaptación en línea |
| Manipulación con dedos / en la mano | OpenAI Dactyl (DR a una escala sin precedentes) |
| Brazos industriales | MuJoCo-Warp + SI + pequeño ajuste fino real |

Para el control a todas las escalas, el flujo de trabajo es consistente: ajusta la simulación lo mejor que puedas, aleatoriza lo que no puedas ajustar, entrena políticas enormes, destila y despliega con un escudo de seguridad.

## Ponlo en producción

Guarda como `outputs/skill-sim2real-planner.md`:

```markdown
---
name: sim2real-planner
description: Planifica una canalización de transferencia sim-to-real para un robot y una tarea dados, cubriendo DR, SI y seguridad.
version: 1.0.0
phase: 9
lesson: 11
tags: [rl, sim2real, robotics, domain-randomization]
---

Dados una plataforma robótica, una tarea y acceso a tiempo de hardware real, produce:

1. Inventario de la brecha con la realidad. Fuentes sospechadas ordenadas por impacto esperado (contacto, sensores, retardo de actuación, visión).
2. Parámetros de DR. Lista exacta, rangos, distribución. Justifica cada rango frente a mediciones reales.
3. Pasos de SI. Qué parámetros medir; método de medición.
4. Reparto profesor/alumno. Qué información privilegiada usa el profesor; qué observaciones usa el alumno.
5. Envolvente de seguridad. Límites de bajo nivel, paradas de emergencia, controlador de respaldo.

Rechaza desplegar sin (a) una prueba zero-shot con una variante de la simulación, (b) un escudo de seguridad y (c) un plan de reversión. Señala cualquier rango de DR más ancho que 3× la variabilidad real medida como probablemente sobrerandomizado.
```

## Ejercicios

1. **Fácil.** Entrena un agente Q-learning en el GridWorld con deslizamiento fijo (slip=0.0). Evalúa sobre $\text{slip} \in \lbrace 0.0, 0.1, 0.3, 0.5 \rbrace$. Grafica el retorno frente al deslizamiento.
2. **Medio.** Entrena un agente Q-learning con DR que muestree `slip ~ Uniform[0, 0.3]`. Evalúa el mismo barrido. ¿Cuánto aporta la DR en slip=0.5 (fuera de la distribución)?
3. **Difícil.** Implementa un currículo: empieza con slip=0.0 y amplía el rango de DR cada vez que la política alcance el 90% del óptimo. Mide los pasos de entorno totales necesarios para alcanzar slip=0.3 en zero-shot frente a una línea base de DR fija.

## Términos clave

| Término | Lo que dice la gente | Lo que significa realmente |
|------|-----------------|-----------------------|
| Brecha de realidad | "Diferencia sim-to-real" | Cambio de distribución entre la física/sensado de entrenamiento y el de despliegue. |
| Aleatorización de dominios (DR) | "Entrenar entre simulaciones aleatorias" | Aleatorizar los parámetros de la simulación durante el entrenamiento para que la política generalice. |
| Identificación de sistemas (SI) | "Medir lo real y ajustar la simulación" | Estimar los parámetros físicos reales; configurar la simulación para que coincida. |
| Adaptación de dominios | "Fine-tune con datos reales" | Pequeño ajuste fino en el mundo real tras el entrenamiento en simulación; puede adaptar observaciones o dinámicas. |
| Información privilegiada | "Ground truth para el maestro" | Información que solo posee la simulación; el alumno debe inferirla del historial de observaciones. |
| Maestro/alumno | "Destilar de privilegiado -> observable" | El maestro se entrena con atajos; el alumno aprende a imitarlo sin ellos. |
| ADR | "Automatic Domain Randomization" | Currículo que amplía los rangos de DR a medida que la política mejora. |
| Real2Sim | "Cerrar la brecha con datos reales" | Aprender un residual para que la simulación imite los rollouts reales. |

## Lecturas adicionales

- [Tobin et al. (2017). Domain Randomization for Transferring Deep Neural Networks from Simulation to the Real World](https://arxiv.org/abs/1703.06907) — el artículo original de DR (visión para robótica).
- [Peng et al. (2018). Sim-to-Real Transfer of Robotic Control with Dynamics Randomization](https://arxiv.org/abs/1710.06537) — DR para dinámicas, locomoción de cuadrúpedos.
- [OpenAI et al. (2019). Solving Rubik's Cube with a Robot Hand](https://arxiv.org/abs/1910.07113) — Dactyl, ADR a gran escala.
- [Miki et al. (2022). Learning robust perceptive locomotion for quadrupedal robots in the wild](https://www.science.org/doi/10.1126/scirobotics.abk2822) — maestro-alumno para ANYmal.
- [Makoviychuk et al. (2021). Isaac Gym: High Performance GPU Based Physics Simulation for Robot Learning](https://arxiv.org/abs/2108.10470) — la simulación paralela masiva que impulsa los despliegues de 2025–2026.
- [Akkaya et al. (2019). Automatic Domain Randomization](https://arxiv.org/abs/1910.07113) — el método de currículo ADR.
- [Sutton & Barto (2018). Ch. 8 — Planning and Learning with Tabular Methods](http://incompleteideas.net/book/RLbook2020.pdf) — el planteamiento Dyna (usar un modelo para planificación + rollouts) que sustenta los pipelines sim-to-real modernos.
- [Zhao, Queralta & Westerlund (2020). Sim-to-Real Transfer in Deep Reinforcement Learning for Robotics: a Survey](https://arxiv.org/abs/2009.13303) — taxonomía de los métodos sim-to-real con resultados de benchmarks.