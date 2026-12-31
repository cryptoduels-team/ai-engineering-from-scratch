La retropropagación calcula el gradiente de la pérdida respecto de cada peso de una red. Ejecutas la pasada hacia adelante una vez, guardas los valores que la hacia atrás necesita y aplicas la regla de la cadena desde la pérdida de vuelta a la entrada. En este problema escribes ambas pasadas para una red con dos capas sigmoid y pérdida de error cuadrático medio.

## Tarea

Escribe tres funciones.

1. `mlp_forward(x, params)` ejecuta la red sobre un lote y devuelve `(output, cache)`.
2. `mse_loss(predicted, target)` devuelve el error cuadrático medio.
3. `mlp_backward(params, cache, target)` devuelve el gradiente de la pérdida respecto de cada parámetro.

La pasada hacia adelante para un lote `x` de forma `(N, n_in)` es:

$$z_1 = x W_1 + b_1, \quad a_1 = \sigma(z_1), \quad z_2 = a_1 W_2 + b_2, \quad a_2 = \sigma(z_2)$$

Aquí $\sigma(z) = 1 / (1 + e^{-z})$ es la sigmoid. La salida es $a_2$. Los vectores de sesgo se suman a cada fila.

La pérdida es la media sobre todas las $N \cdot n_{out}$ entradas:

$$L = \frac{1}{N \, n_{out}} \sum_{i,j} (a_{2,ij} - y_{ij})^2$$

La caché queda a tu elección. Puede ser cualquier objeto de Python. Las comprobaciones pasan la caché de tu `mlp_forward` a tu `mlp_backward` y no la leen.

## Entrada y salida

| Nombre | Tipo | Forma | Significado |
|---|---|---|---|
| `x` | arreglo de tipo float | `(N, n_in)` | una fila por ejemplo |
| `params` | dict de arrays float | ver abajo | los parámetros de la red |
| `params["W1"]` | arreglo de tipo float | `(n_in, n_hidden)` | los pesos de la capa oculta |
| `params["b1"]` | arreglo de tipo float | `(n_hidden,)` | el sesgo de la capa oculta |
| `params["W2"]` | arreglo de tipo float | `(n_hidden, n_out)` | los pesos de la capa de salida |
| `params["b2"]` | arreglo de tipo float | `(n_out,)` | el sesgo de la capa de salida |
| `predicted` | arreglo de tipo float | `(N, n_out)` | la salida de `mlp_forward` |
| `target` | arreglo de tipo float | `(N, n_out)` | los valores objetivo, de 0 a 1 |
| `cache` | cualquiera | | el segundo valor que devuelve tu `mlp_forward` |

- `mlp_forward` devuelve una tupla `(output, cache)`. `output` es un arreglo de tipo float de forma `(N, n_out)`.
- `mse_loss` devuelve un `float` de Python.
- `mlp_backward` devuelve un dict con las claves `"W1"`, `"b1"`, `"W2"` y `"b2"`. Cada valor es un arreglo de tipo float con la forma de ese parámetro. Es la derivada parcial de $L$ respecto de ese parámetro.

## Restricciones

- `1 <= N <= 64`, `1 <= n_in, n_hidden, n_out <= 16`.
- Los pesos y las entradas pueden ser grandes. Una pre-activación puede ser 1000 o más. Ninguna salida o gradiente puede ser NaN o infinito.
- No cambies `x`, `target` ni los arrays de `params`.
- Usa solo NumPy.

## Ejemplos

```python
x = np.array([[0.0, 1.0], [1.0, 0.0]])
params = {
    "W1": np.array([[0.5, -0.5, 1.0], [0.25, 0.75, -1.0]]),
    "b1": np.array([0.0, 0.1, -0.1]),
    "W2": np.array([[1.0], [-1.0], [0.5]]),
    "b2": np.array([0.2]),
}
target = np.array([[1.0], [0.0]])
output, cache = mlp_forward(x, params)
loss = mse_loss(output, target)
grads = mlp_backward(params, cache, target)
```

```text
output
[[0.5464852 ]
 [0.68495157]]
loss
0.33741716
grads["W2"]
[[ 0.02881637]
 [-0.01942579]
 [ 0.07701337]]
grads["b2"]
[0.03540898]
grads["W1"]
[[ 0.03473536 -0.03551239  0.01518726]
 [-0.02766515  0.0235782  -0.01053007]]
grads["b1"]
[ 0.0070702  -0.01193419  0.0046572 ]
```
