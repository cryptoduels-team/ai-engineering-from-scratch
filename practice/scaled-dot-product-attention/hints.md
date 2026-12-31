## Pista 1

Escribe primero un softmax sobre el último eje. Usa `axis=-1` y `keepdims=True`, para que funcione con cualquier número de ejes previos.

## Pista 2

`K.T` invierte todos los ejes de un arreglo 3D. Usa `np.swapaxes(K, -1, -2)` para transponer solo los dos últimos ejes. El operador `@` trata entonces los ejes previos como un lote.

## Pista 3

Aplica la máscara a las puntuaciones antes del softmax. Pon menos infinito en cada posición bloqueada con `np.where`. La exponencial de menos infinito es exactamente 0.

## Pista 4

Resta el máximo de cada fila antes de `np.exp`. Cada fila tiene al menos una clave permitida, así que el máximo es finito. `np.triu` con `k=1` da la máscara causal.