CLIP entrena un codificador de imágenes y un codificador de texto juntos. En un lote de $N$ pares, la imagen $i$ se empareja con el texto $i$ y con ningún otro texto. La pérdida acerca los pares emparejados y aleja los otros $N^2 - N$. La clasificación zero-shot y la búsqueda de imágenes usan ambas los embeddings que entrena esta pérdida.

## Tarea

Escribe tres funciones.

1. `similarity_logits(image_emb, text_emb, temperature)` devuelve la matriz de logits $N \times N$.
2. `symmetric_infonce(logits)` devuelve la pérdida contrastiva simétrica como float.
3. `symmetric_infonce_grad(logits)` devuelve el gradiente de esa pérdida respecto de los logits.

**Logits.** Divide cada fila de imagen y cada fila de texto por su norma L2. Llama a los resultados $\hat{I}$ y $\hat{T}$. Los logits son

$$S = \frac{\hat{I} \hat{T}^\top}{\tau}$$

donde $\tau$ es la temperatura. La fila $i$ enfrenta la imagen $i$ con todos los textos. La columna $j$ enfrenta el texto $j$ con todas las imágenes.

**Pérdida.** El objetivo de la fila $i$ y de la columna $i$ es el índice $i$, la diagonal.

$$\mathcal{L}_{img} = -\frac{1}{N} \sum_i \log \frac{e^{S_{ii}}}{\sum_j e^{S_{ij}}}, \qquad \mathcal{L}_{txt} = -\frac{1}{N} \sum_j \log \frac{e^{S_{jj}}}{\sum_i e^{S_{ij}}}$$

$$\mathcal{L} = \frac{\mathcal{L}_{img} + \mathcal{L}_{txt}}{2}$$

**Gradiente.** Devuelve $\partial \mathcal{L} / \partial S$ con la misma forma que `logits`. Sea $R$ el softmax de cada fila de $S$, y $C$ el softmax de cada columna de $S$. El gradiente de una entropía cruzada es su softmax menos el objetivo one-hot.

## Entrada y salida

| Nombre | Tipo | Forma | Significado |
|---|---|---|---|
| `image_emb` | arreglo de tipo float | `(N, d)` | un embedding de imagen en cada fila |
| `text_emb` | arreglo de tipo float | `(N, d)` | un embedding de texto en cada fila, la fila $i$ empareja con la imagen $i$ |
| `temperature` | float | | $\tau > 0$, los logits se dividen por ella |
| `logits` | arreglo de tipo float | `(N, N)` | una matriz de logits, las filas son imágenes y las columnas textos |

- `similarity_logits` devuelve un arreglo de tipo float de forma `(N, N)`.
- `symmetric_infonce` devuelve un float de Python.
- `symmetric_infonce_grad` devuelve un arreglo de tipo float de forma `(N, N)`.

## Restricciones

- `1 <= N <= 256` y `1 <= d <= 512`.
- Ninguna fila de embedding es toda ceros.
- `0.01 <= temperature <= 1`.
- `symmetric_infonce` y su gradiente reciben logits finitos cualesquiera, con valores absolutos hasta 1000. Los resultados deben permanecer finitos.
- No cambies los arrays de entrada.
- Usa solo NumPy.

## Ejemplos

```python
image_emb = np.array([[1.0, 0.0], [0.0, 2.0], [1.0, 1.0]])
text_emb = np.array([[2.0, 0.0], [1.0, 1.0], [0.0, 3.0]])
logits = similarity_logits(image_emb, text_emb, 0.5)
```

```text
[[2.         1.41421356 0.        ]
 [0.         1.41421356 2.        ]
 [1.41421356 2.         1.41421356]]
```

```python
symmetric_infonce(logits)
symmetric_infonce_grad(logits)
```

```text
0.9905556060000382
[[-0.13632819  0.09873442  0.02666175]
 [ 0.02666175 -0.23459891  0.19700514]
 [ 0.09873442  0.15772852 -0.23459891]]
```

```python
symmetric_infonce(np.zeros((4, 4)))
```

```text
1.3862943611198906
```
