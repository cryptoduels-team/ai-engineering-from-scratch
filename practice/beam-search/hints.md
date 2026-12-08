## Hint 1

Mantén dos listas: `alive` y `finished`. Cada elemento es un par de una tupla de tokens y un score sin normalizar. Empieza con `alive = [((bos_id,), 0.0)]`.

## Hint 2

En cada paso, construye primero cada candidato desde cada hipótesis viva. Luego ordena la lista completa una sola vez. No guardes por separado los mejores tokens de cada beam.

## Hint 3

La clave de orden `(-score, tokens)` pone primero el score más alto. Con scores empatados, Python compara las tuplas, así que los token ids menores vienen primero.

## Hint 4

Mueve a `finished` los candidatos conservados que terminan con EOS. Cuando el loop termine, agrega las hipótesis vivas a `finished`. Divide cada score sin normalizar por `(len(tokens) - 1) ** length_penalty` solo al final, y luego ordena de nuevo con la misma clave.