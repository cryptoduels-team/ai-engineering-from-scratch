Un modelo puede escaparse de la verdad de dos maneras. Puede ser demasiado simple y fallar en todos los conjuntos de entrenamiento: eso es el sesgo. Puede ser demasiado flexible y cambiar mucho de un conjunto de entrenamiento al siguiente: eso es la varianza. En este laboratorio ajustas polinomios de grado 1 a 12 sobre muchos conjuntos de entrenamiento remuestreados y mides ambas partes del error.

`support.py` da la función verdadera $f(x) = \sin(1.5x) + 0.5x$, el generador de datos, un ajuste polinómico por mínimos cuadrados y los puntos de prueba `X_TEST`, 100 puntos de $-2.5$ a $2.5$. `generate_data(n_samples, noise_std, seed)` saca $x$ uniforme en $[-3, 3]$ y $y = f(x) + \epsilon$ con $\epsilon \sim N(0, \sigma^2)$.

## Tarea

Escribe cinco funciones auxiliares y `answers()`. Sea `predictions` con una fila por ronda de entrenamiento $b = 1 \dots B$ y una columna por punto de prueba $t = 1 \dots T$. Sea $\bar p_t$ la media de la columna $t$.

1. `decompose(predictions, y_true)` devuelve la tupla `(bias_sq, variance)`.
   - $\text{bias}^2 = \frac{1}{T} \sum_t (\bar p_t - f_t)^2$.
   - $\text{variance} = \frac{1}{T} \sum_t \frac{1}{B} \sum_b (p_{bt} - \bar p_t)^2$. Divide por $B$, no por $B - 1$.
2. `expected_test_error(predictions, y_true, noise_std)` devuelve $\frac{1}{BT} \sum_{b,t} (p_{bt} - f_t)^2 + \sigma^2$.
3. `sweep_degrees(degrees, n_rounds, n_train, noise_std, seed=0)` devuelve un dict. Cada clave es un grado. Cada valor es un dict con las claves `"bias_sq"`, `"variance"` y `"test_error"`. Para cada grado y cada ronda `b` de `0` a `n_rounds - 1`:
      1. Saca un conjunto de entrenamiento con `generate_data(n_train, noise_std, seed=seed + b)`. Todos los grados usan los mismos conjuntos de entrenamiento.
      2. Ajústalo con `fit_polynomial` y predice `X_TEST` con `predict_polynomial`.
      3. Compara las predicciones con `true_function(X_TEST)`.
4. `best_degree(results)` devuelve el grado con el menor `test_error`. Si dos grados empatan, devuelve el grado menor.
5. `crossover_degree(results)` devuelve el grado menor cuya `variance` es mayor o igual que su `bias_sq`. Si ningún grado cumple la regla, devuelve `None`.

Haz después el experimento en `answers()`.

1. Barre el grado sobre `DEGREES`, de 1 a 12. Usa `N_ROUNDS`, `N_TRAIN`, `NOISE_STD` y `seed=0`.
2. Mide el sesgo al cuadrado, la varianza y el error de prueba en cada grado.
3. Informa `best_degree` y su error de prueba como `best_test_error`.
4. Informa `crossover_degree`.
5. Informa el sesgo al cuadrado en el grado 1 como `bias_sq_degree_1` y la varianza en el grado 12 como `variance_degree_12`.

## Entrada y salida

| Nombre | Tipo | Forma | Significado |
|---|---|---|---|
| `predictions` | arreglo de tipo float | `(B, T)` | una fila de predicciones de prueba por ronda de entrenamiento |
| `y_true` | arreglo de tipo float | `(T,)` | la función verdadera en los puntos de prueba, sin ruido |
| `noise_std` | float | escalar | la desviación estándar del ruido $\sigma$ |
| `degrees` | lista de ints | `(k,)` | los grados polinómicos a ajustar |
| `n_rounds` | int | escalar | el número de conjuntos de entrenamiento $B$ |
| `n_train` | int | escalar | el número de puntos en cada conjunto de entrenamiento |
| `results` | dict | `k` claves | la salida de `sweep_degrees` |

- `decompose` devuelve una tupla de dos floats.
- `expected_test_error` devuelve un float.
- `best_degree` y `crossover_degree` devuelven un int de las claves de `results`. `crossover_degree` puede devolver `None`.
- `answers()` devuelve un dict con las cinco claves anteriores. Cada valor es un `float` de Python.

## Restricciones

- `1 <= B <= 200` y `1 <= T <= 200`.
- No cambies los arrays de entrada.
- No redondees las respuestas. Las comprobaciones aceptan una diferencia relativa de `1e-6` respecto de la ejecución de referencia.
- Usa solo NumPy y la biblioteca estándar.

## Ejemplos

```python
P = np.array([[1.0, 2.0, 3.0], [3.0, 2.0, 1.0]])
Y = np.array([1.5, 2.0, 2.0])
decompose(P, Y)
```

```text
(0.08333333333333333, 0.6666666666666666)
```

```python
expected_test_error(P, Y, 0.5)
```

```text
1.0
```

El error es la suma $0.0833 + 0.6667 + 0.25$.

```python
result = sweep_degrees([1, 3], n_rounds=5, n_train=20)
result[3]
```

```text
{'bias_sq': 0.06179704932177359, 'variance': 0.052499400227697696, 'test_error': 0.3642964495494713}
```
