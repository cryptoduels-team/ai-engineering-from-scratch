Dos espirales que se enroscan una alrededor de la otra son una prueba dura para un clasificador pequeño. Ni una línea recta ni una curva simple las separan. En esta tarea entrenas una red con dos capas ocultas tanh por mini-lotes con Adam. Las comprobaciones luego la miden en puntos nuevos que tu código nunca ve.

## Tarea

Escribe dos funciones.

1. `train(X, y, rng)` entrena una red y devuelve el modelo entrenado.
2. `predict(model, X)` devuelve la etiqueta 0 o 1 para cada fila de `X`.

Los datos vienen de `make_spirals(n, rng)` de `support.py`. El brazo $k \in \{0, 1\}$ es la curva $r(t) = 3t / (4\pi)$ en el ángulo $t + k\pi$, para $t$ de 0 a $4\pi$, así que cada brazo da dos vueltas. Cada punto tiene ruido gaussiano de desviación estándar 0.08. La primera mitad de las filas tiene etiqueta 0 y la segunda mitad etiqueta 1.

Usa las capas de la lección: `Linear(2, 24)`, `Tanh`, `Linear(24, 24)`, `Tanh`, `Linear(24, 1)` y una salida sigmoid con la pérdida de entropía cruzada binaria. Entrena con mini-lotes y Adam. Las filas de `X` están ordenadas por etiqueta, así que toma cada mini-lote de un orden barajado de las filas. La etiqueta es 1 cuando la probabilidad de salida es al menos 0.5.

Durante el entrenamiento, llama `report(step, loss)` de `practice_check` una vez por cada paso de actualización. El primer paso es 0. La página dibuja estos valores como una curva de pérdida en vivo, y las comprobaciones los cuentan.

## Entrada y salida

| Nombre | Tipo | Forma | Significado |
|---|---|---|---|
| `X` | array float | `(N, 2)` | los puntos de entrenamiento |
| `y` | array int | `(N,)` | la etiqueta de cada punto, 0 o 1 |
| `rng` | `np.random.Generator` | | la única fuente de números aleatorios |
| `model` | cualquiera | | el valor que devuelve `train` |

- `train` devuelve el modelo. El modelo puede ser cualquier valor de Python, por ejemplo una lista de arrays de pesos.
- `predict` devuelve un array int de forma `(M,)` para una entrada de forma `(M, 2)`.

## Restricciones

- Budget: at most 1500 update steps, so at most 1500 calls to `report`.
- Objetivo: precisión de al menos 0.95 sobre un conjunto reservado de 2000 puntos creado con una semilla que esta página no da.
- Toma cada número aleatorio de `rng`, también el orden de barajado. La misma semilla debe dar el mismo modelo.
- Do not change `X` or `y`.
- `predict` must work for one point, shape `(1, 2)`.
- Usa solo numpy. One full submit has a limit of 25 seconds.

## Ejemplos

```python
X, y = make_spirals(400, np.random.default_rng(0))
model = train(X, y, np.random.default_rng(1))
predict(model, np.array([[0.75, 0.0], [-0.75, 0.0]]))
```

```text
[1 0]
```

En el radio 0.75 el parámetro es $t = \pi$. El brazo 0 está en el ángulo $\pi` y el brazo 1 en $2\pi$, así que el punto $(0.75, 0)$ está en el brazo 1. La referencia usa mini-lotes de 64 y la tasa de aprendizaje de Adam 0.01. Alcanza una precisión de entrenamiento de 1.0 sobre estos 400 puntos. Su primera pérdida informada es 0.7103 y su última es 0.0163, tras 1500 pasos.
