La búsqueda de vecinos más cercanos, k-means y los métodos de kernel necesitan la distancia de cada punto de un conjunto a cada punto de otro. Un doble bucle sobre los pares es lento en Python. Un solo producto de matrices calcula todos los términos cruzados al mismo tiempo. La similitud coseno da el mismo tipo de matriz para el ángulo entre vectores.

## Tarea

Escribe tres funciones.

1. `pairwise_sq_distances(A, B)` devuelve la matriz de distancias euclídeas al cuadrado. La entrada $(i, j)$ es $\|a_i - b_j\|^2$.
2. `pairwise_distances(A, B)` devuelve la matriz de distancias euclídeas $\|a_i - b_j\|$.
3. `cosine_similarity_matrix(A, B)` devuelve la matriz de similitudes coseno. La entrada $(i, j)$ es $a_i \cdot b_j / (\|a_i\| \|b_j\|)$.

Usa la expansión $\|a - b\|^2 = \|a\|^2 + \|b\|^2 - 2 a \cdot b$. Calcula todos los productos punto con un producto de matrices. No bucles sobre los pares.

El redondeo puede convertir la expansión en un número negativo pequeño cuando dos puntos son iguales o muy cercanos. Recorta cada distancia al cuadrado a 0. Después saca la raíz cuadrada.

La regla del cero: cuando $a_i$ o $b_j$ es el vector cero, la entrada $(i, j)$ de la matriz de coseno es `0.0`.

## Entrada y salida

| Nombre | Tipo | Forma | Significado |
|---|---|---|---|
| `A` | arreglo de tipo float | `(N, D)` | `N` puntos, uno en cada fila |
| `B` | arreglo de tipo float | `(M, D)` | `M` puntos con la misma dimensión `D` |

- `pairwise_sq_distances` devuelve un arreglo de tipo float de forma `(N, M)`. Cada valor es 0 o más.
- `pairwise_distances` devuelve un arreglo de tipo float de forma `(N, M)`.
- `cosine_similarity_matrix` devuelve un arreglo de tipo float de forma `(N, M)`. Cada valor está entre -1 y 1.

## Restricciones

- `1 <= N, M <= 500` y `1 <= D <= 512`.
- Las filas pueden ser vectores cero. Los valores pueden llegar a `1e5`.
- No cambies los arrays de entrada.
- Usa solo NumPy.

## Ejemplos

```python
A = np.array([[0.0, 0.0], [3.0, 4.0]])
B = np.array([[3.0, 0.0], [0.0, 4.0], [3.0, 4.0]])
pairwise_sq_distances(A, B)
```

```text
[[ 9. 16. 25.]
 [16.  9.  0.]]
```

```python
pairwise_distances(A, B)
```

```text
[[3. 4. 5.]
 [4. 3. 0.]]
```

```python
cosine_similarity_matrix(A, B)
```

```text
[[0.  0.  0. ]
 [0.6 0.8 1. ]]
```

La primera fila de `A` es el vector cero, así que su fila de similitudes es toda 0.
