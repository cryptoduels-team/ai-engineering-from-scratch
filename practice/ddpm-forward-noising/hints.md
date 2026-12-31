## Pista 1

`np.arange(T) / (T - 1)` va de 0 a 1 en pasos iguales. Escálalo y muévelo para obtener los betas. `np.cumprod` da el producto acumulado de $\bar{\alpha}$.

## Pista 2

Para un `t` entero, `alpha_bars[t]` es un escalar y se hace broadcast sobre cualquier forma. Para un array `t`, `alpha_bars[t]` tiene forma `(B,)`. Reordénelo a `(B, 1, ...)` con un 1 por cada eje de `x0` después del primero.

## Pista 3

La posterior necesita $\bar{\alpha}_{t-1}$. Construye un array con los valores anteriores con un 1 adelante: `[1, alpha_bars[0], ..., alpha_bars[T-2]]`. Luego indéxalo con `t` igual que a los otros arrays.

## Pista 4

En $t = 0$ el valor anterior es 1, así que el coeficiente de $x_t$ es 0 y el coeficiente de $x_0$ es $\beta_0 / (1 - \bar{\alpha}_0) = 1$. Python lee `alpha_bars[-1]` como el último paso, así que un índice simple de `t - 1` da una respuesta incorrecta en $t = 0$.