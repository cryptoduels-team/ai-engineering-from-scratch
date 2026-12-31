La decodificación especulativa hace que un modelo grande genere texto más rápido sin cambiar su salida. Un modelo borrador pequeño propone unos tokens. El modelo objetivo grande los comprueba todos en una pasada hacia adelante. Una regla de rechazo mantiene la distribución de salida exactamente igual a la del modelo objetivo.

## Tarea

Escribe cuatro funciones. En este problema, $p$ es una distribución del modelo **objetivo** y $q$ una del modelo **borrador**, sobre un vocabulario de $V$ tokens.

1. `acceptance_rate(target, draft)` devuelve $\alpha = \sum_x \min(p(x), q(x))$. Es la probabilidad de que la regla acepte un token borrador.
2. `residual_distribution(target, draft)` devuelve $\mathrm{norm}(\max(0, p - q))`: el máximo elemento a elemento de 0 y $p - q$, dividido por su suma. Cuando esa suma es 0, devuelve una copia de `target` como arreglo de tipo float.
3. `speculative_step(target_probs, draft_probs, draft_tokens, rng)` ejecuta el paso de verificación para $\gamma$ tokens borrador y devuelve los tokens de salida.
4. `expected_tokens(alpha, gamma)` devuelve el número esperado de tokens de un paso, $(1 - \alpha^{\gamma + 1}) / (1 - \alpha)$. Para $\alpha = 1$ devuelve $\gamma + 1$.

`speculative_step` hace estos pasos. El orden de las tiradas aleatorias forma parte de la tarea.

1. Para cada token borrador $x_i$, con $i$ de 0 a $\gamma - 1$, sea $p_i$ la fila $i$ de `target_probs` y $q_i$ la fila $i$ de `draft_probs`.
2. Saca $u$ = `rng.random()`. Cuando $u < \min(1, p_i(x_i) / q_i(x_i))$, acepta $x_i$, añádelo a la salida y pasa al siguiente token borrador.
3. Si no, saca un token con `rng.choice(V, p=r)`, donde $r$ es la distribución residual de $p_i$ y $q_i$. Añádelo a la salida y devuelve la salida.
4. Cuando se aceptan todos los $\gamma$ tokens borrador, saca un token bonus con `rng.choice(V, p=p_gamma)` de la última fila de `target_probs`. Añádelo y devuelve la salida.

## Entrada y salida

| Nombre | Tipo | Forma | Significado |
|---|---|---|---|
| `target` | arreglo de tipo float | `(V,)` | a target distribution $p$ |
| `draft` | arreglo de tipo float | `(V,)` | a draft distribution $q$ |
| `target_probs` | arreglo de tipo float | `(gamma + 1, V)` | las distribuciones objetivo en cada posición borrador y una más |
| `draft_probs` | arreglo de tipo float | `(gamma, V)` | las distribuciones borrador en cada posición borrador |
| `draft_tokens` | lista de int | longitud `gamma` | los tokens que muestreó el modelo borrador |
| `rng` | `np.random.Generator` | | la fuente de todas las tiradas aleatorias |
| `alpha` | float | | una tasa de aceptación de 0 a 1 |
| `gamma` | int | | el número de tokens borrador |

- `acceptance_rate` devuelve un float de Python.
- `residual_distribution` devuelve un arreglo de tipo float de forma `(V,)` que suma 1.
- `speculative_step` devuelve una lista de ints de Python de longitud de 1 a `gamma + 1`.
- `expected_tokens` devuelve un valor de tipo float de Python.

## Restricciones

- `2 <= V <= 64` y `0 <= gamma <= 8`. Cada fila de probabilidades suma 1.
- Cada token borrador tiene $q_i(x_i) > 0$, porque el modelo borrador lo muestreó. La probabilidad objetivo $p_i(x_i)$ puede ser 0.
- Usa solo `rng.random()` y `rng.choice(V, p=...)`, en el orden dado. No hagas otras tiradas.
- No cambies los arrays de entrada ni la lista de tokens borrador.
- Usa solo NumPy.

## Ejemplos

```python
target = np.array([0.5, 0.3, 0.2, 0.0])
draft = np.array([0.25, 0.25, 0.25, 0.25])
acceptance_rate(target, draft)
residual_distribution(target, draft)
```

```text
0.7
[0.83333333 0.16666667 0.         0.        ]
```

```python
target_probs = np.array([[0.5, 0.3, 0.2, 0.0], [0.1, 0.6, 0.2, 0.1], [0.25, 0.25, 0.25, 0.25]])
draft_probs = np.array([[0.25, 0.25, 0.25, 0.25], [0.4, 0.2, 0.2, 0.2]])
speculative_step(target_probs, draft_probs, [0, 1], np.random.default_rng(0))
speculative_step(target_probs, draft_probs, [3, 0], np.random.default_rng(0))
speculative_step(target_probs, draft_probs, [0, 0], np.random.default_rng(3))
```

```text
[0, 1, 0]
[0]
[0, 0, 3]
```

```python
expected_tokens(0.8, 4), expected_tokens(1.0, 4), expected_tokens(0.0, 4)
```

```text
(3.3616, 5.0, 1.0)
```
