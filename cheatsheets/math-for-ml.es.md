---
id: math-for-ml
title: Math for Machine Learning
code: MM
subtitle: Gradientes, probabilidad, información, optimización, descomposición y estabilidad numérica en NumPy, SciPy y PyTorch.
hue: 260
sources: phases/01-math-foundations/02-vectors-matrices-operations, phases/01-math-foundations/04-calculus-for-ml, phases/01-math-foundations/05-chain-rule-and-autodiff, phases/01-math-foundations/06-probability-and-distributions, phases/01-math-foundations/07-bayes-theorem, phases/01-math-foundations/08-optimization, phases/01-math-foundations/09-information-theory, phases/01-math-foundations/10-dimensionality-reduction, phases/01-math-foundations/11-singular-value-decomposition, phases/01-math-foundations/12-tensor-operations, phases/01-math-foundations/13-numerical-stability, phases/01-math-foundations/14-norms-and-distances, phases/01-math-foundations/16-sampling-methods, phases/01-math-foundations/17-linear-systems
source_hash: 9cf5b9af88d8d2f2
---

## Grafo computacional, avance y retroceso
type: architecture
from: phases/01-math-foundations/05-chain-rule-and-autodiff/docs/en.md

```arch
node | x1 | 1,1 | x1 = 2 | dy/dx1 = 3
node | x2 | 1,2 | x2 = 3 | dy/dx2 = 2
node | mul | 2,1 | Multiplica | a = 6
node | b | 2,2 | b = 1 | dy/db = 1
node | add | 3,1 | Suma | c = 7
node | relu | 4,1 | relu | y = 7
node | seed | 4,2 | Semilla | dy/dy = 1
edge | x1 | mul |
edge | x2 | mul |
edge | mul | add | a
edge | b | add |
edge | add | relu | c
edge | relu | seed | retroceso
```

## Fórmulas clave
type: concepts
from: phases/01-math-foundations/05-chain-rule-and-autodiff/docs/en.md, phases/01-math-foundations/07-bayes-theorem/docs/en.md, phases/01-math-foundations/09-information-theory/docs/en.md, phases/01-math-foundations/13-numerical-stability/docs/en.md, phases/01-math-foundations/14-norms-and-distances/docs/en.md, phases/01-math-foundations/11-singular-value-decomposition/docs/en.md

- **Regla de la cadena**: $\frac{dy}{dx} = f'(g(x)) \cdot g'(x)$
- **Bayes**: $P(A \mid B) = \frac{P(B \mid A) \cdot P(A)}{P(B)}$
- **Entropía**: $H(P) = -\sum_{x} p(x) \log(p(x))$
- **Entropía cruzada**: $H(P, Q) = -\sum_{x} p(x) \log(q(x))$
- **Divergencia KL**: $D_{KL}(P \,\|\, Q) = H(P, Q) - H(P)$. No simétrica.
- **Log-sum-exp**: $\log \sum_i e^{x_i} = \max(x) + \log \sum_i e^{x_i - \max(x)}$
- **Similitud coseno**: $\frac{a \cdot b}{\lVert a \rVert_2 \, \lVert b \rVert_2}$, de -1 a +1
- **SVD**: $A = U \Sigma V^T$. Rango $k$: $A_k = U_k \Sigma_k V_k^T$

## Reglas de actualización
type: concepts
from: phases/01-math-foundations/08-optimization/docs/en.md, phases/01-math-foundations/04-calculus-for-ml/docs/en.md, phases/01-math-foundations/16-sampling-methods/docs/en.md

- **Descenso de gradiente**: $w = w - \text{lr} \cdot \text{gradient}$
- **Momentum**: $v = \beta v + \text{gradient}$, luego $w = w - \text{lr} \cdot v$
- **Momentos de Adam**: $m = \beta_1 m + (1 - \beta_1) g$, $v = \beta_2 v + (1 - \beta_2) g^2$
- **Corrección de sesgo**: $\hat{m} = m / (1 - \beta_1^t)$, $\hat{v} = v / (1 - \beta_2^t)$
- **Paso de Adam**: $w = w - \text{lr} \cdot \hat{m} / (\sqrt{\hat{v}} + \epsilon)$
- **Calendario coseno**: $\text{lr}_{\min} + 0.5 (\text{lr}_{\max} - \text{lr}_{\min})(1 + \cos(\pi t / T))$
- **Paso de Newton**: $w_{\text{new}} = w_{\text{old}} - H^{-1} \cdot \text{gradient}$
- **Temperatura**: $p_i = e^{z_i / T} / \sum_j e^{z_j / T}$

