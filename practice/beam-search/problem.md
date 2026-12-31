La decodificación voraz elige el mejor token en cada paso y nunca puede volver atrás. La búsqueda en haz conserva las `beam_width` mejores secuencias parciales en cada paso y elige la mejor terminada al final. Los modelos de traducción y resumen decodifican con búsqueda en haz.

## Tarea

Escribe `beam_search(step_fn, bos_id, eos_id, beam_width, max_len, length_penalty=0.0)`.

Una hipótesis es una tupla de ids de tokens y una puntuación cruda. La búsqueda empieza con una hipótesis viva: la tupla `(bos_id,)` con puntuación 0. La puntuación cruda de una hipótesis es la suma de $\log p(t_i \mid t_{<i})$ sobre sus tokens generados.

Repite como mucho `max_len` veces:

1. Para cada hipótesis viva, llama `step_fn(tokens)` una vez. Devuelve los log-probs del siguiente token, un arreglo de tipo float de longitud $V$.
2. Forma un candidato por cada hipótesis viva y cada id de token de 0 a $V - 1$. La puntuación del candidato es la del padre más el log-prob del token.
3. Ordena todos los candidatos por puntuación cruda, de mayor a menor. Para puntuaciones iguales, la tupla de tokens menor va primero, en orden de tuplas de Python. Conserva los primeros `beam_width` candidatos.
4. Un candidato conservado que acaba en `eos_id` está terminado. Los demás candidatos conservados son las nuevas hipótesis vivas.
5. Para cuando no queda ninguna hipótesis viva.

Tras el bucle, las hipótesis que sigan vivas también forman parte del resultado. Cada hipótesis recibe entonces su puntuación final $s / L^{\alpha}$, donde $s$ es la puntuación cruda, $L$ el número de tokens generados (BOS no cuenta, EOS cuenta) y $\alpha$ es `length_penalty`. Con $\alpha = 0$ la puntuación final es la cruda. La penalización de longitud no cambia el recorte del paso 3.

Devuelve todas las hipótesis terminadas como lista de pares `(tokens, final_score)`. Ordena la lista por puntuación final, de mayor a menor. Para puntuaciones iguales, la tupla de tokens menor va primero. El primer par es la respuesta de la búsqueda.

## Entrada y salida

| Nombre | Tipo | Forma | Significado |
|---|---|---|---|
| `step_fn` | función | tupla de ints a arreglo de tipo float `(V,)` | los log-probs del siguiente token tras un prefijo |
| `bos_id` | int | escalar | el primer token de toda secuencia |
| `eos_id` | int | escalar | el token que termina una secuencia, de 0 a `V - 1` |
| `beam_width` | int | escalar | el número de candidatos que se conservan en cada paso, `>= 1` |
| `max_len` | int | escalar | el máximo número de tokens generados, `>= 1` |
| `length_penalty` | float | escalar | el exponente $\alpha$ de la longitud en la puntuación final |

- Devuelve una lista de pares `(tokens, score)`. `tokens` es una tupla de ints que empieza por `bos_id`. `score` es un float.

## Restricciones

- `2 <= V <= 50` y `max_len <= 20`.
- Nunca llames `step_fn` sobre un prefijo que acaba en `eos_id`.
- `step_fn` puede devolver un array nuevo en cada llamada. No cambies los arrays que devuelve.
- Usa solo Python y numpy.

## Ejemplos

El modelo de juguete tiene $V = 4$, BOS 4 y EOS 0. Da estas probabilidades para el siguiente token:

```python
TABLE = {
    (4,): [0.05, 0.5, 0.4, 0.05],
    (4, 1): [0.25, 0.25, 0.25, 0.25],
    (4, 2): [0.9, 0.04, 0.03, 0.03],
}

def toy(prefix):
    return np.log(np.array(TABLE.get(tuple(prefix), [0.6, 0.2, 0.1, 0.1])))
```

```python
beam_search(toy, 4, 0, 1, 3)
```

```text
[((4, 1, 0), -2.0794415416798357)]
```

```python
beam_search(toy, 4, 0, 2, 3)
```

```text
[((4, 2, 0), -1.0216512475319812), ((4, 1, 0), -2.0794415416798357)]
```

```python
beam_search(toy, 4, 0, 2, 3, length_penalty=1.0)
```

```text
[((4, 2, 0), -0.5108256237659906), ((4, 1, 0), -1.0397207708399179)]
```
