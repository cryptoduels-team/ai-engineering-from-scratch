BM25 es la función de ordenación por relevancia estándar para búsqueda por palabras clave. Da una puntuación alta a un documento que contiene términos raros de la consulta muchas veces, y corrige por la longitud del documento. Las pipelines de recuperación híbrida ejecutan BM25 junto a una búsqueda vectorial densa.

## Tarea

Escribe tres funciones. Los documentos y la consulta son listas de tokens ya tokenizados.

1. `idf(corpus, term)` devuelve la frecuencia inversa de documento de un término.
2. `bm25_scores(corpus, query, k1=1.5, b=0.75)` devuelve la puntuación BM25 de cada documento para la consulta.
3. `rank(corpus, query, top_k, k1=1.5, b=0.75)` devuelve los índices de los `top_k` documentos con las puntuaciones más altas.

Sea $N$ el número de documentos. Sea $n(t)$ el número de documentos que contienen el término $t$ al menos una vez. Usa este idf:

$$\mathrm{idf}(t) = \ln\left(1 + \frac{N - n(t) + 0.5}{n(t) + 0.5}\right)$$

Sea $f(t, d)$ el número de veces que $t$ aparece en el documento $d$. Sea $|d|$ el número de tokens de $d$, y $\mathrm{avgdl}$ la media de $|d|$ sobre todos los documentos. La puntuación del documento $d$ es

$$\mathrm{score}(d) = \sum_{t \in \text{query}} \mathrm{idf}(t) \cdot \frac{f(t, d)\,(k_1 + 1)}{f(t, d) + k_1 \left(1 - b + b \frac{|d|}{\mathrm{avgdl}}\right)}$$

La suma recorre la lista de la consulta. Un término que aparece dos veces en la consulta añade su peso dos veces. Un término con $f(t, d) = 0$ no añade nada.

Regla de desempate: `rank` ordena las puntuaciones de mayor a menor. Cuando dos documentos tienen la misma puntuación, el de índice menor va primero.

## Entrada y salida

| Nombre | Tipo | Forma | Significado |
|---|---|---|---|
| `corpus` | lista de listas de str | `N` documentos | los tokens de cada documento |
| `query` | lista de str | longitud cualquiera | los tokens de la consulta, con repeticiones permitidas |
| `term` | str | escalar | un token |
| `k1` | float | escalar | la saturación de frecuencia de término, por defecto `1.5` |
| `b` | float | escalar | el peso de normalización de longitud de 0 a 1, por defecto `0.75` |
| `top_k` | int | escalar | el número de índices a devolver |

- `idf` devuelve un `float` de Python.
- `bm25_scores` devuelve un arreglo de tipo float de forma `(N,)`. La entrada `i` es la puntuación del documento `i`.
- `rank` devuelve una lista de `top_k` índices int de documentos, del mejor al peor.

## Restricciones

- `1 <= N <= 200` y cada documento tiene como mucho 200 tokens.
- Un documento puede estar vacío, pero al menos uno tiene un token.
- `0 <= b <= 1`, `k1 > 0` y `1 <= top_k <= N`.
- No cambies el corpus ni la consulta.
- Usa solo Python y numpy.

## Ejemplos

```python
corpus = [
    ["the", "cat", "sat"],
    ["the", "dog", "sat", "on", "the", "mat"],
    ["cat", "cat", "food"],
    ["dogs", "and", "cats"],
]
idf(corpus, "cat"), idf(corpus, "zebra")
```

```text
(0.6931471805599453, 2.302585092994046)
```

```python
bm25_scores(corpus, ["cat", "sat"])
```

```text
[1.5234004  0.54578518 1.05823997 0.        ]
```

```python
rank(corpus, ["cat", "sat"], 3)
```

```text
[0, 2, 1]
```

El documento 3 contiene `cats`, no `cat`. Los tokens deben coincidir exactamente, así que su puntuación es 0.
