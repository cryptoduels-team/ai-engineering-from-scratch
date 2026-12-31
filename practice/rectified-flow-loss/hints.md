## Pista 1

Para dar un mismo tiempo a cada fila, redimensiona `t` a `(B, 1, ...)` con un 1 por cada eje de `x0` después del primero. Un escalar `t` no necesita reshape.

## Pista 2

Para la pérdida, calcula primero el array de errores. Redimensiona a `(B, -1)`, suma los cuadrados sobre el eje 1 y toma la media de los `B` valores.

## Pista 3

El tiempo del paso $k$ es el inicio del paso, $k / n$, no su final. Usa `np.full(B, k / n)` para el array de tiempos.

## Pista 4

Empieza el muestreador (sampler) desde un array flotante nuevo, por ejemplo `np.array(x0, dtype=float)`. Luego escribe `x = x + dt * v`, para que el array del llamador no cambie.