---
id: calculus-optimization
title: Calculus, Gradients and Convex Optimization
code: CG
subtitle: Derivadas, diferenciación automática, descenso de gradiente, momento, Adam, Newton y convexidad en Python y PyTorch.
hue: 30
sources: phases/01-math-foundations/04-calculus-for-ml, phases/01-math-foundations/05-chain-rule-and-autodiff, phases/01-math-foundations/08-optimization, phases/01-math-foundations/18-convex-optimization
source_hash: e8999348285411d1
---

## Forward y backward por una sola neurona
type: architecture
from: phases/01-math-foundations/04-calculus-for-ml/docs/en.md

```arch
node | x | 1,1 | x | entrada
node | z1 | 2,1 | z1 = w*x | multiplicar
node | z2 | 3,1 | z2 = w*x + b | sumar sesgo
node | a | 4,1 | a = sigmoid(z2) | activación
node | dw | 1,2 | dL/dw | dL/dz2 * x
node | db | 2,2 | dL/db | dL/dz2 * 1
node | dz2 | 3,2 | dL/dz2 | dL/da * a(1-a)
node | loss | 4,2 | L | pérdida de entropía cruzada
edge | x | z1 | *w
edge | z1 | z2 | +b
edge | z2 | a |
edge | a | loss |
edge | loss | dz2 | hacia atrás
edge | dz2 | dw | x
edge | dz2 | db | 1
```

## Diferenciación automática inversa en Value.backward
type: flow
from: phases/01-math-foundations/05-chain-rule-and-autodiff/docs/en.md, phases/01-math-foundations/05-chain-rule-and-autodiff/code/autodiff.py

1. **Registro**: cada operación crea un nuevo `Value` con sus hijos y un closure `_backward`.
2. **Orden**: `build_topo` pone cada nodo después de los nodos de los que depende.
3. **Semilla**: fija `self.grad = 1.0` en la salida. Esto es dy/dy = 1.
4. **Recorrido inverso**: llama `v._backward()` para cada nodo en orden topológico invertido.
5. **Acumulación**: cada closure suma a `.grad` con `+=`. Un valor usado dos veces recibe la suma.
6. **Reinicio**: fija `p.grad = 0.0` para cada parámetro antes del siguiente `loss.backward()`.
7. **Actualización**: `p.data -= lr * p.grad` para cada parámetro.

## Tareas en código
type: task-table
from: phases/01-math-foundations/04-calculus-for-ml/code/derivatives.py, phases/01-math-foundations/05-chain-rule-and-autodiff/code/autodiff.py, phases/01-math-foundations/05-chain-rule-and-autodiff/docs/en.md, phases/01-math-foundations/08-optimization/code/optimizers.py, phases/01-math-foundations/18-convex-optimization/code/convex.py

| Tarea | Código |
|---|---|
| Diferencia central | `numerical_derivative(f, x, h=1e-7)` |
| Gradiente de muchos parámetros | `numerical_gradient(f, point, h=1e-7)` |
| Hessiano de f(x, y) | `hessian_2d(f, x, y, h=1e-5)` |
| Verifica un gradiente de autodiff | `gradient_check(build_expr, x_val, h=1e-7)` |
| Red XOR, 4 neuronas ocultas | `model = MLP([2, 4, 1])` |
| Ejecuta un optimizador | `optimize(optimizer, func, grad_func, start)` |
| Verifica convexidad por muestreo | `check_convexity(f, dim)` |
| Pasos de Newton en 2D | `newtons_method(grad_f, hessian_f, x0)` |

## Optimizadores desde cero
type: annotated-code
lang: python
from: phases/01-math-foundations/08-optimization/docs/en.md, phases/01-math-foundations/08-optimization/code/optimizers.py

```python
GradientDescent(lr=0.001)  # w = w - lr * gradiente
SGDMomentum(lr=0.001, momentum=0.9)  # v = beta * v + gradiente
Adam(lr=0.001, beta1=0.9, beta2=0.999, epsilon=1e-8)  # dos momentos por peso
m_hat = [m / (1 - self.beta1 ** self.t) for m in self.m]  # corrección de sesgo
p - self.lr * mh / (vh ** 0.5 + self.epsilon)  # tamaño de paso por peso
adam_history = optimize(Adam(lr=0.01), rosenbrock, rosenbrock_gradient, start)
```

## Autograd y optimizadores en PyTorch
type: annotated-code
lang: python
from: phases/01-math-foundations/05-chain-rule-and-autodiff/docs/en.md, phases/01-math-foundations/08-optimization/docs/en.md

