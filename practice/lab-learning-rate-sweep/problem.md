La tasa de aprendizaje decide si el descenso de gradiente converge, avanza a rastras o explota. Un barrido de tasas es el primer experimento con cualquier modelo nuevo: entrena con cada tasa, conserva la pérdida final y elige la tasa. En este laboratorio ejecutas el barrido sobre una regresión lineal pequeña y comparas el resultado con el límite que da la teoría.

`support.py` da los datos, la rejilla de tasas y el entrenador. `make_regression(seed)` devuelve `X` de forma `(64, 4)` y `y` de forma `(64,)`. `train(X, y, lr, steps)` ejecuta descenso de gradiente por lote completo sobre el error cuadrático medio desde $w = 0$. Devuelve la pérdida antes de cada paso y tras el último, un array de `steps + 1` valores. Cuando la pérdida pasa de `1e10`, el entrenador para y rellena el resto de la curva con `inf`.

## Tarea

Escribe cinco funciones auxiliares y `answers()`.

1. `run_sweep(X, y, lrs, steps=STEPS)` devuelve un arreglo de tipo float de forma `(len(lrs), steps + 1)`. La fila $i$ es `train(X, y, lrs[i], steps)`.
2. `is_diverged(losses)` devuelve `True` cuando la pérdida final no es finita o es mayor que la primera. Si no, devuelve `False`.
3. `best_lr(lrs, curves)` devuelve la tasa con la menor pérdida final entre las ejecuciones que no divergieron. Si dos ejecuciones tienen la misma pérdida final, devuelve la tasa menor. Si todas divergieron, devuelve `None`.
4. `smallest_diverging_lr(lrs, curves)` devuelve la tasa menor, por valor, cuya ejecución divergió. Si ninguna divergió, devuelve `None`.
5. `stability_bound(X)` devuelve $2 / \lambda_{max}$, donde $\lambda_{max}$ es el mayor autovalor del Hessiano $H = \frac{2}{n} X^T X$ del error cuadrático medio.

Haz después el experimento en `answers()`.

1. Genera los datos con `make_regression(seed=0)`.
2. Barre la tasa de aprendizaje sobre `LEARNING_RATES`. Entrena cada tasa durante `STEPS` pasos.
3. Mide la pérdida final de cada ejecución. Informa la mejor tasa como `best_lr` y su pérdida final como `best_final_loss`.
4. Informa la menor tasa que divergió como `smallest_diverging_lr`.
5. Calcula el límite teórico sobre la misma `X`. Informalo como `stability_bound`.

## Entrada y salida

| Nombre | Tipo | Forma | Significado |
|---|---|---|---|
| `X` | arreglo de tipo float | `(n, d)` | las entradas, una fila por ejemplo |
| `y` | arreglo de tipo float | `(n,)` | los objetivos |
| `lrs` | lista de floats | `(k,)` | las tasas de aprendizaje, en cualquier orden |
| `steps` | int | escalar | el número de pasos de gradiente |
| `losses` | arreglo de tipo float | `(steps + 1,)` | una curva de pérdida |
| `curves` | arreglo de tipo float | `(k, steps + 1)` | una curva de pérdida por tasa, en el orden de `lrs` |

- `run_sweep` devuelve un arreglo de tipo float de forma `(k, steps + 1)`.
- `is_diverged` devuelve un bool.
- `best_lr` y `smallest_diverging_lr` devuelven un elemento de `lrs` o `None`.
- `stability_bound` devuelve un float.
- `answers()` devuelve un dict con las cuatro claves anteriores. Cada valor es un `float` de Python.

## Restricciones

- Una curva puede contener `inf` o `nan`.
- No cambies los arrays de entrada.
- No redondees las respuestas. Las comprobaciones aceptan una diferencia relativa de `1e-6` respecto de la ejecución de referencia.
- Usa solo NumPy y la biblioteca estándar.

## Ejemplos

```python
is_diverged(np.array([1.0, 2.0, 3.0]))
```

```text
True
```

```python
best_lr([0.1, 0.2, 0.3], np.array([[1.0, 0.5], [1.0, 0.2], [1.0, np.inf]]))
```

```text
0.2
```

```python
stability_bound(np.array([[1.0, 0.0], [0.0, 2.0]]))
```

```text
0.5
```

```python
X, y = make_regression(0)
train(X, y, 0.1, 3)
```

```text
[3.95117454 0.8025197  0.6543398  0.57749216]
```
