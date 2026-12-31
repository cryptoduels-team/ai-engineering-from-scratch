GRPO entrena un modelo de lenguaje con aprendizaje por refuerzo y sin red de valor. Para cada prompt muestrea un grupo de $G$ respuestas y puntúa cada respuesta. La línea base de una respuesta es la recompensa media de su grupo. La actualización usa el surrogate recortado de PPO y una penalización KL hacia un modelo de referencia congelado.

## Tarea

Escribe tres funciones.

1. `group_advantages(rewards, eps=1e-8)` devuelve las ventajas relativas al grupo.
2. `kl_k3(logp, ref_logp)` devuelve la estimación k3 de la divergencia KL para cada token.
3. `grpo_objective(logp, old_logp, ref_logp, advantages, mask, clip_eps=0.2, beta=0.04)` devuelve el objetivo GRPO como float. El entrenamiento lo maximiza.

**Ventajas.** Cada fila de `rewards` es un grupo. Para la recompensa $r_i$ en un grupo con media $\mu$ y desviación estándar poblacional $\sigma$ (divide por $G$, no por $G - 1$):

$$A_i = \frac{r_i - \mu}{\sigma + \varepsilon}$$

Con recompensas de resultado, cada token de la respuesta $i$ recibe la misma ventaja $A_i$.

**Estimador k3.** Para un token con logaritmo de la probabilidades $\log \pi_\theta$ y $\log \pi_{ref}$:

$$\hat{D}_{KL} = \frac{\pi_{ref}}{\pi_\theta} - \log \frac{\pi_{ref}}{\pi_\theta} - 1$$

**Objetivo.** Para el token $t$ de la respuesta $i$, sea $\rho_{i,t} = \exp(\log \pi_\theta - \log \pi_{old})$. Entonces

$$J = \frac{1}{N} \sum_{i=1}^{N} \frac{1}{|o_i|} \sum_{t \in o_i} \Big[ \min\big(\rho_{i,t} A_i,\ \mathrm{clip}(\rho_{i,t}, 1 - \epsilon, 1 + \epsilon)\, A_i\big) - \beta\, \hat{D}_{KL,i,t} \Big]$$

Aquí $N$ es el número de respuestas, $o_i$ el conjunto de tokens válidos de la respuesta $i$ (donde `mask` es `True`), y $|o_i|$ su número. Promedia primero los tokens de cada respuesta. Después promedia las respuestas.

## Entrada y salida

| Nombre | Tipo | Forma | Significado |
|---|---|---|---|
| `rewards` | arreglo de tipo float | `(num_groups, G)` | la recompensa de cada respuesta, un grupo en cada fila |
| `eps` | float | | el número pequeño añadido a la desviación estándar |
| `logp` | arreglo de tipo float | `(N, L)` | logaritmo de la probabilidad de cada token muestreado bajo la política actual |
| `old_logp` | arreglo de tipo float | `(N, L)` | la misma bajo la política que muestreó las respuestas |
| `ref_logp` | arreglo de tipo float | `(N, L)` | la misma bajo la política de referencia |
| `advantages` | arreglo de tipo float | `(N,)` | una ventaja por respuesta |
| `mask` | array bool | `(N, L)` | `True` para un token válido, `False` para padding |
| `clip_eps` | float | | $\epsilon$, el rango de recorte |
| `beta` | float | | el peso de la penalización KL |

- `group_advantages` devuelve un arreglo de tipo float de forma `(num_groups, G)`.
- `kl_k3` devuelve un arreglo de tipo float con la forma de sus entradas.
- `grpo_objective` devuelve un float de Python.

## Restricciones

- `1 <= G, N <= 64` y `1 <= L <= 512`.
- Cada respuesta tiene al menos un token válido.
- Los tokens de padding pueden contener cualquier valor finito. No deben cambiar el resultado.
- No cambies los arrays de entrada.
- Usa solo NumPy.

## Ejemplos

```python
group_advantages(np.array([[1.0, 0.0, 0.0, 1.0], [0.0, 0.0, 1.0, 0.0]]))
kl_k3(np.array([-1.0, -2.0, -0.5]), np.array([-1.0, -1.5, -1.0]))
```

```text
[[ 0.99999998 -0.99999998 -0.99999998  0.99999998]
 [-0.57735026 -0.57735026  1.73205077 -0.57735026]]
[0.         0.14872127 0.10653066]
```

```python
logp = np.array([[-1.0, -0.5, -2.0], [-0.3, -1.2, 0.0]])
old_logp = np.array([[-1.1, -0.5, -1.0], [-0.6, -1.0, 0.0]])
ref_logp = np.array([[-1.2, -0.4, -1.5], [-0.4, -1.1, 0.0]])
advantages = np.array([1.0, -1.0])
mask = np.array([[True, True, True], [True, True, False]])
grpo_objective(logp, old_logp, ref_logp, advantages, mask)
grpo_objective(logp, old_logp, ref_logp, advantages, mask, clip_eps=0.2, beta=0.0)
```

```text
-0.13122323326245566
-0.1299723302889813
```
