XOR es el problema clásico que una neurona no puede resolver. Una red con una capa oculta puede resolverlo, pero solo tras entrenar. En esta tarea entrenas una red sigmoid pequeña sobre puntos XOR ruidosos con descenso de gradiente por lote completo. Las comprobaciones luego la miden en puntos nuevos que tu código nunca ve.

## Tarea

Escribe dos funciones.

1. `train(X, y, rng)` entrena una red y devuelve el modelo entrenado.
2. `predict(model, X)` devuelve la etiqueta 0 o 1 para cada fila de `X`.

Los datos vienen de `make_xor(n, rng)` de `support.py`. Cada punto es una esquina del cuadrado unitario, $(0, 0)$, $(0, 1)$, $(1, 0)$ o $(1, 1)$, más ruido gaussiano de desviación estándar 0.15. La etiqueta es el XOR de los dos bits de la esquina.

Usa la red de la lección: 2 entradas, una capa oculta de 4 unidades sigmoid y 1 salida sigmoid con la pérdida de entropía cruzada binaria. La salida es $p = \sigma(\sigma(X W_1 + b_1) W_2 + b_2)$. Entrénala con retropropagación y descenso de gradiente sobre el lote completo. El error cuadrático medio $\frac{1}{N} \sum_i (p_i - y_i)^2$ es una buena pérdida. La entropía cruzada binaria también funciona. La etiqueta es 1 cuando $p \ge 0.5$.

Durante el entrenamiento, llama `report(step, loss)` de `practice_check` una vez por cada paso de actualización. El primer paso es 0. La página dibuja estos valores como una curva de pérdida en vivo, y las comprobaciones los cuentan.

## Entrada y salida

| Nombre | Tipo | Forma | Significado |
|---|---|---|---|
| `X` | arreglo de tipo float | `(N, 2)` | los puntos de entrenamiento |
| `y` | arreglo de tipo int | `(N,)` | la etiqueta de cada punto, 0 o 1 |
| `rng` | `np.random.Generator` | | la única fuente de números aleatorios |
| `model` | cualquiera | | el valor que devuelve `train` |

- `train` devuelve el modelo. El modelo puede ser cualquier valor de Python, por ejemplo una lista de arrays de pesos.ht arrays.
- `predict` devuelve un arreglo de tipo int de forma `(M,)` para una entrada de forma `(M, 2)`.

## Restricciones

- Presupuesto: como mucho 2000 pasos de actualización, o sea como mucho 2000 llamadas a `report`.
- Objetivo: precisión de al menos 0.95 sobre un conjunto reservado de 2000 puntos con una semilla que esta página no da.
- Toma cada número aleatorio de `rng`. La misma semilla debe dar el mismo modelo.
- No modifiques `X` ni `y`.
- `predict` debe funcionar con un único punto de forma `(1, 2)`.
- Usa solo NumPy. Un Envío completo tiene un límite de 20 segundos.

## Ejemplos

```python
X, y = make_xor(200, np.random.default_rng(0))
model = train(X, y, np.random.default_rng(1))
predict(model, np.array([[0.0, 0.0], [0.0, 1.0], [1.0, 0.0], [1.0, 1.0]]))
```

```text
[0 1 1 0]
```

La referencia alcanza una precisión de entrenamiento de 0.99 sobre estos 200 puntos. Su primera pérdida informada es 0.2479 y su última es 0.0103, tras 2000 pasos.
