## Pista 1

Trabaja con filas completas con numpy. `np.max(logits, axis=1, keepdims=True)` da el máximo de cada fila con forma `(N, 1)`, así que se hace broadcast contra `(N, C)`.

## Pista 2

El softmax no cambia cuando restas el mismo número a cada logit de una fila. Resta el máximo de la fila antes de `np.exp`. El exponente más grande es entonces 0, así que `np.exp` no puede desbordar.

## Pista 3

Para la pérdida, calcula el logaritmo del softmax directamente: el logit desplazado menos el logaritmo de la suma de las exponenciales. Luego toma el valor de la clase correcta en cada fila con `log_probs[np.arange(N), targets]`.

## Pista 4

El gradiente de un ejemplo es `softmax(z) - one_hot(y)`. La pérdida del lote es una media, así que divide el gradiente por `N`.