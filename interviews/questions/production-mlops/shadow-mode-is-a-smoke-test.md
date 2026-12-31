---
id: shadow-mode-is-a-smoke-test
title: What a week in shadow mode proves
card: production-mlops
kind: concept
level: 1
roles: [ai-evaluation-reliability-engineer, inference-engineer, applied-ai-engineer]
rounds: [screen, ml-breadth]
tags: [shadow-mode, canary, rollout, release-gates]
minutes: 5
lessons: [phases/17-infrastructure-and-production/20-shadow-canary-progressive]
manuals: []
practice: []
cheatsheet: [progressive-delivery]
related: [production-mlops/canary-gates-above-noise, production-mlops/rollback-without-redeploy]
updated: 2026-11-03
---

Un compañero quiere saltarse el canary. El modelo nuevo corrió en shadow durante una semana sin errores y con una factura plana, así que lo llama probado. ¿Qué muestra esa semana, y qué deja abierto?

## Respuesta corta

En el modo de prueba en paralelo se envía al sistema candidato una copia de las solicitudes reales y se registran sus respuestas sin mostrarlas a los usuarios. Permite detectar interrupciones, aumentos de la tasa de rechazo, costos más altos o respuestas más largas. No demuestra qué respuestas prefieren los usuarios porque nadie las ha leído. Es una prueba básica de funcionamiento; el despliegue gradual con usuarios reales ofrece la primera prueba de calidad.

## Respuesta completa

### Qué registra el shadow

Para cada solicitud, la salida del candidato se registra al lado de la salida de producción:

- el texto de salida, como un diff contra producción;
- los conteos de tokens, que dan el delta de costo;
- la latencia;
- rechazos y errores duros.

### Qué atrapa

Explosiones de costo, regresiones de longitud, un cambio en la tasa de rechazo y errores duros. Estas son las fallas que hacen caro o vergonzoso un lanzamiento, y el shadow las encuentra con cero impacto de usuario.

### Qué se pierde

Un cambio de calidad que un usuario notaría. La salida del candidato nunca llega a una persona, así que no hay no-me-gusta, ni ticket, ni señal de retención. Un modelo que da respuestas más cortas, más baratas y incorrectas pasa el shadow.

### Qué viene después

Un canary expone una porción creciente de usuarios al candidato, con una puerta en cada paso. La lección hace puerta sobre cinco métricas: percentiles de latencia, costo por solicitud, tasa de error y de rechazo, la distribución de longitud de salida, y la tasa de feedback de usuario. La progresión corre del 1 por ciento a 10, 25, 50, 75 y 100 por ciento. El primer feedback de usuario aparece aquí, no en el shadow.

## Preguntas de seguimiento

- **Nivel 1:** ¿Qué señal da el shadow que un eval offline no da? Esperado: el comportamiento del candidato sobre el mix real de solicitudes, incluyendo costo y longitud de salida por solicitud.
- **Nivel 2:** El shadow muestra que el costo por solicitud está 40 por ciento por encima de producción. ¿Qué haces? Esperado: para antes de cualquier canary. Un costo más de 20 por ciento por encima de la referencia es una brecha de puerta, y un modelo que rompe la unit economics es un caso de rollback.
- **Nivel 2:** ¿Por qué el shadow no puede medir feedback de usuario? Esperado: ningún usuario ve la salida del candidato, así que no hay nada que un usuario califique o reporte.
- **Nivel 3:** El shadow duplica la carga sobre tu servicio de modelos. ¿Cómo lo mantienes asequible? Esperado: envía una porción fija de las solicitudes al candidato en vez de todas ellas, y registra las mismas métricas para esa porción.

## Respuestas incorrectas

- "El shadow pasó, así que la calidad está bien." El shadow no tiene usuario, así que mide solo costo, longitud, errores y rechazos.
- "El shadow es un canary a cero por ciento." Un canary devuelve la salida del candidato a usuarios reales y hace puerta sobre su feedback. El shadow nunca devuelve una salida a un usuario.
- "Una semana en shadow reemplaza el eval offline." El eval juzga corrección sobre un set etiquetado. El shadow registra comportamiento sobre tráfico en vivo. Responden preguntas distintas.

## Enseñado en

La [lección de progressive delivery](../../../phases/17-infrastructure-and-production/20-shadow-canary-progressive/) define el shadow mode, las cinco puertas de canary y el path de rollback.