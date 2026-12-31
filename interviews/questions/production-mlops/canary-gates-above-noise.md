---
id: canary-gates-above-noise
title: Set canary gates that do not halt on noise
card: production-mlops
kind: design
level: 3
roles: [ai-evaluation-reliability-engineer, inference-engineer, applied-ai-engineer]
rounds: [system-design, design-review]
tags: [canary, release-gates, non-determinism, latency-percentiles]
minutes: 12
lessons: [phases/17-infrastructure-and-production/20-shadow-canary-progressive]
manuals: []
practice: []
cheatsheet: [progressive-delivery]
related: [production-mlops/shadow-mode-is-a-smoke-test, production-mlops/canary-samples-at-one-percent, production-mlops/rollback-without-redeploy]
updated: 2026-11-03
---

Corres un canary para un modelo nuevo. El equipo quiere una regla que detenga el rollout cuando el canary y el baseline difieran en cualquier métrica. Diseña las puertas para que atrapen una regresión real y dejen pasar un rollout saludable.

## Respuesta corta

Escribe cada puerta como un multiplicador por encima de la referencia, nunca como igualdad. Haz puerta sobre cinco métricas: percentiles de latencia, costo por solicitud, tasa de error y de rechazo, distribución de longitud de salida y tasa de feedback de usuarios. Pon cada umbral por encima de la varianza run-to-run, que la lección midió en hasta 15 por ciento en entradas idénticas, y mantén cada paso lo bastante largo para recolectar los samples que la puerta necesita.

## Respuesta completa

### Por qué la igualdad falla

Entradas idénticas producen salidas distintas. Las reducciones de punto flotante en la GPU corren en un orden distinto para cada shape de lote, el batch size cambia entre ejecuciones, y el muestreo por encima de temperatura cero añade su propia aleatoriedad. La lección reporta hasta 15 por ciento de variación de precisión entre ejecuciones en el mismo set de eval. "Estable" significa por tanto dentro de la varianza esperada, no idéntico a la referencia.

### Las cinco puertas

| Métrica | Brecha |
|---|---|
| Latencia P50, P95, P99 | P99 del canary por encima de 1.5x el baseline |
| Costo por solicitud | más de 20 por ciento por encima del baseline |
| Tasa de error y de rechazo | 2x el baseline |
| Longitud de salida, media y P99 | un desplazamiento en la distribución |
| Feedback de usuarios, no-me-gusta y tickets | 1.5x el baseline |

### Mide el piso de ruido primero

Antes del canary, corre dos brazos del mismo modelo baseline y registra la dispersión de cada métrica entre ellos. Esa dispersión es el piso. Una puerta por debajo de él detiene cada rollout, incluido uno bueno. El ejercicio de la lección pide los multiplicadores cuando el ruido del eval es más o menos 7 por ciento, y la respuesta es una puerta por encima de esa banda.

### Mantén cada paso lo bastante largo

La progresión corre 1, 10, 25, 50, 75 y 100 por ciento. Las puertas revisan cada 5 a 15 minutos. Al 1 por ciento de una carga de 1,000 por minuto, el canary ve 10 requests por minuto, que son 50 a 150 puntos de datos por ventana. Eso basta para leer latencia y errores, pero una o dos muestras deciden el P99, así que la puerta del P99 debe mantenerse más de una ventana. Son demasiado pocos para el feedback de usuarios. Cada paso debe pausar hasta que la puerta tenga sus samples.

### Mantén la salida barata

Una parada solo es útil cuando el rollback es rápido. Mantén la porción de tráfico en un policy flag y el modelo en un registro con un digest fijado, para que una brecha revierta en segundos.

## Preguntas de seguimiento

- **Nivel 3:** ¿Cómo aprendes el tamaño del ruido antes de que arranque el canary? Esperado: corre dos brazos canary del mismo baseline y registra la dispersión de cada métrica entre ellos.
- **Nivel 3:** El feedback de usuarios en el primer paso es demasiado flaco para hacer puerta. ¿Qué haces? Esperado: haz puerta en los pasos tempranos sobre latencia, costo, errores y longitud, y aplica la puerta de feedback desde el paso que tenga samples suficientes.
- **Nivel 4:** Una puerta dispara en un paso, y la métrica está normal de nuevo en la siguiente revisión. ¿Continúas o paras? Esperado: para y mira. Una puerta que titila está dentro del ruido o ve una regresión intermitente, y ambas necesitan una decisión antes de que más usuarios vean el modelo.

## Respuestas incorrectas

- "Para ante cualquier diferencia con el baseline." Dos ejecuciones del mismo modelo difieren, así que esa regla detiene cada rollout.
- "Haz puerta sobre la latencia media." Una media esconde la cola. Haz puerta sobre los percentiles.
- "Permite cero aumento de costo." Un modelo mejor puede costar más. La lección fija la brecha en 20 por ciento, y el producto decide si la ganancia la paga.

## Enseñado en

La [lección de progressive delivery](../../../phases/17-infrastructure-and-production/20-shadow-canary-progressive/) lista las cinco puertas, el techo de no-determinismo y la cadencia de pasos.