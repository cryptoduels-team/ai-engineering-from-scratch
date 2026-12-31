## Pista 1

Recorre las palabras y las posiciones `i` desde 0 hasta `len(symbols) - 2`. El par en la posición `i` es `(symbols[i], symbols[i + 1])`. Suma la frecuencia de la palabra a su conteo.

## Pista 2

Para la regla de desempate, encuentra primero el conteo más alto. Luego recopila todos los pares con ese conteo y toma el más pequeño. Python compara las tuplas elemento por elemento, así que `min` o `sorted` da el par más pequeño.

## Pista 3

Escribe `apply_merge` con un bucle `while` y un índice `i`. En un match, agrega `new_id` y suma 2 a `i`. Si no, agrega el símbolo y suma 1. Un bucle `for` no puede saltarse el segundo símbolo de un match.

## Pista 4

En `train`, construye un dict nuevo en cada paso. Dos palabras pueden convertirse en la misma tupla después de un merge, así que suma sus frecuencias. Revisa el mejor conteo antes del merge, y detente cuando sea menor que 2.