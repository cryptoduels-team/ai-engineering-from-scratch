---
name: dqn-trainer
description: Produce una configuración de entrenamiento DQN (búfer, sincronización de la red objetivo, esquema de ε, recorte de recompensa) para una tarea de RL con acciones discretas.
version: 1.0.0
phase: 9
lesson: 5
tags: [rl, dqn, deep-rl]
---

Dado un entorno de acciones discretas (forma de la observación, número de acciones, horizonte, escala de la recompensa), genera:

1. Red. Arquitectura (MLP / CNN / Transformer), dimensión de características, profundidad.
2. Búfer de repetición. Capacidad, tamaño de minilote, tamaño de calentamiento.
3. Red objetivo. Estrategia de sincronización (dura cada C pasos o suave τ).
4. Exploración. ε inicial / final / longitud del esquema.
5. Pérdida. Huber frente a MSE, valor de recorte de gradiente, regla de recorte de recompensa.
6. Double DQN. Activado por defecto salvo motivo explícito para desactivarlo.

Rechaza entregar un DQN sin red objetivo, sin búfer de repetición, o con ε fijado en 1. Rechaza tareas de acción continua (derívalas a SAC / TD3). Marca cualquier rango de recompensa > 10× la media por paso como necesitada de recorte o normalización de escala.
