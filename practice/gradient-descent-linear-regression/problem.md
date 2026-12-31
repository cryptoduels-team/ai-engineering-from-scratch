La regresión lineal predice un número como suma ponderada de los atributos más un sesgo. El descenso de gradiente encuentra los pesos. Calcula el gradiente del error cuadrático medio y da un paso pequeño en contra, una y otra vez. El mismo bucle entrena todos los modelos posteriores del curso.

## Tarea

Escribe cuatro funciones.

1. `predict(X, w, b)` devuelve la predicción $\hat{y} = Xw + b$ para cada fila de `X`.
2. `compute_cost(X, y, w, b)` devuelve el error cuadrático medio $J = \frac{1}{n} \sum_i (\hat{y}_i - y_i)^2$.
3. `compute_gradients(X, y, w, b)` devuelve el par `(dw, db)`. Aquí $dw = \frac{2}{n} X^\top (\hat{y} - y)$ y $db = \frac{2}{n} \sum_i (\hat{y}_i - y_i)$.
4. `fit(X, y, learning_rate, epochs)` ejecuta descenso de gradiente por lotes y devuelve `(w, b, cost_history)`.

Las reglas para `fit`:

- Empieza con `w` como vector de ceros y `b = 0.0`.
- En cada época, calcula `dw` y `db` a partir del `w` y `b` actuales. Después actualiza ambos: $w \leftarrow w - \eta \, dw$ y $b \leftarrow b - \eta \, db$, donde $\eta$ es `learning_rate`.
- Tras la actualización, añade el coste del nuevo `w` y `b` a `cost_history`.

## Entrada y salida

| Nombre | Tipo | Forma | Significado |
|---|---|---|---|
| `X` | arreglo de tipo float | `(n, d)` | una fila de `d` atributos para cada una de las `n` muestras |
| `y` | arreglo de tipo float | `(n,)` | el objetivo de cada muestra |
| `w` | arreglo de tipo float | `(d,)` | los pesos |
| `b` | float | escalar | el sesgo |
| `learning_rate` | float | escalar | el tamaño de paso $\eta$, 0 o más |
| `epochs` | int | escalar | el número de actualizaciones, 0 o más |

- `predict` devuelve un arreglo de tipo float de forma `(n,)`.
- `compute_cost` devuelve un float de Python.
- `compute_gradients` devuelve una tupla: un arreglo de tipo float `dw` de forma `(d,)` y un float `db`.
- `fit` devuelve una tupla: un arreglo de tipo float `w` de forma `(d,)`, un float `b` y una lista de `epochs` floats.

## Restricciones

- `1 <= n <= 1000` y `1 <= d <= 50`.
- `0 <= epochs <= 5000`.
- No cambies los arrays de entrada.
- Usa solo NumPy. No uses una solución en forma cerrada como `np.linalg.lstsq` en `fit`.

## Ejemplos

```python
X = np.array([[1.0], [2.0], [3.0], [4.0]])
y = np.array([3.0, 5.0, 7.0, 9.0])
compute_cost(X, y, np.zeros(1), 0.0)
compute_gradients(X, y, np.zeros(1), 0.0)
```

```text
41.0
(array([-35.]), -12.0)
```

```python
w, b, cost_history = fit(X, y, 0.05, 500)
w, b, len(cost_history), cost_history[0]
```

```text
(array([2.00005173]), 0.9998479052895004, 500, 1.1287500000000006)
```

Los datos caen en la recta $y = 2x + 1$, así que `w` se acerca a 2 y `b` se acerca a 1.
