---
id: dense-layer-weight-shape
title: Read a shape error in a dense layer
card: math-classical-ml
kind: concept
level: 1
roles: [ai-data-engineer, ai-evaluation-reliability-engineer, applied-ai-engineer]
rounds: [screen, ml-breadth]
tags: [linear-algebra, matrix-multiply, shapes, broadcasting]
minutes: 5
lessons: [phases/01-math-foundations/02-vectors-matrices-operations]
manuals: []
practice: []
cheatsheet: [linear-algebra]
related: [math-classical-ml/elementwise-or-matmul]
updated: 2026-11-03
---

Un compañero construye una capa densa que toma 784 inputs y da 128 salidas. El primer forward pass se detiene con un error de shape. ¿Qué dimensiones necesita la matriz de pesos, y cómo se lee un error como este?

## Respuesta corta

La matriz es de 128 por 784: una fila por cada salida y una columna por cada entrada. Un producto de matrices necesita que los tamaños internos coincidan, así que una matriz de 128 por 784 por una entrada de 784 por 1 da una salida de 128 por 1. Un error significa que los tamaños internos difieren, y la solución empieza con los shapes de cada operando escritos en papel.

## Respuesta completa

### La regla

Un producto de una matriz m por n y una matriz n por p da una matriz m por p. Los tamaños internos, ambos n, deben coincidir. Para la capa en la pregunta:

```text
(128 x 784) @ (784 x 1) = (128 x 1)
  weights       input       output
```

Las filas de la matriz de pesos cuentan las salidas. Las columnas cuentan las entradas. Cada salida es el producto punto de una fila de pesos con el vector de input completo.

### El bias

El bias guarda un valor por cada salida. Guárdalo como una columna de 128 por 1, como hace la lección, para que se sume al resultado de 128 por 1 elemento por elemento. Un array plano de 128 valores contra una columna de 128 por 1 se hace broadcast a 128 por 128 sin error. Cuando la capa corre sobre un lote, el bias tiene menos dimensiones que la salida, y el broadcasting lo repite a lo largo del lote. El broadcasting solo estira una dimensión de tamaño 1, así que nunca arregla un 784 contra un 128.

### Cómo leer el error

1. Escribe el shape de cada operando junto a la operación.
2. Encuentra la operación cuyos tamaños internos no coincidan. Esa es la línea rota.
3. Decide qué lado está mal. Una matriz de pesos transpuesta, un input guardado como fila en vez de columna, y una dimensión de batch faltante dan cada uno un par de números distinto en el mensaje.

La lección hace la misma comprobación para una red de dos capas: la primera matriz es de 4 por 3 y la segunda de 2 por 4, así que una entrada de 3 por 1 da un vector hidden de 4 por 1 y una salida de 2 por 1.

## Seguimientos

- **Nivel 1:** ¿Qué shape tiene el bias? Esperado: un valor por cada salida, así que 128 valores, guardado como columna de 128 por 1 para que se sume a cada columna de salida.
- **Nivel 2:** Llega un lote de entradas como filas en vez de columnas. ¿Qué cambia? Esperado: cambia el orden del producto, así que la matriz del lote por la matriz de pesos transpuesta da una fila de salida por cada entrada.
- **Nivel 2:** ¿Por qué aparece una transpuesta en el backward pass? Esperado: el gradiente para el input necesita la matriz de pesos con sus filas y columnas intercambiadas, para que los shapes coincidan en la dirección inversa.
- **Nivel 3:** ¿Cómo esconde el broadcasting un bug de shape? Esperado: una dimensión de tamaño 1 se estira para calzar, así que un shape equivocado puede correr sin error y dar valores equivocados. Una aserción sobre el shape lo atrapa.

## Respuestas incorrectas

- "La matriz de pesos es de 784 por 128 porque los inputs van primero." Con un input columna la matriz necesita 128 filas y 784 columnas. El orden del producto decide qué forma es correcta, no el orden en que nombres los tamaños.
- "Los shapes no importan, el framework los arregla." El broadcasting solo repite una dimensión de tamaño 1. Un tamaño interno de 784 contra 128 es un error, o un resultado equivocado silencioso tras un reshape.
- "Transpone cosas hasta que el código corra." Una transposición que hace que el código corra puede multiplicar los pares de números equivocados. Escribe los shapes primero y luego cambia el que está mal.

## Enseñado en

La [lección de vectores y matrices](../../../phases/01-math-foundations/02-vectors-matrices-operations/) da la regla de shapes y construye una capa densa desde una clase Matrix.