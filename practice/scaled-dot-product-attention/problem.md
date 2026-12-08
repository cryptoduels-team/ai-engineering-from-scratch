La atención permite a cada token de query recopilar información de un conjunto de tokens de key y value. Todas las capas transformer del curso usan esta operación. Un decoder añade una máscara causal, para que un token no vea los tokens que vienen después de él.

## Tarea

Escribe dos funciones.

1. `causal_mask(T)` devuelve la máscara causal para una secuencia de `T` tokens.
2. `scaled_dot_product_attention(Q, K, V, mask=None)` devuelve la salida de atención y los pesos de atención.

Las puntuaciones son $S = Q K^T / \sqrt{d_k}$, donde $d_k$ es el tamaño del último eje de `Q`. Los pesos son el softmax de cada fila de $S$, sobre el eje de keys. La salida es los pesos por `V`.

La máscara es un array booleano. **`True` significa bloqueado.** Un par query-key bloqueado recibe un peso de exactamente 0. Los demás pesos de la fila son un softmax solo sobre las keys permitidas, así que cada fila de pesos suma 1.

La máscara causal tiene `True` en la fila `i` y la columna `j` cuando `j > i`. El token `i` puede ver el token `i` y todo token anterior a él.

## Input and output

| Name | Type | Shape | Meaning |
|---|---|---|---|
| `T` | int | | el número de tokens |
| `Q` | array float | `(..., Tq, d_k)` | las queries, con cero o más ejes de lote iniciales | |
| `K` | array float | `(..., Tk, d_k)` | las keys, con los mismos ejes iniciales que `Q` |
| `V` | array float | `(..., Tk, d_v)` | los values, con los mismos ejes iniciales que `Q` |
| `mask` | bool array or `None` | broadcasts to `(..., Tq, Tk)` | `True` blocks a query and key pair |

- `causal_mask` devuelve un array bool de forma `(T, T)`.
- `scaled_dot_product_attention` returns a tuple `(output, weights)`.
- `output` is a float array of shape `(..., Tq, d_v)`.
- `weights` is a float array of shape `(..., Tq, Tk)`.

## Constraints

- `1 <= T, Tq, Tk <= 64` and `1 <= d_k, d_v <= 64`.
- Cada fila de la máscara tiene al menos una key permitida.
- Scores can be larger than 1000. The output must stay finite.
- Transpon solo los últimos dos ejes de `K`. Los ejes iniciales son ejes de lote.
- No cambies los arrays de entrada.
- Usa solo numpy.

## Examples

```python
Q = np.array([[1.0, 0.0], [0.0, 1.0]])
K = np.array([[1.0, 0.0], [0.0, 1.0], [1.0, 1.0]])
V = np.array([[1.0, 2.0], [3.0, 4.0], [5.0, 6.0]])
output, weights = scaled_dot_product_attention(Q, K, V)
```

```text
output
[[3.         4.        ]
 [3.40667256 4.40667256]]
weights
[[0.40111209 0.19777581 0.40111209]
 [0.19777581 0.40111209 0.40111209]]
```

```python
causal_mask(3)
```

```text
[[False  True  True]
 [False False  True]
 [False False False]]
```

```python
X = np.array([[1.0, 0.0], [0.0, 1.0], [1.0, 1.0]])
output, weights = scaled_dot_product_attention(X, X, V, mask=causal_mask(3))
```

```text
output
[[1.         2.        ]
 [2.3395231  3.3395231 ]
 [3.51046953 4.51046953]]
weights
[[1.         0.         0.        ]
 [0.33023845 0.66976155 0.        ]
 [0.24825508 0.24825508 0.50348984]]
```
