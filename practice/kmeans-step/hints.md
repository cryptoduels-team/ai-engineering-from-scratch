## Pista 1

Difunde para obtener todas las diferencias al mismo tiempo. `X[:, None, :] - centroids[None, :, :]` tiene forma `(n, k, d)`.

## Pista 2

Suma las diferencias al cuadrado sobre el último eje para obtener una matriz de distancias de forma `(n, k)`. `np.argmin(..., axis=1)` devuelve el primer índice del valor más pequeño, así que sigue la regla de desempate.

## Pista 3

En `update`, empieza desde una copia en coma flotante de los centroides viejos. Luego reemplaza el centroide `j` con `X[assignments == j].mean(axis=0)` solo cuando esa selección tenga al menos una fila.

## Pista 4

En `kmeans`, conserva las asignaciones viejas en una variable. Compáralas con las nuevas con `np.array_equal`. El contador es el número de pasos de actualización, así que una parada después de la primera actualización da 1.