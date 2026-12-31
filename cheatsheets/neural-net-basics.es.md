---
id: neural-net-basics
title: Neural Network Basics
code: NN
subtitle: Perceptrón, propagación hacia delante, retropropagación, función de pérdida y un pequeño framework.
hue: 265
sources: phases/03-deep-learning-core/01-the-perceptron, phases/03-deep-learning-core/02-multi-layer-networks, phases/03-deep-learning-core/03-backpropagation, phases/03-deep-learning-core/05-loss-functions, phases/03-deep-learning-core/10-mini-framework
source_hash: 79fe5ec046db5770
---

## Fórmulas
type: concepts
from: phases/03-deep-learning-core/01-the-perceptron/docs/en.md, phases/03-deep-learning-core/02-multi-layer-networks/docs/en.md, phases/03-deep-learning-core/03-backpropagation/docs/en.md, phases/03-deep-learning-core/05-loss-functions/docs/en.md

- **Escalón**: $\text{step}(z) = 1$ si $z \ge 0$; si no, 0.
- **Regla del perceptrón**: `w_i = w_i + learning_rate * error * x_i`, con error = y_true menos y_pred.
- **Sigmoid**: $\sigma(z) = \frac{1}{1 + e^{-z}}$, rango (0, 1). Su derivada es $a(1 - a)$.
- **Capa**: $z = W x + b$ y luego $a = \text{sigmoid}(z)$.
- **MSE**: $\frac{1}{n} \sum (y_{\text{pred}} - y_{\text{true}})^2$, gradiente $\frac{2}{n}(y_{\text{pred}} - y_{\text{true}})$.
- **BCE**: $-\left(y \log(p) + (1 - y) \log(1 - p)\right)$
- **CCE**: $-\sum_i y_i \log(p_i)$. Solo la clase verdadera contribuye.
- **Gradiente de softmax más CE**: probabilidad menos 1 para la clase verdadera, probabilidad para las demás.

## Tareas en código
type: task-table
from: phases/03-deep-learning-core/01-the-perceptron/docs/en.md, phases/03-deep-learning-core/02-multi-layer-networks/docs/en.md, phases/03-deep-learning-core/03-backpropagation/docs/en.md, phases/03-deep-learning-core/05-loss-functions/docs/en.md, phases/03-deep-learning-core/10-mini-framework/docs/en.md

| Tarea | Código |
|---|---|
| Entrenar un perceptrón en AND | `p_and = Perceptron(2)` y luego `p_and.train(and_data)` |
| Encadenar capas | `Network([hidden, output])` |
| Red autograd 2-4-1 | `net = Network([2, 4, 1])` |
| Retropropagación desde la pérdida | `total_loss.backward()` |
| Pérdida multiclase estable | `F.cross_entropy(logits, labels)` |
| Objetivos suavizados | `label_smoothing=0.1` |
| Elegir un optimizador | `Adam(model.parameters(), lr=0.01)` |
| Lote del dato | `DataLoader(train_data, batch_size=16, shuffle=True)` |

## Nodo de valor con backward
type: annotated-code
lang: python
from: phases/03-deep-learning-core/03-backpropagation/docs/en.md, phases/03-deep-learning-core/03-backpropagation/code/main.py

```python
out = Value(self.data + other.data, (self, other), '+')
self.grad += out.grad                 # add pasa el gradiente sin cambiarlo
other.grad += out.grad
out = Value(self.data * other.data, (self, other), '*')
self.grad += other.data * out.grad    # mul intercambia las entradas
other.grad += self.data * out.grad
self.grad += (s * (1 - s)) * out.grad # sigmoid reutiliza s
build_topo(self)                      # ordenamiento topológico del grafo
self.grad = 1.0                       # dL/dL = 1
for v in reversed(topo):
    v._backward()                     # empuja los gradientes a los hijos
```

## Un paso de entrenamiento
type: flow
from: phases/03-deep-learning-core/10-mini-framework/docs/en.md, phases/03-deep-learning-core/03-backpropagation/docs/en.md

