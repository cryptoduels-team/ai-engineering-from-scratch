Un árbol de decisión crece dividiendo un nodo en dos hijos. En cada nodo prueba cada atributo y cada umbral. Conserva la división que da los hijos más puros. La impureza de Gini mide cuán mezcladas están las etiquetas en un nodo. Esta búsqueda es el núcleo de todo árbol, bosque aleatorio y gradient boosted tree.

## Tarea

Escribe cuatro funciones.

1. `gini_impurity(labels)` devuelve $G = 1 - \sum_c p_c^2$, donde $p_c$ es la fracción de etiquetas de la clase $c$. Un conjunto vacío tiene $G = 0.0$.
2. `split_impurity(x, y, threshold)` devuelve la impureza ponderada de la división de un atributo. El hijo izquierdo tiene los ejemplos con $x \le$ `threshold`. El hijo derecho tiene los ejemplos con $x >$ `threshold`. El valor es $\frac{n_L}{n} G(y_L) + \frac{n_R}{n} G(y_R)$.
3. `best_threshold(x, y)` devuelve `(threshold, impurity)` para el mejor umbral de un atributo.
4. `best_split(X, y)` devuelve `(feature, threshold, impurity)` para la mejor división sobre todos los atributos.

Usa estas reglas.

- Candidatos: ordena los valores únicos del atributo. Cada umbral candidato es el punto medio de dos vecinos, $(v_i + v_{i+1}) / 2$.
- La mejor división tiene la impureza ponderada más baja.
- Regla de desempate: prueba los umbrales de menor a mayor y los atributos desde el índice 0 hacia arriba. Un candidato reemplaza al mejor actual solo cuando su impureza es menor por más de `1e-12`. Así, en un empate, ganan el umbral menor y el índice de atributo menor.
- Un atributo con un solo valor único no tiene candidatos. `best_threshold` devuelve `None` para él, y `best_split` lo salta.
- Cuando ningún atributo tiene candidatos, `best_split` devuelve `None`.

## Entrada y salida

| Nombre | Tipo | Forma | Significado |
|---|---|---|---|
| `labels`, `y` | arreglo de tipo int | `(n,)` | la clase de cada ejemplo, enteros cualesquiera |
| `x` | arreglo de tipo float | `(n,)` | los valores de un atributo |
| `threshold` | float | escalar | el punto de división |
| `X` | arreglo de tipo float | `(n, d)` | un ejemplo en cada fila, un atributo en cada columna |

- `gini_impurity` y `split_impurity` devuelven un `float` de Python.
- `best_threshold` devuelve una tupla de dos floats, o `None`.
- `best_split` devuelve una tupla de un `int` y dos floats, o `None`.

## Restricciones

- `1 <= n <= 200` y `1 <= d <= 20`.
- Los atributos pueden tener valores repetidos.
- No cambies los arrays de entrada.
- Usa solo NumPy.

## Ejemplos

```python
gini_impurity(np.array([0, 0, 1, 1, 1, 2]))
```

```text
0.6111111111111112
```

```python
x = np.array([1.0, 2.0, 3.0, 4.0, 5.0, 6.0])
y = np.array([0, 0, 1, 0, 1, 1])
split_impurity(x, y, 2.5)
best_threshold(x, y)
```

```text
0.25
(2.5, 0.25)
```

Los umbrales 2.5 y 4.5 dan ambos 0.25. La regla de desempate conserva 2.5.

```python
X = np.array([[1.0, 1.0], [2.0, 2.0], [3.0, 9.0], [4.0, 3.0], [5.0, 8.0], [6.0, 7.0]])
best_split(X, y)
```

```text
(1, 5.0, 0.0)
```
