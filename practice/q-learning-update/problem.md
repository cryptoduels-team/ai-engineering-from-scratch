El Q-learning tabular y SARSA aprenden una tabla de valores de acción de una transición cada vez. Ambos mueven $Q[s, a]$ hacia un objetivo. Q-learning usa la mejor acción siguiente en el objetivo. SARSA usa la acción siguiente que el agente realmente toma. Una política epsilon-greedy elige las acciones mientras la tabla aprende.

## Tarea

Escribe tres funciones.

1. `q_learning_update(Q, s, a, r, s_next, done, alpha=0.1, gamma=0.99)` devuelve la tabla tras una actualización de Q-learning.
2. `sarsa_update(Q, s, a, r, s_next, a_next, done, alpha=0.1, gamma=0.99)` devuelve la tabla tras una actualización de SARSA.
3. `epsilon_greedy(Q, s, epsilon, rng)` devuelve la acción para el estado `s`.

Ambas actualizaciones cambian solo la entrada $Q[s, a]$:

$$Q[s, a] \leftarrow Q[s, a] + \alpha \left(y - Q[s, a]\right)$$

El objetivo $y$ de Q-learning es $r + \gamma \max_{a'} Q[s', a']$. El de SARSA es $r + \gamma \, Q[s', a_{next}]$. Cuando `done` es `True`, el objetivo es $r$ solo, sin término para el estado siguiente. El objetivo usa los valores de `Q` anteriores a la actualización.

`epsilon_greedy` usa el generador `rng` en este orden exacto:

1. Saca `u = rng.random()`.
2. Si `u < epsilon`, saca y devuelve `rng.integers(n_actions)`.
3. Si no, devuelve la acción con el mayor `Q[s]`. En empate, devuelve el índice menor.

## Entrada y salida

| Nombre | Tipo | Forma | Significado |
|---|---|---|---|
| `Q` | arreglo de tipo float | `(n_states, n_actions)` | los valores de acción |
| `s`, `s_next` | int | | el estado y el estado siguiente |
| `a`, `a_next` | int | | la acción y la acción siguiente |
| `r` | float | | la recompensa de la transición |
| `done` | bool | | `True` cuando `s_next` es terminal |
| `alpha` | float | | el tamaño de paso, de 0 a 1 |
| `gamma` | float | | el descuento, de 0 a 1 |
| `epsilon` | float | | la probabilidad de una acción aleatoria, de 0 a 1 |
| `rng` | `np.random.Generator` | | el generador aleatorio |

- `q_learning_update` y `sarsa_update` devuelven un arreglo de tipo float nuevo de forma `(n_states, n_actions)`.
- `epsilon_greedy` devuelve un `int` de Python.

## Restricciones

- `1 <= n_states <= 1000` y `1 <= n_actions <= 20`.
- `s_next` puede ser igual a `s`.
- No cambies la tabla de entrada. Devuelve una tabla nueva.
- Usa solo NumPy.

## Ejemplos

```python
Q = np.array([[0.0, 1.0], [2.0, -1.0], [0.5, 0.5]])
q_learning_update(Q, 0, 1, -1.0, 1, False, alpha=0.5, gamma=0.9)
sarsa_update(Q, 0, 1, -1.0, 1, 1, False, alpha=0.5, gamma=0.9)
q_learning_update(Q, 0, 1, -1.0, 1, True, alpha=0.5, gamma=0.9)
```

```text
[[ 0.   0.9]
 [ 2.  -1. ]
 [ 0.5  0.5]]
[[ 0.   -0.45]
 [ 2.   -1.  ]
 [ 0.5   0.5 ]]
[[ 0.   0. ]
 [ 2.  -1. ]
 [ 0.5  0.5]]
```

```python
rng = np.random.default_rng(7)
Q = np.array([[1.0, 3.0, 3.0, 0.0]])
[epsilon_greedy(Q, 0, 0.5, rng) for _ in range(12)]
```

```text
[1, 1, 1, 0, 1, 1, 1, 1, 3, 1, 3, 1]
```
