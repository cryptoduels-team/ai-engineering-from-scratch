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

Tu producto de escritura creativa samplea a una temperatura alta y el speculative decoding no le da ningún speedup, mientras la misma configuración vuela en completación de código. Explica la diferencia, y describe en qué se convierte el test de aceptación a temperatura cero.

## Respuesta corta

La aceptación depende de con qué frecuencia el verifier coincide con lo que el draft sampleó. A una temperatura alta la distribución objetivo es plana, las muestras del draft se dispersan entre muchos tokens, y la razón de aceptación de probabilidad del verifier sobre la del draft cae hacia uno sobre el tamaño del vocabulario, así que casi todo draft es rechazado y el costo del draft se paga por nada. El código y el output estructurado son predecibles, así que la aceptación sube arriba de 0.9. A temperatura cero la regla se vuelve una comparación: acepta si el token draftado es igual al token más probable del verifier, si no emite ese token y para.

## Respuesta completa

### Por qué la temperatura es la palanca

El test de aceptación es `u < min(1, q(d) / p(d))`. Cuando ambas distribuciones están picudas sobre el mismo token la razón es cercana a uno y el draft es aceptado. Sube la temperatura y ambas distribuciones se aplanan: el draft ahora samplea tokens a los que el verifier da poca probabilidad, las razones se encogen, y los rechazos se apilan. El ejercicio de la lección corre el loop a una temperatura de 1.5 para mostrar el colapso, donde el algoritmo se vuelve más lento que el decoding simple porque el overhead del draft se queda y los tokens aceptados desaparecen.

### Por qué importa la tarea

| Carga | Speedup medido en la lección |
|---|---|
| chat | 2 a 3 veces |
| generación de código | 3 a 5 veces |
| escritura creativa | cercano a cero |

El código y el output estructurado tienen un siguiente token altamente predecible, así que incluso un draft imperfecto coincide con el verifier la mayoría del tiempo; la lección de EAGLE-3 sitúa la aceptación arriba de 0.9 en tal output. La prosa abierta a una temperatura alta tiene muchas continuaciones aceptables, y el draft rara vez escoge la que el verifier elegiría.

### El caso codicioso

Con temperatura cero ambos modelos son deterministas. El test se reduce a `argmax(q) == d`: acepta en un match, si no outputea `argmax(q)` y para. La distribución residual no se necesita, porque la elección del verifier es un solo token.

### Qué hacer al respecto

- Apaga la especulación por solicitud cuando la temperatura es alta, o rutea tales solicitudes a un pool de decode simple; la lección de EAGLE-3 lista el switching consciente de temperatura como una perilla de ajuste.
- No gastes el draft en outputs muy cortos de 1 a 5 tokens tampoco; el overhead domina.
- Mide la tasa de aceptación por superficie de producto y mantén la especulación donde rinde; el piso de la lección de producción es ~0.55 con alta concurrencia.

## Seguimientos

- **Nivel 2:** ¿En qué se convierte la razón de aceptación cuando el draft y el verifier coinciden exactamente? Esperado: en uno, así que cada draft es aceptado y cada pasada rinde el draft completo más el token bonus.
- **Nivel 3:** ¿Puede el draft samplear a una temperatura distinta de la del verifier? Esperado: sí, siempre que p sea la distribución desde la que el draft realmente sampleó; la salida aún sigue la distribución del verifier, pero un desajuste baja la aceptación.
- **Nivel 3:** ¿Cómo implementarías el switch en una capa de serving? Esperado: lee la temperatura y la longitud de output de la solicitud, y deshabilita la especulación arriba de un umbral de temperatura o debajo de un umbral de longitud, con los umbrales fijados desde aceptación medida.
- **Nivel 4:** ¿Por qué la pérdida es peor con alta concurrencia de lo que sugiere la fórmula? Esperado: un draft rechazado cuesta una verify y un re-roll que se serializan bajo un batch lleno, y el batch ya llena el ancho de banda de memoria que la especulación explotaba, así que la latencia de cola sufre.

## Respuestas equivocadas

- "Baja la temperatura para que la especulación funcione." El producto eligió la temperatura por una razón; cambia la ruta de decoding para esas solicitudes, no el producto.
- "El draft es muy pequeño; usa un draft más grande." El tamaño no es el problema cuando la distribución objetivo es plana; un draft más grande aún no puede adivinar cuál de muchos tokens aceptables samplea el verifier.
- "A temperatura alta la especulación cambia la salida." La regla de rechazo mantiene la distribución de salida exacta a cualquier temperatura; lo que cambia es la velocidad.

## Enseñado en

La [lección de speculative decoding de la Fase 7](../../../phases/07-transformers-deep-dive/16-speculative-decoding/) ata la aceptación a la estrategia de decoding, la [lección de speculative decoding de la Fase 10](../../../phases/10-llms-from-scratch/25-speculative-decoding/) da el caso codicioso y la tabla de cargas, la [lección de EAGLE-3](../../../phases/10-llms-from-scratch/15-speculative-decoding-eagle3/) nombra la perilla de switching, y la [lección de producción de EAGLE-3](../../../phases/17-infrastructure-and-production/05-eagle3-speculative-decoding/) fija el piso de aceptación.