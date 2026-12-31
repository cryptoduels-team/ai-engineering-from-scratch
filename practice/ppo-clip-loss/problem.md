PPO entrena una política varias épocas sobre un lote de muestras. La razón de importancia compara la política nueva con la que recogió las muestras. PPO recorta esa razón, de modo que una actualización no pueda mover la política demasiado. La misma pérdida recortada es el núcleo de muchas pipelines de RLHF.

## Tarea

Escribe tres funciones. Cada una recibe las logaritmo de la probabilidades nuevas, las antiguas y las ventajas de $N$ muestras, y el tamaño de recorte `eps`.

1. `ppo_clip_loss(logp_new, logp_old, advantages, eps=0.2)` devuelve la pérdida a minimizar.
2. `clip_fraction(logp_new, logp_old, advantages, eps=0.2)` devuelve la fracción de muestras recortadas.
3. `ppo_clip_grad(logp_new, logp_old, advantages, eps=0.2)` devuelve el gradiente de la pérdida respecto de `logp_new`.

La razón de la muestra $t$ es $r_t = \exp(\log\pi_{new,t} - \log\pi_{old,t})$. La pérdida es:

$$L = -\frac{1}{N} \sum_t \min\left(r_t A_t,\ \mathrm{clip}(r_t, 1 - \epsilon, 1 + \epsilon) A_t\right)$$

La muestra $t$ está recortada cuando $A_t > 0$ y $r_t > 1 + \epsilon$, o cuando $A_t < 0$ y $r_t < 1 - \epsilon. Ambas comparaciones son estrictas. Una muestra con $A_t = 0$ no está recortada.

El gradiente de una muestra recortada es 0. El de cualquier otra muestra es $-r_t A_t / N$.

## Entrada y salida

| Nombre | Tipo | Forma | Significado |
|---|---|---|---|
| `logp_new` | arreglo de tipo float | `(N,)` | la logaritmo de la probabilidad de cada acción bajo la política nueva |
| `logp_old` | arreglo de tipo float | `(N,)` | la logaritmo de la probabilidad de cada acción bajo la política antigua |
| `advantages` | arreglo de tipo float | `(N,)` | la ventaja de cada muestra, usada tal como viene |
| `eps` | float | | el tamaño del recorte, de 0 a 1 |

- `ppo_clip_loss` devuelve un float.
- `clip_fraction` devuelve un float de 0 a 1.
- `ppo_clip_grad` devuelve un arreglo de tipo float de forma `(N,)`.

## Restricciones

- `1 <= N <= 4096`.
- Las logaritmo de la probabilidades van de -1000 a 0.
- No normalices las ventajas.
- No cambies los arrays de entrada.
- Usa solo NumPy.

## Ejemplos

```python
logp_old = np.log(np.array([0.5, 0.5, 0.5, 0.5]))
logp_new = np.log(np.array([0.7, 0.55, 0.3, 0.45]))
advantages = np.array([1.0, 2.0, -1.0, -0.5])
ppo_clip_loss(logp_new, logp_old, advantages)
clip_fraction(logp_new, logp_old, advantages)
ppo_clip_grad(logp_new, logp_old, advantages)
```

```text
-0.5375000000000001
0.5
[ 0.     -0.55    0.      0.1125]
```

Las razones son `[1.4, 1.1, 0.6, 0.9]`. La muestra 0 tiene $A > 0$ y $r > 1.2$. La muestra 2 tiene $A < 0$ y $r < 0.8$. Estas dos muestras están recortadas.
