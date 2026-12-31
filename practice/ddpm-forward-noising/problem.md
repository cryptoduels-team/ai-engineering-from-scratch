Un modelo de difusión aprende a quitar ruido. Para entrenarlo, añades una cantidad conocida de ruido gaussiano a datos limpios. DDPM fija ese proceso hacia adelante con un plan de pasos de ruido pequeños. Puedes saltar a cualquier paso en forma cerrada, y puedes calcular el posterior exacto de un paso inverso cuando conoces los datos limpios.

## Tarea

Escribe tres funciones. Los pasos de tiempo empiezan en 0: $t = 0, 1, \ldots, T - 1$.

1. `make_schedule(T, beta_start=1e-4, beta_end=0.02)` devuelve `(betas, alphas, alpha_bars)`.
2. `q_sample(x0, t, alpha_bars, noise)` devuelve una muestra de $x_t$ dado $x_0$.
3. `posterior_mean_variance(x0, x_t, t, betas, alpha_bars)` devuelve la media y la varianza de $q(x_{t-1} \mid x_t, x_0)$.

**Plan.** Los betas son lineales: $\beta_t = \beta_{start} + (\beta_{end} - \beta_{start}) \cdot t / (T - 1)$. Con lo cual $\beta_0 = \beta_{start}$ y $\beta_{T-1} = \beta_{end}$. Después $\alpha_t = 1 - \beta_t$ y $\bar{\alpha}_t = \prod_{s=0}^{t} \alpha_s$.

**Muestra en forma cerrada.** Con el ruido $\epsilon$ dado:

$$x_t = \sqrt{\bar{\alpha}_t}\, x_0 + \sqrt{1 - \bar{\alpha}_t}\, \epsilon$$

**Posterior.** Define $\bar{\alpha}_{t-1} = 1$ cuando $t = 0$. Entonces

$$\tilde{\mu}_t = \frac{\sqrt{\bar{\alpha}_{t-1}}\, \beta_t}{1 - \bar{\alpha}_t}\, x_0 + \frac{\sqrt{\alpha_t}\, (1 - \bar{\alpha}_{t-1})}{1 - \bar{\alpha}_t}\, x_t, \qquad \tilde{\beta}_t = \frac{1 - \bar{\alpha}_{t-1}}{1 - \bar{\alpha}_t}\, \beta_t$$

**Pasos de tiempo.** `t` es un int o un arreglo de tipo int de forma `(B,)`. Cuando `t` es un array, el elemento `b` del lote es `x0[b]` y usa el paso `t[b]`. Los coeficientes se difunden entonces sobre todos los ejes posteriores al primero.

## Entrada y salida

| Nombre | Tipo | Forma | Significado |
|---|---|---|---|
| `T` | int | | el número de pasos |
| `beta_start`, `beta_end` | float | | el primer y el último beta |
| `x0` | arreglo de tipo float | `(B, ...)` o cualquier forma cuando `t` es un int | los datos limpios |
| `x_t` | arreglo de tipo float | igual que `x0` | los datos con ruido en el paso `t` |
| `noise` | arreglo de tipo float | igual que `x0` | el ruido gaussiano $\epsilon$ |
| `t` | int o arreglo de tipo int | escalar o `(B,)` | el paso de tiempo de cada elemento |
| `betas`, `alpha_bars` | arreglo de tipo float | `(T,)` | el plan de `make_schedule` |

- `make_schedule` devuelve tres arrays float de forma `(T,)`.
- `q_sample` devuelve un arreglo de tipo float con la forma de `x0`.
- `posterior_mean_variance` devuelve una tupla `(mean, variance)`. `mean` tiene la forma de `x0`. `variance` es un float cuando `t` es un int. Cuando `t` es un array, `variance` tiene forma `(B, 1, ...)` y se difunde contra `x0`.

## Restricciones

- `2 <= T <= 1000` y `0 < beta_start < beta_end < 1`.
- `0 <= t <= T - 1`.
- No cambies los arrays de entrada.
- Usa solo NumPy.

## Ejemplos

```python
betas, alphas, alpha_bars = make_schedule(5, 0.1, 0.5)
```

```text
betas      [0.1 0.2 0.3 0.4 0.5]
alphas     [0.9 0.8 0.7 0.6 0.5]
alpha_bars [0.9    0.72   0.504  0.3024 0.1512]
```

```python
x0 = np.array([1.0, -2.0])
noise = np.array([0.5, 0.5])
x_t = q_sample(x0, 2, alpha_bars, noise)
mean, variance = posterior_mean_variance(x0, x_t, 2, betas, alpha_bars)
```

```text
x_t      [ 1.06206591 -1.06772281]
mean     [ 1.01484497 -1.53073944]
variance 0.1693548387096774
```
