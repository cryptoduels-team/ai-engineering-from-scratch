La fusión de rango recíproco (RRF) fusiona listas ordenadas de distintos recuperadores en una sola lista. Usa solo el rango de cada documento, no la puntuación cruda. Una puntuación BM25 y una similitud coseno tienen escalas distintas, pero sus rangos son comparables. La búsqueda híbrida usa RRF para fusionar resultados de keywords y vectores.

## Tarea

Escribe dos funciones.

1. `rrf_scores(rankings, k=60, weights=None)` devuelve la puntuación fusionada de cada documento.
2. `fuse(rankings, k=60, weights=None)` devuelve los documentos ordenados por puntuación fusionada.

Cada ranking es una lista de ids de documentos, del mejor al peor. El primer documento de una lista tiene rango 1. La puntuación fusionada del documento $d$ is

$$\mathrm{RRF}(d) = \sum_{i} \frac{w_i}{k + \mathrm{rank}_i(d)}$$

La suma corre sobre las listas que contienen $d$. Una lista que no contiene $d$ no añade nada a esa lista. Cuando `weights` es `None`, cada $w_i$ es 1.

Si `weights` no es `None` y su longitud no es el número de listas, lanza `ValueError`.

Regla de desempate: `fuse` ordena de la mayor puntuación a la menor. Cuando dos documentos tienen la misma puntuación, el id de documento menor va primero.

## Input and output

| Name | Type | Shape | Meaning |
|---|---|---|---|
| `rankings` | lista de listas de int | `L` listas | cada lista contiene ids de documento distintos, del mejor al peor |
| `k` | int | scalar | the RRF constant, default `60` |
| `weights` | lista de float o `None` | `L` valores | el peso de cada lista |

- `rrf_scores` devuelve un `dict` que mapea cada id de documento de cualquier lista a su puntuación fusionada como `float`.
- `fuse` devuelve una `list` de tuplas `(doc_id, score)`, del mejor al peor. Contiene todos los documentos de `rrf_scores`.

## Constraints

- `0 <= L <= 10` y cada lista tiene como mucho 1000 ids. Una lista puede estar vacía.
- Doc ids are non negative ints. An id occurs at most once in one list.
- `k >= 1` y cada peso es positivo.
- No cambies las listas de entrada.
- Use Python and numpy only.

## Examples

```python
bm25 = [3, 1, 4]
dense = [1, 5, 3]
fuse([bm25, dense])
```

```text
[(1, 0.03252247488101534), (3, 0.032266458495966696), (5, 0.016129032258064516), (4, 0.015873015873015872)]
```

El documento 1 tiene rangos 2 y 1, así que su puntuación es $1/62 + 1/61$. El documento 3 tiene rangos 1 y 3, así que su puntuación es $1/61 + 1/63$. El documento 1 va primero.

```python
fuse([bm25, dense], weights=[2.0, 1.0])
```

```text
[(3, 0.04865990111891751), (1, 0.048651507139079855), (4, 0.031746031746031744), (5, 0.016129032258064516)]
```
