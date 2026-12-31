## Pista 1

Primero redimensiona `(B, T, D)` a `(B, T, H, d_head)`. Este reshape corta el último eje en `H` bloques de `d_head` columnas contiguas, que es lo que pide la tarea.

## Pista 2

El eje de cabezas debe quedar antes que el eje de tokens. Intercambia los ejes 1 y 2 con `transpose(0, 2, 1, 3)`. Un reshape directo a `(B, H, T, d_head)` tiene la forma correcta pero pone los números equivocados en cada cabeza.

## Pista 3

`merge_heads` hace los dos pasos en orden inverso: primero mueve el eje de cabezas de nuevo junto al eje de características, y luego redimensiona.

## Pista 4

Después del split, la atención es igual que la atención de una sola cabeza con dos ejes de lote. Usa `np.swapaxes(k, -1, -2)` para la transposición y divide por `sqrt(d_head)`, no por `sqrt(D)`.