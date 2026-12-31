## Pista 1

Divide los logits por la temperatura primero. Luego resta el máximo de los logits escalados antes de `np.exp`. Una temperatura pequeña hace grandes los logits escalados.

## Pista 2

En `entropy_bits`, conserva solo las entradas mayores que 0 con `probs[probs > 0]`. Luego `np.log2` nunca ve un 0.

## Pista 3

La entropía sube con la temperatura. Así que cuando la entropía en `mid` es demasiado baja, la respuesta está por encima de `mid`, y `lo` sube.

## Pista 4

Para `kept_count`, usa `np.sort(probs)[::-1]` y `np.cumsum`. El primer índice donde la suma acumulada alcanza `p` da el conteo, más 1.