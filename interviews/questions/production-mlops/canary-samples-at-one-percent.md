---
id: canary-samples-at-one-percent
title: How many samples a one percent canary gives a gate
card: production-mlops
kind: estimate
level: 2
roles: [ai-evaluation-reliability-engineer, inference-engineer, ai-data-engineer]
rounds: [screen, system-design]
tags: [canary, sample-size, release-gates, metrics-cadence]
minutes: 8
lessons: [phases/17-infrastructure-and-production/20-shadow-canary-progressive]
manuals: []
practice: []
cheatsheet: [progressive-delivery]
related: [production-mlops/canary-gates-above-noise]
updated: 2026-11-03
---

Tu servicio maneja 1,000 requests por minuto. El canary abre al uno por ciento, y la puerta corre cada cinco minutos. ¿A cuántos puntos de datos ve una revisión de puerta aproximadamente, y a qué puertas puedes confiar en este paso?

## Respuesta corta

El uno por ciento de los 1,000 por minuto son 10 requests por minuto al canary, así que una ventana de cinco minutos sostiene unos 50 puntos y una de quince, unos 150. Eso basta para leer tasas de latencia y de error, y demasiado poco para leer feedback de usuarios. Haz puerta en el primer paso sobre latencia, costo, errores y longitud de salida, y aplica la puerta de feedback en un paso posterior.

## Respuesta completa

### La aritmética

La cadencia de la lección es una revisión de puerta cada 5 a 15 minutos, dependiendo del volumen. Al 1 por ciento de una carga de 1,000 por minuto, el canary recibe 10 requests por minuto, lo que da 50 a 150 puntos de datos por ventana.

### Qué necesita cada puerta de esos puntos

| Puerta | Con unos 50 puntos |
|---|---|
| Latencia P50 y P95 | legible, con una banda ancha |
| Latencia P99 | una o dos muestras la deciden, así que mantén más de una ventana |
| Costo por solicitud | cada solicitud reporta sus tokens, así que un gran desplazamiento se ve |
| Tasa de error y de rechazo | una referencia de unos pocos por ciento da un puñado de eventos, así que es ruidosa |
| Distribución de longitud de salida | gruesa, pero un gran desplazamiento se ve |
| Feedback de usuarios | solo algunos usuarios califican una respuesta, así que una ventana sostiene unas pocas calificaciones como máximo |

### El siguiente paso cambia el panorama

Al 10 por ciento el canary ve unas diez veces más puntos por ventana. La puerta de feedback se vuelve usable ahí. Por eso la progresión pausa en cada paso: la pausa no es una formalidad, es el tiempo que la puerta necesita para recolectar sus samples.

### Escribe la regla de permanencia

Para cada paso, enuncia el número de ventanas que deben pasar con todas las puertas en verde antes de que suba la porción. Una puerta que necesita dos ventanas para confirmar una brecha duplica la exposición de una regresión real, así que escribe ese trade-off al lado de la regla.

## Preguntas de seguimiento

- **Nivel 2:** ¿En qué paso se vuelve usable la puerta de feedback de usuarios? Esperado: al 10 por ciento, donde el canary ve unas diez veces más puntos por ventana.
- **Nivel 2:** ¿Por qué una ventana más larga no arregla el primer paso? Esperado: una ventana más larga añade puntos lento, y una regresión corre toda la ventana antes de que la puerta pueda disparar.
- **Nivel 3:** El tráfico cae a una décima parte de noche. ¿Cómo cambia el plan? Esperado: la misma porción da cerca de una solicitud por minuto, así que alarga la permanencia, empieza en una porción más alta, o corre la rampa durante el día.
- **Nivel 3:** Una brecha debe sostenerse dos ventanas antes de que la puerta dispare. ¿Qué cuesta eso? Esperado: una regresión real sigue corriendo a través de las dos ventanas hasta la parada, así que la regla troca menos falsas alarmas por una exposición más larga.

## Respuestas incorrectas

- "Uno por ciento es seguro, así que las puertas funcionan al uno por ciento." La porción es segura para los usuarios, y la mayoría de las puertas son ciegas a ese tamaño de muestra.
- "Revisa cada minuto para detección más rápida." Una ventana de un minuto en este paso sostiene unos diez puntos, que no pueden dar un percentil.
- "Empieza al 25 por ciento para mejores estadísticas." Un cuarto de los usuarios ve el modelo nuevo antes de que ninguna puerta haya disparado una vez.

## Enseñado en

La [lección de progressive delivery](../../../phases/17-infrastructure-and-production/20-shadow-canary-progressive/) da la cadencia de métricas y los conteos de muestras por ventana.