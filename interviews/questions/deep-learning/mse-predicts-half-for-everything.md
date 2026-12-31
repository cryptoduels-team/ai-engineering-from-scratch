---
id: mse-predicts-half-for-everything
title: A classifier that predicts 0.5 and has a low loss
card: deep-learning
kind: concept
level: 2
roles: [applied-ai-engineer, ai-evaluation-reliability-engineer, ai-data-engineer]
rounds: [ml-depth, screen]
tags: [loss-functions, cross-entropy, mse, classification]
minutes: 8
lessons: [phases/03-deep-learning-core/05-loss-functions]
manuals: []
practice: [softmax-cross-entropy]
cheatsheet: [deep-learning-training]
related: [deep-learning/softmax-cross-entropy-gradient, deep-learning/loss-stuck-at-log-classes]
updated: 2026-11-03
---

Un clasificador binario entrenado con error cuadrático medio sobre un dataset balanceado se asienta en una salida cercana a 0.5 para cada entrada. La pérdida es baja y estable, y el optimizador no reporta problema. Explica por qué el optimizador está conforme y a qué loss cambias.

## Respuesta corta

Con dos clases repartidas por igual, una salida constante de 0.5 da un error cuadrático de 0.25 en cada fila, lo que la lección llama el mínimo MSE que un modelo alcanza sin aprender nada, y las regiones planas del sigmoid dan a MSE casi nada de gradiente cerca de una respuesta segura equivocada. Cross-entropy cobra menos el registro de la probabilidad predicha de la clase verdadera: 0.693 para 0.5, 0.01 para 0.99 y 4.6 para 0.01, así que empuja cada predicción hacia su etiqueta. Cambia a binary cross-entropy.

## Respuesta completa

### Por qué MSE está conforme

MSE promedia la brecha al cuadrado entre la predicción y la etiqueta. Su gradiente con respecto a una predicción es lineal en la brecha. La predicción pasa por un sigmoid, cuya derivada es p(1 - p) y está cerca de cero cuando p está cerca de 0 o 1. Una respuesta segura equivocada, p cerca de 0 para una fila positiva, se sienta exactamente donde el sigmoid es plano, así que el update es diminuto. Un modelo puede bajar la pérdida un poco moviendo todo hacia el medio y luego detenerse, porque al gradiente poco le queda por decir.

### Por qué cross-entropy no

Binary cross-entropy es menos y log p menos (1 - y) log (1 - p). Su derivada con respecto a p es menos y sobre p más (1 - y) sobre (1 - p). Para una fila positiva con p cerca de 0 eso es cerca de menos 1 sobre p, que crece sin cota a medida que p cae. El log deshace el sigmoid: la derivada de la pérdida con respecto al logit es la predicción menos el objetivo, lineal en el error y nunca plana. La escala de la lección: una respuesta correcta a 0.99 cuesta 0.01, una respuesta equivocada a 0.01 cuesta 4.6, una razón de ~460.

### La versión multi-clase

La cross-entropy categórica sobre un objetivo one-hot se reduce a menos el registro de la probabilidad de la clase verdadera. Un adivinado aleatorio entre 10 clases pone probabilidad 0.1 ahí y cuesta 2.3; una probabilidad de 0.9 cuesta 0.105. Una pérdida atascada cerca de 2.3 en un problema de 10 clases es la gemela multi-clase del síntoma del 0.5.

### Cuándo el cambio no ayuda

El cambio solo ayuda cuando los inputs llevan señal sobre la etiqueta. Sobre datos balanceados sin features predictivas, ambas losses son mínimas en un 0.5 constante, así que cross-entropy se asienta ahí también. Revisa que un modelo simple le gane a la constante antes de culpar a la pérdida.

### Dónde pertenece MSE

Regresión sobre objetivos con valores reales, donde un gradiente lineal en el error es lo que quieres. Para objetivos con outliers pesados, MAE o una pérdida Huber son las alternativas de la lección.

## Preguntas de seguimiento

- **Nivel 2:** Escribe la derivada de binary cross-entropy con respecto a p. Esperado: menos y sobre p más (1 - y) sobre (1 - p), que crece sin cota cuando p está cerca de 0 para una fila positiva.
- **Nivel 2:** ¿Por qué una predicción de 0.5 cuesta 0.693 bajo cross-entropy? Esperado: es menos el log natural de 0.5.
- **Nivel 3:** Después del sigmoid, deriva cross-entropy por el logit. ¿Qué obtienes? Esperado: la predicción menos el objetivo; el log cancela la derivada del sigmoid.
- **Nivel 3:** ¿Cuándo MSE es la pérdida correcta? Esperado: regresión sobre objetivos con valores reales; para outliers pesados, MAE o una pérdida Huber.

## Respuestas equivocadas

- "Baja la learning rate para que MSE converja bien." La salida 0.5 es donde MSE está conforme; un paso más pequeño llega ahí más lento.
- "MSE y cross-entropy tienen el mismo minimizador, así que no importa." Coinciden solo en un ajuste perfecto. Lejos de él, el gradiente de MSE se aplana donde el de cross-entropy crece.
- "Usa la precisión como loss en vez de eso." La precisión no tiene un gradiente útil; el optimizador necesita una pérdida suave.

## Enseñado en

La [lección de funciones de loss](../../../phases/03-deep-learning-core/05-loss-functions/) abre con esta falla y deriva ambos gradientes.