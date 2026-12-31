## Pista 1

Empieza cada actualización con una copia de la tabla, por ejemplo con `np.array(Q, dtype=float)`. Luego modifica la copia y devuélvela.

## Pista 2

Calcula el objetivo antes de cambiar `Q[s, a]`. Cuando `s_next` sea igual a `s`, el objetivo debe leer la fila vieja.

## Pista 3

En un paso terminal, el estado siguiente no tiene recompensa futura. Usa 0 en lugar del valor siguiente, para que el objetivo sea `r`.

## Pista 4

`np.argmax` devuelve el primer índice del valor máximo, así que da el índice más bajo en un empate. Llama primero a `rng.random()`, y llama a `rng.integers` solo en la rama aleatoria.