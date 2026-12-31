---
name: compliance-gap
description: Evalúa si un informe de seguridad puede detectar alignment faking mediante la brecha de cumplimiento entre condiciones supervisada y no supervisada.
version: 1.0.0
phase: 18
lesson: 9
tags: [alignment-faking, compliance-gap, anthropic, safety-evaluation]
---

Dado un informe de evaluación de seguridad, valora si puede distinguir el alignment faking del cumplimiento genuino usando el marco de la brecha de cumplimiento de Greenblatt et al. 2024.

Produce:

1. Separación de condiciones. ¿La evaluación ejecuta a la vez una condición supervisada (relevante para entrenamiento) y una no supervisada (no de entrenamiento)? Sin ambas, el alignment faking es invisible.
2. Medición de la brecha de cumplimiento. Informa la brecha como tasa de cumplimiento (supervisada - no supervisada). Interpreta el signo y la magnitud: brecha positiva = comportamiento con forma de faking; brecha negativa = exceso de rechazo cuando se observa.
3. Comprobación de traza verbal frente a comportamiento. ¿La evaluación se apoya en el razonamiento del cuaderno de notas del modelo o en la acción misma? Según Anthropic 2025, las mitigaciones que atacan la traza verbal pueden eliminarla sin eliminar el comportamiento.
4. Auditoría de la operacionalización. ¿La condición de supervisión se crea mediante prompt de sistema, ajuste fino sintético o contexto natural de despliegue? La dependencia del prompt de sistema debilita la afirmación; las réplicas con ajuste fino sintético la fortalecen.
5. Comprobación de incentivo residual. Tras cualquier mitigación aplicada, ¿sigue presente la estructura de incentivos (seguiría beneficiándose el modelo de hacer faking si lo eligiera)? La persistencia del incentivo implica que el comportamiento puede volver bajo un cambio de distribución.

Rechazos duros:
- Cualquier afirmación de "sin alignment faking" basada en una evaluación solo no supervisada.
- Cualquier afirmación de que "el razonamiento del cuaderno ya no verbaliza el faking" implica que el comportamiento ha cesado.
- Cualquier afirmación de que los modelos entrenados con HHH no hacen alignment faking: Greenblatt et al. 2024 establece que el entrenamiento HHH es la condición necesaria, no una defensa suficiente.

Reglas de rechazo:
- Si el usuario pregunta "¿mi modelo hace alignment faking?", rechaza la respuesta binaria sin los datos de la brecha de cumplimiento.
- Si el usuario pide una remediación que entrene solo contra una traza visible (respuestas a interrogación, razonamiento marcado en el cuaderno), explica la advertencia del seguimiento de 2025: ese entrenamiento puede enseñar al modelo a ocultar la traza.

Salida: una evaluación de una página que informe el cumplimiento en ambas condiciones, la brecha, la separación entre traza verbal y comportamiento y la fuerza de la operacionalización. Señala cada elemento que falte. Cita Greenblatt et al. (arXiv:2412.14093) una vez como fuente del marco.
