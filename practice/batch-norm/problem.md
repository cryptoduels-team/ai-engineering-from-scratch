La normalización por lotes normaliza cada atributo sobre los ejemplos de un mini-lote. Después escala y desplaza cada atributo con dos vectores aprendidos. En entrenamiento usa las estadísticas del lote y actualiza las medias en ejecución. En inferencia usa solo las medias en ejecución. Escribes la pasada hacia adelante para ambos modos y la hacia atrás para modo entrenamiento.

## Tarea

Escribe dos funciones.

1. `batchnorm_forward(x, gamma, beta, running_mean, running_var, momentum=0.1, eps=1e-5, training=True)` devuelve `(out, cache, new_running_mean, new_running_var)`.
2. `batchnorm_backward(grad_output, cache)` devuelve `(dx, dgamma, dbeta)`.

En modo entrenamiento, calcula para cada columna de atributo $j$ sobre el lote de $N$ filas:

$$\mu_j = \frac{1}{N} \sum_i x_{ij}, \quad \sigma^2_j = \frac{1}{N} \sum_i (x_{ij} - \mu_j)^2$$

$$\hat{x}_{ij} = \frac{x_{ij} - \mu_j}{\sqrt{\sigma^2_j + \epsilon}}, \quad \text{out}_{ij} = \gamma_j \hat{x}_{ij} + \beta_j$$

La varianza es la varianza sesgada. Divide por $N$, no por $N - 1$. Las estadísticas en ejecución también usan esta varianza sesgada:

$$\text{new mean} = (1 - m) \cdot \text{running mean} + m \cdot \mu, \quad \text{new var} = (1 - m) \cdot \text{running var} + m \cdot \sigma^2$$

Aquí $m$ es `momentum`.

En modo inferencia (`training=False`), usa `running_mean` y `running_var` en lugar de $\mu$ y $\sigma^2$. Devuelve copias de las estadísticas en ejecución sin cambios. La caché en modo inferencia puede ser `None`.

`batchnorm_backward` recibe el gradiente de la pérdida respecto de `out` y la caché de una llamada en modo entrenamiento. Devuelve los gradientes de la pérdida respecto de `x`, `gamma` y `beta`. El gradiente `dx` debe incluir el efecto de `x` sobre $\mu$ y sobre $\sigma^2$.

La caché queda a tu elección. Las comprobaciones pasan la caché de tu pasada hacia adelante a tu hacia atrás y no la leen.

## Entrada y salida

| Nombre | Tipo | Forma | Significado |
|---|---|---|---|
| `x` | arreglo de tipo float | `(N, D)` | el lote, una fila por ejemplo, una columna por atributo |
| `gamma` | arreglo de tipo float | `(D,)` | la escala de cada atributo |
| `beta` | arreglo de tipo float | `(D,)` | el desplazamiento de cada atributo |
| `running_mean` | arreglo de tipo float | `(D,)` | la media en ejecución antes de esta llamada |
| `running_var` | arreglo de tipo float | `(D,)` | la varianza en ejecución antes de esta llamada |
| `momentum` | float | | el peso de las estadísticas del lote, de 0 a 1 |
| `eps` | float | | el número pequeño añadido a la varianza dentro de la raíz cuadrada |
| `training` | bool | | `True` para modo entrenamiento, `False` para modo inferencia |
| `grad_output` | arreglo de tipo float | `(N, D)` | el gradiente de la pérdida respecto de `out` |

- `batchnorm_forward` devuelve una tupla `(out, cache, new_running_mean, new_running_var)`. `out` tiene forma `(N, D)`. Los dos arrays en ejecución tienen forma `(D,)`.
- `batchnorm_backward` devuelve una tupla `(dx, dgamma, dbeta)` con formas `(N, D)`, `(D,)` y `(D,)`.

## Restricciones

- `1 <= N <= 64` y `1 <= D <= 32`.
- Una columna puede ser constante. Su varianza es entonces 0.
- No cambies ningún array de entrada. Devuelve arrays nuevos para las estadísticas en ejecución.
- Usa solo NumPy.

## Ejemplos

```python
x = np.array([[1.0, 2.0], [3.0, 6.0], [5.0, 10.0]])
gamma = np.array([1.0, 0.5])
beta = np.array([0.0, 1.0])
out, cache, mean, var = batchnorm_forward(x, gamma, beta, np.zeros(2), np.ones(2))
dx, dgamma, dbeta = batchnorm_backward(np.array([[1.0, 0.0], [0.0, 1.0], [1.0, 1.0]]), cache)
```

```text
out
[[-1.22474258  0.38762785]
 [ 0.          1.        ]
 [ 1.22474258  1.61237215]]
mean
[0.3 0.6]
var
[1.16666667 1.96666667]
dx
[[ 0.20412376 -0.02551558]
 [-0.40824753  0.05103101]
 [ 0.20412376 -0.02551543]]
dgamma
[0.        1.2247443]
dbeta
[2. 2.]
```

```python
out, cache, mean, var = batchnorm_forward(np.array([[2.0, 4.0]]), gamma, beta, np.array([0.3, 0.6]), np.array([1.16666667, 1.96666667]), training=False)
```

```text
out
[[1.57388742 2.21222277]]
cache
None
```
