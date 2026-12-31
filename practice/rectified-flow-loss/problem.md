El rectified flow mueve muestras de una distribución fuente a una destino por líneas rectas. Una red aprende un campo de velocidades $v(x, t)$ para $t$ de 0 a 1. Un solver de ODE sigue luego ese campo desde una muestra fuente $x_0$ hasta una muestra destino. Las trayectorias rectas necesitan muy pocos pasos de solver, así que el muestreador es rápido.

## Tarea

Escribe cuatro funciones. Aquí $x_0$ es la muestra fuente en $t = 0$ y $x_1$ la muestra destino en $t = 1$.

1. `interpolate(x0, x1, t)` devuelve el punto de la trayectoria recta: $x_t = (1 - t)\, x_0 + t\, x_1$.
2. `target_velocity(x0, x1)` devuelve la velocidad de esa trayectoria: $x_1 - x_0$.
3. `flow_matching_loss(velocity_fn, x0, x1, t)` devuelve la pérdida como float:

$$\mathcal{L} = \frac{1}{B} \sum_{b=1}^{B} \left\lVert (x_1^{(b)} - x_0^{(b)}) - v\big(x_t^{(b)}, t^{(b)}\big) \right\rVert^2$$

La norma al cuadrado suma sobre todos los ejes posteriores al primero. Llama a `velocity_fn` una vez con el lote completo: `velocity_fn(x_t, t)`.

4. `euler_sample(velocity_fn, x0, num_steps)` integra $dx/dt = v(x, t)$ de $t = 0$ a $t = 1$ con $n` = `num_steps` pasos de Euler iguales. Sea $\Delta t = 1 / n$. Para $k = 0, 1, \ldots, n - 1$:

$$x \leftarrow x + \Delta t \cdot v(x, k \Delta t)$$

En el paso $k`, pasa `t` como array float de forma `(B,)` con cada entrada igual a $k \Delta t$. Devuelve $x$ tras el último paso.

**Tiempo.** En `interpolate`, `t` es un float o un arreglo de tipo float de forma `(B,)`. Un array da un tiempo a cada fila y se difunde sobre los demás ejes.

## Entrada y salida

| Nombre | Tipo | Forma | Significado |
|---|---|---|---|
| `x0` | arreglo de tipo float | `(B, ...)` | las muestras de origen |
| `x1` | arreglo de tipo float | igual que `x0` | las muestras destino, la fila $b$ empareja con la fila $b$ de `x0` |
| `t` | float o arreglo de tipo float | escalar o `(B,)` | el tiempo de cada fila, de 0 a 1 |
| `velocity_fn` | función | | `velocity_fn(x, t)` recibe `x` de forma `(B, ...)` y `t` de forma `(B,)` y devuelve un array con la forma de `x` |
| `num_steps` | int | | el número de pasos de Euler |

- `interpolate` y `target_velocity` devuelven arrays float con la forma de `x0`.
- `flow_matching_loss` devuelve un float de Python. En esta función `t` es siempre un array de forma `(B,)`.
- `euler_sample` devuelve un arreglo de tipo float con la forma de `x0`.

## Restricciones

- `1 <= B <= 256` y `1 <= num_steps <= 1000`.
- `x0` puede contener enteros. Haz los cálculos en coma flotante.
- No cambies los arrays de entrada.
- Usa solo NumPy.

## Ejemplos

```python
x0 = np.array([[0.0, 1.0], [2.0, -1.0]])
x1 = np.array([[1.0, 1.0], [0.0, 3.0]])
t = np.array([0.25, 0.5])
interpolate(x0, x1, t)
target_velocity(x0, x1)
flow_matching_loss(lambda x, t: 0.5 * x, x0, x1, t)
```

```text
[[0.25 1.  ]
 [1.   1.  ]]
[[ 1.  0.]
 [-2.  4.]]
9.7578125
```

```python
euler_sample(lambda x, t: x, np.array([[1.0]]), 4)
euler_sample(lambda x, t: np.ones_like(x) * t[:, None], np.array([[0.0]]), 4)
```

```text
[[2.44140625]]
[[0.375]]
```
