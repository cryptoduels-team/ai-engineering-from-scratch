El descenso de gradiente simple se mueve solo con el gradiente actual. En un valle largo y estrecho va de lado a lado y avanza despacio. El momentum guarda una velocidad que acumula los gradientes pasados, así los pasos en una dirección constante crecen y los pasos de lado a lado se cancelan. Escribes la actualización con momentum de la lección de optimizadores y la usas para minimizar una cuadrática.

## Tarea

Escribe dos funciones.

1. `momentum_step(params, grads, velocity, lr, beta)` hace una actualización y devuelve `(new_params, new_velocity)`.
2. `minimize_quadratic(A, b, x0, lr, beta, steps, nesterov)` ejecuta `steps` actualizaciones con momentum sobre $f(x) = \frac{1}{2} x^T A x - b^T x$ y devuelve cada punto.

Usa la convención de velocidad de la lección. El gradiente no se escala por $1 - \beta$:

$$v \leftarrow \beta v + g, \qquad \theta \leftarrow \theta - \eta v$$

Los parámetros se mueven con la velocidad nueva, no con la antigua.

El gradiente de la cuadrática es $\nabla f(x) = A x - b$. La velocidad empieza en 0. Con `nesterov=False` el gradiente se calcula en el punto actual $x$. Con `nesterov=True` se calcula en el punto de anticipación $x - \eta \beta v$, donde $v` es la velocidad antes de la actualización. La actualización de $v` y $x` es entonces el mismo paso de momentum.

## Entrada y salida

| Nombre | Tipo | Forma | Significado |
|---|---|---|---|
| `params` | arreglo de tipo float | cualquier forma | los parámetros actuales |
| `grads` | arreglo de tipo float | igual que `params` | el gradiente en los parámetros actuales |
| `velocity` | arreglo de tipo float | igual que `params` | la velocidad antes de este paso |
| `lr` | float | escalar | la tasa de aprendizaje $\eta$ |
| `beta` | float | escalar | el coeficiente de momentum $\beta$, de 0 a menos de 1 |
| `A` | arreglo de tipo float | `(D, D)` | una matriz simétrica definida positiva |
| `b` | arreglo de tipo float | `(D,)` | el término lineal |
| `x0` | arreglo de tipo float | `(D,)` | el punto inicial |
| `steps` | int | escalar | el número de actualizaciones, 0 o más |
| `nesterov` | bool | escalar | usar el gradiente en el punto anticipado |

- `momentum_step` devuelve una tupla de dos arrays float con la forma de `params`: los parámetros nuevos y la velocidad nueva.
- `minimize_quadratic` devuelve un arreglo de tipo float de forma `(steps + 1, D)`. La fila 0 es `x0`. La fila `k` contiene el punto obtenido tras `k` actualizaciones.

## Restricciones

- `1 <= D <= 10` y `0 <= steps <= 1000`.
- No cambies los arrays de entrada.
- Usa solo NumPy.

## Ejemplos

```python
momentum_step(np.array([1.0, -2.0]), np.array([0.5, 0.5]), np.array([1.0, 0.0]), lr=0.1, beta=0.9)
```

```text
(array([ 0.86, -2.05]), array([1.4, 0.5]))
```

```python
A = np.array([[3.0, 0.0], [0.0, 1.0]])
b = np.array([3.0, -1.0])
minimize_quadratic(A, b, np.array([0.0, 0.0]), lr=0.1, beta=0.9, steps=3)
```

```text
[[ 0.     0.   ]
 [ 0.3   -0.1  ]
 [ 0.78  -0.28 ]
 [ 1.278 -0.514]]
```

```python
minimize_quadratic(A, b, np.array([0.0, 0.0]), lr=0.1, beta=0.9, steps=3, nesterov=True)
```

```text
[[ 0.       0.     ]
 [ 0.3     -0.1    ]
 [ 0.699   -0.271  ]
 [ 1.04067 -0.48241]]
```

El mínimo de esta cuadrática está en $x = (1, -1)$.
