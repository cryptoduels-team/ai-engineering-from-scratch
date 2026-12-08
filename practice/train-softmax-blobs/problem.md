La regresión softmax es la regresión logística para más de dos clases. Da a cada clase una puntuación lineal y convierte las puntuaciones en probabilidades con softmax. En esta tarea la entrenas con descenso de gradiente sobre cuatro blobs gaussianos. Las comprobaciones luego miden su precisión y su log-loss en puntos nuevos que tu código nunca ve.

## Tarea

Escribe dos funciones.

1. `train(X, y, rng)` entrena el modelo y lo devuelve.
2. `predict_proba(model, X)` devuelve la probabilidad de cada clase para cada fila de `X`.

Los datos vienen de `make_blobs(n, rng)` de `support.py`. Cada punto pertenece a una de 4 clases. Un punto de clase $k` es `CENTERS[k]` más ruido gaussiano de desviación estándar 0.9. El argumento `weights` fija las frecuencias de clase. Por defecto son frecuencias iguales.

El modelo tiene una matriz de pesos $W$ de forma $(2, 4)$ y un vector de sesgo $b$ de forma $(4,)`. Las probabilidades son $P = \mathrm{softmax}(Z W + b)$, donde $Z` contiene los atributos de entrada. Entrénala con descenso de gradiente sobre la entropía cruzada media $-\frac{1}{N} \sum_i \log P_{i, y_i}$. Los atributos tienen una media de unos 4 y 3. Escálalos a media 0 y desviación estándar 1 con las estadísticas del conjunto de entrenamiento, y guarda esas estadísticas en el modelo.

Durante el entrenamiento, llama `report(step, loss)` de `practice_check` una vez por cada paso de actualización. El primer paso es 0. La página dibuja estos valores como una curva de pérdida en vivo, y las comprobaciones los cuentan.

## Entrada y salida

| Nombre | Tipo | Forma | Significado |
|---|---|---|---|
| `X` | array float | `(N, 2)` | los puntos de entrenamiento |
| `y` | array int | `(N,)` | la clase de cada punto, de 0 a 3 |
| `rng` | `np.random.Generator` | | la única fuente de números aleatorios, si necesitas alguno |
| `model` | cualquiera | | el valor que devuelve `train` |

- `train` devuelve el modelo. El modelo puede ser cualquier valor de Python, por ejemplo un dict de arrays.
- `predict_proba` devuelve un array float de forma `(M, 4)` para una entrada de forma `(M, 2)`. Cada fila suma 1.

## Restricciones

- Presupuesto: como mucho 500 pasos de actualización, o sea como mucho 500 llamadas a `report`.
- Objetivos sobre un conjunto reservado de 4000 puntos creado con una semilla que esta página no da: precisión de al menos 0.95 y log-loss de como mucho 0.11. Las comprobaciones usan la clase con la mayor probabilidad como predicción.
- Los objetivos también aplican cuando una clase tiene el 85 por ciento de los puntos.
- `predict_proba` debe dar probabilidades finitas para puntos lejos de los datos, por ejemplo `(1000, 1000)`.
- La misma semilla debe dar el mismo modelo. No cambies `X` ni `y`.
- Usa solo numpy. Un Envío completo tiene un límite de 15 segundos.

## Examples

```python
X, y = make_blobs(400, np.random.default_rng(0))
model = train(X, y, np.random.default_rng(1))
predict_proba(model, np.array([[1.0, 1.0], [4.0, 3.0]]))
```

```text
[[0.9994 0.0001 0.0005 0.    ]
 [0.0293 0.3585 0.5689 0.0432]]
```

La salida está redondeada a 4 decimales. El primer punto es el centro de la clase 0. El segundo está entre los blobs, así que ninguna clase es segura. La referencia empieza con pesos en cero, así que su primera pérdida informada es $\log 4 = 1.3863$. Tras 500 pasos, su log-loss de entrenamiento es 0.0609 y su precisión de entrenamiento es 0.9875.
