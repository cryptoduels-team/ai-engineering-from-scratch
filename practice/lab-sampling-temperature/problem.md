Un decoder convierte los logits del siguiente token en una distribución y saca una muestra de ella. La temperatura cambia lo plana que es esa distribución. Top-p corta luego la cola. En este laboratorio barres la temperatura sobre logits fijos y mides la entropía, la probabilidad top-1 y el número de tokens que top-p conserva.

`support.py` da el vocabulario de 10 tokens y los logits de la demo de la lección GPT, `LOGITS = [3.2, 1.1, 2.8, 0.4, 0.9, 1.5, -0.2, 2.1, 0.7, 0.1]`. También da la rejilla `TEMPERATURES` de 0.1 a 3.0 en pasos de 0.1, `TARGET_ENTROPY = 2.0` bits y `TOP_P = 0.9`.

## Tarea

Escribe cinco funciones auxiliares y `answers()`.

1. `softmax_t(logits, temperature)` devuelve $p_i = e^{z_i / T} / \sum_j e^{z_j / T}$. No debe hacer overflow con logits grandes o una $T$ pequeña.
2. `entropy_bits(probs)` devuelve $H = -\sum_i p_i \log_2 p_i$ en bits. Una probabilidad cero añade 0.
3. `sweep_temperature(logits, temperatures)` devuelve dos arrays float de la longitud de `temperatures`: la entropía y la probabilidad top-1 $\max_i p_i$ en cada temperatura.
4. `temperature_for_entropy(logits, target, lo=0.05, hi=10.0, iters=60)` encuentra la temperatura donde la entropía iguala `target`, por bisección. Haz `iters` rondas. En cada ronda, sea $m$ el punto medio de `lo` y `hi`. Si la entropía en $m$ está por debajo de `target`, mueve `lo` a $m$. Si no, mueve `hi` a $m$. Tras la última ronda, devuelve el punto medio de `lo` y `hi`.
5. `kept_count(probs, p)` ordena las probabilidades de mayor a menor y devuelve la longitud del prefijo más corto cuya suma acumulada es mayor o igual que `p`. Si ningún prefijo llega a `p` por redondeo, devuelve el número de tokens.

Haz después el experimento en `answers()`.

1. Pon la temperatura en 1.0. Informa la entropía como `entropy_t1`.
2. Pon la temperatura en 0.7. Informa la probabilidad top-1 como `top1_t07`.
3. Barre la temperatura sobre `TEMPERATURES`. Mide la entropía en cada una. Informa la primera temperatura de la rejilla con entropía mayor o igual que `TARGET_ENTROPY` como `first_grid_temperature`.
4. Encuentra el cruce exacto con `temperature_for_entropy(LOGITS, TARGET_ENTROPY)`. Informalo como `crossing_temperature`.
5. Aplica top-p con `TOP_P` a las temperaturas 0.7, 1.0 y 1.5. Informa los conteos conservados como `kept_p09_t07`, `kept_p09_t10` y `kept_p09_t15`.

## Entrada y salida

| Nombre | Tipo | Forma | Significado |
|---|---|---|---|
| `logits` | arreglo de tipo float | `(V,)` | una puntuación por token |
| `temperature` | float | escalar | el divisor $T$ de los logits, $T > 0$ |
| `probs` | arreglo de tipo float | `(V,)` | una distribución que suma 1 |
| `temperatures` | lista de floats | `(k,)` | las temperaturas del barrido |
| `target` | float | escalar | la entropía a alcanzar, en bits |
| `p` | float | escalar | la masa top-p, `0 < p <= 1` |

- `softmax_t` devuelve un arreglo de tipo float de forma `(V,)`.
- `entropy_bits` devuelve un float.
- `sweep_temperature` devuelve una tupla de dos arrays float de forma `(k,)`.
- `temperature_for_entropy` devuelve un float. `kept_count` devuelve un int.
- `answers()` devuelve un dict con las siete claves anteriores. Cada valor es un `float` de Python.

## Restricciones

- `2 <= V <= 1000`. Los logits son finitos y pueden pasar de 700.
- No cambies los arrays de entrada.
- No redondees las respuestas. Las comprobaciones aceptan una diferencia relativa de `1e-6` respecto de la ejecución de referencia.
- Usa solo NumPy y la biblioteca estándar.

## Ejemplos

```python
softmax_t(np.array([1.0, 2.0, 3.0]), 0.5)
```

```text
[0.01587624 0.11731043 0.86681333]
```

```python
entropy_bits(np.array([0.5, 0.25, 0.25]))
```

```text
1.5
```

```python
sweep_temperature(LOGITS, [0.5, 1.0, 2.0])
```

```text
(array([1.50271532, 2.52573217, 3.09650953]), array([0.61269561, 0.38024152, 0.22636197]))
```

```python
kept_count(np.array([0.1, 0.6, 0.3]), 0.8)
```

```text
2
```
