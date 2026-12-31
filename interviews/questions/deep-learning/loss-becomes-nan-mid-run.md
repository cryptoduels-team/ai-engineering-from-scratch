---
id: loss-becomes-nan-mid-run
title: A smooth loss that turns inf and then NaN hours in
card: deep-learning
kind: debug
level: 4
roles: [applied-ai-engineer, inference-engineer, ai-evaluation-reliability-engineer]
rounds: [debugging, ml-depth]
tags: [nan-loss, exploding-gradients, gradient-clipping, learning-rate, debugging]
minutes: 15
lessons: [phases/03-deep-learning-core/13-debugging-neural-networks, phases/03-deep-learning-core/06-optimizers, phases/03-deep-learning-core/09-learning-rate-schedules, phases/19-capstone-projects/44-cosine-lr-warmup]
manuals: []
practice: []
cheatsheet: [nn-debugging]
related: [deep-learning/pick-the-peak-rate-and-schedule, deep-learning/half-the-relus-are-dead]
updated: 2026-11-03
---

Una ejecución entrena durante horas con una pérdida suave. Luego, dentro de tres intervalos de logging, la pérdida salta, se vuelve inf, y todo valor después de eso es NaN. La misma receta funcionó en un modelo más pequeño. Da tu lista de causas ordenada, la evidencia que las separa, y los cambios que evitan que vuelva a pasar.

## Respuesta corta

Una ejecución limpia que muere tarde es casi siempre un update desmedido: la tasa de aprendizaje pico es demasiado alta para el modelo más grande, un lote raro produjo un gradiente enorme, o el schedule alcanzó su pico en un punto donde el modelo ya era sensible. Los registros separan los casos: para una explosión la norma del gradiente hace spike antes que la pérdida, mientras que un overflow del forward pass, como un softmax sin el shift del max o una normalización sobre varianza cero, muestra una norma normal y una pérdida que va a inf en un paso. Corrige con gradient clipping por norma en 1.0, un pico más bajo con warmup, y una pérdida calculada desde logits, luego reanuda desde el último checkpoint bueno.

## Respuesta completa

### Ordena las causas

1. **Update demasiado grande para este modelo.** La tabla de la lección de debugging: una pérdida que se vuelve NaN después de algunos pasos significa que la tasa de aprendizaje es demasiado alta, y la primera movida es reducirla 10 veces. El pico que era seguro en el modelo más pequeño está cerca del borde en el más grande. La lección del capstone aconseja barrer el pico en un modelo pequeño como prior, y dice que el óptimo se desplaza con el tamaño, así que confirma en vez de copiar.
2. **Un lote malo.** Un solo batch outlier produce un gradiente lo bastante grande como para corromper cada peso en un paso. Sin clipping, nada lo detiene.
3. **Posición del schedule.** Revisa dónde estaba el schedule cuando la pérdida saltó. Un warmup corto o un pico alcanzado en el momento equivocado pone los pasos más grandes sobre un modelo que no puede tomarlos.
4. **Overflow del forward pass.** Un exp en un softmax escrito a mano sin el shift del max, un registro de cero, o una división por varianza cero en una normalización. Estos producen inf de inmediato, usualmente en el primer paso, así que ranquean bajo para una ejecución que estuvo limpio horas, pero un lote raro puede dispararlos tarde.

### Qué muestran los registros

- La norma L2 del gradiente registrada junto a la tasa de aprendizaje cada paso. La regla de la lección del capstone: una ejecución divergente muestra el spike de la norma antes que la pérdida. Un overflow muestra una norma normal y una pérdida que es inf en un solo paso.
- Estadísticas de gradiente por capa. La lección de debugging marca una capa cuya media del gradiente absoluto excede 100 como explotando, y muestra qué capa fue primero.
- Replay. Carga el último checkpoint bueno, alimenta el lote del paso que falla, y observa la norma. Si ese batch solo reproduce el spike, es el disparador; si no, el schedule o la rate lo son.
- Detección de anomalías en el motor de autograd, para nombrar la operación que produjo el primer NaN.

### Cambios que previenen una repetición

- Clipea el gradiente por su norma global en 1.0 antes del paso. El clipping por norma conserva la dirección; clippear cada elemento no.
- Baja el pico y mantén un warmup de 1 a 5 por ciento de los pasos, para que los pasos más grandes lleguen después de que se estabilicen las estadísticas del optimizador.
- Computa la pérdida desde logits con una función fusionada y estable, y mantén epsilon en registros y divisiones.
- Haz checkpoint con suficiente frecuencia para que un resume cueste minutos, y alerta sobre una pérdida NaN para que la ejecución pare en el primer paso malo en vez de horas después.

## Preguntas de seguimiento

- **Nivel 3:** ¿Qué en los registros separa un update desmedido de un overflow del forward pass? Esperado: la norma del gradiente sube durante varios pasos antes que la pérdida en una explosión; un overflow muestra una norma normal y una pérdida que va a inf en un solo paso.
- **Nivel 4:** ¿Por qué clippear por norma en vez de por valor? Esperado: el clipping por norma escala todo el gradiente y conserva su dirección; clippear cada elemento cambia la dirección.
- **Nivel 4:** ¿Por qué funcionó la receta en el modelo más pequeño? Esperado: el pico que allí era seguro se sienta cerca del borde para el más grande; un sweep en el modelo pequeño es un prior, y el óptimo se desplaza con el tamaño, así que verifica en vez de copiar.
- **Nivel 4:** ¿Qué agregas para que la ejecución nunca más muera en silencio? Esperado: registra la norma del gradiente junto a la tasa de aprendizaje cada paso, alerta sobre una pérdida NaN, haz checkpoint con suficiente frecuencia para reanudar, y reinicia con clipping y un warmup.

## Respuestas equivocadas

- "Agrega un epsilon a la loss y reinicia." Un epsilon arregla un registro de cero en el paso uno; una explosión tardía viene del tamaño del update, y la ejecución volverá a morir.
- "Reduce a la mitad la learning rate y espera." Reducir a la mitad es una conjetura; la movida de la lección es una reducción 10 veces, junto con clipping y una revisión de la posición del schedule.
- "NaN significa que los datos tienen una fila mala." Una fila mala se muestra en el primer epoch, no después de horas de entrenamiento limpio; reproduce el batch fallando en el checkpoint antes de culparlo.

## Enseñado en

La [lección de debugging](../../../phases/03-deep-learning-core/13-debugging-neural-networks/) da las filas de NaN de la tabla maestra, la [lección de optimizers](../../../phases/03-deep-learning-core/06-optimizers/) coloca el clipping en el loop, la [lección de schedules de learning rate](../../../phases/03-deep-learning-core/09-learning-rate-schedules/) cubre warmup y pico, y el [capstone de warmup cosine](../../../phases/19-capstone-projects/44-cosine-lr-warmup/) registra la norma del gradiente junto a la rate.