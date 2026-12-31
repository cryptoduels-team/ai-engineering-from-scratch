Una capa de mezcla de expertos dirige cada token a unos pocos expertos de entre muchos. Un enrutador asigna un logit por experto. La capa conserva los k expertos principales y mezcla sus salidas con pesos de puerta. El artículo sobre Switch Transformer añade una pérdida auxiliar para que el enrutador reparta los tokens entre todos los expertos.

## Tarea

Escribe dos funciones.

1. `route(logits, top_k)` devuelve los expertos elegidos y sus puertas para cada token.
2. `load_balancing_loss(logits, top_k)` devuelve la pérdida auxiliar de balanceo como float.

**Enrutado.** Para cada token, ordena los expertos por logit, de mayor a menor. Conserva los primeros $k$ expertos. Cuando dos logits son iguales, el experto de índice menor va primero. Las puertas son un softmax sobre solo los $k$ logits elegidos:

$$g_{t,j} = \frac{\exp(z_{t,j})}{\sum_{i \in \text{top-}k(t)} \exp(z_{t,i})}$$

Es lo mismo que el softmax completo sobre los $E$ expertos, renormalizado sobre los $k$ elegidos. Las puertas de un token suman 1. La columna $j$ de las puertas pertenece al experto de la columna $j$ de `top_idx`.

**Pérdida de balanceo.** Sea $T$ el número de tokens y $E$ el número de expertos.

- $f_i$ es la fracción de las $T k` asignaciones que van al experto $i`: el número de tokens que tienen $i` en su top $k, dividido por $T k`.
- $P_i = \frac{1}{T} \sum_t p_{t,i}$, donde $p_t$ es el softmax completo de los logits del token $t$ sobre los $E$ expertos.
- La pérdida es $\mathcal{L} = E \sum_{i=1}^{E} f_i P_i$.

Con $k = 1` es la pérdida del paper. La pérdida es 1 cuando el router es uniforme. Crece hacia $E cuando todos los tokens van a un experto.

## Entrada y salida

| Nombre | Tipo | Forma | Significado |
|---|---|---|---|
| `logits` | arreglo de tipo float | `(T, E)` | el logit del router de cada token para cada experto |
| `top_k` | int | | el número de expertos por token |

- `route` devuelve una tupla `(top_idx, gates)`.
- `top_idx` es un arreglo de tipo int de forma `(T, top_k)`. La fila `t` contiene los índices de los expertos elegidos, mayor logit primero.
- `gates` es un arreglo de tipo float de forma `(T, top_k)`.
- `load_balancing_loss` devuelve un float de Python.

## Restricciones

- `1 <= T <= 256`, `1 <= E <= 64` y `1 <= top_k <= E`.
- Los logits pueden llegar a un valor absoluto de 1000. Las puertas deben permanecer finitas.
- $f_i$ viene de conteos. No uses las probabilidades para $f_i$.
- No cambies el array de entrada.
- Usa solo NumPy.

## Ejemplos

```python
logits = np.array([[2.0, 1.0, 0.5, -1.0], [0.0, 3.0, 3.0, 1.0], [1.0, 1.0, 1.0, 1.0]])
top_idx, gates = route(logits, 2)
```

```text
top_idx
[[0 1]
 [1 2]
 [0 1]]
gates
[[0.73105858 0.26894142]
 [0.5        0.5       ]
 [0.5        0.5       ]]
```

```python
load_balancing_loss(logits, 2)
load_balancing_loss(logits, 1)
load_balancing_loss(np.zeros((5, 4)), 2)
```

```text
1.2008139315343698
1.1983721362825372
1.0
```