```python
x = torch.tensor(2.0, requires_grad=True)
y = x ** 2 + 3 * x + 1
y.backward()  # modo inverso a través del grafo registrado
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
- **Regla de la cadena**: $\frac{dy}{dx} = f'(g(x)) \cdot g'(x)$. Suma los caminos donde el grafo se ramifica.
- **Descenso de gradiente**: $w = w - \text{lr} \cdot \text{gradient}$.
- **Momento**: $v = \beta \cdot v + \text{gradient}$, y luego $w = w - \text{lr} \cdot v$.
- **Adam**: $w = w - \text{lr} \cdot \hat{m} / (\sqrt{\hat{v}} + \epsilon)$ con momentos corregidos por sesgo.
- **Newton**: $x_{\text{new}} = x - H^{-1} \cdot \text{gradient}$.
- **Convexidad**: $f(tx + (1-t)y) \le t f(x) + (1-t) f(y)$ para $t \in [0, 1]$.
- **Lagrangiano**: $L(x, \lambda) = f(x) + \lambda g(x)$. Iguala su gradiente a cero.

## Derivadas para conocer
type: command-table
from: phases/01-math-foundations/04-calculus-for-ml/docs/en.md, phases/01-math-foundations/05-chain-rule-and-autodiff/docs/en.md

| Comando | Qué hace |
|---|---|
| x^2 | 2x. Pérdida MSE |
| wx + b | x para w, 1 para b, w para x. Capa lineal |
| e^x | e^x. Softmax, atención |
| ln(x) | 1/x. Pérdida de entropía cruzada |
| sigmoid | f(x)(1-f(x)). Activación sigmoid |
| tanh | 1 - tanh^2. Activación clásica |
| x^n | n x^(n-1). Usado por `__pow__` |
| sin(x^2) | cos(x^2) * 2x. Ejemplo de regla de la cadena |

## Elige un método
type: command-table
from: phases/01-math-foundations/04-calculus-for-ml/docs/en.md, phases/01-math-foundations/08-optimization/docs/en.md, phases/01-math-foundations/18-convex-optimization/docs/en.md

| Comando | Qué hace |
|---|---|
| Descenso de gradiente | Primeras derivadas. Memoria O(n). Línea base |
| SGD con momento | Mejor exactitud final con más ajuste |
| Adam | Curvatura diagonal desde los momentos del gradiente. Valor por defecto del aprendizaje profundo |
| AdamW | Adam con decaimiento de pesos desacoplado. Transformers |
| Método de Newton | Hessiano completo. O(n^3) por paso. Problemas convexos pequeños |
| L-BFGS | Últimas m diferencias de gradiente. Problemas convexos medianos |
| K-FAC | Fisher factorizado por Kronecker. Entrenamiento con lotes grandes |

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
| Tamaño de mini-lote | 32-256 | Buena estimación del gradiente, ruido moderado |
| `h` de diferencia finita | 1e-7 | En `numerical_derivative` |
| Diferencia del gradient check | < 1e-5 | Autodiff contra numérico |

## Solución de problemas
type: troubleshooting
from: phases/01-math-foundations/04-calculus-for-ml/docs/en.md, phases/01-math-foundations/05-chain-rule-and-autodiff/docs/en.md, phases/01-math-foundations/08-optimization/docs/en.md, phases/01-math-foundations/18-convex-optimization/docs/en.md

| Síntoma | Causa | Arreglo |
|---|---|---|
| El loss crece o se vuelve nan | Tasa de aprendizaje demasiado grande | Baja la tasa de aprendizaje |
| El entrenamiento es muy lento | Tasa de aprendizaje demasiado pequeña | Súbela. Agrega un schedule |
| Zigzag en un valle estrecho | Número de condición alto del Hessiano | Agrega momento, o usa Newton |
| Gradiente cerca de 0, sin progreso | Punto de silla | Momento y ruido de mini-lote |
| Los gradientes crecen en cada paso | `.grad` acumula con `+=` | Fija `p.grad = 0.0` antes de `backward` |
| El autodiff discrepa del numérico | Bug en una regla `_backward` | Ejecuta `gradient_check` |
| Segunda derivada ruidosa | Paso h demasiado pequeño | Usa `h=1e-4` en ambas llamadas |
| Newton demasiado costoso para un modelo grande | Memoria O(n^2), inversa O(n^3) | Usa L-BFGS o Adam |

## Preguntas
type: qa
from: phases/01-math-foundations/05-chain-rule-and-autodiff/docs/en.md, phases/01-math-foundations/18-convex-optimization/docs/en.md

- **¿Por qué reverse-mode para redes?** Muchas entradas y una sola pérdida. Una pasada hacia atrás da todos los gradientes.
- **¿Cómo pruebo convexidad?** f'' >= 0 en 1D. Hessiano semidefinido positivo en muchas dimensiones.
- **¿Por qué SGD funciona en pérdidas no convexas?** La mayoría de puntos críticos son puntos de silla. La mayoría de mínimos son buenos.
- **¿Por qué L1 da pesos dispersos?** El rombo tiene esquinas en los ejes.
- **¿Qué es la holgura complementaria?** $\lambda_i \, g_i(x) = 0$. Los vectores de soporte tienen $\lambda > 0$.

## Consejos
type: tips
from: phases/01-math-foundations/04-calculus-for-ml/docs/en.md, phases/01-math-foundations/05-chain-rule-and-autodiff/docs/en.md, phases/01-math-foundations/08-optimization/docs/en.md, phases/01-math-foundations/18-convex-optimization/docs/en.md

- Usa un schedule de tasa de aprendizaje para corridas de más de unas pocas épocas.
- Cosine annealing y warmup van bien con transformers y modelos grandes.
- El método de Newton resuelve una cuadrática en un paso.
- Las comprobaciones de gradiente cuestan 2 pasadas hacia adelante por parámetro. No las corras en entrenamiento de producción.
- Un Hessiano con signos de autovalor mixtos en un punto crítico marca una silla.
- Los mínimos planos generalizan mejor que los mínimos afilados.