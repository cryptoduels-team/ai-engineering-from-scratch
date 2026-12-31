La regresión logística es un modelo lineal con una sigmoid en la salida. La salida es la probabilidad de la clase 1. El descenso de gradiente sobre la pérdida de entropía cruzada binaria la entrena. La misma pérdida y el mismo gradiente reaparecen en todo clasificador de red neuronal con dos clases.

## Tarea

Escribe cuatro funciones.

1. `sigmoid(z)` devuelve $\sigma(z) = 1 / (1 + e^{-z})$ para cada elemento de `z`.
2. `compute_loss(X, y, w, b)` devuelve la entropía cruzada binaria media del modelo $p = \sigma(X w + b)$.
3. `compute_gradients(X, y, w, b)` devuelve `(dw, db)`, el gradiente de esa pérdida media respecto de `w` y `b`.
4. `fit(X, y, learning_rate, epochs)` entrena el modelo con descenso de gradiente por lote completo y devuelve `(w, b, loss_history)`.

La pérdida de un ejemplo es $-[y \log p + (1 - y) \log(1 - p)]$. Con $z = x \cdot w + b$, el mismo valor es $\log(1 + e^z) - y z$. La pérdida es la media sobre los `n` ejemplos.

Los gradientes son $dw = X^T (p - y) / n$ y $db = \frac{1}{n} \sum_i (p_i - y_i)$.

`fit` empieza con `w` como vector de ceros y `b = 0.0`. Cada época hace estos pasos:

1. Calcula `(dw, db)` en el `w` y `b` actuales.
2. Mueve `w` y `b` un paso en contra de sus gradientes. El paso es `learning_rate` por el gradiente.
3. Añade a `loss_history` la pérdida en el `w` y `b` nuevos.

Valores grandes de $|z|$ desbordan `np.exp`. La sigmoid y la pérdida deben ser correctas para cualquier `z` finito. No recortes las probabilidades.

## Entrada y salida

| Nombre | Tipo | Forma | Significado |
|---|---|---|---|
| `z` | arreglo de tipo float | cualquier forma | la entrada de `sigmoid` |
| `X` | arreglo de tipo float | `(n, d)` | un ejemplo en cada fila |
| `y` | arreglo de tipo float | `(n,)` | la etiqueta de cada ejemplo, 0.0 o 1.0 |
| `w` | arreglo de tipo float | `(d,)` | los pesos |
| `b` | float | escalar | el sesgo |
| `learning_rate` | float | escalar | el tamaño de paso |
| `epochs` | int | escalar | el número de pasos de gradiente, 0 o más |

- `sigmoid` devuelve un arreglo de tipo float con la forma de `z`.
- `compute_loss` devuelve un `float` de Python.
- `compute_gradients` devuelve un arreglo de tipo float de forma `(d,)` y un `float` de Python.
- `fit` devuelve un arreglo de tipo float de forma `(d,)`, un `float` de Python y una lista de `epochs` floats.

## Restricciones

- `1 <= n <= 1000` y `1 <= d <= 50`.
- `z` puede ser cualquier float finito, también valores como `1000.0` y `-1000.0`.
- No cambies los arrays de entrada.
- Usa solo NumPy.

## Ejemplos

```python
sigmoid(np.array([-2.0, 0.0, 2.0, 1000.0, -1000.0]))
```

```text
[0.11920292 0.5        0.88079708 1.         0.        ]
```

```python
X = np.array([[1.0, 2.0], [2.0, 1.0], [3.0, 4.0], [4.0, 3.0]])
y = np.array([0.0, 0.0, 1.0, 1.0])
w = np.array([0.5, -0.25])
compute_loss(X, y, w, 0.1)
compute_gradients(X, y, w, 0.1)
```

```text
0.6545645625913818
(array([ 0.00990023, -0.07111509]), 0.1663330660944403)
```

```python
fit(X, y, 0.1, 3)
```

```text
(array([0.10335357, 0.10335357]), -0.016102386795294854, [0.6521696016041545, 0.6346023820290841, 0.6258174296603579])
```
