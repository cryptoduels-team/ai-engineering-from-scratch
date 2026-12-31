Un modelo de lenguaje da un logit por cada token del vocabulario. El decoder debe elegir el siguiente token a partir de esos logits. La temperatura, top-k y top-p cambian la distribución antes de la tirada. Todos los modelos de chat del curso usan este paso de muestreo.

## Tarea

Escribe cuatro funciones. Cada argumento `logits` es un arreglo de tipo float 1D de longitud $V$.

1. `top_k_filter(logits, k)` conserva los `k` logits mayores y pone todas las demás entradas a `-np.inf`. Ordena por logit, de mayor a menor. Cuando dos logits son iguales, el índice menor va primero. Si `k >= V`, conserva todas las entradas.
2. `top_p_filter(logits, p)` calcula $\mathrm{softmax}(z)$ y ordena los tokens por probabilidad, de mayor a menor, con la misma regla de desempate. Conserva el prefijo más corto de los tokens ordenados cuya probabilidad acumulada es $\ge p$. El token que hace que la suma llegue a $p$ se conserva. Si ningún prefijo llega a $p$ por redondeo, conserva todos los tokens. Toda otra entrada se vuelve `-np.inf`.
3. `sampling_probs(logits, temperature=1.0, top_k=None, top_p=None)` devuelve la distribución final. Aplica los pasos en este orden:
   1. Divide los logits por `temperature`.
   2. Si `top_k` no es `None`, aplica `top_k_filter`.
   3. Si `top_p` no es `None`, aplica `top_p_filter` al resultado del paso 2.
   4. Toma el softmax. Un token eliminado recibe probabilidad exactamente 0.
4. `sample(logits, rng, temperature=1.0, top_k=None, top_p=None)` saca el índice de un token. Calcula las probabilidades con `sampling_probs`. Llama `u = rng.random()` exactamente una vez. Sea $c$ la suma acumulada de las probabilidades en orden de vocabulario. Devuelve el menor índice $i` que cumple $u < c_i$. Si ningún índice lo cumple por redondeo, devuelve el índice mayor con probabilidad por encima de 0.

El softmax de $z` es $e^{z_i} / \sum_j e^{z_j}$. Las entradas iguales a `-np.inf` reciben probabilidad 0.

## Entrada y salida

| Nombre | Tipo | Forma | Significado |
|---|---|---|---|
| `logits` | arreglo de tipo float | `(V,)` | una puntuación por token |
| `k` | int | escalar | el número de tokens a conservar, `k >= 1` |
| `p` | float | escalar | la masa de probabilidad a conservar, `0 < p <= 1` |
| `temperature` | float | escalar | el divisor de los logits, `temperature > 0` |
| `rng` | `np.random.Generator` | objeto | la fuente del número aleatorio |

- `top_k_filter` y `top_p_filter` devuelven un arreglo de tipo float de forma `(V,)`. Las entradas conservadas tienen sus valores de entrada. Las eliminadas son `-np.inf`.
- `sampling_probs` devuelve un arreglo de tipo float de forma `(V,)` que suma 1.
- `sample` devuelve un `int`.

## Restricciones

- `1 <= V <= 50000`.
- Los logits son números finitos de coma flotante y pueden superar 700.
- No cambies el array de entrada.
- Usa solo NumPy.

## Ejemplos

```python
logits = np.array([2.0, 1.0, 0.5, 0.5, -1.0])
top_k_filter(logits, 3)
```

```text
[ 2.   1.   0.5 -inf -inf]
```

Los índices 2 y 3 tienen el mismo logit. Se conserva el índice menor, el 2.

```python
top_p_filter(logits, 0.8)
```

```text
[ 2.   1.   0.5 -inf -inf]
```

Las probabilidades ordenadas tienen las sumas acumuladas 0.5365, 0.7339 y 0.8536. El tercer token hace que la suma llegue a 0.8, así que se conserva.

```python
sampling_probs(logits, temperature=0.5, top_k=3)
```

```text
[0.84379473 0.1141952  0.04201007 0.         0.        ]
```

```python
sample(logits, np.random.default_rng(0), top_k=3)
```

```text
1
```
