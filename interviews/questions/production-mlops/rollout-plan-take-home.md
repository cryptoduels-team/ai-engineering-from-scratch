---
id: rollout-plan-take-home
title: Simulate a shadow, canary and rollback plan
card: production-mlops
kind: take-home
level: 4
roles: [ai-evaluation-reliability-engineer, inference-engineer, applied-ai-engineer]
rounds: [take-home, system-design]
tags: [canary, simulation, release-gates, rollback]
minutes: 60
lessons: [phases/17-infrastructure-and-production/20-shadow-canary-progressive]
manuals: []
practice: []
cheatsheet: [progressive-delivery]
related: [production-mlops/canary-gates-above-noise, production-mlops/canary-samples-at-one-percent, production-mlops/rollback-without-redeploy]
updated: 2026-11-03
---

Take-home. Recibes un modelo candidato, un modelo baseline, y una semana de registros de solicitudes de producción con la latencia, los conteos de tokens y el feedback de usuario de cada solicitud. Entrega un plan de rollout y un simulador que lo ejecuta: una fase shadow, una rampa de canary con puertas, y un rollback. Inyecta al menos dos regresiones y muestra dónde para el plan por cada una. Los registros sostienen feedback de usuario solo para las respuestas que los usuarios vieron, así que enuncia cómo el simulador produce feedback para el candidato.

## Respuesta corta

Construye un simulador que replaye los registros por ambos modelos, compute las cinco métricas de puerta por paso, y avance la rampa solo cuando cada puerta se sostenga el número requerido de ventanas. Fija cada umbral por encima de la varianza run-to-run del baseline mismo, que mides replayando la referencia contra sí mismo. Inyecta una regresión de costo y una regresión de calidad, y muestra el paso en el que cada una para y el rollback que sigue.

## Respuesta completa

### Qué contiene una entrega completa

1. **El piso de ruido.** Replaya la referencia contra sí mismo y reporta la dispersión de cada métrica. Este es el piso bajo cada puerta.
2. **Las puertas.** Percentiles de latencia, costo por solicitud, tasa de error y de rechazo, distribución de longitud de salida, y tasa de feedback de usuario. Escribe cada una como un multiplicador por encima del piso. Los valores predeterminados de la lección son un P99 por encima de 1.5x, un costo más de 20 por ciento por encima de la referencia, errores a 2x, un desplazamiento en la distribución de longitud, y feedback a 1.5x.
3. **La fase shadow.** El candidato ve cada solicitud y no devuelve nada a un usuario. Reporta el delta de costo, la distribución de longitud, los rechazos y los errores duros contra la referencia.
4. **La rampa.** Pasos al 1, 10, 25, 50, 75 y 100 por ciento. Compute la permanencia en cada paso desde los samples por ventana, para que una puerta nunca decida sobre un puñado de puntos.
5. **El rollback.** Modeléalo como describe la lección: un flag a cero y un pin en el digest anterior. El simulador muestra el paso y el tiempo que toma.
6. **Dos regresiones.** El ejercicio de la lección inyecta una regresión de costo del 25 por ciento, y una entrega fuerte muestra que para en el primer paso. La segunda regresión vive solo en la métrica de feedback, y la entrega muestra que se queda invisible en el primer paso y para solo donde la muestra es lo bastante grande.
7. **Una decisión escrita.** El segundo ejercicio de la lección: un candidato con una ganancia de precisión del 3 por ciento y un costo 18 por ciento por encima de la referencia. Escribe ambos paths de política, enviar y no enviar, y nombra quién decide.

### Qué busca el revisor

- El piso está medido, no supuesto.
- Las puertas son multiplicadores, y los umbrales se sientan por encima del piso.
- La permanencia está computada desde los samples, no desde el reloj.
- La regresión que el primer paso no puede ver está mostrada, no escondida.
- El rollback está ensayado dentro de la simulación.

### Qué conservar para producción

El código de evaluación de puertas y la medición del piso de ruido se vuelven las verificaciones del controlador real de canary. El harness de replay se vuelve el test pre-release para cada candidato futuro.

## Preguntas de seguimiento

- **Nivel 3:** La regresión de feedback se atrapó tarde. ¿El plan está mal? Esperado: no. Muestra el límite de la puerta de feedback, y el arreglo es una permanencia más larga en el paso donde el feedback primero tiene samples, o una métrica proxy con más volumen.
- **Nivel 4:** El candidato tiene el mismo costo y tono que la referencia. ¿Qué cambia en el plan? Esperado: sáltate el paso A/B después del canary, que la lección hace opcional para una versión mejorada del mismo comportamiento.
- **Nivel 4:** ¿Qué del simulador sobrevive a producción? Esperado: el código de evaluación de puertas y la medición del piso de ruido, que se vuelven las verificaciones del controlador de canary.

## Respuestas incorrectas

- "Usa los umbrales de la lección tal cual." Los números de la lección son defaults. El piso viene de tu propio baseline.
- "Avanza la rampa en un schedule fijo." Una rampa que se mueve con el reloj ignora si una puerta tenía samples suficientes.
- "Modela el rollback como un redeploy." El simulador debería modelar el mecanismo que usarás, y un redeploy es el mecanismo que la lección te dice remover.

## Enseñado en

La [lección de progressive delivery](../../../phases/17-infrastructure-and-production/20-shadow-canary-progressive/) da las puertas, la rampa y los ejercicios que este take-home extiende.