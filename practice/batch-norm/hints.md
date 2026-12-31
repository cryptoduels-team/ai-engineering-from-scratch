## Pista 1

Todas las estadísticas son a lo largo del eje del lote. Usa `axis=0`. La media y la varianza tienen entonces forma `(D,)` y se hacen broadcast contra `(N, D)`.

## Pista 2

Guarda en la caché $\hat{x}$, $1 / \sqrt{\sigma^2 + \epsilon}$ y `gamma`. La retropropagación necesita los tres.

## Pista 3

`dbeta` es la suma de `grad_output` a lo largo del eje del lote. `dgamma` es la suma de `grad_output * x_hat` a lo largo del eje del lote. El gradiente con respecto a $\hat{x}$ es `grad_output * gamma`.

## Pista 4

Cada $x_{ij}$ cambia directamente $\hat{x}_{ij}$ y también cambia $\mu_j$ y $\sigma^2_j$. Con $g = \partial L / \partial \hat{x}$ y $s = 1 / \sqrt{\sigma^2 + \epsilon}$, el resultado completo es $dx = \frac{s}{N} \left( N g - \sum_i g - \hat{x} \sum_i g \hat{x} \right)$, donde cada suma es a lo largo del eje del lote.