## Tareas en NumPy
type: task-table
from: phases/01-math-foundations/02-vectors-matrices-operations/docs/en.md, phases/01-math-foundations/11-singular-value-decomposition/docs/en.md, phases/01-math-foundations/17-linear-systems/docs/en.md, phases/01-math-foundations/14-norms-and-distances/docs/en.md, phases/01-math-foundations/12-tensor-operations/docs/en.md

| Tarea | Código |
|---|---|
| Capa densa | `np.maximum(0, weights @ inputs + bias)` |
| Resolver un sistema cuadrado | `np.linalg.solve(A, b)` |
| Mínimos cuadrados | `np.linalg.lstsq(X, y, rcond=None)[0]` |
| SVD reducida | `U, S, Vt = np.linalg.svd(A, full_matrices=False)` |
| Aproximación de rango k | `U[:, :k] @ np.diag(S[:k]) @ Vt[:k, :]` |
| Resolución con pseudoinversa | `np.linalg.pinv(A) @ b` |
| Normas por fila | `np.linalg.norm(X, axis=1, keepdims=True)` |
| Matmul por lotes | `np.einsum("bij,bjk->bik", batch_A, batch_B)` |

## Tareas en PyTorch y SciPy
type: task-table
from: phases/01-math-foundations/08-optimization/docs/en.md, phases/01-math-foundations/13-numerical-stability/docs/en.md, phases/01-math-foundations/16-sampling-methods/docs/en.md, phases/01-math-foundations/10-dimensionality-reduction/docs/en.md

| Tarea | Código |
|---|---|
| AdamW para transformers | `torch.optim.AdamW(model.parameters(), lr=0.001, weight_decay=0.01)` |
| Calendario coseno | `torch.optim.lr_scheduler.CosineAnnealingLR(adam, T_max=100)` |
| Recorte por norma | `torch.nn.utils.clip_grad_norm_()` |
| Comprobar un retroceso | `torch.autograd.gradcheck()` |
| Log estable del softmax | `torch.nn.functional.log_softmax()` |
| CDF inversa de N(0, 1) | `stats.norm(loc=0, scale=1).ppf(0.975)` |
| PCA a 2D | `SklearnPCA(n_components=2).fit_transform(X)` |
| t-SNE a 2D | `TSNE(n_components=2, perplexity=30, random_state=42)` |

## Autograd en pocas líneas
type: annotated-code
lang: python
from: phases/01-math-foundations/05-chain-rule-and-autodiff/docs/en.md

```python
x = torch.tensor(2.0, requires_grad=True)  # registra operaciones sobre x
y = x ** 2 + 3 * x + 1                     # construye el grafo
y.backward()                               # pasada en modo inverso
print(x.grad)                              # 7.0 = 2*x + 3
def __mul__(self, other):
    out = Value(self.data * other.data, (self, other), '*')
    def _backward():
        self.grad += other.data * out.grad  # grad local por el gradiente entrante
        other.grad += self.data * out.grad  # += suma todas las ramas
    out._backward = _backward
    return out
self.grad = 1.0                            # semilla dy/dy = 1
for v in reversed(topo):                   # de la salida a las entradas
    v._backward()                          # regla de la cadena en cada nodo
```

## Softmax y entropía cruzada estables
type: annotated-code
lang: python
from: phases/01-math-foundations/13-numerical-stability/docs/en.md

```python
def softmax_stable(logits):
    max_logit = max(logits)                           # resta el máximo primero
    exps = [math.exp(z - max_logit) for z in logits]  # el término mayor vale 1
    total = sum(exps)
    return [e / total for e in exps]
def cross_entropy_stable(true_class, logits):
    max_logit = max(logits)
    shifted = [z - max_logit for z in logits]
    log_sum_exp = math.log(sum(math.exp(s) for s in shifted))
    log_prob = shifted[true_class] - log_sum_exp     # quédate en espacio log
    return -log_prob
```

## PCA con SVD
type: flow
from: phases/01-math-foundations/10-dimensionality-reduction/docs/en.md, phases/01-math-foundations/11-singular-value-decomposition/docs/en.md

1. **Centrar**: resta la media de cada característica.
2. **Covarianza**: $C = \frac{1}{n-1} X^T X$ para X centrado.
3. **Descomponer**: llama a `np.linalg.svd(A)` sobre los datos. Evita los autovectores de $A^T A$.
4. **Componentes**: los vectores singulares a la derecha V son las componentes principales.
5. **Varianza**: la componente i explica $\sigma_i^2 / (n-1)$.
6. **Elegir k**: guarda componentes hasta 90-95% de varianza acumulada.
7. **Proyectar**: conserva las k direcciones principales y descarta el resto.

