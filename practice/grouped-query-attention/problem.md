La atención con consultas agrupadas (GQA) deja que varias cabezas de consulta compartan una cabeza de clave y una de valor. El modelo entonces guarda menos claves y valores en su caché. Con un grupo, GQA es atención multiconsulta. Con un grupo por cada cabeza de consulta, GQA es la atención multicabeza estándar. Modelos abiertos grandes como Llama 3 usan GQA.

## Tarea

Escribe tres funciones.

1. `repeat_kv(kv, n_heads)` repite cada cabeza de clave o valor para que cada cabeza de consulta tenga una cabeza correspondiente.
2. `grouped_query_attention(x, w_q, w_k, w_v, w_o, n_heads, n_kv_heads)` devuelve la salida y los pesos de atención de la autoatención GQA.
3. `mean_pool_kv_heads(w, n_heads, n_kv_heads)` convierte la proyección de clave o valor de un checkpoint multicabeza en una proyección GQA.

Sea $H$ = `n_heads`, $G$ = `n_kv_heads`, $r = H / G$ y $d_{head} = D / H$. La cabeza $h$ de un array proyectado contiene las columnas de $h \cdot d_{head}$ a $(h + 1) \cdot d_{head} - 1$, en el mismo orden. **La cabeza de consulta $h$ usa el grupo de clave y valor $\lfloor h / r \rfloor$.** Así, las primeras $r$ cabezas de consulta usan el grupo 0, las siguientes $r$ el grupo 1, y así.

Los pasos de `grouped_query_attention` son:

1. $Q = x W_q$, $K = x W_k$, $V = x W_v$. No hay términos de sesgo.
2. Divide $Q$ en $H$ cabezas y divide $K$ y $V$ en $G$ cabezas cada uno. Repite $K$ y $V$ hasta $H$ cabezas.
3. En cada cabeza, calcula $\mathrm{softmax}(Q_h K_h^T / \sqrt{d_{head}})\, V_h$. El softmax va sobre el eje de claves. No hay máscara.
4. Une las $H$ salidas de cabeza en orden de cabeza, de modo que el resultado tenga forma `(B, T, D)`, y multiplica por $W_o$.

`mean_pool_kv_heads` recibe una proyección con $H$ cabezas. El grupo $g$ del resultado es la media de las cabezas $g r$ a $g r + r - 1$.

Las tres funciones lanzan `ValueError` cuando $H$ no es múltiplo de $G$.

## Entrada y salida

| Nombre | Tipo | Forma | Significado |
|---|---|---|---|
| `kv` | arreglo de tipo float | `(B, G, T, d_head)` | claves o valores divididos en `G` cabezas |
| `x` | arreglo de tipo float | `(B, T, D)` | un lote de `B` secuencias de `T` tokens con `D` atributos |
| `w_q` | arreglo de tipo float | `(D, D)` | la proyección de consulta |
| `w_k`, `w_v` | arreglo de tipo float | `(D, G * d_head)` | las proyecciones de clave y valor |
| `w_o` | arreglo de tipo float | `(D, D)` | la proyección de salida |
| `n_heads` | int | | el número de cabezas de consulta `H` |
| `n_kv_heads` | int | | el número de grupos de clave y valor `G` |
| `w` | arreglo de tipo float | `(D, H * d_head)` | una proyección de clave o valor con `H` cabezas |

- `repeat_kv` devuelve un arreglo de tipo float de forma `(B, H, T, d_head)`.
- `grouped_query_attention` devuelve una tupla `(output, weights)`. `output` tiene forma `(B, T, D)`. `weights` tiene forma `(B, H, T, T)`, y `weights[b, h, i, j]` es el peso que la consulta `i` da a la clave `j` en la cabeza `h`.
- `mean_pool_kv_heads` devuelve un arreglo de tipo float de forma `(D, G * d_head)`.

## Restricciones

- `1 <= B <= 4`, `1 <= T <= 32`, `1 <= G <= H <= 16` y `D` es múltiplo de `H`.
- Divide las puntuaciones por $\sqrt{d_{head}}$, no por $\sqrt{D}$.
- No cambies los arrays de entrada.
- Usa solo NumPy.

## Ejemplos

```python
kv = np.arange(8.0).reshape(1, 2, 2, 2)
repeat_kv(kv, 4)[0]
```

```text
[[[0. 1.]
  [2. 3.]]

 [[0. 1.]
  [2. 3.]]

 [[4. 5.]
  [6. 7.]]

 [[4. 5.]
  [6. 7.]]]
```

```python
x = np.array([[[1.0, 0.0, 0.0, 1.0], [0.0, 1.0, 1.0, 0.0], [1.0, 1.0, 0.0, 0.0]]])
w_k = np.array([[1.0, 0.0], [0.0, 1.0], [0.0, 0.0], [0.0, 0.0]])
w_v = np.array([[1.0, 0.0], [0.0, 2.0], [0.0, 0.0], [1.0, 0.0]])
output, weights = grouped_query_attention(x, np.eye(4), w_k, w_v, np.eye(4), 2, 1)
```

```text
output
[[[1.20333628 1.19777581 0.79666372 1.60444837]
  [0.79666372 1.60444837 1.20333628 1.19777581]
  [1.         1.50348984 1.         1.33333333]]]
weights
[[[[0.40111209 0.19777581 0.40111209]
   [0.19777581 0.40111209 0.40111209]
   [0.24825508 0.24825508 0.50348984]]

  [[0.19777581 0.40111209 0.40111209]
   [0.40111209 0.19777581 0.40111209]
   [0.33333333 0.33333333 0.33333333]]]]
```

```python
mean_pool_kv_heads(np.arange(16.0).reshape(2, 8), 4, 2)
```

```text
[[ 1.  2.  5.  6.]
 [ 9. 10. 13. 14.]]
```
