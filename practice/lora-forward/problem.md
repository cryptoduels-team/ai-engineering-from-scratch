LoRA hace fine-tuning de un modelo grande sin cambiar sus pesos. Mantiene congelado el peso $W$ de una capa lineal y añade un pequeño camino entrenable por dos matrices de bajo rango $A$ y $B$. Tras el entrenamiento, puedes fusionar el camino en $W$, así la inferencia cuesta lo mismo que el modelo base.

## Tarea

Escribe tres funciones.

1. `lora_forward(x, W, b, A, B, alpha)` devuelve la salida de la capa con el adaptador.
2. `merge_lora(W, A, B, alpha)` devuelve el peso fusionado.
3. `count_trainable(in_features, out_features, rank)` devuelve el número de valores entrenables en $A$ y $B$.

El rango $r$ es el número de filas de $A$. La salida de la capa es

$$y = x W^T + b + \frac{\alpha}{r} \, x A^T B^T.$$

El peso fusionado es $W' = W + \frac{\alpha}{r} B A$. Con el peso fusionado, $x W'^T + b$ iguala la salida de `lora_forward`.

Solo entrenan $A$ y $B$. $W$ y $b$ están congelados y no cuentan.

## Entrada y salida

| Nombre | Tipo | Forma | Significado |
|---|---|---|---|
| `x` | arreglo de tipo float | `(N, in_features)` | una fila de entrada por cada uno de los `N` ejemplos |
| `W` | arreglo de tipo float | `(out_features, in_features)` | el peso congelado |
| `b` | arreglo de tipo float | `(out_features,)` | el sesgo congelado |
| `A` | arreglo de tipo float | `(r, in_features)` | la proyección descendente del adaptador |
| `B` | arreglo de tipo float | `(out_features, r)` | la proyección ascendente del adaptador |
| `alpha` | float | escalar | el numerador de la escala LoRA |
| `in_features`, `out_features`, `rank` | int | escalar | los tamaños de la capa y el rango |

- `lora_forward` devuelve un arreglo de tipo float de forma `(N, out_features)`.
- `merge_lora` devuelve un arreglo de tipo float nuevo de forma `(out_features, in_features)`.
- `count_trainable` devuelve un `int` de Python.

## Restricciones

- `1 <= N <= 64`, `1 <= in_features, out_features <= 4096` y `1 <= r <= 64`.
- El rango puede ser mayor que `in_features` o `out_features`.
- `alpha > 0`.
- No cambies los arrays de entrada.
- Usa solo NumPy.

## Ejemplos

```python
x = np.array([[1.0, 2.0, 0.0], [0.0, -1.0, 1.0]])
W = np.array([[0.5, -0.5, 1.0], [1.0, 0.0, 0.0]])
b = np.array([0.1, -0.2])
A = np.array([[1.0, 0.0, 1.0], [0.0, 1.0, 0.0]])
B = np.array([[1.0, 0.5], [-1.0, 0.0]])
lora_forward(x, W, b, A, B, 4.0)
```

```text
[[ 3.6 -1.2]
 [ 2.6 -2.2]]
```

Con `B = np.zeros((2, 2))`, la misma llamada devuelve la salida base `[[-0.4, 0.8], [1.6, -0.2]]`.

```python
merge_lora(W, A, B, 4.0)
```

```text
[[ 2.5  0.5  3. ]
 [-1.   0.  -2. ]]
```

```python
count_trainable(4096, 4096, 8)
```

```text
65536
```
