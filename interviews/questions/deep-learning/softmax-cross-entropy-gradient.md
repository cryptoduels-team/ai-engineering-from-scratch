---
id: softmax-cross-entropy-gradient
title: Three lines that differentiate the cross-entropy loss
card: deep-learning
kind: code-reading
level: 2
roles: [applied-ai-engineer, inference-engineer, ai-data-engineer]
rounds: [coding, ml-depth]
tags: [cross-entropy, softmax, gradient, loss-functions]
minutes: 8
lessons: [phases/03-deep-learning-core/05-loss-functions]
manuals: []
practice: [softmax-cross-entropy]
cheatsheet: [deep-learning-training]
related: [deep-learning/mse-predicts-half-for-everything, deep-learning/loss-stuck-at-log-classes]
updated: 2026-11-03
---

Esta función dice retornar, para cada logit, la derivada de la pérdida de cross-entropy.

```python
def cce_gradient(logits, target_index):
    probs = softmax(logits)
    grads = list(probs)
    grads[target_index] -= 1.0
    return grads
```

Explica por qué bastan tres líneas. Luego describe el vector de gradiente en los dos extremos: predicción segura acertada y predicción segura fallida.

## Respuesta corta

Para softmax seguido de cross-entropy sobre un objetivo one-hot, la derivada de la pérdida con respecto al logit i es la probabilidad predicha de la clase i menos el objetivo de la clase i. La función copia las probabilidades y resta 1 en la clase verdadera, que es ese vector. Cuando el modelo está seguro y acierta, cada entrada está cerca de cero. Cuando está seguro y falla, la entrada en la clase verdadera está cerca de menos 1 y la entrada en la clase que eligió está cerca de más 1.

## Respuesta completa

### Por qué la forma es tan simple

La pérdida es menos el registro de la probabilidad de la clase verdadera, y esa probabilidad es exp del logit verdadero sobre la suma de exp de todos los logits. Diferencia con respecto al logit i: el log del denominador contribuye más p_i para cada i, y el log del numerador contribuye menos 1 solo para la clase verdadera. La derivada del softmax sola es una matriz completa; combinada con el log colapsa a p menos el objetivo one-hot. La frase de la lección es que softmax y cross-entropy están emparejados a propósito.

### Leyendo el vector

- Seguro y acierto: p en la clase verdadera está cerca de 1, así que esa entrada está cerca de 0, y cada otro p está cerca de 0. Casi ningún update.
- Seguro y fallo: p en la clase verdadera está cerca de 0, así que esa entrada está cerca de menos 1; la clase elegida tiene p cerca de 1 y una entrada cerca de más 1. Un update grande que baja el logit elegido y sube el verdadero.
- Las entradas suman cero, porque las probabilidades suman 1 y lo mismo el objetivo one-hot. Esa es una comprobación rápida para una versión escrita a mano.

### De qué dependen las tres líneas

La llamada al softmax debe ser la estable, con el logit más grande restado antes de la exponencial, o los logits grandes dan inf. Un framework fusiona log-softmax y la log-verosimilitud negativa en una sola loss que toma logits, por la misma razón; la regla de la lección es llamar esa loss fusionada en vez de un softmax seguido de un log aparte.

### Con label smoothing

Reemplaza el objetivo one-hot por el vector suavizado: con alpha de 0.1 sobre diez clases la clase verdadera recibe 0.91 y las otras 0.01. El gradiente es p menos ese vector, así que llega a cero en 0.91, no en 1.0, lo que evita que los logits corran hacia el infinito.

## Preguntas de seguimiento

- **Nivel 2:** ¿En qué suma el vector de gradiente? Esperado: en cero; las probabilidades suman 1 y el objetivo one-hot suma 1.
- **Nivel 2:** ¿Por qué emparejar softmax con cross-entropy en vez de con error cuadrático? Esperado: el log deshace la exponencial, así que el gradiente es lineal en el error y nunca se aplana.
- **Nivel 3:** ¿Cómo cambia el gradiente con label smoothing de 0.1 sobre diez clases? Esperado: el objetivo se vuelve 0.91 en la clase verdadera y 0.01 en el resto, así que el gradiente es p menos ese vector y llega a cero en 0.91, no en 1.0.
- **Nivel 3:** Un framework ofrece una pérdida sobre logits y una pérdida sobre log probabilidades. ¿Cuál llamas? Esperado: la de los logits, que fusiona log-softmax y la log-verosimilitud negativa en un paso numéricamente estable.

## Respuestas equivocadas

- "El gradiente es menos 1 sobre p en la clase verdadera, como en binary cross-entropy." Esa es la derivada con respecto a la probabilidad; a través del softmax, la derivada con respecto al logit es p menos el objetivo.
- "Solo la clase verdadera tiene gradiente, porque solo ella aparece en la loss." Cada logit aparece en el denominador del softmax, así que cada logit recibe su p como gradiente.
- "Divide entre el número de clases." El gradiente por muestra es p menos el objetivo; promediar sobre un lote divide entre el tamaño de lote, no entre el conteo de clases.

## Enseñado en

La [lección de funciones de loss](../../../phases/03-deep-learning-core/05-loss-functions/) escribe esta función y explica por qué el emparejamiento simplifica.