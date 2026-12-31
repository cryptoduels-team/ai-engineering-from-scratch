## Pista 1

Mantén dos listas: `alive` y `finished`. Cada elemento es un par de una tupla de tokens y una puntuación sin normalizar. Empieza con `alive = [((bos_id,), 0.0)]`.

## Pista 2

En cada paso, genera todos los candidatos de cada hipótesis activa. Luego ordena la lista completa una sola vez. No guardes por separado los mejores tokens de cada hipótesis del haz.

## Pista 3

La clave de orden `(-score, tokens)` da prioridad a la puntuación más alta. En caso de empate, Python compara las tuplas de identificadores de tokens en orden lexicográfico.

## Pista 4

Mueve a `finished` los candidatos conservados que terminan con EOS. Cuando el bucle termine, agrega las hipótesis vivas a `finished`. Divide cada puntuación sin normalizar por `(len(tokens) - 1) ** length_penalty` solo al final, y luego ordena de nuevo con la misma clave.