1. **DataLoader**: da un lote de entradas y objetivos. Baraja cada época.
2. **Modelo**: corre la pasada directa capa a capa. Cada capa guarda su entrada y su salida.
3. **Pérdida**: compara predicciones y objetivos y da un escalar.
4. **Optimizador**: `optimizer.zero_grad()` pone todos los gradientes a cero.
5. **Pérdida**: `loss.backward()` envía los gradientes de derecha a izquierda por el grafo.
6. **Optimizador**: `optimizer.step()` actualiza cada parámetro; en SGD `param -= lr * grad`.
7. **Modelo**: `model.eval()` antes de la prueba. La inferencia corre solo la pasada directa.

## Bucle de entrenamiento del mini framework
type: annotated-code
lang: python
from: phases/03-deep-learning-core/10-mini-framework/docs/en.md, phases/03-deep-learning-core/10-mini-framework/code/main.py

```python
model = Sequential(Linear(2, 16), ReLU(), Linear(16, 16), ReLU(),
                   Linear(16, 8), ReLU(), Linear(8, 1), Sigmoid())
criterion = BCELoss()
optimizer = Adam(model.parameters(), lr=0.01)
model.train()                          # dropout y estadísticas de lote activos
for batch_inputs, batch_targets in loader:
    for x, t in zip(batch_inputs, batch_targets):
        pred = model.forward(x)
        loss = criterion(pred, t)
        optimizer.zero_grad()
        grad = criterion.backward()    # dL/dpred
        model.backward(grad)           # módulos en orden inverso
        optimizer.step()
model.eval()                           # estadísticas móviles, sin dropout
```

## Qué pérdida
type: command-table
from: phases/03-deep-learning-core/05-loss-functions/docs/en.md

| Comando | Qué hace |
|---|---|
| `F.mse_loss` | Regresión. Penaliza los valores atípicos de forma cuadrática |
| MAE / Huber | Regresión robusta a valores atípicos |
| `F.binary_cross_entropy` | Clasificación binaria sobre probabilidades |
| `F.cross_entropy` | Multiclase. Log-softmax y NLL en un paso |
| Suavizado de etiquetas | Añádela cuando la CE multiclase va demasiado confiada |
| Focal Loss | Clases desbalanceadas. Baja el peso de los ejemplos fáciles |
| Triplet Loss | Anchor, positive, negative con margen |
| InfoNCE | Embeddings autosupervisados de lote grande |

## Valores por defecto en el código de la lección
type: defaults
from: phases/03-deep-learning-core/01-the-perceptron/docs/en.md, phases/03-deep-learning-core/05-loss-functions/docs/en.md, phases/03-deep-learning-core/10-mini-framework/docs/en.md

| Ajuste | Defecto | Nota |
|---|---|---|
| `learning_rate` del perceptrón | 0.1 | `epochs=100` |
| `lr` de Adam | 0.001 | `beta1=0.9`, `beta2=0.999`, `eps=1e-8` |
| `lr` de SGD | 0.01 | `param -= lr * grad` |
| `p` de Dropout | 0.5 | los sobrevivientes se escalan por 1/(1-p) |
| BatchNorm | `momentum=0.1` | `eps=1e-5`, estadísticas móviles para evaluación |
| `eps` del recorte de BCE | 1e-15 | `BCELoss` del framework usa 1e-7 |
| `alpha` | 0.1 | suavizado de etiquetas, objetivo 0.91 para 10 clases |
| `temperature` | 0.07 | pérdida contrastiva, valor por defecto de SimCLR |

## Avance y retroceso por una red de 2 capas
type: architecture
from: phases/03-deep-learning-core/03-backpropagation/docs/en.md, phases/03-deep-learning-core/02-multi-layer-networks/docs/en.md

```arch
node | x | 1,1 | Entrada x | sin cómputo | client
node | l1 | 2,1 | Capa oculta | a1 = sigmoid(W1 x + b1) | process
node | l2 | 3,1 | Capa de salida | a2 = sigmoid(W2 a1 + b2) | process
node | loss | 4,1 | Pérdida | L = (a2 - y)^2 | store
node | g2 | 4,2 | dL/dz2 | 2(a2 - y) a2 (1 - a2) |
node | w2 | 3,2 | dL/dW2 = dL/dz2 a1 | dL/da1 = dL/dz2 W2 |
node | g1 | 2,2 | dL/dz1 | dL/da1 a1 (1 - a1) |
node | w1 | 1,2 | dL/dW1 = dL/dz1 x | dL/db1 = dL/dz1 |
edge | x | l1 | hacia adelante
edge | l1 | l2 | a1
edge | l2 | loss | a2
edge | loss | g2 | hacia atrás
edge | g2 | w2 |
edge | w2 | g1 |
edge | g1 | w1 |
```

