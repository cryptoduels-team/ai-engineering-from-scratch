Una red con una capa oculta de unidades tanh puede doblar una línea recta en una curva suave. En esta tarea entrenas una red tanh 1-16-1 para ajustar $\sin(x)$ a partir de muestras ruidosas. Las comprobaciones luego comparan la red entrenada con la curva verdadera en puntos nuevos que tu código nunca ve.

## Tarea

Escribe dos funciones.

1. `train(x, y, rng)` entrena una red y devuelve el modelo entrenado.
2. `predict(model, x)` devuelve la salida de la red para cada valor de `x`.

Los datos vienen de `make_sine(n, rng)` de `support.py`. Cada $x$ es uniforme de $-\pi$ a $\pi$, y $y = \sin(x) + \varepsilon$ con ruido gaussiano de desviación estándar 0.1.

Usa 1 entrada, 16 unidades ocultas tanh y 1 salida lineal: $\hat y = \tanh(x W_1 + b_1) W_2 + b_2$. Entrénala con el error cuadrático medio $\frac{1}{N} \sum_i (\hat y_i - y_i)^2$ y descenso de gradiente por lote completo. Adam llega al objetivo con el menor ajuste.

Durante el entrenamiento, llama `report(step, loss)` de `practice_check` una vez por cada paso de actualización. El primer paso es 0. La página dibuja estos valores como una curva de pérdida en vivo, y las comprobaciones los cuentan.

## Entrada y salida

| Nombre | Tipo | Forma | Significado |
|---|---|---|---|
| `x` | array float | `(N,)` | las entradas de entrenamiento, de $-\pi$ a $\pi$ |
| `y` | array float | `(N,)` | los objetivos ruidosos |
| `rng` | `np.random.Generator` | | la única fuente de números aleatorios |
| `model` | cualquiera | | el valor que devuelve `train` |

- `train` devuelve el modelo. El modelo puede ser cualquier valor de Python, por ejemplo una lista de arrays de pesos.
- `predict` devuelve un array float de forma `(M,)` para una entrada de forma `(M,)`.

## Restricciones

- Presupuesto: como mucho 1500 pasos de actualización, o sea como mucho 1500 llamadas a `report`.
- Objetivo: un error cuadrático medio de como mucho 0.01 contra la curva verdadera $\sin(x)$, en 2000 valores nuevos de $x$ de $-\pi$ a $\pi$. Esta página no da su semilla.
- Toma cada número aleatorio de `rng`. La misma semilla debe dar el mismo modelo.
- No cambies `x` ni `y`, y no cambies su forma.
- `predict` debe funcionar para un valor, forma `(1,)`.
- Usa solo numpy. Un Envío completo tiene un límite de 20 segundos.

## Examples

```python
x, y = make_sine(200, np.random.default_rng(0))
model = train(x, y, np.random.default_rng(1))
predict(model, np.array([0.0, np.pi / 2, -np.pi / 2]))
```

```text
[-0.0165  1.0418 -1.0157]
```

La salida está redondeada a 4 decimales. Los valores verdaderos son 0, 1 y menos 1. La referencia usa Adam con la tasa de aprendizaje 0.01. Su primera pérdida informada es 4.2061 y su última es 0.0101, tras 1500 pasos. Solo el ruido da un error cuadrático medio de 0.0106 sobre estos 200 puntos, así que una pérdida de entrenamiento muy por debajo de 0.01 significa que la red está ajustando el ruido.
