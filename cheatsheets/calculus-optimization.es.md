---
id: calculus-optimization
title: Calculus, Gradients and Convex Optimization
code: CG
subtitle: Derivatives, autodiff, GD, momentum, Adam, Newton and convexity tests. From-scratch Python and PyTorch.
hue: 30
sources: phases/01-math-foundations/04-calculus-for-ml, phases/01-math-foundations/05-chain-rule-and-autodiff, phases/01-math-foundations/08-optimization, phases/01-math-foundations/18-convex-optimization
source_hash: e8999348285411d1
---

## Forward y backward por una sola neurona
type: architecture
from: phases/01-math-foundations/04-calculus-for-ml/docs/en.md

```arch
node | x | 1,1 | x | input
node | z1 | 2,1 | z1 = w*x | multiply
node | z2 | 3,1 | z2 = w*x + b | add bias
node | a | 4,1 | a = sigmoid(z2) | activation
node | dw | 1,2 | dL/dw | dL/dz2 * x
node | db | 2,2 | dL/db | dL/dz2 * 1
node | dz2 | 3,2 | dL/dz2 | dL/da * a(1-a)
node | loss | 4,2 | L | cross-entropy loss
edge | x | z1 | *w
edge | z1 | z2 | +b
edge | z2 | a |
edge | a | loss |
edge | loss | dz2 | backward
edge | dz2 | dw | x
edge | dz2 | db | 1
```

## Autodiff reverse-mode en Value.backward
type: flow
from: phases/01-math-foundations/05-chain-rule-and-autodiff/docs/en.md, phases/01-math-foundations/05-chain-rule-and-autodiff/code/autodiff.py

1. **Record**: cada operación crea un nuevo `Value` con sus hijos y un closure `_backward`.
2. **Sort**: `build_topo` pone cada nodo después de los nodos de los que depende.
3. **Seed**: fija `self.grad = 1.0` en el output. Esto es dy/dy = 1.
4. **Walk back**: llama `v._backward()` para cada nodo en orden topológico invertido.
5. **Accumulate**: cada closure suma a `.grad` con `+=`. Un valor usado dos veces recibe la suma.
6. **Reset**: fija `p.grad = 0.0` para cada parámetro antes del siguiente `loss.backward()`.
7. **Update**: `p.data -= lr * p.grad` para cada parámetro.

## Tareas en código
type: task-table
from: phases/01-math-foundations/04-calculus-for-ml/code/derivatives.py, phases/01-math-foundations/05-chain-rule-and-autodiff/code/autodiff.py, phases/01-math-foundations/05-chain-rule-and-autodiff/docs/en.md, phases/01-math-foundations/08-optimization/code/optimizers.py, phases/01-math-foundations/18-convex-optimization/code/convex.py

| Tarea | Código |
|---|---|
| Diferencia central | `numerical_derivative(f, x, h=1e-7)` |
| Gradiente de muchos inputs | `numerical_gradient(f, point, h=1e-7)` |
| Hessiano de f(x, y) | `hessian_2d(f, x, y, h=1e-5)` |
| Chequear un gradiente de autodiff | `gradient_check(build_expr, x_val, h=1e-7)` |
| Red XOR, 4 hidden | `model = MLP([2, 4, 1])` |
| Correr un optimizer | `optimize(optimizer, func, grad_func, start)` |
| Testear convexidad por muestreo | `check_convexity(f, dim)` |
| Pasos de Newton en 2D | `newtons_method(grad_f, hessian_f, x0)` |

## Optimizers desde cero
type: annotated-code
lang: python
from: phases/01-math-foundations/08-optimization/docs/en.md, phases/01-math-foundations/08-optimization/code/optimizers.py

```python
GradientDescent(lr=0.001)  # w = w - lr * gradient
SGDMomentum(lr=0.001, momentum=0.9)  # v = beta * v + gradient
Adam(lr=0.001, beta1=0.9, beta2=0.999, epsilon=1e-8)  # two moments per weight
m_hat = [m / (1 - self.beta1 ** self.t) for m in self.m]  # bias correction
p - self.lr * mh / (vh ** 0.5 + self.epsilon)  # per-weight step size
adam_history = optimize(Adam(lr=0.01), rosenbrock, rosenbrock_gradient, start)
```

