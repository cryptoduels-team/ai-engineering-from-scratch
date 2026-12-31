## Pista 1

Usa `np.linalg.norm(X, axis=1, keepdims=True)` para obtener una norma por fila, con forma `(n, 1)`.

## Pista 2

Una norma cero da una división por cero. Reemplaza cada norma cero por 1 antes de dividir. Una fila de ceros dividida por 1 sigue siendo una fila de ceros, así que sus puntuaciones son 0.

## Pista 3

Después de normalizar ambas matrices, un solo producto matricial da todas las puntuaciones. La forma del resultado es `(n_queries, n_docs)`.

## Pista 4

Ordena las puntuaciones con el signo invertido con `np.argsort(..., axis=1, kind="stable")`. Un sort estable mantiene los empates en orden de índice, así que el índice menor viene primero. Luego conserva las primeras `k` columnas.