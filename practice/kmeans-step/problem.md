K-means agrupa puntos en `k` clusters. Repite dos pasos. El paso de asignación manda cada punto a su centroide más cercano. El paso de actualización mueve cada centroide a la media de sus puntos. La ejecución para cuando ningún punto cambia de cluster.

## Tarea

Escribe tres funciones.

1. `assign(X, centroids)` devuelve el índice del centroide más cercano para cada punto, por distancia euclídea al cuadrado.
2. `update(X, assignments, centroids)` devuelve los centroides nuevos. El centroide $j$ es la media de los puntos con asignación $j$.
3. `kmeans(X, init_centroids, max_iterations=100)` ejecuta los dos pasos desde los centroides dados y devuelve `(centroids, assignments, iterations)`.

Usa estas reglas.

- Regla de desempate: cuando dos o más centroides están a la misma distancia de un punto, el punto va al índice menor.
- Regla de cluster vacío: cuando ningún punto tiene la asignación $j$, el centroide $j$ conserva su valor anterior.

`kmeans` hace estos pasos.

1. Calcula las asignaciones para los centroides iniciales.
2. Repite para $t = 1, 2, \ldots,$ `max_iterations`:
    - Actualiza los centroides con las asignaciones actuales.
    - Calcula las asignaciones nuevas para los centroides nuevos.
    - Cuando las asignaciones nuevas son iguales a las antiguas, para y devuelve los centroides nuevos, las asignaciones y $t$.
3. Cuando no se produce parada, devuelve los centroides y asignaciones de la última pasada y `max_iterations`.

## Entrada y salida

| Nombre | Tipo | Forma | Significado |
|---|---|---|---|
| `X` | arreglo de tipo float | `(n, d)` | un punto en cada fila |
| `centroids` | arreglo de tipo float | `(k, d)` | un centroide en cada fila |
| `assignments` | arreglo de tipo int | `(n,)` | el cluster de cada punto, de `0` a `k - 1` |
| `init_centroids` | arreglo de tipo float | `(k, d)` | los centroides de arranque de `kmeans` |
| `max_iterations` | int | escalar | el máximo número de pasos de actualización |

- `assign` devuelve un arreglo de tipo int de forma `(n,)`.
- `update` devuelve un arreglo de tipo float nuevo de forma `(k, d)`.
- `kmeans` devuelve un arreglo de tipo float de forma `(k, d)`, un arreglo de tipo int de forma `(n,)` y un `int`.

## Restricciones

- `1 <= n <= 2000`, `1 <= k <= 20` y `1 <= d <= 20`.
- No cambies los arrays de entrada.
- Usa solo NumPy. No uses números aleatorios. Los centroides de arranque están dados.

## Ejemplos

```python
X = np.array([[0.0, 0.0], [1.0, 0.0], [0.0, 1.0], [5.0, 5.0], [6.0, 5.0], [5.0, 6.0]])
C = np.array([[0.0, 0.0], [1.0, 1.0]])
assign(X, C)
```

```text
[0 0 0 1 1 1]
```

Los puntos `[1, 0]` y `[0, 1]` están a la misma distancia de ambos centroides. La regla de desempate los manda al cluster 0.

```python
update(X, np.array([0, 0, 0, 1, 1, 1]), C)
```

```text
[[0.33333333 0.33333333]
 [5.33333333 5.33333333]]
```

```python
X = np.array([[0.0], [1.0], [2.0], [10.0], [11.0], [12.0], [20.0]])
kmeans(X, np.array([[0.0], [1.0], [2.0]]))
```

```text
(array([[ 0.  ],
       [ 1.5 ],
       [13.25]]), array([0, 1, 1, 2, 2, 2, 2]), 2)
```
