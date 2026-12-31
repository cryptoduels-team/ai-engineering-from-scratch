## Pista 1

Escribe primero `acceptance_rate` y `residual_distribution`. Cada una es una sola expresión de numpy y una suma.

## Pista 2

En el paso, lee las dos probabilidades del token del borrador: `target_probs[i][token]` y `draft_probs[i][token]`. La razón $p / q$ puede ser mayor que 1. Entonces el token se acepta siempre.

## Pista 3

Después de un rechazo, muestrea de la residual, no de $p$. El borrador ya propuso los tokens donde $q > p$ demasiado a menudo. La residual solo añade probabilidad donde $p > q$.

## Pista 4

Cuando el bucle termina sin un rechazo, el modelo objetivo tiene una fila más de probabilidades, en el índice `gamma`. Muestrea el token de bono de esa fila. El número de tokens por paso va entonces de 1 a `gamma + 1`.