## Pista 1

Asigna dos arreglos de ceros en `__init__`, uno de forma `(max_len, d_k)` y otro de forma `(max_len, d_v)`. Conserva un contador de los pasos almacenados.

## Pista 2

`np.atleast_2d` convierte un paso 1D en un arreglo con una fila. Entonces cada append tiene `n` filas.

## Pista 3

Haz todas las comprobaciones antes de escribir nada. Lanza `ValueError` primero, luego copia las filas en los arreglos, y luego suma `n` al contador.

## Pista 4

`keys()` y `values()` devuelven solo las primeras `len(cache)` filas. Las otras filas son ceros, y la atención sobre ellas da pesos equivocados. `decode_step` es una fila de atención de producto punto escalado con el softmax estable.