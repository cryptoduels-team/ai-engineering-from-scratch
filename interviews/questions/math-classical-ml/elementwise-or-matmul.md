---
id: elementwise-or-matmul
title: Two products in NumPy that print different numbers
card: math-classical-ml
kind: code-reading
level: 1
roles: [ai-data-engineer, applied-ai-engineer]
rounds: [screen, coding]
tags: [linear-algebra, matrix-multiply, element-wise, numpy]
minutes: 5
lessons: [phases/01-math-foundations/02-vectors-matrices-operations]
manuals: []
practice: []
cheatsheet: [linear-algebra]
related: [math-classical-ml/dense-layer-weight-shape]
updated: 2026-11-03
---

Lee este código y di qué muestra cada print. Luego dime cuál de las dos operaciones usa una capa densa, y por qué.

```python
import numpy as np

A = np.array([[1, 2], [3, 4]])
B = np.array([[5, 6], [7, 8]])
print(A * B)
print(A @ B)
```

## Respuesta corta

El asterisco multiplica posiciones que coinciden, así que el primer print muestra 5, 12, 21 y 32. El arroba forma productos punto de filas con columnas, así que el segundo print muestra 19, 22, 43 y 50. Una capa usa el arroba, porque cada salida debe sumar sobre todos los inputs.

## Respuesta completa

### Producto element-wise

Ambos arrays tienen el mismo shape, así que el asterisco empareja cada celda con la celda en la misma posición:

```text
1*5 = 5    2*6 = 12
3*7 = 21   4*8 = 32
```

El orden de A y B no cambia el resultado.

### Producto de matrices

El arroba llama al método matmul. La celda (i, j) del resultado es el producto punto de la fila i de A con la columna j de B:

```text
1*5 + 2*7 = 19    1*6 + 2*8 = 22
3*5 + 4*7 = 43    3*6 + 4*8 = 50
```

El orden importa. B por A da otros números. Los tamaños internos deben coincidir, y el resultado tiene las filas de A y las columnas de B.

### Cuál usa una capa

Una capa densa computa una activación de W por x más b. Cada salida mezcla todos los inputs con su propia fila de pesos, que es el producto punto dentro de un producto de matrices. El producto element-wise aparece en otros lugares del entrenamiento, por ejemplo cuando la tasa de aprendizaje escala un gradiente, o cuando una máscara pone a cero algunos valores. NumPy corre el producto de matrices con rutinas BLAS afinadas escritas en C y Fortran, que la lección mide como unas 100 veces más rápidas que un bucle de Python sobre los mismos números.

## Seguimientos

- **Nivel 1:** ¿Importa el orden de A y B en cada caso? Esperado: no para el producto element-wise, sí para el producto de matrices.
- **Nivel 2:** ¿Cuál de las dos operaciones usa un paso de tasa de aprendizaje? Esperado: un escalar por el gradiente, que es una escala element-wise.
- **Nivel 2:** ¿Por qué el arroba es tan mucho más rápido que un bucle en Python? Esperado: llama rutinas BLAS en C y Fortran. La lección da unas 100 veces.
- **Nivel 3:** Alguien escribe el asterisco para la capa y el código corre sin error. ¿Cómo es eso posible? Esperado: los shapes coincidieron por azar, así que corrió el producto element-wise y dio valores equivocados sin error.

## Respuestas incorrectas

- "Ambos imprimen la misma matriz, el asterisco es otra escritura del arroba." Las dos operaciones siguen reglas distintas y dan números distintos.
- "El arroba es el producto element-wise y el asterisco es el producto de matrices." El arroba llama a matmul, que forma productos punto de filas y columnas. El asterisco trabaja sobre posiciones que coinciden.
- "Una capa densa multiplica cada peso por su input, así que es element-wise." Cada salida también suma sobre todos los inputs. Esa suma es el producto punto dentro de un producto de matrices.

## Enseñado en

La [lección de vectores y matrices](../../../phases/01-math-foundations/02-vectors-matrices-operations/) trabaja ambos productos a mano y luego con NumPy.