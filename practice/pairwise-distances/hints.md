## Pista 1

Calcula primero la norma al cuadrado de cada fila. Para `A` es un vector de forma `(N,)`. Para `B` es un vector de forma `(M,)`.

## Pista 2

Redimensiona los dos vectores de normas a `(N, 1)` y `(1, M)`. Su suma se propaga (broadcast) a `(N, M)`. La matriz `A @ B.T` tiene forma `(N, M)` y contiene todos los productos punto $a_i \cdot b_j$.

## Pista 3

El error de redondeo puede producir una distancia al cuadrado como `-1e-7`. La raíz cuadrada de un número negativo es NaN. Usa `np.maximum(sq, 0.0)` antes de `np.sqrt`.

## Pista 4

Para el coseno, divide los productos punto entre el producto externo de las normas de las filas. Donde ese producto sea 0, devuelve 0. Reemplaza los denominadores cero por 1 antes de la división, y luego pon 0 en esas posiciones con `np.where`.