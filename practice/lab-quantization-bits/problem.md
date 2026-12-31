La cuantización guarda cada peso como un entero pequeño y una escala float. Menos bits ahorran memoria, pero cada bit que se quita duplica el paso de redondeo. Un outlier grande lo empeora, porque el outlier fija la escala. En este laboratorio barres el ancho de bits de 2 a 8 sobre una matriz de pesos con outliers. Mides el error con una escala para toda la matriz y con una por fila.

`support.py` da `make_weights(seed)`. Devuelve una matriz `(64, 128)` de pesos normales con desviación estándar 0.02 y seis outliers cerca de $\pm 0.25$ en seis filas distintas. También da la rejilla `BITS` y el límite de error `THRESHOLD = 0.05`. El initial code da `qrange(num_bits)`, que devuelve el rango con signo $(q_{min}, q_{max}) = (-2^{b-1}, 2^{b-1} - 1)$.

## Tarea

Escribe seis funciones auxiliares y `answers()`.

1. `quantize_symmetric(tensor, num_bits)` devuelve `(quantized, scale)`. La escala es $s = \max \lvert W \rvert / q_{max}$. Si $\max \lvert W \rvert = 0$, usa $s = 1.0$. Los códigos son `round(W / s)` recortados a $[q_{min}, q_{max}]$, como enteros. Usa `np.round`, que redondea el valor intermedio al entero par.
2. `quantize_per_row(tensor, num_bits)` hace lo mismo con una escala por fila. Devuelve los códigos y un arreglo de tipo float de forma `(rows,)`. Una fila de ceros recibe la escala 1.0.
3. `dequantize(quantized, scale)` devuelve el arreglo de tipo float `quantized * scale`. Si `scale` es un array 1D, la fila $i$ usa `scale[i]`.
4. `relative_error(original, reconstructed)` devuelve $\lVert W - \hat W \rVert_F / \lVert W \rVert_F$.
5. `bit_sweep(tensor, bits, per_row)` devuelve un arreglo de tipo float con un error relativo por ancho de bits de `bits`. Usa `quantize_per_row` cuando `per_row` es `True`, y si no `quantize_symmetric`.
6. `smallest_bits(bits, errors, threshold)` devuelve el ancho de bits menor cuyo error es menor o igual que `threshold`. Si ningún ancho pasa, devuelve `None`.

Haz después el experimento en `answers()`.

1. Genera los pesos con `make_weights(seed=0)`.
2. Barre el ancho de bits sobre `BITS`. Mide el error relativo con una escala para la matriz.
3. Repite el paso 2 con una escala por fila.
4. Informa el menor ancho de bits bajo `THRESHOLD` de cada método como `smallest_bits_per_tensor` y `smallest_bits_per_row`.
5. Informa los errores de 4 bits como `error_4bit_per_tensor` y `error_4bit_per_row`. Informa su razón, por tensor dividido por por fila, como `per_row_gain_4bit`.

## Entrada y salida

| Nombre | Tipo | Forma | Significado |
|---|---|---|---|
| `tensor` | arreglo de tipo float | `(rows, cols)` | la matriz de pesos |
| `num_bits` | int | escalar | el ancho de bits $b$, de 2 a 8 |
| `quantized` | arreglo de tipo int | `(rows, cols)` | los códigos enteros |
| `scale` | float o arreglo de tipo float | escalar o `(rows,)` | una escala, o una por fila |
| `bits` | lista de enteros | `(k,)` | los anchos de bits del barrido, en orden creciente |
| `errors` | lista o arreglo de tipo float | `(k,)` | un error por ancho de bits |

- `quantize_symmetric` devuelve un arreglo de tipo int y un `float` de Python.
- `quantize_per_row` devuelve un arreglo de tipo int y un arreglo de tipo float de forma `(rows,)`.
- `dequantize` devuelve un arreglo de tipo float de forma `(rows, cols)`.
- `relative_error` devuelve un float. `bit_sweep` devuelve un arreglo de tipo float de forma `(k,)`.
- `answers()` devuelve un dict con las cinco claves anteriores. Cada valor es un `float` de Python.

## Restricciones

- `1 <= rows, cols <= 256`. La matriz original en `relative_error` no es toda ceros.
- No cambies los arrays de entrada.
- No redondees las respuestas. Las comprobaciones aceptan una diferencia relativa de `1e-6` respecto de la ejecución de referencia.
- Usa solo NumPy y la biblioteca estándar.

## Ejemplos

```python
W = np.array([[0.5, -1.0, 0.25], [0.0, 0.0, 0.0]])
quantize_symmetric(W, 4)
```

```text
(array([[ 4, -7,  2],
       [ 0,  0,  0]], dtype=int32), 0.14285714285714285)
```

El valor $0.5 / s = 3.5$ está en el punto medio, así que redondea al entero par 4.

```python
quantize_per_row(W, 4)[1]
```

```text
[0.14285714 1.        ]
```

```python
relative_error(np.array([3.0, 4.0]), np.array([3.0, 3.0]))
```

```text
0.2
```

```python
bit_sweep(make_weights(0), [4, 8], per_row=True)
```

```text
[0.18284473 0.0099937 ]
```
