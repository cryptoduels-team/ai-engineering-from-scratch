La optimización directa de preferencias (DPO) entrena un modelo de lenguaje con pares de respuestas. Una persona prefirió una respuesta de cada par y rechazó la otra. DPO no necesita un modelo de recompensa separado. La razón de logaritmo de la probabilidades entre la política y un modelo de referencia congelado actúa como recompensa.

## Tarea

Escribe tres funciones. Cada entrada guarda una logaritmo de la probabilidad de secuencia por par en un lote de $N$ pares.

1. `implicit_reward(policy_logprob, ref_logprob, beta)` devuelve la recompensa implícita $r = \beta \, (\log \pi(y \mid x) - \log \pi_{ref}(y \mid x))$ para cada par.
2. `dpo_loss(...)` devuelve la pérdida DPO media sobre el lote.
3. `dpo_grad(...)` devuelve el gradiente de esa pérdida media respecto de las dos logaritmo de la probabilidades de la política.

Sea $r_w$ la recompensa implícita de la respuesta preferida y $r_l$ la de la rechazada. El margen del par $i$ es $z_i = r_{w,i} - r_{l,i}$. La pérdida es

$$L = \frac{1}{N} \sum_{i=1}^{N} -\log \sigma(z_i), \qquad \sigma(z) = \frac{1}{1 + e^{-z}}.$$

El gradiente de $L$ respecto de la logaritmo de la probabilidad de política preferida del par $i$ es $-\beta \, \sigma(-z_i) / N$. El gradiente respecto de la logaritmo de la probabilidad de política rechazada es $+\beta \, \sigma(-z_i) / N$. Las logaritmo de la probabilidades de referencia son constantes.

## Entrada y salida

Los cuatro argumentos de logaritmo de la probabilidad tienen el mismo orden de nombres en `dpo_loss` y `dpo_grad`: `policy_logprob_preferred`, `policy_logprob_rejected`, `ref_logprob_preferred`, `ref_logprob_rejected`.

| Nombre | Tipo | Forma | Significado |
|---|---|---|---|
| `policy_logprob` | arreglo de tipo float | `(N,)` | logaritmo de la probabilidad de una respuesta bajo la política |
| `ref_logprob` | arreglo de tipo float | `(N,)` | logaritmo de la probabilidad de la misma respuesta bajo la referencia |
| `policy_logprob_preferred` | arreglo de tipo float | `(N,)` | logaritmo de la probabilidad de política de cada respuesta preferida |
| `policy_logprob_rejected` | arreglo de tipo float | `(N,)` | logaritmo de la probabilidad de política de cada respuesta rechazada |
| `ref_logprob_preferred` | arreglo de tipo float | `(N,)` | logaritmo de la probabilidad de referencia de cada respuesta preferida |
| `ref_logprob_rejected` | arreglo de tipo float | `(N,)` | logaritmo de la probabilidad de referencia de cada respuesta rechazada |
| `beta` | float | | la fuerza de la restricción de referencia, superior a 0 |

- `implicit_reward` devuelve un arreglo de tipo float de forma `(N,)`.
- `dpo_loss` devuelve un float de Python.
- `dpo_grad` devuelve una tupla `(grad_preferred, grad_rejected)` de dos arrays float de forma `(N,)`.

## Restricciones

- `1 <= N <= 1000` y `0 < beta <= 10`.
- Una logaritmo de la probabilidad puede ser tan pequeña como `-5000`. El margen puede llegar a varios miles en cualquier dirección. La pérdida y el gradiente deben permanecer finitos y exactos.
- No añadas una constante pequeña dentro de un log. Usa una forma estable de $-\log \sigma(z)$.
- No cambies los arrays de entrada.
- Usa solo NumPy.

## Ejemplos

```python
policy_preferred = np.array([-12.0, -20.0, -8.0])
policy_rejected = np.array([-15.0, -18.0, -9.0])
ref_preferred = np.array([-13.0, -19.0, -8.5])
ref_rejected = np.array([-14.0, -19.0, -8.5])
implicit_reward(policy_preferred, ref_preferred, 0.1)
implicit_reward(policy_rejected, ref_rejected, 0.1)
```

```text
[ 0.1  -0.1   0.05]
[-0.1   0.1  -0.05]
```

```python
dpo_loss(policy_preferred, policy_rejected, ref_preferred, ref_rejected, 0.1)
```

```text
0.6802247996122515
```

```python
grad_preferred, grad_rejected = dpo_grad(policy_preferred, policy_rejected, ref_preferred, ref_rejected, 0.1)
```

```text
grad_preferred
[-0.01500553 -0.0183278  -0.01583403]
grad_rejected
[0.01500553 0.0183278  0.01583403]
```
