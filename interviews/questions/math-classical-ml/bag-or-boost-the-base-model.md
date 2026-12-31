---
id: bag-or-boost-the-base-model
title: Bag the deep trees or boost the stumps
card: math-classical-ml
kind: tradeoff
level: 3
roles: [ai-data-engineer, ai-evaluation-reliability-engineer, applied-ai-engineer]
rounds: [ml-depth, system-design]
tags: [ensembles, bagging, boosting, bias-variance, random-forest]
minutes: 12
lessons: [phases/02-ml-fundamentals/11-ensemble-methods, phases/02-ml-fundamentals/10-bias-variance, phases/02-ml-fundamentals/04-decision-trees]
manuals: []
practice: [lab-bias-variance]
cheatsheet: [ml-model-comparison]
related: [math-classical-ml/mdi-ranks-noise-feature, math-classical-ml/past-the-interpolation-threshold]
updated: 2026-11-03
---

Tienes un dataset tabular y dos base learners candidatos: árboles de decisión profundos que ajustan las filas de entrenamiento casi a la perfección, y decision stumps que apenas le ganan a una constante. Puedes costear un método de ensemble para cada uno. ¿Cuál recibe bagging y cuál recibe boosting, y por qué?

## Respuesta corta

Haz bagging de los árboles profundos y boosting de los stumps. Los árboles profundos tienen bajo bias y alta varianza, y promediar muchos entrenados con bootstrap samples cancela la varianza sin agregar bias. Los stumps tienen alto bias y baja varianza, y boosting los construye en secuencia de modo que cada nuevo uno corrige los errores del ensemble hasta ahora, lo cual empuja el bias hacia abajo.

## Respuesta completa

### Empareja el método con el término de error

El error esperado se parte en bias al cuadrado, varianza y ruido irreducible. Los dos métodos atacan términos distintos.

| Método | Reduce | Bias | Varianza | Cuidado con |
|---|---|---|---|---|
| Bagging, random forest | varianza | sin cambio | disminuye | no hace nada por el bias |
| Boosting | bias | disminuye | puede aumentar | sobreajusta con demasiadas rondas |

### Por qué el bagging le calza a los árboles profundos

Cada árbol se entrena con una bootstrap sample, un sorteo con reemplazo del mismo tamaño que los datos, que sostiene cerca del 63.2 por ciento de las filas únicas. El resto, cerca del 36.8 por ciento, son out-of-bag y dan un set de validación gratis. El promedio de N predicciones independientes con varianza sigma al cuadrado tiene varianza sigma al cuadrado sobre N. Los árboles no son independientes, porque ven datos similares, así que la ganancia es menor que eso, y un random forest agrega un subset aleatorio de características en cada split, raíz cuadrada del conteo de características para clasificación, para hacer que los árboles discrepen más. Agregar árboles baja la varianza y nunca agrega bias, así que la precisión de test se aplana y no cae.

### Por qué el boosting le calza a los stumps

El boosting entrena learners en secuencia. AdaBoost sube el peso de las filas que el ensemble falla, así que el siguiente stump trabaja sobre ellas. Gradient boosting ajusta cada árbol nuevo a el gradiente negativo de la pérdida, que para el error cuadrático es el residuo. Cada ronda remueve parte del error sistemático, que es el bias. La tasa de aprendizaje escala la contribución de cada árbol; la lección da de 0.01 a 0.3, y un valor más pequeño necesita más árboles y generaliza mejor. Como las rondas posteriores persiguen las filas más difíciles, el boosting puede ajustar ruido, así que necesita early stopping en una pérdida de validación.

### Por qué no al revés

Hacer boosting de los árboles profundos deja poco bias por remover y apila learners de alta varianza, así que sobreajusta rápido. Hacer bagging de los stumps promedia muchos modelos que todos fallan el mismo patrón, así que el promedio también lo falla. La diversidad es el requisito en ambos casos: el voto mayoritario de la lección de 21 clasificadores independientes con 60 por ciento de precisión alcanza cerca de 74 por ciento, y 101 de ellos alcanzan cerca de 84 por ciento, solo porque sus errores difieren.

## Seguimientos

- **Nivel 3:** ¿Por qué hacer bagging de los árboles profundos no arregla el bias? Esperado: el promedio de muchos modelos que fallan el mismo patrón también lo falla; promediar solo remueve su desacuerdo.
- **Nivel 3:** ¿Qué hace la tasa de aprendizaje en gradient boosting? Esperado: escala la contribución de cada árbol; una rate más pequeña necesita más árboles y generaliza mejor.
- **Nivel 4:** El error de entrenamiento del boosting sigue cayendo mientras el error de validación sube. ¿Qué pasó y qué haces? Esperado: las rondas posteriores ajustan filas ruidosas o mal etiquetadas; detente temprano en la pérdida de validación, o baja la tasa de aprendizaje y la profundidad del árbol.
- **Nivel 4:** ¿Por qué la precisión de test de un forest se aplana pero no cae al agregar árboles? Esperado: cada árbol baja la varianza y ninguno agrega bias, así que más árboles no pueden sobreajustar de la forma en que más rondas de boosting sí pueden.

## Respuestas incorrectas

- "Haz boosting de los árboles profundos, ya que el boosting es el método más fuerte." Un learner de bajo bias y alta varianza tiene poco bias por remover, y el boosting amplifica su varianza.
- "Haz bagging de los stumps para hacerlos fuertes." Promediar stumps que todos subajustan aún subajusta; el bagging deja el bias donde está.
- "Cualquier ensemble de suficientes modelos vence a uno solo." Las ganancias necesitan errores diversos; modelos que cometen los mismos errores no los cancelan.

## Enseñado en

La [lección de métodos de ensemble](../../../phases/02-ml-fundamentals/11-ensemble-methods/) construye ambos métodos, la [lección de bias-varianza](../../../phases/02-ml-fundamentals/10-bias-variance/) da la regla de cuál usar, y la [lección de árboles de decisión](../../../phases/02-ml-fundamentals/04-decision-trees/) construye el forest.