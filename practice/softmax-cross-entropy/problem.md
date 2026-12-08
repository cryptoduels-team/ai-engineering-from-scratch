Un clasificador da una fila de logits por cada ejemplo. El softmax convierte cada fila en probabilidades. La entropía cruzada mide cuánta probabilidad da el modelo a la clase correcta. Su gradiente respecto de los logits es la señal que entrena todo clasificador del curso.

## Tarea

Escribe tres funciones.

1. `softmax(logits)` devuelve el softmax de cada fila.
2. `cross_entropy(logits, targets)` devuelve la pérdida de entropía cruzada media sobre el lote.
3. `cross_entropy_grad(logits, targets)` devuelve el gradiente de esa pérdida media with respect to `logits`.

El softmax de una fila $z$ es $p_i = e^{z_i} / \sum_j e^{z_j}$. La pérdida de un ejemplo con la clase correcta $y$ es $-\log p_y$. La pérdida del lote es la media de las pérdidas de los ejemplos.

Large logits overflow `np.exp`. Your softmax must give correct probabilities for logits such as `1000.0`.

## Input and output

| Name | Type | Shape | Meaning |
|---|---|---|---|
| `logits` | array float | `(N, C)` | una fila de puntuaciones por cada uno de los `N` ejemplos, `C` classes |
| `targets` | array int | `(N,)` | la clase correcta de cada ejemplo, de `0` a `C - 1` |

- `softmax` devuelve un array float de forma `(N, C)`.
- `cross_entropy` devuelve un `float` de Python.
- `cross_entropy_grad` devuelve un array float de forma `(N, C)`.

## Constraints

- `1 <= N <= 512` and `2 <= C <= 1000`.
- Logits can be any finite float, also values larger than 700.
- No cambies los arrays de entrada.
- Usa solo numpy.

## Examples

```python
logits = np.array([[1.0, 2.0, 3.0]])
softmax(logits)
```

```text
[[0.09003057 0.24472847 0.66524096]]
```

```python
logits = np.array([[2.0, 1.0, 0.1], [0.5, 2.5, 0.3]])
targets = np.array([0, 1])
cross_entropy(logits, targets)
```

```text
0.31853977
```

El gradiente del mismo lote tiene una fila por ejemplo. Cada fila suma 0.
