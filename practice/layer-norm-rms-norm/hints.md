## Pista 1

Usa `axis=-1` y `keepdims=True` en cada media. Las estadísticas tendrán entonces forma `(..., 1)` y se propagarán (broadcast) contra `x` para cualquier número de ejes delanteros.

## Pista 2

`gamma`, `beta` y `weight` tienen forma `(D,)`. numpy los propaga (broadcast) sobre los ejes delanteros, así que puedes multiplicarlos y sumarlos directamente.

## Pista 3

Para LayerNorm, calcula la media y luego la media de las diferencias al cuadrado respecto a ella. Divide por `np.sqrt(var + eps)`.

## Pista 4

RMSNorm no tiene sustracción de la media. El denominador es la raíz cuadrada de la media de `x * x` más `eps`. Una fila de ceros da entonces $0 / \sqrt{\epsilon} = 0$.