## Valores por defecto y números
type: defaults
from: phases/01-math-foundations/08-optimization/docs/en.md, phases/01-math-foundations/13-numerical-stability/docs/en.md, phases/01-math-foundations/16-sampling-methods/docs/en.md

| Ajuste | Defecto | Nota |
|---|---|---|
| lr de Adam | 0.001 | arranca aquí para la mayoría de problemas |
| beta2 de Adam | 0.999 | beta1 es 0.9 |
| epsilon de Adam | 1e-8 | evita dividir por cero |
| lr de SGD momentum | 0.01 | con momentum 0.9 |
| Parámetro h del gradient check | 1e-5 | de 1e-5 a 1e-7 es lo típico |
| max_norm de transformer | 1.0 | 0.5 para RL, 5.0 para redes más simples |
| Inicio del escalado dinámico de pérdida | 65536 | mitad ante inf, doble tras N pasos limpios |
| Top-p | 0.9 | con temperatura 0.7 para uso general |

## Solución de problemas
type: troubleshooting
from: phases/01-math-foundations/13-numerical-stability/docs/en.md, phases/01-math-foundations/17-linear-systems/docs/en.md, phases/01-math-foundations/07-bayes-theorem/docs/en.md, phases/01-math-foundations/08-optimization/docs/en.md

| Síntoma | Causa | Arreglo |
|---|---|---|
| Pérdida NaN tras unas épocas | overflow del softmax o lr demasiado alta | softmax estable, lr menor, recorte de gradientes |
| Pérdida atascada en log(num_classes) | salidas casi uniformes | revisa etiquetas, función de pérdida, ReLUs muertos |
| Exactitud 1-3% baja en float16 | underflow de gradiente | escalado de pérdida dinámico o bfloat16 |
| Norma de gradiente 0.0 en algunas capas | ReLU muerto o underflow float16 | LeakyReLU o GELU, escalado de gradiente |
| Resultados distintos entre GPUs | la suma de punto flotante no es asociativa | `torch.use_deterministic_algorithms(True)` |
| `0.1 + 0.2 == 0.3` es False | 0.1 no es exacto en binario | `math.isclose()` o una tolerancia |
| La solución cambia mucho ante cambios pequeños de entrada | número de condición grande | añade $\lambda I$ o descarta características colineales |
| Una palabra no vista pone Naive Bayes a cero | MLE da probabilidad cero | Suavizado Laplace, suma 1 a los conteos |

## Preguntas
type: qa
from: phases/01-math-foundations/05-chain-rule-and-autodiff/docs/en.md, phases/01-math-foundations/09-information-theory/docs/en.md, phases/01-math-foundations/13-numerical-stability/docs/en.md, phases/01-math-foundations/11-singular-value-decomposition/docs/en.md, phases/01-math-foundations/16-sampling-methods/docs/en.md

- **¿Por qué modo inverso?** Muchas entradas y una pérdida. Una sola pasada hacia atrás da todos los gradientes.
- **¿Por qué entropía cruzada?** Minimizarla maximiza la verosimilitud de los datos.
- **¿Por qué bfloat16 para entrenamiento?** Tiene el rango de float32, así que valores sobre 65,504 no hacen overflow.
- **¿Por qué SVD y no los vectores propios de A.T @ A?** Ese producto eleva el número de condición al cuadrado.
- **¿Por qué el truco de reparametrización?** $z = \mu + \sigma \epsilon$ deja pasar gradientes por $\mu$ y $\sigma$.

## Consejos
type: tips
from: phases/01-math-foundations/02-vectors-matrices-operations/docs/en.md, phases/01-math-foundations/13-numerical-stability/docs/en.md, phases/01-math-foundations/07-bayes-theorem/docs/en.md, phases/01-math-foundations/09-information-theory/docs/en.md, phases/01-math-foundations/08-optimization/docs/en.md

- Comprueba las formas: `(m x n) @ (n x p) = (m x p)`.
- Suma logaritmos de probabilidades. No multiplicas muchas probabilidades pequeñas.
- Nunca compares punto flotante con `==`.
- Comprueba gradientes cuando escribas una capa o pérdida nueva.
- La perplejidad es el exponencial de la entropía cruzada en nats.
- En un gradient check, un error relativo bajo 1e-5 es aceptable.