## Autograd y optimizers en PyTorch
type: annotated-code
lang: python
from: phases/01-math-foundations/05-chain-rule-and-autodiff/docs/en.md, phases/01-math-foundations/08-optimization/docs/en.md

```python
x = torch.tensor(2.0, requires_grad=True)
y = x ** 2 + 3 * x + 1
y.backward()  # reverse mode through the recorded graph
print(x.grad)  # 7.0 = 2*x + 3
sgd = torch.optim.SGD(model.parameters(), lr=0.01, momentum=0.9)
adam = torch.optim.Adam(model.parameters(), lr=0.001)
adamw = torch.optim.AdamW(model.parameters(), lr=0.001, weight_decay=0.01)
scheduler = torch.optim.lr_scheduler.CosineAnnealingLR(adam, T_max=100)
```

## Fórmulas clave
type: concepts
from: phases/01-math-foundations/04-calculus-for-ml/docs/en.md, phases/01-math-foundations/05-chain-rule-and-autodiff/docs/en.md, phases/01-math-foundations/08-optimization/docs/en.md, phases/01-math-foundations/18-convex-optimization/docs/en.md

- **Diferencia central**: $f'(x) \approx \frac{f(x + h) - f(x - h)}{2h}$.
- **Chain rule**: $\frac{dy}{dx} = f'(g(x)) \cdot g'(x)$. Suma los caminos donde el graph se ramifica.
- **Gradient descent**: $w = w - \text{lr} \cdot \text{gradient}$.
- **Momentum**: $v = \beta \cdot v + \text{gradient}$, y luego $w = w - \text{lr} \cdot v$.
- **Adam**: $w = w - \text{lr} \cdot \hat{m} / (\sqrt{\hat{v}} + \epsilon)$ con momentos corregidos por bias.
- **Newton**: $x_{\text{new}} = x - H^{-1} \cdot \text{gradient}$.
- **Convexa**: $f(tx + (1-t)y) \le t f(x) + (1-t) f(y)$ para $t \in [0, 1]$.
- **Lagrangiano**: $L(x, \lambda) = f(x) + \lambda g(x)$. Iguala su gradiente a cero.

## Derivadas para conocer
type: command-table
from: phases/01-math-foundations/04-calculus-for-ml/docs/en.md, phases/01-math-foundations/05-chain-rule-and-autodiff/docs/en.md

| Comando | Qué hace |
|---|---|
| x^2 | 2x. Loss MSE |
| wx + b | x para w, 1 para b, w para x. Capa lineal |
| e^x | e^x. Softmax, attention |
| ln(x) | 1/x. Loss de cross-entropy |
| sigmoid | f(x)(1-f(x)). Activación sigmoid |
| tanh | 1 - tanh^2. Activación clásica |
| x^n | n x^(n-1). Usado por `__pow__` |
| sin(x^2) | cos(x^2) * 2x. Ejemplo de chain rule |

## Elige un método
type: command-table
from: phases/01-math-foundations/04-calculus-for-ml/docs/en.md, phases/01-math-foundations/08-optimization/docs/en.md, phases/01-math-foundations/18-convex-optimization/docs/en.md

| Comando | Qué hace |
|---|---|
| Gradient descent | Primeras derivadas. Memoria O(n). Baseline |
| SGD con momentum | Mejor accuracy final con más tuning |
| Adam | Curvatura diagonal desde momentos del gradiente. Default de deep learning |
| AdamW | Adam con weight decay desacoplado. Transformers |
| Método de Newton | Hessian completo. O(n^3) por paso. Problemas convexos pequeños |
| L-BFGS | Últimas m diferencias de gradiente. Problemas convexos medianos |
| K-FAC | Fisher factorizado por Kronecker. Training de batch grande |

