Un actor-critic necesita una ventaja por cada paso: cuánto mejor fue la acción de lo que el critic esperaba. La estimación de ventaja generalizada (GAE) mezcla el error TD de un paso con retornos más largos. El parámetro $\lambda$ controla la mezcla. A2C y PPO usan GAE en cada trayectoria.

## Tarea

Escribe dos funciones.

1. `td_errors(rewards, values, dones, gamma)` devuelve el error TD de cada paso: $\delta_t = r_t + \gamma (1 - d_t) V_{t+1} - V_t$.
2. `gae(rewards, values, dones, gamma, lam)` devuelve una tupla `(advantages, returns)`.

Las ventajas siguen la recursión desde el último paso hasta el primero:

$A_{T-1} = \delta_{T-1}$ y $A_t = \delta_t + \gamma \lambda (1 - d_t) A_{t+1}$ para $t < T - 1$.

Los retornos son los objetivos del critic: $R_t = A_t + V_t$.

Aquí $d_t$ es 1 cuando `dones[t]` es `True` y 0 en caso contrario. Un indicador de fin de episodio en el paso $t$ significa que ese paso es el último de su episodio. El siguiente valor y la siguiente ventaja son entonces 0.

El array `values` tiene $T + 1$ entradas. `values[t]` es el valor del critic para el estado del paso $t$. `values[T]` es el valor de bootstrap: el valor del critic del estado posterior al último paso. Se usa solo cuando el último paso no tiene indicador de fin de episodio.

## Entrada y salida

| Nombre | Tipo | Forma | Significado |
|---|---|---|---|
| `rewards` | arreglo de tipo float | `(T,)` | la recompensa en cada paso |
| `values` | arreglo de tipo float | `(T + 1,)` | el valor del critic de cada estado, y después el valor de bootstrap |
| `dones` | array bool | `(T,)` | `True` en el último paso de cada episodio |
| `gamma` | float | escalar | el factor de descuento, de 0 a 1 |
| `lam` | float | escalar | el parámetro $\lambda$ de GAE, de 0 a 1 |

- `td_errors` devuelve un arreglo de tipo float de forma `(T,)`.
- `gae` devuelve una tupla de dos arrays float, cada uno de forma `(T,)`: las ventajas y los retornos.

## Restricciones

- `1 <= T <= 1000`.
- No normalices las ventajas. La normalización es un paso aparte.
- No cambies los arrays de entrada.
- Usa solo NumPy.

## Ejemplos

```python
rewards = np.array([1.0, 0.0, 1.0])
values = np.array([0.5, 0.4, 0.3, 0.2])
dones = np.array([False, False, True])
td_errors(rewards, values, dones, 0.9)
```

```text
[ 0.86 -0.13  0.7 ]
```

```python
gae(rewards, values, dones, 0.9, 0.8)
```

```text
(array([1.12928, 0.374  , 0.7    ]), array([1.62928, 0.774  , 1.     ]))
```

```python
rewards = np.array([1.0, 1.0, 1.0, 1.0])
values = np.array([1.0, 2.0, 1.0, 2.0, 3.0])
dones = np.array([False, True, False, False])
gae(rewards, values, dones, 0.5, 0.5)
```

```text
(array([ 0.75 , -1.   ,  1.125,  0.5  ]), array([1.75 , 1.   , 2.125, 2.5  ]))
```
