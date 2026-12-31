La atención estándar construye la matriz completa de puntuaciones, de tamaño $T_q \times T_k$. FlashAttention nunca construye esa matriz. Lee las claves y valores en bloques y mantiene un softmax en ejecución para cada fila de consulta. El resultado es exacto, no una aproximación. Aquí escribes ese softmax en ejecución en numpy.

## Tarea

Escribe dos funciones.

1. `online_softmax_step(m, l, acc, scores, v_block)` añade un bloque de claves al estado en ejecución de cada fila de consulta.
2. `flash_attention(Q, K, V, block_size, causal=False)` ejecuta el paso sobre los bloques de claves y devuelve la salida de atención y el log-sum-exp de cada fila.

El estado de la fila de consulta $i$ tiene tres partes: el máximo en ejecución $m_i$, la suma en ejecución $l_i$ y el acumulador $a_i$, un vector de tamaño $d_v$. Al principio, $m_i = -\infty$, $l_i = 0$ y $a_i = 0$. Para un bloque con puntuaciones $s_{ij}$ y filas de valor $v_j$, el paso calcula:

$$m_i' = \max(m_i, \max_j s_{ij}), \qquad c_i = e^{m_i - m_i'}$$

$$l_i' = c_i \, l_i + \sum_j e^{s_{ij} - m_i'}, \qquad a_i' = c_i \, a_i + \sum_j e^{s_{ij} - m_i'} \, v_j$$

Una puntuación de $-\infty$ es una clave bloqueada. Cuando $m_i'$ es $-\infty$, la fila todavía no tiene ninguna clave permitida. Entonces usa 0 en lugar de $m_i'$ dentro de ambas exponenciales, de modo que $c_i = 0$ y cada término es 0. El paso devuelve entonces $m_i' = -\infty$, $l_i' = 0$ y $a_i' = 0$.

En `flash_attention`, las puntuaciones de un bloque son $Q K_b^T / \sqrt{d}$, donde $K_b$ guarda las filas de clave desde `start` hasta `start + block_size` y $d$ es el tamaño del último eje de `Q`. Los bloques empiezan en 0, `block_size`, `2 * block_size` y así. El último bloque puede ser más corto. Con `causal=True`, la clave $j$ está bloqueada para la consulta $i$ cuando $j > i$. Los índices $i$ y $j$ son índices de fila globales, no dentro del bloque. Tras el último bloque, la fila de salida es $a_i / l_i$ y el log-sum-exp es $m_i + \log l_i$.

## Entrada y salida

| Nombre | Tipo | Forma | Significado |
|---|---|---|---|
| `m` | arreglo de tipo float | `(Tq,)` | el máximo en ejecución de cada fila de consulta |
| `l` | arreglo de tipo float | `(Tq,)` | la suma en ejecución de cada fila de consulta |
| `acc` | arreglo de tipo float | `(Tq, d_v)` | el acumulador en ejecución de cada fila de consulta |
| `scores` | arreglo de tipo float | `(Tq, b)` | las puntuaciones de un bloque de `b` claves, `-inf` para una clave bloqueada |
| `v_block` | arreglo de tipo float | `(b, d_v)` | las filas de valor del mismo bloque |
| `Q` | arreglo de tipo float | `(Tq, d)` | las consultas |
| `K` | arreglo de tipo float | `(Tk, d)` | las claves |
| `V` | arreglo de tipo float | `(Tk, d_v)` | los valores |
| `block_size` | int | | el número de claves en cada bloque |
| `causal` | bool | | `True` bloquea la clave `j` para la consulta `i` cuando `j > i` |

- `online_softmax_step` devuelve una tupla `(m_new, l_new, acc_new)` con las formas de `m`, `l` y `acc`.
- `flash_attention` devuelve una tupla `(output, lse)`. `output` tiene forma `(Tq, d_v)`. `lse` tiene forma `(Tq,)`.

## Restricciones

- `1 <= Tq, Tk, d, d_v <= 64` y `1 <= block_size <= 128`. El tamaño de bloque puede ser mayor que `Tk`.
- Procesa las claves bloque a bloque. No construyas la matriz completa `(Tq, Tk)`.
- Las puntuaciones pueden ser mayores que 1000 en un bloque y menores que menos 1000 en el siguiente. La salida debe permanecer finita y exacta.
- El resultado debe igualar a la atención estándar para cualquier tamaño de bloque, hasta 1e-9.
- No cambies los arrays de entrada.
- Usa solo NumPy.

## Ejemplos

```python
Q = np.array([[1.0, 0.0], [0.0, 1.0]])
K = np.array([[1.0, 0.0], [0.0, 1.0], [1.0, 1.0]])
V = np.array([[1.0, 2.0], [3.0, 4.0], [5.0, 6.0]])
output, lse = flash_attention(Q, K, V, 2)
```

```text
output
[[3.         4.        ]
 [3.40667256 4.40667256]]
lse
[1.62062114 1.62062114]
```

Los tamaños de bloque 1 y 3 dan los mismos valores.

```python
output, lse = flash_attention(K, K, V, 2, causal=True)
```

```text
output
[[1.         2.        ]
 [2.3395231  3.3395231 ]
 [3.51046953 4.51046953]]
lse
[0.70710678 1.10794031 2.1004053 ]
```

```python
m = np.array([1.0, -np.inf])
l = np.array([2.0, 0.0])
acc = np.array([[1.0, 1.0], [0.0, 0.0]])
scores = np.array([[3.0, 0.0], [-np.inf, 0.5]])
v_block = np.array([[1.0, 0.0], [0.0, 1.0]])
m_new, l_new, acc_new = online_softmax_step(m, l, acc, scores, v_block)
```

```text
m_new
[3.  0.5]
l_new
[1.32045763 1.        ]
acc_new
[[1.13533528 0.18512235]
 [0.         1.        ]]
```
