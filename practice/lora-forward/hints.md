## Hint 1

Calcula por separado la salida del modelo base y la salida del adaptador, y luego súmalas. La salida del modelo base es `x @ W.T + b`.

## Hint 2

El rank es `A.shape[0]`. No lo leas de `W` ni de `x`.

## Hint 3

La ruta del adaptador primero proyecta `x` hacia abajo a `r` valores con `A`, y luego hacia arriba a `out_features` valores con `B`. Multiplica esa ruta por `alpha / r`.

## Hint 4

Para la fusión (merge), `B @ A` tiene la forma de `W`. Devuelve un array nuevo. No sumes dentro de `W` con `+=`. Para el conteo, suma los tamaños de `A` y de `B`.