## Números para recordar
type: tips
from: phases/03-deep-learning-core/03-backpropagation/docs/en.md, phases/03-deep-learning-core/05-loss-functions/docs/en.md, phases/03-deep-learning-core/02-multi-layer-networks/docs/en.md

- La derivada de sigmoid alcanza su pico en 0.25 cuando $a = 0.5$.
- Diez capas sigmoid escalan el gradiente a lo sumo $0.25^{10} = 0.000001$.
- MSE que predice 0.5 en una tarea binaria 50/50 da 0.25 y no aprende nada.
- Entropía cruzada da $-\log(0.5) = 0.693$ y $-\log(0.99) = 0.01$.
- Un adivino equivocado y seguro $p = 0.01$ cuesta $-\log(0.01) = 4.6$.
- Un intento a ciegas en 10 clases cuesta $-\log(0.1) = 2.3$.
- La focal loss con $\gamma = 2$ pondera un ejemplo fácil a 0.01 y uno difícil a 0.81.
- Un solo backward da todos los gradientes. Mover cada peso necesita una pasada directa por peso.

## Solución de problemas
type: troubleshooting
from: phases/03-deep-learning-core/01-the-perceptron/docs/en.md, phases/03-deep-learning-core/02-multi-layer-networks/docs/en.md, phases/03-deep-learning-core/03-backpropagation/docs/en.md, phases/03-deep-learning-core/05-loss-functions/docs/en.md, phases/03-deep-learning-core/10-mini-framework/docs/en.md

| Síntoma | Causa | Arreglo |
|---|---|---|
| El perceptrón no converge en XOR | XOR no es separable linealmente | Añade una capa oculta |
| El clasificador da 0.5 para todo | Pérdida MSE en clasificación | Usa entropía cruzada |
| Las primeras capas no aprenden | Sigmoid encoge los gradientes por capa | ReLU (Lección 04), inicialización escalada |
| Pérdida inf o NaN | $\log(0) = -\infty$ | Recorta p a [eps, 1 - eps] |
| `math.exp(1000)` overflow | Entrada grande a sigmoid | Limita a [-500, 500] |
| Gradiente mal para un valor reusado | `=` sobrescribe otras vías | Acumula con `+=` |
| Los gradientes crecen cada paso | Los gradientes viejos se quedan | Llama a `zero_grad()` primero |
| Los resultados de prueba cambian cada corrida | Dropout sigue encendido | Llama a `model.eval()` |

## Preguntas
type: qa
from: phases/03-deep-learning-core/01-the-perceptron/docs/en.md, phases/03-deep-learning-core/02-multi-layer-networks/docs/en.md, phases/03-deep-learning-core/03-backpropagation/docs/en.md, phases/03-deep-learning-core/05-loss-functions/docs/en.md, phases/03-deep-learning-core/10-mini-framework/docs/en.md

- **¿Qué forma tiene W?** Las filas igualan la capa actual. Las columnas igualan la capa anterior.
- **¿Por qué sigmoid y no escalón para entrenar?** Sigmoid es suave, así que existen gradientes.
- **¿Por qué guardar activaciones?** El backward las necesita. La memoria paga una sola pasada.
- **¿Por qué ordenamiento topológico?** Un nodo recibe todo su gradiente antes de pasarlo.
- **¿Por qué `F.cross_entropy` y no softmax y luego log?** Una sola operación es numéricamente estable.
- **¿Por qué `train()` y `eval()`?** Dropout y BatchNorm actúan distinto en cada modo.
- **¿Por qué `zero_grad` es una llamada aparte?** Los gradientes acumulan con `+=` hasta que los reinicias.
