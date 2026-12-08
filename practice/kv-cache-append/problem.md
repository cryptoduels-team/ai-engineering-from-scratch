Un decoder hace un token cada vez. Sin cache, cada token nuevo calcula las keys y values de todo el prefijo otra vez. Una KV cache guarda la key y el value de cada paso una sola vez. Así, cada token nuevo solo necesita una query contra las keys y values almacenadas.

## Tarea

Escribe una clase `KVCache` y una función `decode_step`.

`KVCache(max_len, d_k, d_v)` crea una cache vacía con sitio para `max_len` pasos. Tiene estos métodos:

1. `append(k, v)` añade uno o más pasos después de los que ya están en la cache. Un `k` 1D de forma `(d_k,)` es un paso. Un `k` 2D de forma `(n, d_k)` son `n` pasos. La misma regla aplica a `v`.
2. `keys()` devuelve las keys almacenadas, en el orden de los appends, con forma `(len, d_k)`.
3. `values()` devuelve los values almacenados con forma `(len, d_v)`.
4. `len(cache)` devuelve el número de pasos almacenados.

`append` lanza `ValueError` en dos casos:

- los pasos nuevos no caben, es decir, `len(cache) + n > max_len`;
- `k` y `v` tienen distinto número de pasos.

Cuando `append` lanza el error, la cache no cambia.

`decode_step(q, cache)` calcula la atención de una query sobre la cache. Sea $K$ = `cache.keys()` y $V$ = `cache.values()`. Las puntuaciones son $s = K q / \sqrt{d_k}$. Los pesos son el softmax de $s$. La salida es los pesos por $V$.

## Entrada y salida

| Nombre | Tipo | Forma | Significado |
|---|---|---|---|
| `max_len` | int | | el número de pasos que la cache puede guardar |
| `d_k`, `d_v` | int | | el tamaño de una key y de un value |
| `k` | array float | `(d_k,)` o `(n, d_k)` | las keys de uno o `n` pasos nuevos |
| `v` | array float | `(d_v,)` o `(n, d_v)` | los values de los mismos pasos |
| `q` | array float | `(d_k,)` | la query del paso actual |
| `cache` | `KVCache` | | una cache con al menos un paso |

- `append` devuelve `None`.
- `decode_step` devuelve una tupla `(output, weights)`.
- `output` es un array float de forma `(d_v,)`.
- `weights` es un array float de forma `(len(cache),)`.

## Restricciones

- `1 <= max_len <= 256` y `1 <= d_k, d_v <= 64`.
- Las puntuaciones pueden superar 1000. La salida debe permanecer finita.
- La cache guarda una copia de los datos. Un cambio posterior del `k` o `v` del llamador no cambia la cache.
- No cambies los arrays de entrada.
- Usa solo numpy.

## Ejemplos

```python
cache = KVCache(4, 2, 2)
cache.append(np.array([1.0, 0.0]), np.array([1.0, 2.0]))
cache.append(np.array([[0.0, 1.0], [1.0, 1.0]]), np.array([[3.0, 4.0], [5.0, 6.0]]))
len(cache)
cache.keys()
cache.values()
```

```text
3
[[1. 0.]
 [0. 1.]
 [1. 1.]]
[[1. 2.]
 [3. 4.]
 [5. 6.]]
```

```python
output, weights = decode_step(np.array([1.0, 0.0]), cache)
```

```text
output
[3. 4.]
weights
[0.40111209 0.19777581 0.40111209]
```

```python
cache.append(np.zeros((2, 2)), np.zeros((2, 2)))
```

```text
ValueError: la cache está llena
```

Después del error, `len(cache)` sigue siendo `3`.
