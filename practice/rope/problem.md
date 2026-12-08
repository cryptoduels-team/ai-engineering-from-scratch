El embedding posicional rotatorio (RoPE) mete la posición de un token en sus vectores de query y key. Rota cada par de coordenadas por un ángulo que crece con la posición. Así, la puntuación de atención de una query y una key depende solo de la distancia entre sus posiciones. La mayoría de los modelos de lenguaje abiertos usan RoPE.

## Tarea

Escribe dos funciones.

1. `rope_frequencies(d, base=10000.0)` devuelve la frecuencia de cada par de coordenadas.
2. `apply_rope(x, positions, base=10000.0)` devuelve una copia rotada de `x`.

La frecuencia del par `i` es $\theta_i = \text{base}^{-2i/d}$, para $i = 0, 1, \dots, \lfloor d/2 \rfloor - 1$.

El par `i` son las dos coordenadas adyacentes `2i` y `2i + 1`. Para el token en la posición $p$, sea $a = x_{2i}$, $b = x_{2i+1}$ y $\phi = p \, \theta_i$. El par de salida es:

$$a' = a \cos\phi - b \sin\phi, \qquad b' = a \sin\phi + b \cos\phi$$

Cuando `d` es impar, la última coordenada no tiene pareja. Cópiala a la salida sin cambios.

## Input and output

| Name | Type | Shape | Meaning |
|---|---|---|---|
| `d` | int | | el tamaño del último eje |
| `base` | float | | la base de las frecuencias |
| `x` | array float | `(..., T, d)` | los vectores de `T` tokens, con cero o más ejes de lote iniciales |
| `positions` | array int o float | `(T,)` | la posición de cada token |

- `rope_frequencies` devuelve un array float de forma `(d // 2,)`.
- `apply_rope` devuelve un array float nuevo con la forma de `x`.

## Constraints

- `1 <= T <= 64` y `2 <= d <= 128`.
- Las posiciones van de 0 a 1000000.
- Las posiciones van con el penúltimo eje de `x`. Cada eje inicial recibe la misma rotación.
- Usa los pares `(0, 1), (2, 3), ...`. No emparejes la coordenada `i` con la `i + d/2`.
- No cambies los arrays de entrada.
- Usa solo numpy.

## Examples

```python
rope_frequencies(8)
```

```text
[1.    0.1   0.01  0.001]
```

```python
x = np.array([[1.0, 0.0, 1.0, 0.0], [1.0, 0.0, 1.0, 0.0], [1.0, 0.0, 1.0, 0.0]])
apply_rope(x, np.arange(3))
```

```text
[[ 1.          0.          1.          0.        ]
 [ 0.54030231  0.84147098  0.99995     0.00999983]
 [-0.41614684  0.90929743  0.99980001  0.01999867]]
```

```python
q = np.array([[1.0, 2.0, 3.0, 4.0]])
k = np.array([[0.5, -1.0, 2.0, 1.0]])
apply_rope(q, [2])[0] @ apply_rope(k, [5])[0]
apply_rope(q, [10])[0] @ apply_rope(k, [13])[0]
```

```text
11.912706599522757
11.912706599522759
```
