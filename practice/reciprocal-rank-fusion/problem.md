La fusión de posiciones recíprocas (RRF) combina las listas de resultados de distintos métodos de recuperación. Solo importa la posición de cada documento, no su puntuación original. Por ejemplo, BM25 y la similitud del coseno usan escalas distintas, pero las posiciones sí se pueden comparar. Así combina la búsqueda híbrida los resultados por palabras clave y por vectores.

## Tarea

Escribe dos funciones.

1. `rrf_scores(rankings, k=60, weights=None)` devuelve la puntuación fusionada de cada documento.
2. `fuse(rankings, k=60, weights=None)` devuelve los documentos ordenados por puntuación fusionada.

Cada lista contiene identificadores de documentos ordenados de mayor a menor relevancia. El primer documento de cada lista ocupa la posición 1. La puntuación combinada del documento $d$ es:

$$\mathrm{RRF}(d) = \sum_{i} \frac{w_i}{k + \mathrm{rank}_i(d)}$$

Suma las contribuciones de las listas que contienen $d$. Si una lista no incluye $d$, su contribución es nula. Cuando `weights` es `None`, cada $w_i$ vale 1.

Si `weights` no es `None` y su longitud no es el número de listas, lanza `ValueError`.

Regla de desempate: `fuse` ordena los documentos de mayor a menor puntuación. En caso de empate, aparece primero el documento con el identificador más bajo.

## Entrada y salida

| Nombre | Tipo | Forma | Significado |
|---|---|---|---|
| `rankings` | lista de listas de int | `L` listas | identificadores sin repetir en cada lista, de mayor a menor relevancia |
| `k` | int | escalar | constante de RRF, cuyo valor predeterminado es `60` |
| `weights` | lista de float o `None` | `L` valores | el peso de cada lista |

- `rrf_scores` devuelve un `dict` que asocia el identificador de cada documento presente en alguna lista con su puntuación combinada de tipo `float`.
- `fuse` devuelve una `list` de tuplas `(doc_id, score)`, del mejor al peor. Contiene todos los documentos de `rrf_scores`.

## Restricciones

- `0 <= L <= 10`. Cada lista admite como máximo 1000 identificadores y puede estar vacía.
- Los identificadores de los documentos son enteros no negativos. Cada identificador aparece como máximo una vez en cada lista.
- `k >= 1` y cada peso es positivo.
- No cambies las listas de entrada.
- Usa solo Python y NumPy.

## Ejemplos

```python
bm25 = [3, 1, 4]
dense = [1, 5, 3]
fuse([bm25, dense])
```

```text
[(1, 0.03252247488101534), (3, 0.032266458495966696), (5, 0.016129032258064516), (4, 0.015873015873015872)]
```

El documento 1 ocupa las posiciones 2 y 1, por lo que su puntuación es $1/62 + 1/61$. El documento 3 ocupa las posiciones 1 y 3, por lo que su puntuación es $1/61 + 1/63$. El documento 1 queda primero.

```python
fuse([bm25, dense], weights=[2.0, 1.0])
```

```text
[(3, 0.04865990111891751), (1, 0.048651507139079855), (4, 0.031746031746031744), (5, 0.016129032258064516)]
```
