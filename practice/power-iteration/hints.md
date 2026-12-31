## Pista 1

Usa `np.argmax(np.abs(v))` para encontrar el índice de la regla del signo. `np.argmax` devuelve el primer índice en caso de empate.

## Pista 2

Normaliza `v0` antes del bucle. Sin eso, el producto punto en la primera prueba de parada no es un coseno y el bucle puede parar demasiado pronto.

## Pista 3

Cuenta las iteraciones dentro del bucle. Aumenta el contador al inicio de cada pasada, para que una parada en la primera pasada dé `iters = 1`.

## Pista 4

Usa `np.abs(np.dot(v_new, v))` en la prueba de parada. Para el valor propio, usa `v @ M @ v` y no la norma de `M v`. La norma nunca es negativa, así que pierde el signo de un valor propio negativo.