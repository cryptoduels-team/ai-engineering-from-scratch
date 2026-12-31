---
id: gini-for-a-mixed-node
title: Score a tree node with Gini and with entropy
card: math-classical-ml
kind: estimate
level: 2
roles: [ai-data-engineer, ai-evaluation-reliability-engineer]
rounds: [screen, ml-breadth]
tags: [decision-trees, gini, entropy, information-gain]
minutes: 8
lessons: [phases/02-ml-fundamentals/04-decision-trees, phases/01-math-foundations/09-information-theory]
manuals: []
practice: [gini-best-split]
cheatsheet: [classical-ml]
related: [math-classical-ml/mdi-ranks-noise-feature, math-classical-ml/bag-or-boost-the-base-model]
updated: 2026-11-03
---

Un nodo de un árbol de clasificación contiene 6 gatos y 4 perros. Da su impureza Gini y su entropía en bits, y explica cómo un árbol usa cualquiera de los dos números para elegir un split.

## Respuesta corta

Las proporciones de clase son 0.6 y 0.4. Gini es 1 menos la suma de las proporciones al cuadrado, así que 1 menos 0.36 menos 0.16, que es 0.48. La entropía es menos la suma de la proporción por el log base 2 de la proporción, que da 0.971 bits. El árbol prueba cada característica y umbral y conserva el split con la mayor caída desde la impureza del padre hacia la impureza ponderada de los dos hijos.

## Respuesta completa

### Los dos números

```text
Gini    = 1 - (0.6^2 + 0.4^2) = 1 - (0.36 + 0.16) = 0.48
Entropy = -(0.6 * log2(0.6) + 0.4 * log2(0.4))
        = -(0.6 * -0.737 + 0.4 * -1.322)
        = 0.442 + 0.529 = 0.971 bits
```

Gini es la probabilidad de que una muestra aleatoria en el nodo quede mal etiquetada cuando la etiquetas por la distribución de clases del nodo. La entropía es la sorpresa promedio de las etiquetas en el nodo. Ambos valen 0 para un nodo puro. Para un nodo de dos clases con proporciones iguales, Gini es 0.5 y la entropía es 1.0 bit.

### Cómo los usa el árbol

El information gain de un split es la impureza del padre menos el promedio ponderado de la impureza de los hijos, donde cada hijo se pondera por su proporción de las muestras. El algoritmo es codicioso: en cada nodo ordena cada característica, prueba cada punto medio entre valores distintos como umbral, y conserva el par con el mayor gain. Luego recursa en ambos hijos. El split codicioso no encuentra el mejor árbol, porque ese problema es NP-hard, pero funciona bien en la práctica.

### Gini o entropía

En la mayoría de los datos los dos criterios eligen los mismos splits y dan árboles de profundidad aproximadamente igual. Gini no tiene logaritmo, así que es un poco más barato de computar. La entropía conecta el split con la teoría de la información: el split que minimiza la entropía condicional de la etiqueta dado el feature es el split que remueve más incertidumbre.

## Seguimientos

- **Nivel 2:** ¿Cuál es el gain de un split que pone todos los gatos de un lado y todos los perros del otro? Esperado: los hijos son puros, así que su impureza es 0 y el gain es igual a la impureza del padre, 0.48 para Gini.
- **Nivel 2:** ¿Por qué se ponderan los hijos por su proporción de muestras? Esperado: un hijo puro con una muestra no debería contar tanto como un hijo mixto con el resto de los datos.
- **Nivel 3:** ¿Cómo convierte el árbol un feature continuo en umbrales candidatos? Esperado: ordena los valores y prueba el punto medio entre cada par de vecinos distintos.
- **Nivel 3:** ¿Qué detiene la recursión antes de que cada hoja sostenga una muestra? Esperado: pre-pruning como una profundidad máxima, un número mínimo de muestras por hoja, o un gain mínimo, o post-pruning después de cultivar el árbol completo.

## Respuestas incorrectas

- "Gini es 0.6 por 0.4." Ese producto es la mitad del Gini de dos clases. La fórmula es 1 menos la suma de las proporciones al cuadrado, que da 0.48 aquí.
- "La entropía de un nodo 6 a 4 es 1 bit porque hay dos clases." Un bit es el máximo, alcanzado solo con proporciones iguales. Proporciones desiguales dan menos, 0.971 bits aquí.
- "Escoge el split con la menor impureza de hijo, y el padre no importa." La impureza del padre es la misma para cada split candidato en ese nodo, así que el ranking es el mismo, pero el gain es lo que el árbol guarda y reporta como feature importance.

## Enseñado en

La [lección de árboles de decisión](../../../phases/02-ml-fundamentals/04-decision-trees/) computa ambos criterios para este nodo, y la [lección de teoría de la información](../../../phases/01-math-foundations/09-information-theory/) define entropía y entropía condicional.