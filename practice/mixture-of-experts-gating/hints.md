## Pista 1

Niega los logits y ordénalos con `np.argsort`. Usa `kind="stable"` para que los logits iguales conserven el orden de sus índices.

## Pista 2

`np.take_along_axis(logits, top_idx, axis=-1)` da los logits de los experts elegidos con forma `(T, k)`. Aplica un softmax sobre el último eje de ese array.

## Pista 3

Resta el máximo de cada fila antes de `np.exp`. Las compuertas no cambian, y `np.exp` no puede desbordar.

## Pista 4

Para $f$, cuenta cada expert en el `top_idx` aplanado con `np.bincount` y `minlength=E`. Divide los conteos entre $T k$. Para $P$, toma la media sobre los tokens del softmax completo. La pérdida es $E$ veces el producto punto de $f$ y $P$.