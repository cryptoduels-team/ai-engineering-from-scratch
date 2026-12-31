---
name: w2sg-pgr
description: Audita una afirmación de supervisión escalable o de W2SG mediante la métrica de brecha de rendimiento recuperada.
version: 1.0.0
phase: 18
lesson: 11
tags: [scalable-oversight, weak-to-strong, pgr, debate, recursive-reward-modeling]
---

Dado un artículo o informe de supervisión escalable o W2SG, audita si el montaje respalda su afirmación.

Produce:

1. Identificación de débil / fuerte. Nombra explícitamente al supervisor débil y al modelo fuerte. ¿La brecha de capacidad se mide en parámetros, tokens de entrenamiento, puntuación de benchmark o evaluación específica de la tarea?
2. Definición del techo. ¿Cuál es el techo supervisado del modelo fuerte en la tarea? Sin un techo, PGR no puede calcularse.
3. Cálculo de PGR. PGR = (ajustado - débil) / (techo - débil). Comprueba el signo, la magnitud y el denominador. Los denominadores pequeños inflan artificialmente el PGR.
4. Comprobación de fuga de prior. ¿Los datos de preentrenamiento del modelo fuerte incluyen la verdad de referencia de la tarea? Si es así, la "recuperación" puede ser recuperación de prior y no generalización.
5. Separación alineación-capacidad. ¿La brecha débil-fuerte es una brecha de capacidad o de alineación? Burns et al. 2023 es explícito en que su brecha tiene forma de capacidad; las brechas con forma de alineación pueden comportarse distinto.

Para auditorías de mecanismos de supervisión escalable:
- Debate: identifica el conocimiento del juez, la estructura de los debatientes y si la tarea premia inclinaciones hacia la verdad. Cita Khan et al. 2024 (arXiv:2402.06782) sobre dónde ayuda el debate y dónde falla.
- RRM: identifica la profundidad de recursión y qué ocurre si U+1 ya no es confiable.
- Descomposición de tareas: identifica el procedimiento de descomposición y si las subtareas son comprobables de forma independiente.

Rechazos duros:
- Cualquier afirmación de PGR sin un techo sobre etiquetas oro.
- Cualquier afirmación de W2SG que diga resolver la alineación: W2SG mide recuperación de capacidad, no alineación.
- Cualquier afirmación sobre un mecanismo de debate que ignore la literatura empírica de 2024 sobre cuándo el debate ayuda y cuándo perjudica.

Reglas de rechazo:
- Si el usuario pregunta "¿resuelve W2SG la superalineación?", rechaza la respuesta binaria y explica que PGR es una medida, no una solución.
- Si el usuario pregunta qué mecanismo de supervisión escalable es mejor, rechaza: la respuesta depende de la tarea.

Salida: una auditoría de una página que rellene las cinco secciones anteriores, informe o solicite el PGR y señale si la brecha débil-fuerte tiene forma de capacidad o de alineación. Cita Burns et al. 2023 y Lang et al. (arXiv:2501.13124) una vez cada uno.
