Una búsqueda vectorial encuentra los documentos cuyos embeddings apuntan en la misma dirección que el embedding de una consulta. La similitud coseno mide esa dirección e ignora la longitud de los vectores. El paso de recuperación de un sistema RAG empieza con esta búsqueda.

## Tarea

Escribe tres funciones.

1. `normalize_rows(X)` devuelve una copia de `X` con cada fila dividida por su norma L2.
2. `cosine_similarity_matrix(Q, D)` devuelve la similitud coseno de cada fila de consulta contra cada fila de documento.
3. `top_k(Q, D, k)` devuelve, para cada consulta, los índices de los `k` documentos con mayor similitud coseno.

La similitud coseno de los vectores $q$ y $d$ es $\frac{q \cdot d}{\lVert q \rVert \, \lVert d \rVert}$.

Regla de vector cero: una fila con norma 0 no tiene dirección. `normalize_rows` la deja como una fila de ceros. Su similitud coseno con cualquier vector es `0.0`.

Regla de desempate: `top_k` ordena las puntuaciones de mayor a menor. Cuando dos documentos tienen la misma puntuación, el de índice menor va primero.

## Entrada y salida

| Nombre | Tipo | Forma | Significado |
|---|---|---|---|
| `X` | arreglo de tipo float | `(n, dim)` | cualquier matriz de vectores fila |
| `Q` | arreglo de tipo float | `(n_queries, dim)` | un embedding de consulta en cada fila |
| `D` | arreglo de tipo float | `(n_docs, dim)` | un embedding de documento en cada fila |
| `k` | int | escalar | el número de documentos a devolver por consulta |

- `normalize_rows` devuelve un arreglo de tipo float nuevo de forma `(n, dim)`.
- `cosine_similarity_matrix` devuelve un arreglo de tipo float de forma `(n_queries, n_docs)`. La entrada `(i, j)` es la puntuación de la consulta `i` contra el documento `j`.
- `top_k` devuelve un arreglo de tipo int de forma `(n_queries, k)`. La fila `i` contiene índices de documentos, del mejor al peor.

## Restricciones

- `1 <= n_queries <= 64`, `1 <= n_docs <= 1000` y `1 <= dim <= 1024`.
- `1 <= k <= n_docs`.
- Las filas de `Q` y `D` pueden ser vectores cero.
- No cambies los arrays de entrada.
- Usa solo NumPy.

## Ejemplos

```python
normalize_rows(np.array([[3.0, 4.0], [0.0, 0.0], [0.0, -2.0]]))
```

```text
[[ 0.6  0.8]
 [ 0.   0. ]
 [ 0.  -1. ]]
```

```python
Q = np.array([[1.0, 0.0], [1.0, 1.0]])
D = np.array([[2.0, 0.0], [0.0, 3.0], [1.0, 1.0], [-1.0, 0.0]])
cosine_similarity_matrix(Q, D)
```

```text
[[ 1.          0.          0.70710678 -1.        ]
 [ 0.70710678  0.70710678  1.         -0.70710678]]
```

```python
top_k(Q, D, 2)
```

```text
[[0 2]
 [2 0]]
```

Para la segunda consulta, los documentos 0 y 1 tienen la misma puntuación. La regla de desempate pone el documento 0 primero.
