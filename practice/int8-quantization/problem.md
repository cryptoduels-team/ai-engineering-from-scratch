La cuantización guarda los pesos como enteros pequeños y una escala float por cada grupo de valores. La cuantización int8 simétrica mapea el valor de mayor magnitud a 127 y mapea 0 a 0. Una escala por tensor usa un número para toda la matriz. Una escala por fila usa un número para cada fila, así que una fila con un outlier no reduce la precisión de las demás filas.

## Tarea

Escribe cuatro funciones.

1. `quantize_symmetric(tensor)` devuelve `(quantized, scale)` con una escala para todo el tensor.
2. `dequantize_symmetric(quantized, scale)` devuelve el tensor de tipo float.
3. `quantize_per_channel(tensor)` devuelve `(quantized, scales)` con una escala por cada fila de un tensor 2D.
4. `dequantize_per_channel(quantized, scales)` devuelve el tensor de tipo float.

Para un grupo de valores $x$ (el tensor entero, o una fila):

$$\text{scale} = \max |x| / 127, \quad q = \text{clip}(\text{round}(x / \text{scale}), -127, 127)$$

Usa `np.round`. Redondea un valor exactamente intermedio al entero par más cercano, así que 2.5 pasa a ser 2. El valor desquantizado es $q \cdot \text{scale}$.

Cuando $\max |x| = 0$, la escala de ese grupo es `1.0`. Todos sus valores cuantizados son entonces 0.

## Entrada y salida

| Nombre | Tipo | Forma | Significado |
|---|---|---|---|
| `tensor` | arreglo de tipo float | cualquier forma para `quantize_symmetric`, `(R, C)` para `quantize_per_channel` | los valores a cuantizar |
| `quantized` | arreglo de tipo int8 | igual que `tensor` | los valores enteros |
| `scale` | float | | la escala por tensor |
| `scales` | arreglo de tipo float | `(R,)` | la escala de cada fila |

- `quantize_symmetric` devuelve una tupla `(quantized, scale)`. `quantized` es un array `np.int8` con la forma de `tensor`. `scale` es un `float` de Python.
- `quantize_per_channel` devuelve una tupla `(quantized, scales)`. `quantized` es un array `np.int8` de forma `(R, C)`. `scales` es un arreglo de tipo float de forma `(R,)`, también cuando `R` es 1.
- Ambas funciones de desquantización devuelven un array `float64` con la forma de `quantized`.

## Restricciones

- `1 <= R, C <= 256`. Todos los valores son finitos.
- No cambies los arrays de entrada.
- Usa solo NumPy.

## Ejemplos

```python
tensor = np.array([[0.5, -1.0, 0.25], [2.0, 0.1, -0.04]])
q, scale = quantize_symmetric(tensor)
```

```text
q
[[ 32 -64  16]
 [127   6  -3]]
scale
0.015748031496062992
```

```python
q, scales = quantize_per_channel(tensor)
```

```text
q
[[  64 -127   32]
 [ 127    6   -3]]
scales
[0.00787402 0.01574803]
dequantize_per_channel(q, scales)
[[ 0.50393701 -1.          0.2519685 ]
 [ 2.          0.09448819 -0.04724409]]
```

```python
quantize_per_channel(np.array([[0.0, 0.0], [1.0, -3.0]]))
```

```text
q
[[   0    0]
 [  42 -127]]
scales
[1.         0.02362205]
```
