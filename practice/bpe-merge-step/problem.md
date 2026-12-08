Byte-Pair Encoding construye el vocabulario de un tokenizador a partir de un corpus. Cuenta con qué frecuencia aparece cada par de símbolos adyacentes. Fusiona el par más frecuente en un símbolo nuevo. Luego repite. La lista de fusiones que este bucle produce es el tokenizador con el que un modelo de lenguaje lee su texto.

## Tarea

El corpus es un dict. Cada clave es una palabra como tupla de ids de símbolos enteros. Cada valor es el número de veces que aparece la palabra.

Escribe cuatro funciones.

1. `count_pairs(units)` devuelve un dict que lleva de cada par adyacente `(a, b)` a su contador. Un par en una palabra añade la frecuencia de la palabra. Los pares no cruzan de una palabra a la siguiente.
2. `best_pair(pairs)` devuelve el par con el contador más alto. Cuando dos o más pares tienen el contador más alto, devuelve el par menor en orden de tuplas. Por ejemplo, `(2, 9)` es menor que `(5, 1)`. Cuando `pairs` está vacío, devuelve `None`.
3. `apply_merge(symbols, pair, new_id)` devuelve una tupla en la que cada aparición de `pair` se reemplaza por `new_id`. Recorre de izquierda a derecha. Tras una coincidencia, continúa después del segundo símbolo de la coincidencia, así que dos coincidencias nunca comparten un símbolo.
4. `train(units, num_merges, first_id=256)` ejecuta hasta `num_merges` pasos de fusión. Cada paso cuenta los pares, elige el mejor par y lo fusiona en cada palabra. La fusión número $i$, contando desde 0, recibe el id `first_id + i`. Para antes de tiempo cuando no hay pares o cuando el mejor par tiene un contador menor que 2.

`train` devuelve una tupla `(merges, units)`. `merges` es una lista de tuplas `(pair, new_id)` en orden de entrenamiento. `units` es el corpus fusionado como dict nuevo.

## Entrada y salida

| Nombre | Tipo | Forma | Significado |
|---|---|---|---|
| `units` | dict de tupla de int a int | cualquier número de palabras | cada palabra como tupla de ids de símbolos, mapeada a su frecuencia |
| `pairs` | dict de tupla a int | cualquier tamaño | contadores de pares, como los devuelve `count_pairs` |
| `symbols` | tupla de int | longitud 0 o más | una palabra |
| `pair` | tupla de dos int | `(a, b)` | el par a fusionar |
| `new_id` | int | escalar | el id del símbolo fusionado |
| `num_merges` | int | escalar | el máximo número de fusiones, 0 o más |
| `first_id` | int | escalar | el id de la primera fusión |

- `count_pairs` devuelve un dict de tuplas de par a int.
- `best_pair` devuelve una tupla de dos int, o `None`.
- `apply_merge` devuelve una tupla de int.
- `train` devuelve una tupla `(lista de (par, int), dict)`.

## Restricciones

- Hasta 100 palabras, cada una de longitud 0 a 20. Las frecuencias son 1 o más.
- `new_id` y los ids desde `first_id` no aparecen en el corpus antes de la fusión.
- No cambies el dict de entrada ni las tuplas de entrada.
- Usa Python y la biblioteca estándar. numpy está disponible.

## Ejemplos

```python
units = {(1, 2, 3): 5, (1, 2): 3, (2, 3, 2, 3): 2}
count_pairs(units)
```

```text
{(1, 2): 8, (2, 3): 9, (3, 2): 2}
```

```python
apply_merge((7, 7, 7), (7, 7), 300)
```

```text
(300, 7)
```

```python
words = {tuple(b"low"): 5, tuple(b"lower"): 2, tuple(b"newest"): 6, tuple(b"widest"): 3}
train(words, 4)
```

```text
([((101, 115), 256), ((256, 116), 257), ((108, 111), 258), ((258, 119), 259)],
 {(259,): 5, (259, 101, 114): 2, (110, 101, 119, 257): 6, (119, 105, 100, 257): 3})
```

En el primer paso, `(101, 115)` y `(115, 116)` tienen ambos contador 9. El par menor `(101, 115)` gana el desempate.
