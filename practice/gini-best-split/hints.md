## Pista 1

`np.unique(labels, return_counts=True)` da el conteo de cada clase. Divide los conteos entre `n` para obtener las fracciones.

## Pista 2

`np.unique(x)` devuelve los valores únicos en orden. Para `m` valores únicos hay `m - 1` puntos medios. Una característica con un único valor no tiene punto medio.

## Pista 3

Usa una máscara booleana para cada hijo: `y[x <= threshold]` y `y[x > threshold]`. Pondera la impureza de cada hijo por su proporción de los ejemplos. El promedio simple de las dos impurezas le da demasiado peso a un hijo pequeño.

## Pista 4

Guarda el mejor resultado en una variable que empiece en `None`. Reemplázalo solo cuando la nueva impureza sea menor que la mejor impureza menos `1e-12`. Haz lo mismo sobre las características en `best_split`. Esto conserva el primer candidato en cada empate.