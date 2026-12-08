## Hint 1

Usa `np.linalg.norm(X, axis=1, keepdims=True)` para obtener una norma por fila, con forma `(n, 1)`.

## Hint 2

Una norma cero da una división por cero. Reemplaza cada norma cero por 1 antes de dividir. Una fila de ceros dividida por 1 sigue siendo una fila de ceros, así que sus scores son 0.

## Hint 3

Después de normalizar ambas matrices, un solo producto matricial da todos los scores. La forma del resultado es `(n_queries, n_docs)`.

## Hint 4

Ordena los scores negados con `np.argsort(..., axis=1, kind="stable")`. Un sort estable mantiene los scores empatados en orden de índice, así que el índice menor viene primero. Luego conserva las primeras `k` columnas.