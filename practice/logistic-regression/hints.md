## Pista 1

Trabaja con arrays completos. `X @ w + b` da el vector con todos los `n` logits. `sigmoid` de ese vector da todas las probabilidades.

## Pista 2

Para una función sigmoide numéricamente estable, calcula `e = np.exp(-np.abs(z))`. El valor de `e` nunca es mayor que 1. Para `z >= 0`, la función sigmoide es `1 / (1 + e)`. Para `z < 0`, es `e / (1 + e)`. Usa `np.where` para elegir la fórmula.

## Pista 3

`np.logaddexp(0.0, z)` calcula $\log(1 + e^z)$ sin desbordamiento. La pérdida de un ejemplo es ese valor menos `y * z`.

## Pista 4

El gradiente de la pérdida media respecto a los logits es `(p - y) / n`. La regla de la cadena a través de `z = X @ w + b` da `X.T @ (p - y) / n` para `w` y la media de `p - y` para `b`.