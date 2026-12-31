## Pista 1

Empieza con las frecuencias. `np.arange(d // 2)` da el índice de par `i`. El exponente es `2 * i / d`, no `i / d`.

## Pista 2

Crea una tabla de ángulos con forma `(T, d // 2)`. Cada entrada es una posición por una frecuencia. Usa `positions[:, None]` y las frecuencias en un nuevo primer eje.

## Pista 3

El slice `0:2 * (d // 2):2` da el primer elemento de cada par. El slice `1:2 * (d // 2):2` da el segundo elemento. Estos slices también funcionan cuando `d` es impar.

## Pista 4

Crea primero una copia de `x`. Lee `a` y `b` desde `x`, y luego escribe las dos mitades rotadas en la copia. La copia conserva la última coordenada cuando `d` es impar.