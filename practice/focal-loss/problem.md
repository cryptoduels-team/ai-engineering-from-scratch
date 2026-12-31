La focal loss es entropía cruzada con un peso que hace que los ejemplos fáciles cuenten menos. Un detector ve muchas regiones de fondo fáciles y pocos objetos. Con entropía cruzada simple, los ejemplos fáciles dan la mayor parte de la pérdida. La focal loss multiplica cada término por $(1 - p_t)^\gamma$, así que el modelo aprende más de los ejemplos difíciles.

## Tarea

Escribe tres funciones.

1. `binary_focal_loss(logits, targets, gamma, alpha)` devuelve la media de la focal loss binaria.
2. `binary_focal_grad(logits, targets, gamma, alpha)` devuelve el gradiente de esa pérdida media respecto de los logits.
3. `focal_loss(logits, targets, gamma, alpha)` devuelve la media de la focal loss multiclase.

Para un ejemplo, $p_t$ es la probabilidad predicha de la clase verdadera y

$$\mathrm{FL}(p_t) = -\alpha_t \, (1 - p_t)^\gamma \log p_t.$$

En el caso binario, el logit es $x$ y el objetivo es $y \in \{0, 1\}$. Entonces $p_t = \sigma(x)$ cuando $y = 1$ y $p_t = 1 - \sigma(x)$ cuando $y = 0$, con $\sigma(x) = 1 / (1 + e^{-x})$. Con un float `alpha`, $\alpha_t = \alpha$ cuando $y = 1$ y $\alpha_t = 1 - \alpha$ cuando $y = 0$.

En el caso multiclase, $p_t$ es la probabilidad softmax de la clase objetivo sobre la fila de logits. Con un array `alpha` de tamaño $C$, $\alpha_t$ es `alpha[target]`.

Cuando `alpha` es `None`, $\alpha_t = 1$. Cada pérdida es la media de $\mathrm{FL}$ sobre el lote. Con $\gamma = 0$ y sin alpha, ambas pérdidas son la entropía cruzada ordinaria.

## Entrada y salida

| Nombre | Tipo | Forma | Significado |
|---|---|---|---|
| `logits` (binaria) | arreglo de tipo float | `(N,)` | un logit por ejemplo |
| `targets` (binaria) | arreglo de tipo float | `(N,)` | 0 o 1 por ejemplo |
| `logits` (multiclase) | arreglo de tipo float | `(N, C)` | una fila de logits por ejemplo |
| `targets` (multiclase) | arreglo de tipo int | `(N,)` | el índice de clase de cada ejemplo, de 0 a `C - 1` |
| `gamma` | float | | el exponente de enfoque, 0 o más |
| `alpha` | float, arreglo de tipo float o `None` | `()` o `(C,)` | el peso de clase: un float en el caso binario, un array de tamaño `C` en el multiclase |

- `binary_focal_loss` y `focal_loss` devuelven un float de Python.
- `binary_focal_grad` devuelve un arreglo de tipo float de forma `(N,)`.

## Restricciones

- `1 <= N <= 1000`, `2 <= C <= 100`, `0 <= gamma <= 5` y `0 < alpha < 1` en el caso binario.
- Los logits pueden llegar a 1000 en valor absoluto. La pérdida y el gradiente deben permanecer finitos.
- No cambies los arrays de entrada.
- Usa solo NumPy.

## Ejemplos

```python
logits = np.array([2.0, -1.0, 0.5, -3.0])
targets = np.array([1.0, 1.0, 0.0, 0.0])
binary_focal_loss(logits, targets, 0.0)
binary_focal_loss(logits, targets, 2.0)
binary_focal_loss(logits, targets, 2.0, 0.25)
binary_focal_grad(logits, targets, 2.0, 0.25)
```

```text
0.6157135085787611
0.270298187607633
0.1147646574248966
[-3.04433762e-04 -4.80146702e-02  9.86534666e-02  5.90384712e-05]
```

```python
logits = np.array([[2.0, 1.0, 0.1], [0.5, 2.5, 0.3]])
targets = np.array([0, 1])
focal_loss(logits, targets, 0.0)
focal_loss(logits, targets, 2.0)
focal_loss(logits, targets, 2.0, np.array([0.5, 1.0, 2.0]))
```

```text
0.31853976964918573
0.02853873533647399
0.016415649484550623
```
