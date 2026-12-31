## Pista 1

Lee la pérdida final con `losses[-1]` y la primera pérdida con `losses[0]`. `np.isfinite` es `False` tanto para `inf` como para `nan`.

## Pista 2

No llames a `np.argmin` sobre las pérdidas finales directamente. Un `nan` en el arreglo hace que `np.argmin` devuelva el índice del `nan`. Salta primero las ejecuciones divergentes.

## Pista 3

El error cuadrático medio es $\frac{1}{n} \lVert Xw - y \rVert^2$. Su hessiana es $\frac{2}{n} X^T X$. `np.linalg.eigvalsh` devuelve los autovalores de una matriz simétrica.

## Pista 4

Para una pérdida cuadrática, un paso multiplica el error a lo largo de cada autovector por $1 - \eta \lambda$. La ejecución es estable solo cuando $\lvert 1 - \eta \lambda_{max} \rvert < 1$, así que $\eta < 2 / \lambda_{max}$.