---
id: mdi-ranks-noise-feature
title: A forest that ranks a user id as its top feature
card: math-classical-ml
kind: debug
level: 3
roles: [ai-data-engineer, ai-evaluation-reliability-engineer, applied-ai-engineer]
rounds: [debugging, ml-depth]
tags: [random-forest, feature-importance, permutation-importance, leakage]
minutes: 12
lessons: [phases/02-ml-fundamentals/04-decision-trees]
manuals: []
practice: [gini-best-split]
cheatsheet: [classical-ml]
related: [math-classical-ml/gini-for-a-mixed-node, math-classical-ml/bag-or-boost-the-base-model]
updated: 2026-11-03
---

La característica importance de un random forest pone una columna de user id cerca del tope de la lista. La columna es un entero con un valor distinto en casi cada fila. El equipo quiere construir una regla de producto alrededor de ella. ¿Qué les dices, y cómo lo compruebas?

## Respuesta corta

La importancia por defecto es la caída media en impureza, sumada sobre cada split que usó la característica. Una columna que es distinta en casi cada fila ofrece un número enorme de umbrales candidatos, así que los árboles hacen split en ella para tallar por azar grupos pequeños y puros, y esas caídas de impureza se acumulan en los datos de entrenamiento. Corre en su lugar una comprobación de permutation importance: mezcla la columna en datos held-out, mide la caída de precisión, y espera algo cercano a cero para un id.

## Respuesta completa

### Qué mide el número por defecto

```text
importance(feature) = sum over nodes that split on it of
                      (samples at node / total samples) * impurity decrease
```

El número es un subproducto del entrenamiento, así que no cuesta nada, y está sesgado de dos formas que la lección nombra: hacia features con muchos valores distintos, y hacia features con muchos puntos de split posibles. Una columna de id es el caso extremo de ambas. Cada árbol puede encontrar un umbral que aísle un puñado de filas con la misma etiqueta, el gain parece real en la bootstrap sample, y nada en la fórmula pregunta si transfiere.

### La comprobación que sí pregunta

El método de permutación mezcla los valores de una característica en datos en los que el modelo no entrenó y mide cuánto baja la puntuación. Una característica que el modelo necesita produce una caída grande. Una característica que solo absorbió ruido de entrenamiento no produce ninguna. Cuesta una evaluación por característica por repetición, lo cual es más lento que el valor predeterminado, pero responde la pregunta que hace el equipo. La lección plantea este caso exacto como ejercicio: una característica de ruido de alta cardinalidad que el método de impureza ordena alto y el método de permutación no.

### Qué decirle al equipo

1. El ranking que vieron no significa que el id prediga nada.
2. Corre la comprobación de permutación en un set de validación con varios barajados y promedia.
3. Reentrena sin el id y compara scores de validación. Si la puntuación se sostiene, el id no llevaba nada.
4. Si la comprobación de permutación también puntúa el id alto, trátalo como leakage: los ids que se correlacionan con el target a través del tiempo o de la fuente de datos no se sostendrán en producción, y ninguna regla de producto debería descansar en ellos.

## Seguimientos

- **Nivel 3:** ¿Por qué muchos valores distintos hacen fácil que un árbol encuentre un split de buena pinta? Esperado: más umbrales significan más oportunidades de que uno de ellos separe unas cuantas filas por suerte; el gain es real en la muestra de entrenamiento y ausente en datos nuevos.
- **Nivel 3:** La permutation importance del id está cerca de cero y la puntuación de validación está bien. ¿Qué dice eso? Esperado: el id no llevaba señal de la que dependa el modelo; absorbió ruido de entrenamiento, y los otros features hacen el trabajo.
- **Nivel 4:** La permutation importance del id también es grande. ¿Y ahora? Esperado: sospecha leakage; el id rastrea el target a través del tiempo o la fuente, y ese enlace se rompe en producción.
- **Nivel 4:** ¿Cómo computas la permutation importance para que no sea optimista? Esperado: en datos held-out, baraja solo la columna única, repite varias veces y promedia, y deja todas las demás columnas fijas.

## Respuestas incorrectas

- "El forest encontró el id útil, así que es útil." La suma de impureza cuenta splits que ajustan ruido de entrenamiento; una columna con muchos valores distintos los colecciona.
- "Suelta toda columna entera por seguridad." Los enteros como conteos llevan señal real. Prueba la columna única con una permutación.
- "Los dos métodos de importancia siempre coinciden." El ejercicio de la lección construye un caso donde el método de impureza ordena alto una característica de ruido y el método de permutación no.

## Enseñado en

La [lección de árboles de decisión](../../../phases/02-ml-fundamentals/04-decision-trees/) define ambas medidas de importancia y nombra el sesgo del método de impureza.