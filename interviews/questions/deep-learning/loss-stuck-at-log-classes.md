---
id: loss-stuck-at-log-classes
title: A loss that sits at 2.3 on a ten class problem
card: deep-learning
kind: debug
level: 3
roles: [applied-ai-engineer, ai-evaluation-reliability-engineer, ai-data-engineer]
rounds: [debugging, ml-depth]
tags: [debugging, cross-entropy, data-pipeline, overfit-one-batch]
minutes: 12
lessons: [phases/03-deep-learning-core/13-debugging-neural-networks, phases/03-deep-learning-core/05-loss-functions]
manuals: []
practice: []
cheatsheet: [nn-debugging]
related: [deep-learning/overfit-one-batch-first, deep-learning/mse-predicts-half-for-everything]
updated: 2026-11-03
---

Un clasificador de diez clases entrena durante muchos epochs, y la pérdida de cross-entropy se sienta en ~2.3 todo el tiempo, en datos de entrenamiento y en validación. Nada explota. ¿Qué te dice ese número, y en qué orden depuras?

## Respuesta corta

Menos el log natural de un décimo es ~2.3, la pérdida de un modelo que da la misma probabilidad a cada clase, y la tabla de la lección lee una pérdida atascada ahí como una predicción uniforme sin señal usable. La media sola no dice por qué. Corre primero el test de overfit a un lote: una falla apunta a la pérdida, al backward pass, a la conexión del optimizador o a etiquetas desalineadas, y un pase te manda al camino de datos para comprobar que las etiquetas cuadren con las entradas. Solo entonces mira la tasa de aprendizaje, los gradientes y la arquitectura.

## Respuesta completa

### Leyendo el número

La cross-entropy categórica sobre un objetivo one-hot es menos el registro de la probabilidad de la clase verdadera. Un adivinado aleatorio entre 10 clases da a cada clase probabilidad 0.1 y una pérdida de menos log 0.1, ~2.3. La tabla maestra de la lección de debugging tiene esta fila: una pérdida atascada en menos el log de 1 sobre el conteo de clases significa que el modelo predice una distribución uniforme, y lo primero que se revisa es el pipeline de datos y si las etiquetas coinciden con las entradas. Un modelo sin señal usable se asienta en logits iguales, porque eso es lo que minimiza la pérdida esperada sobre un conjunto de etiquetas balanceado.

### El orden

1. **Overfit a un lote.** Toma 8 a 32 muestras y entrena en ellas unos cuantos cientos de pasos. La pérdida debe ir a cerca de cero y la precisión de entrenamiento al 100 por ciento. Si no, el modelo o el bucle están rotos: una pérdida equivocada, un backward pass roto, un optimizador no conectado a los parámetros, o inputs y etiquetas desfasados. El umbral de la lección para un pase es una pérdida final bajo 0.1.
2. **Mira los datos.** Imprime 5 muestras aleatorias con sus etiquetas. Revisa que el shuffle mantenga cada input emparejado con su etiqueta, que los inputs estén normalizados a media 0 y desviación estándar 1, y que las etiquetas tengan el tipo entero que espera la pérdida.
3. **Learning rate.** Prueba tres valores separados 10 veces, como 1e-2, 1e-3 y 1e-4. Una rate muy baja se ve plana, pero no se sentaría exactamente en el valor uniforme durante muchos epochs.
4. **Gradientes.** Todos en cero apunta a ReLUs muertas o un grafo desconectado.
5. **Arquitectura.** Solo después de lo anterior: un modelo demasiado pequeño hace underfit, pero aún así le gana a un adivinado uniforme en sus propios datos de entrenamiento.

### En qué se diferencia de un arranque lento

Una pérdida que arranca cerca de 2.3 y baja lento es una pregunta de tasa de aprendizaje o capacidad. Una pérdida que se sostiene en 2.3 durante muchos epochs en el set de entrenamiento significa que ninguna señal llega al modelo en absoluto.

## Preguntas de seguimiento

- **Nivel 3:** ¿Por qué uniforme y no alguna otra respuesta equivocada? Esperado: sin señal usable, los logits iguales minimizan la cross-entropy esperada sobre un conjunto de etiquetas balanceado, y eso cuesta el log del conteo de clases.
- **Nivel 3:** ¿Qué te dice aquí el test de overfit a un lote? Esperado: si el modelo y el bucle pueden aprender en absoluto; un setup sano lleva un lote pequeño a loss cerca de cero en unos cientos de pasos, y una falla significa una pérdida, backward pass, conexión del optimizador o etiquetas desalineadas.
- **Nivel 4:** El test del lote pasa y el entrenamiento completo aún se sienta en 2.3. ¿A dónde ahora? Esperado: al camino de datos completo, como un shuffle que rompe el emparejamiento de entradas y etiquetas, o inputs sin normalizar, ya que el modelo puede aprender cuando se le da un lote consistente.
- **Nivel 4:** ¿Qué distingue este síntoma de una pérdida que arranca en 2.3 y baja lento? Esperado: una caída lenta es una pregunta de tasa de aprendizaje o capacidad; un 2.3 plano durante muchos epochs significa que ninguna señal llega al modelo.

## Respuestas equivocadas

- "Entrena más, es un arranque lento." Un valor plano en la pérdida uniforme durante muchos epochs significa que no hay señal, no que haya lenta.
- "Haz el modelo más grande." La capacidad no es el problema cuando el modelo no puede ganarle a un adivinado uniforme en sus propios datos de entrenamiento.
- "Baja la learning rate." La rate cambia qué tan rápido se mueve la pérdida, y aquí no se mueve en absoluto; revisa los datos primero.

## Enseñado en

La [lección de debugging](../../../phases/03-deep-learning-core/13-debugging-neural-networks/) da la tabla maestra y el test de overfit a un batch, y la [lección de funciones de loss](../../../phases/03-deep-learning-core/05-loss-functions/) computa la loss uniforme.