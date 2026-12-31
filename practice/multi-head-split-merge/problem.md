La atención multicabeza ejecuta varias atenciones pequeñas en paralelo. Cada cabeza ve una porción de los atributos. Las cabezas se vuelven a unir y una proyección de salida las mezcla. La parte difícil es el reshape: un orden de ejes equivocado da la forma correcta pero los números equivocados.

## Tarea

Escribe tres funciones.

1. `split_heads(x, n_heads)` convierte `x` de forma `(B, T, D)` en un array de forma `(B, H, T, d_head)`, con `H = n_heads` y `d_head = D / H`. La cabeza `h` guarda las columnas de `h * d_head` a `(h + 1) * d_head - 1` de `x`, en el mismo orden. Así, `split_heads(x, H)[b, h, t, j]` es `x[b, t, h * d_head + j]`.
2. `merge_heads(x)` es la inversa. Convierte `(B, H, T, d_head)` en `(B, T, H * d_head)`, de modo que `merge_heads(split_heads(x, H))` devuelva `x`.
3. `multi_head_attention(x, w_q, w_k, w_v, w_o, n_heads)` devuelve la salida y los pesos de atención de la autoatención multicabeza.

Los pasos de `multi_head_attention` son:

1. $Q = x W_q$, $K = x W_k$, $V = x W_v$. No hay términos de sesgo.
2. Divide $Q$, $K$ y $V$ en cabezas.
3. En cada cabeza, calcula $\mathrm{softmax}(Q_h K_h^T / \sqrt{d_{head}})\, V_h$. El softmax va sobre el eje de claves. No hay máscara.
4. Une las salidas de cabeza y multiplica por $W_o$.

## Entrada y salida

| Nombre | Tipo | Forma | Significado |
|---|---|---|---|
| `x` | arreglo de tipo float | `(B, T, D)` | un lote de `B` secuencias de `T` tokens con `D` atributos |
| `n_heads` | int | | el número de cabezas `H` |
| `w_q`, `w_k`, `w_v` | arreglo de tipo float | `(D, D)` | las proyecciones de consulta, clave y valor |
| `w_o` | arreglo de tipo float | `(D, D)` | la proyección de salida |

- `split_heads` devuelve un arreglo de tipo float de forma `(B, H, T, D / H)`.
- `merge_heads` recibe un array de forma `(B, H, T, d_head)` y devuelve un arreglo de tipo float de forma `(B, T, H * d_head)`.
- `multi_head_attention` devuelve una tupla `(output, weights)`. `output` tiene forma `(B, T, D)`. `weights` tiene forma `(B, H, T, T)`, y `weights[b, h, i, j]` es el peso que la consulta `i` da a la clave `j` en la cabeza `h`.

## Restricciones

- `1 <= B, T <= 16` y `1 <= H <= D <= 64`.
- Cuando `D` no es divisible por `n_heads`, `split_heads` lanza `ValueError`.
- Las activaciones pueden ser grandes. La salida debe permanecer finita.
- No cambies los arrays de entrada.
- Usa solo NumPy.

## Ejemplos

```python
x = np.arange(8.0).reshape(1, 2, 4)
split_heads(x, 2)
```

```text
[[[[0. 1.]
   [4. 5.]]

  [[2. 3.]
   [6. 7.]]]]
```

El `merge_heads` de ese resultado vuelve a dar `x`.

```python
x = np.array([[[1.0, 0.0, 0.0, 1.0], [0.0, 2.0, 1.0, 0.0], [1.0, 1.0, 1.0, 1.0]]])
eye = np.eye(4)
output, weights = multi_head_attention(x, eye, eye, eye, eye, 2)
```

```text
output
[[[0.80222419 0.79666372 0.59888791 0.80222419]
  [0.23208206 1.72252957 0.80222419 0.59888791]
  [0.59888791 1.20333628 0.75174492 0.75174492]]]
weights
[[[[0.40111209 0.19777581 0.40111209]
   [0.04538836 0.76791794 0.1866937 ]
   [0.19777581 0.40111209 0.40111209]]

  [[0.40111209 0.19777581 0.40111209]
   [0.19777581 0.40111209 0.40111209]
   [0.24825508 0.24825508 0.50348984]]]]
```
