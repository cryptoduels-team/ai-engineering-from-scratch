## Pista 1

Calcula primero los dos rewards implícitos. El margen de cada par es la recompensa del preferido menos la recompensa del rechazado.

## Pista 2

$-\log \sigma(z) = \log(1 + e^{-z})$. La función de numpy `np.logaddexp(0.0, -z)` calcula este valor sin desbordamiento para cualquier $z$.

## Pista 3

La derivada de $\log(1 + e^{-z})$ con respecto a $z$ es $-\sigma(-z)$. El margen cambia en $\beta$ cuando la log-probabilidad de la política preferida cambia en 1, y en $-\beta$ para la rechazada. Divide entre $N$ porque la pérdida es una media.

## Pista 4

Para una función sigmoide estable, usa $\sigma(x) = \exp(-\log(1 + e^{-x}))$, que es `np.exp(-np.logaddexp(0.0, -x))`.