---
id: logistic-loss-on-separable-data
title: A logistic regression whose weights never stop growing
card: math-classical-ml
kind: concept
level: 3
roles: [applied-ai-engineer, ai-data-engineer, ai-evaluation-reliability-engineer]
rounds: [ml-depth, debugging]
tags: [logistic-regression, cross-entropy, convexity, regularization]
minutes: 12
lessons: [phases/02-ml-fundamentals/03-logistic-regression, phases/02-ml-fundamentals/02-linear-regression]
manuals: []
practice: [logistic-regression]
cheatsheet: [classical-ml]
related: [math-classical-ml/threshold-precision-or-recall, math-classical-ml/cross-entropy-is-kl-plus-entropy]
updated: 2026-11-03
---

Ajustas una regresión logística con gradient descent sobre un dataset pequeño donde una línea separa las dos clases sin errores. La pérdida baja en cada época, los pesos crecen en cada época, y la ejecución nunca se asienta. Un compañero propone una squared error loss en vez de eso, porque tiene un fondo claro. ¿Qué está pasando, y qué haces?

## Respuesta corta

Sobre datos separables la log loss no tiene un mínimo finito: escalar los pesos hacia arriba empuja cada probabilidad más cerca de su etiqueta y la pérdida más cerca de cero, así que el descenso camina por siempre. La squared error a través de un sigmoid es un peor trato, porque esa superficie de costo no es convexa y tiene regiones planas donde el gradiente muere. Mantén la log loss y agrega una penalización L2, la cual da un mínimo finito y único.

## Respuesta completa

### Por qué conviene usar la pérdida logarítmica

El modelo es un score lineal z = w x + b pasado por un sigmoid, y la cross-entropy binaria es menos el promedio de y log p más (1 - y) log (1 - p). Para este modelo la pérdida es convexa, así que todo mínimo local es el global y el gradient descent no puede detenerse en un mal valle. El gradiente tiene la misma forma limpia que en la regresión lineal, el promedio de (p - y) por x, con p la salida del sigmoid en vez del score crudo.

### Qué le hace a esto el dato separable

Cuando una línea clasifica cada punto correctamente, multiplicar w y b por una constante mayor que 1 deja la línea en su lugar y mueve cada probabilidad hacia 0 o 1. Cada paso así baja la pérdida, así que ningún w finito es el minimizador. En la ejecución ves la pérdida bajar, los pesos crecer, las probabilidades saturarse, y el clamp del sigmoid en el código empezar a importar. La frontera de decisión misma dejó de cambiar.

### Por qué la squared error no ayuda

La squared error sobre una salida de sigmoid no es convexa. Tiene mínimos locales, y donde el sigmoid se satura su gradiente está cerca de cero, así que una predicción equivocada y confiante recibe casi ninguna corrección. La razón de la lección para evitarla en clasificación es exactamente esta forma.

### La solución

Agrega una penalización L2, lambda por la suma de los pesos al cuadrado, a la pérdida. Su gradiente, dos lambda por w, jala cada peso de vuelta hacia cero en cada paso. El jalón crece con los pesos y el jalón de la pérdida de datos se achica a medida que las probabilidades se saturan, así que se balancean en un punto finito, y el mínimo es único. La implementación de librería en la lección aplica regularización por defecto por esta razón.

## Seguimientos

- **Nivel 3:** ¿Por qué la cross-entropy es convexa para este modelo mientras que la squared error no? Esperado: el log del sigmoid se combina con el score lineal en una función convexa; elevar al cuadrado la brecha entre un sigmoid y una etiqueta crea regiones planas y varios mínimos locales.
- **Nivel 3:** ¿Qué hace la frontera de decisión mientras los pesos crecen? Esperado: la línea w x + b = 0 apenas se mueve; solo crece la pendiente del sigmoid a través de ella, así que las predicciones se vuelven sobreconfiantes.
- **Nivel 4:** ¿Cómo cambia la penalización L2 cada paso de gradiente? Esperado: agrega un término proporcional a w al gradiente, así que cada paso también achica los pesos, y el achique balancea el jalón hacia pesos más grandes en un punto finito.
- **Nivel 4:** El dato es casi separable en vez de eso. ¿El problema desaparece? Esperado: existe un mínimo finito, pero los pesos son grandes y las probabilidades sobreconfiantes; la penalización aun ayuda a la calibración, y una pérdida de validación lo muestra.

## Respuestas incorrectas

- "La loss que baja significa que el modelo aún mejora, déjalo correr." La frontera dejó de mejorar; solo crece la confianza, hasta que los pesos hacen overflow o toda probabilidad se satura.
- "Cámbiate a squared error para tener un mínimo bien definido." Esa superficie no es convexa con una salida de sigmoid, así que el descenso puede detenerse en un mal mínimo local, y el gradiente se desvanece donde el sigmoid se satura.
- "Agrega early stopping y llámalo resuelto." Parar arregla el tiempo de corrida pero deja los pesos donde se acabó el reloj; una penalización da una respuesta definida que no depende del conteo de épocas.

## Enseñado en

La [lección de regresión logística](../../../phases/02-ml-fundamentals/03-logistic-regression/) explica por qué la log loss es convexa y por qué los datos separables no tienen minimizador finito, y la [lección de regresión lineal](../../../phases/02-ml-fundamentals/02-linear-regression/) introduce la penalización L2.