La atención no ve el orden de los tokens. El transformer original añade una tabla fija de senos y cosenos a los embeddings de token. Cada fila de la tabla es el código de una posición, y cada par de columnas gira a su propia frecuencia.

## Tarea

Escribe dos funciones.

1. `sinusoidal_pe(max_len, d_model, base=10000.0)` devuelve la tabla de forma `(max_len, d_model)`.
2. `add_positional_encoding(x, base=10000.0)` devuelve `x` más la tabla para su longitud de secuencia.

Para la posición $p = 0, 1, \dots, \text{max\_len} - 1` y el par $i = 0, 1, \dots, \lfloor d/2 \rfloor - 1`, con $d` = `d_model`:

$$PE[p, 2i] = \sin\left(p / \text{base}^{2i/d}\right), \qquad PE[p, 2i+1] = \cos\left(p / \text{base}^{2i/d}\right)$$

El seno y el coseno de un par están en columnas adyacentes. Cuando `d_model` es impar, la última columna no tiene pareja y permanece en 0. El exponente sigue teniendo como divisor `d_model`.

`add_positional_encoding` añade la fila `t` de la tabla al vector del token `t`. Los tokens están en el penúltimo eje de `x`. Cada eje inicial recibe la misma tabla.

## Entrada y salida

| Nombre | Tipo | Forma | Significado |
|---|---|---|---|
| `max_len` | int | | el número de posiciones |
| `d_model` | int | | el número de columnas |
| `base` | float | | la base de las frecuencias |
| `x` | arreglo de tipo float | `(..., T, d_model)` | los embeddings de `T` tokens, con cero o más ejes de lote iniciales |

- `sinusoidal_pe` devuelve un arreglo de tipo float de forma `(max_len, d_model)`.
- `add_positional_encoding` devuelve un arreglo de tipo float nuevo con la forma de `x`.

## Restricciones

- `1 <= max_len <= 8192` y `1 <= d_model <= 1024`.
- Las posiciones empiezan en 0.
- No cambies los arrays de entrada.
- Usa solo NumPy.

## Ejemplos

```python
sinusoidal_pe(3, 4)
```

```text
[[ 0.          1.          0.          1.        ]
 [ 0.84147098  0.54030231  0.00999983  0.99995   ]
 [ 0.90929743 -0.41614684  0.01999867  0.99980001]]
```

```python
sinusoidal_pe(2, 5)
```

```text
[[0.         1.         0.         1.         0.        ]
 [0.84147098 0.54030231 0.02511622 0.99968454 0.        ]]
```

```python
add_positional_encoding(np.ones((2, 2)))
```

```text
[[1.         2.        ]
 [1.84147098 1.54030231]]
```
