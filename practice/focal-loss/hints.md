## Pista 1

Sea $s = x$ cuando $y = 1$ y $s = -x$ cuando $y = 0$. Entonces $p_t = \sigma(s)$ en ambos casos, y una sola fórmula cubre todos los ejemplos.

## Pista 2

$\log \sigma(s) = -\log(1 + e^{-s})$, que es `-np.logaddexp(0.0, -s)`. De la misma manera, $1 - \sigma(s) = \sigma(-s)$. Estas formas se mantienen finitas para logits de 1000.

## Pista 3

Para el gradiente, usa $dp_t / ds = p_t (1 - p_t)$. El factor $(1 - p_t)^\gamma$ también depende de $s$, así que la regla del producto da dos términos: $\frac{d \mathrm{FL}}{ds} = \alpha_t (1 - p_t)^\gamma \left(\gamma \, p_t \log p_t - (1 - p_t)\right)$.

## Pista 4

Multiplica por $ds/dx$, que es $+1$ para $y = 1$ y $-1$ para $y = 0$. Divide entre $N$, porque la pérdida es una media.