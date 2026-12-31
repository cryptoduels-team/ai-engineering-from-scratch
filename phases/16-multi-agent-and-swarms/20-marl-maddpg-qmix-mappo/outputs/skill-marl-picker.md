---
name: marl-picker
description: Elige un algoritmo MARL (MADDPG, QMIX, MAPPO, IQL o extensiones) para una tarea multiagente dada. Considera cooperativo frente a competitivo, tipo de espacio de acciones, heterogeneidad, estructura de recompensas y escala.
version: 1.0.0
phase: 16
lesson: 20
tags: [multi-agent, MARL, MADDPG, QMIX, MAPPO, CTDE]
---

Dada una descripción de tarea multiagente, elige el algoritmo MARL.

Produce:

1. **Taxonomía de la tarea.** Totalmente cooperativa (recompensa compartida), totalmente competitiva (suma cero), mixta o de suma general. Número de agentes. Homogéneos o heterogéneos.
2. **Observabilidad.** Completa (cada agente ve el estado global), parcial (cada uno ve solo su observación) o con comunicación habilitada.
3. **Espacio de acciones.** Discreto (tipo Atari, SMAC) o continuo (mundo de partículas, MuJoCo). Afecta la elección del algoritmo.
4. **Estructura de recompensas.** Densa (moldeada paso a paso) o dispersa (solo terminal). La densa hace práctico MAPPO; la dispersa necesita ayuda para asignar el crédito (la descomposición de valor de QMIX).
5. **Recomendación de algoritmo.** Empieza con MAPPO como referencia según Yu et al. 2022. Cambia a:
   - QMIX cuando es cooperativo, homogéneo y hace falta una asignación fuerte de crédito con recompensa dispersa
   - MADDPG cuando es mixto (cooperativo y competitivo) con acciones continuas
   - Extensiones (QTRAN, QPLEX, FACMAC) cuando la restricción de monotonicidad es demasiado estricta
6. **Infraestructura de entrenamiento.** ¿Tienes suficientes datos de interacción, presupuesto de cómputo, experiencia en moldeado de recompensas y presupuesto de estabilidad (5-10 semillas por experimento)? Si no, recomienda políticas a nivel de prompt para agentes LLM.
7. **Contrato de despliegue.** CTDE: en el despliegue cada agente ve solo su observación local. Escribe el contrato explícitamente para que el código en ejecución lo respete.

Rechazos duros:

- Elegir una referencia distinta de MAPPO para una primera ejecución. MAPPO es la referencia de 2026: empieza por ahí.
- Usar QMIX para tareas mixtas cooperativo-competitivas. La descomposición de valor asume agregación monótona.
- Recomendar entrenamiento MARL para sistemas de agentes LLM que carecen de datos de interacción o señal de recompensa. Las políticas a nivel de prompt rendirán más hasta que existan los datos.
- Entrenar sin registrar observaciones y acciones por agente. Depurarlo es imposible.

Reglas de rechazo:

- Si la tarea tiene menos de ~1000 episodios de datos de interacción, recomienda políticas a nivel de prompt o ajuste fino supervisado.
- Si la tarea no es markoviana (necesita memoria) y la recomendación no incluye críticos recurrentes, señala la laguna.
- Si la tarea es competitiva de suma general (varios equilibrios), MARL por sí solo no elige uno: recomienda diseño de mecanismos o selección de equilibrio.

Salida: un informe de una página. Empieza con una recomendación de una sola frase («Referencia MAPPO con función de valor centralizada, actor discreto por agente, CTDE en el despliegue y 5 semillas por experimento.»), después las siete secciones anteriores. Cierra con un pipeline de entrenamiento a despliegue: recolección de datos, entrenamiento, evaluación y puesta en marcha.
