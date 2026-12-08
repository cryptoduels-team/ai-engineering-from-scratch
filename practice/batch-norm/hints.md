## Hint 1

Todas las estadísticas son sobre el eje del batch. Usa `axis=0`. La media y la varianza tienen entonces forma `(D,)` y se hacen broadcast contra `(N, D)`.

## Hint 2

Guarda en el cache $\hat{x}$, $1 / \sqrt{\sigma^2 + \epsilon}$ y `gamma`. El backward necesita los tres.

## Hint 3

`dbeta` es la suma de `grad_output` sobre el eje del batch. `dgamma` es la suma de `grad_output * x_hat` sobre el eje del batch. El gradiente con respecto a $\hat{x}$ es `grad_output * gamma`.

## Hint 4

Cada $x_{ij}$ cambia directamente $\hat{x}_{ij}$ y también cambia $\mu_j$ y $\sigma^2_j$. Con $g = \partial L / \partial \hat{x}$ y $s = 1 / \sqrt{\sigma^2 + \epsilon}$, el resultado completo es $dx = \frac{s}{N} \left( N g - \sum_i g - \hat{x} \sum_i g \hat{x} \right)$, donde cada suma es sobre el eje del batch.