Eldropout pone a 0 una parte aleatoria de las activaciones durante el entrenamiento. El dropout invertido además divide las activaciones conservadas por $1 - p$, así que el valor esperado de cada activación no cambia. En tiempo de inferencia la capa no hace nada. Escribes la pasada hacia adelante para ambos modos y la hacia atrás.

## Tarea

Escribe dos funciones.

1. `dropout_forward(x, p, rng, training=True)` devuelve `(out, mask)`.
2. `dropout_backward(grad_output, mask, p)` devuelve el gradiente de la pérdida respecto de `x`.

En modo entrenamiento, construye la máscara con exactamente una llamada:

$$\text{mask} = (\texttt{rng.random(x.shape)} \geq p)$$

`True` en la máscara significa **conservado**. Cada entrada se descarta con probabilidad $p$. La salida es

$$\text{out} = x \cdot \text{mask} / (1 - p)$$

En modo inferencia (`training=False`), devuelve una copia de `x` y una máscara `True` en todas partes. No uses `rng` en modo inferencia.

La pasada hacia atrás usa la máscara de la hacia adelante: $\partial L / \partial x = \text{grad\_output} \cdot \text{mask} / (1 - p)$.

## Entrada y salida

| Nombre | Tipo | Forma | Significado |
|---|---|---|---|
| `x` | arreglo de tipo float | cualquier forma | las activaciones |
| `p` | float | | la probabilidad de descartar una entrada, `0 <= p < 1` |
| `rng` | `np.random.Generator` | | el generador aleatorio de la máscara |
| `training` | bool | | `True` para modo entrenamiento, `False` para modo inferencia |
| `grad_output` | arreglo de tipo float | igual que `x` | el gradiente de la pérdida respecto de `out` |
| `mask` | array bool | igual que `x` | la máscara de `dropout_forward` |

- `dropout_forward` devuelve una tupla `(out, mask)`. `out` es un arreglo de tipo float y `mask` un array bool. Ambos tienen la forma de `x`.
- `dropout_backward` devuelve un arreglo de tipo float con la forma de `x`.

## Restricciones

- `x` tiene de 1 a 4 ejes y como mucho 40000 entradas.
- `0 <= p < 1`.
- No cambies los arrays de entrada.
- Usa solo NumPy.

## Ejemplos

```python
x = np.array([[1.0, 2.0, 3.0, 4.0], [5.0, 6.0, 7.0, 8.0]])
out, mask = dropout_forward(x, 0.5, np.random.default_rng(0))
grad = dropout_backward(np.ones((2, 4)), mask, 0.5)
```

```text
out
[[2. 0. 6. 8.]
 [0. 12. 0. 0.]]
mask
[[ True False  True  True]
 [False  True False False]]
grad
[[2. 0. 6. 8.]
 [0. 12. 0. 0.]]
```

```python
out, mask = dropout_forward(x, 0.25, np.random.default_rng(1))
grad = dropout_backward(np.ones((2, 4)), mask, 0.25)
```

```text
out
[[4. 0. 0. 4.]
 [0. 0. 0. 0.]]
mask
[[ True False False  True]
 [False False False False]]
grad
[[4. 0. 0. 4.]
 [0. 0. 0. 0.]]
```

```python
out, mask = dropout_forward(x, 0.5, np.random.default_rng(0), training=False)
```

```text
out
[[1. 2. 3. 4.]
 [5. 6. 7. 8.]]
mask
[[ True  True  True  True]
 [ True  True  True  True]]
```
