## Pista 1

Reutiliza la separación en cabezales de la atención multi-cabeza: haz reshape de `(B, T, D)` a `(B, T, H, d_head)` y mueve el eje de cabezales a la posición 1. Usa la misma separación para `K` y `V`, con `G` cabezales.

## Pista 2

`np.repeat(kv, r, axis=1)` da el orden 0, 0, 1, 1 para `r = 2`. `np.tile` da el orden 0, 1, 0, 1, que es la agrupación equivocada.

## Pista 3

$d_{head}$ es el tamaño del último eje de un cabezal de consulta. No es el tamaño del último eje de `x`.

## Pista 4

Para el pooling, haz reshape de `w` a `(D, G, r, d_head)` y toma la media sobre el eje de tamaño `r`. Luego haz reshape de vuelta a dos ejes.