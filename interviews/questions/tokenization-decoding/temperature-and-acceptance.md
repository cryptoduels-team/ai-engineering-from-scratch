---
id: temperature-and-acceptance
title: Speculation flies on code and stalls on creative writing
card: tokenization-decoding
kind: tradeoff
level: 2
roles: [inference-engineer, applied-ai-engineer]
rounds: [ml-depth, screen]
tags: [speculative-decoding, temperature, sampling, acceptance-rate, greedy]
minutes: 8
lessons: [phases/07-transformers-deep-dive/16-speculative-decoding, phases/10-llms-from-scratch/25-speculative-decoding, phases/10-llms-from-scratch/15-speculative-decoding-eagle3, phases/17-infrastructure-and-production/05-eagle3-speculative-decoding]
manuals: []
practice: [lab-sampling-temperature]
cheatsheet: [speculative-decoding]
related: [tokenization-decoding/speedup-from-alpha]
updated: 2026-11-03
---

Tu producto de escritura creativa muestrea a una temperatura alta y el speculative decoding no le da ninguna ganancia, mientras la misma configuración vuela en completación de código. Explica la diferencia, y describe en qué se convierte el test de aceptación a temperatura cero.

## Respuesta corta

La aceptación depende de con qué frecuencia el verifier coincide con lo que muestreó el draft. A una temperatura alta la distribución objetivo es plana, las muestras del draft se dispersan entre muchos tokens, y la razón de aceptación de probabilidad del verifier sobre la del draft cae hacia uno sobre el tamaño del vocabulario, así que casi todo draft es rechazado y el costo del draft se paga por nada. El código y la salida estructurada son predecibles, así que la aceptación sube arriba de 0.9. A temperatura cero la regla se vuelve una comparación: acepta si el token propuesto por el draft es igual al token más probable del verifier; si no, emite ese token y para.

## Respuesta completa

### Por qué la temperatura es la palanca

El test de aceptación es `u < min(1, q(d) / p(d))`. Cuando ambas distribuciones están picudas sobre el mismo token la razón es cercana a uno y el draft es aceptado. Sube la temperatura y ambas distribuciones se aplanan: el draft ahora muestrea tokens a los que el verifier da poca probabilidad, las razones se encogen, y los rechazos se apilan. El ejercicio de la lección corre el bucle a una temperatura de 1.5 para mostrar el colapso, donde el algoritmo se vuelve más lento que la decodificación simple porque el costo extra del draft se queda y los tokens aceptados desaparecen.

### Por qué importa la tarea

| Carga | Ganancia medida en la lección |
|---|---|
| chat | 2 a 3 veces |
| generación de código | 3 a 5 veces |
| escritura creativa | cercano a cero |

El código y la salida estructurada tienen un siguiente token altamente predecible, así que incluso un draft imperfecto coincide con el verifier la mayoría del tiempo; la lección de EAGLE-3 sitúa la aceptación arriba de 0.9 en esa salida. La prosa abierta a una temperatura alta tiene muchas continuaciones aceptables, y el draft rara vez escoge la que el verifier elegiría.

### El caso codicioso

Con temperatura cero ambos modelos son deterministas. El test se reduce a `argmax(q) == d`: acepta en una coincidencia; si no, emite `argmax(q)` y para. La distribución residual no se necesita, porque la elección del verifier es un solo token.

### Qué hacer al respecto

- Apaga la especulación por solicitud cuando la temperatura es alta, o dirige tales solicitudes a un pool de decodificación simple; la lección de EAGLE-3 lista el cambio según la temperatura como una perilla de ajuste.
- No gastes el draft en salidas muy cortas de 1 a 5 tokens; el costo extra domina.
- Mide la tasa de aceptación por superficie de producto y mantén la especulación donde rinde; el piso de la lección de producción es ~0.55 con alta concurrencia.

## Seguimientos

- **Nivel 2:** ¿En qué se convierte la razón de aceptación cuando el draft y el verifier coinciden exactamente? Esperado: en uno, así que cada draft es aceptado y cada pasada rinde el draft completo más el token bonus.
- **Nivel 3:** ¿Puede el draft muestrear a una temperatura distinta de la del verifier? Esperado: sí, siempre que p sea la distribución desde la que el draft realmente muestreó; la salida aún sigue la distribución del verifier, pero un desajuste baja la aceptación.
- **Nivel 3:** ¿Cómo implementarías el cambio en una capa de serving? Esperado: lee la temperatura y la longitud de salida de la solicitud, y deshabilita la especulación arriba de un umbral de temperatura o debajo de un umbral de longitud, con los umbrales fijados desde la aceptación medida.
- **Nivel 4:** ¿Por qué la pérdida es peor con alta concurrencia de lo que sugiere la fórmula? Esperado: un draft rechazado cuesta una verificación y un re-hacer que se serializan bajo un lote lleno, y el lote ya llena el ancho de banda de memoria que la especulación explotaba, así que la latencia de cola sufre.

## Respuestas equivocadas

- "Baja la temperatura para que la especulación funcione." El producto eligió la temperatura por una razón; cambia la ruta de decodificación para esas solicitudes, no el producto.
- "El draft es muy pequeño; usa un draft más grande." El tamaño no es el problema cuando la distribución objetivo es plana; un draft más grande aún no puede adivinar cuál de muchos tokens aceptables muestrea el verifier.
- "A temperatura alta la especulación cambia la salida." La regla de rechazo mantiene la distribución de salida exacta a cualquier temperatura; lo que cambia es la velocidad.

## Enseñado en

La [lección de speculative decoding de la Fase 7](../../../phases/07-transformers-deep-dive/16-speculative-decoding/) ata la aceptación a la estrategia de decodificación, la [lección de speculative decoding de la Fase 10](../../../phases/10-llms-from-scratch/25-speculative-decoding/) da el caso codicioso y la tabla de cargas, la [lección de EAGLE-3](../../../phases/10-llms-from-scratch/15-speculative-decoding-eagle3/) nombra la perilla de cambio, y la [lección de producción de EAGLE-3](../../../phases/17-infrastructure-and-production/05-eagle3-speculative-decoding/) fija el piso de aceptación.