## Números y valores por defecto
type: defaults
from: phases/01-math-foundations/04-calculus-for-ml/code/derivatives.py, phases/01-math-foundations/05-chain-rule-and-autodiff/docs/en.md, phases/01-math-foundations/08-optimization/docs/en.md, phases/01-math-foundations/08-optimization/code/optimizers.py

| Ajuste | Valor por defecto | Nota |
|---|---|---|
| `lr` de Adam | 0.001 | Empieza aquí para la mayoría de problemas |
| `beta2` de Adam | 0.999 | `beta1` es 0.9. Tasas de decaimiento de los momentos |
| `epsilon` de Adam | 1e-8 | Evita la división por cero |
| `lr` de SGD momentum | 0.01 | Con momentum 0.9 |
| `weight_decay` de AdamW | 0.01 | Desacoplado del paso de gradiente |
| Tamaño de mini-batch | 32-256 | Buena estimación del gradiente, ruido moderado |
| `h` de diferencia finita | 1e-7 | En `numerical_derivative` |
| Diferencia del gradient check | < 1e-5 | Autodiff contra numérico |

## Solución de problemas
type: troubleshooting
from: phases/01-math-foundations/04-calculus-for-ml/docs/en.md, phases/01-math-foundations/05-chain-rule-and-autodiff/docs/en.md, phases/01-math-foundations/08-optimization/docs/en.md, phases/01-math-foundations/18-convex-optimization/docs/en.md

| Síntoma | Causa | Arreglo |
|---|---|---|
| El loss crece o se vuelve nan | Learning rate demasiado grande | Baja el learning rate |
| El training es muy lento | Learning rate demasiado pequeño | Súbelo. Agrega un schedule |
| Zigzag en un valle estrecho | Número de condición alto del Hessian | Agrega momentum, o usa Newton |
| Gradiente cerca de 0, sin progreso | Punto de silla | Momentum y ruido de mini-batch |
| Los gradientes crecen en cada paso | `.grad` acumula con `+=` | Fija `p.grad = 0.0` antes de `backward` |
| El autodiff discrepa del numérico | Bug en una regla `_backward` | Corre `gradient_check` |
| Segunda derivada ruidosa | Paso h demasiado pequeño | Usa `h=1e-4` en ambas llamadas |
| Newton demasiado costoso para un modelo grande | Memoria O(n^2), inversa O(n^3) | Usa L-BFGS o Adam |

## Preguntas
type: qa
from: phases/01-math-foundations/05-chain-rule-and-autodiff/docs/en.md, phases/01-math-foundations/18-convex-optimization/docs/en.md

- **¿Por qué reverse-mode para redes?** Muchos inputs y un solo loss. Un backward pass da todos los gradientes.
- **¿Cómo testeo convexidad?** f'' >= 0 en 1D. Hessian semidefinido positivo en muchas dimensiones.
- **¿Por qué SGD funciona en losses no convexos?** La mayoría de puntos críticos son puntos de silla. La mayoría de mínimos son buenos.
- **¿Por qué L1 da pesos dispersos?** El rombo tiene esquinas en los ejes.
- **¿Qué es la holgura complementaria?** $\lambda_i \, g_i(x) = 0$. Los support vectors tienen $\lambda > 0$.

## Consejos
type: tips
from: phases/01-math-foundations/04-calculus-for-ml/docs/en.md, phases/01-math-foundations/05-chain-rule-and-autodiff/docs/en.md, phases/01-math-foundations/08-optimization/docs/en.md, phases/01-math-foundations/18-convex-optimization/docs/en.md

- Usa un schedule de learning rate para corridas de más de unos pocos epochs.
- Cosine annealing y warmup van bien con transformers y modelos grandes.
- El método de Newton resuelve una cuadrática en un paso.
- Los gradient checks cuestan 2 forward passes por parámetro. No los corras en training de producción.
- Un Hessian con signos de autovalor mixtos en un punto crítico marca una silla.
- Los mínimos planos generalizan mejor que los mínimos afilados.