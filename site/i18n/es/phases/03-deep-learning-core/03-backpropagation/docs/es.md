# Retropropagación desde cero

> La retropropagación es el algoritmo que hace posible el aprendizaje. Sin ella, las redes neuronales no son más que generadores de números aleatorios caros.

**Type:** Build
**Languages:** Python, Julia, Rust
**Prerequisites:** Lección 03.02 (Redes multicapa)
**Time:** ~120 minutos

## Objetivos de aprendizaje

- Implementar un motor de autograd basado en Value que construye un grafo computacional y calcula gradientes mediante ordenamiento topológico
- Derivar el pase hacia atrás para la suma, la multiplicación y la sigmoide usando la regla de la cadena
- Entrenar una red multicapa en XOR y clasificación circular usando únicamente tu motor de retropropagación escrito desde cero
- Identificar el problema del gradiente desvaneciente en redes profundas con sigmoide y explicar por qué los gradientes se reducen exponencialmente

## El problema

Tu red tiene una única capa oculta con 768 entradas y 3072 salidas. Son 2,359,296 pesos. Hizo una predicción incorrecta. ¿Qué pesos causaron el error? Probar cada peso individualmente significa 2.3 millones de pases hacia adelante. La retropropagación calcula los 2.3 millones de gradientes en un único pase hacia atrás. Eso no es una optimización. Es la diferencia entre lo entrenable y lo imposible.

El enfoque ingenuo: tomar un peso, moverlo una cantidad minúscula, ejecutar de nuevo el pase hacia adelante y medir si la pérdida subió o bajó. Eso te da el gradiente de ese peso. Ahora hazlo para cada peso de la red. Multiplica por miles de pasos de entrenamiento y millones de puntos de datos. Necesitarías tiempo geológico para entrenar algo útil.

La retropropagación resuelve esto. Un pase hacia adelante, un pase hacia atrás, todos los gradientes calculados. El truco es la regla de la cadena del cálculo, aplicada sistemáticamente a un grafo computacional. Este es el algoritmo que hizo práctico el aprendizaje profundo. Sin él, seguiríamos atascados en problemas de juguete.

## El concepto

### La regla de la cadena, aplicada a las redes

Viste la regla de la cadena en la Fase 01, Lección 05. Repaso rápido: si $y = f(g(x))$, entonces $\frac{dy}{dx} = f'(g(x)) \cdot g'(x)$. Multiplicas las derivadas a lo largo de la cadena.

En una red neuronal, la "cadena" es la secuencia de operaciones desde la entrada hasta la pérdida. Cada capa aplica pesos, suma sesgos y pasa por una activación. La función de pérdida compara la salida final con el objetivo. La retropropagación recorre esta cadena hacia atrás, calculando cómo contribuyó cada operación al error.

### Grafos computacionales

Cada pase hacia adelante construye un grafo. Cada nodo es una operación (multiplicar, sumar, sigmoide). Cada arista lleva un valor hacia adelante y un gradiente hacia atrás.

```mermaid
graph LR
    x["x"] --> mul["*"]
    w["w"] --> mul
    mul -- "z1 = w*x" --> add["+"]
    b["b"] --> add
    add -- "z2 = z1 + b" --> sig["sigmoid"]
    sig -- "a = sigmoid(z2)" --> loss["Loss"]
    y["target"] --> loss
```

Pase hacia adelante: los valores fluyen de izquierda a derecha. $x$ y $w$ producen $z_1 = w x$. Suma $b$ para obtener $z_2$. La sigmoide da la activación $a$. Compara $a$ con el objetivo $y$ usando la función de pérdida.

Pase hacia atrás: los gradientes fluyen de derecha a izquierda. Comienza con $\partial L/\partial a$ (cómo cambia la pérdida con respecto a la activación). Multiplica por $\partial a/\partial z_2$ (la derivada de la sigmoide). Eso da $\partial L/\partial z_2$. Se divide en $\partial L/\partial b$ (que es igual a $\partial L/\partial z_2$, ya que $z_2 = z_1 + b$) y $\partial L/\partial z_1$. Luego $\partial L/\partial w = \partial L/\partial z_1 \cdot x$ y $\partial L/\partial x = \partial L/\partial z_1 \cdot w$.

Cada nodo del grafo tiene un único trabajo durante el pase hacia atrás: tomar el gradiente que llega desde arriba, multiplicarlo por su derivada local y pasarlo hacia abajo.

### Pase hacia adelante vs. pase hacia atrás

```mermaid
graph TB
    subgraph Forward["Forward Pass"]
        direction LR
        f1["Input x"] --> f2["z = Wx + b"]
        f2 --> f3["a = sigmoid(z)"]
        f3 --> f4["Loss = (a - y)^2"]
    end
    subgraph Backward["Backward Pass"]
        direction RL
        b4["dL/dL = 1"] --> b3["dL/da = 2(a-y)"]
        b3 --> b2["dL/dz = dL/da * a(1-a)"]
        b2 --> b1["dL/dW = dL/dz * x\ndL/db = dL/dz"]
    end
    Forward --> Backward
```

El pase hacia adelante almacena cada valor intermedio: z, a, las entradas de cada capa. El pase hacia atrás necesita estos valores almacenados para calcular los gradientes. Este es el compromiso entre memoria y cómputo en el corazón de la retropropagación. Intercambias memoria (almacenar activaciones) por velocidad (un pase en lugar de millones).

### Flujo de gradiente a través de una red

Para una red de 3 capas, los gradientes se encadenan a través de cada capa:

```mermaid
graph RL
    L["Loss"] -- "dL/da3" --> L3["Layer 3\na3 = sigmoid(z3)"]
    L3 -- "dL/dz3 = dL/da3 * sigmoid'(z3)" --> L2["Layer 2\na2 = sigmoid(z2)"]
    L2 -- "dL/dz2 = dL/da2 * sigmoid'(z2)" --> L1["Layer 1\na1 = sigmoid(z1)"]
    L1 -- "dL/dz1 = dL/da1 * sigmoid'(z1)" --> I["Input"]
```

En cada capa, el gradiente se multiplica por la derivada de la sigmoide. La derivada de la sigmoide es $a(1 - a)$, que alcanza un máximo de 0.25 (cuando $a = 0.5$). A tres capas de profundidad, el gradiente se ha multiplicado como máximo por $0.25^3 = 0.0156$. A diez capas de profundidad: $0.25^{10} = 0.000001$.

### Gradientes desvanecientes

Este es el problema del gradiente desvaneciente. La sigmoide comprime su salida entre 0 y 1. Su derivada siempre es menor que 0.25. Apila suficientes capas sigmoide y los gradientes se reducen a nada. Las primeras capas apenas aprenden porque reciben gradientes cercanos a cero.

```
sigmoid(z):     Output range [0, 1]
sigmoid'(z):    Max value 0.25 (at z = 0)

After 5 layers:   gradient * 0.25^5 = 0.001x original
After 10 layers:  gradient * 0.25^10 = 0.000001x original
```

Por eso las redes sigmoide profundas son casi imposibles de entrenar. La solución -- ReLU y sus variantes -- es el tema de la Lección 04. Por ahora, entiende que la retropropagación funciona perfectamente. El problema está en aquello que atraviesa.

### Derivar los gradientes para una red de 2 capas

Matemáticas concretas para una red con entrada $x$, capa oculta con sigmoide, capa de salida con sigmoide y pérdida MSE.

Pase hacia adelante:

```math
\begin{aligned}
z_1 &= W_1 x + b_1 \\
a_1 &= \text{sigmoid}(z_1) \\
z_2 &= W_2 a_1 + b_2 \\
a_2 &= \text{sigmoid}(z_2) \\
L &= (a_2 - y)^2
\end{aligned}
```

Pase hacia atrás (aplicando la regla de la cadena paso a paso):

```math
\begin{aligned}
\frac{\partial L}{\partial a_2} &= 2(a_2 - y) \\
\frac{\partial a_2}{\partial z_2} &= a_2 (1 - a_2) \\
\frac{\partial L}{\partial z_2} &= \frac{\partial L}{\partial a_2} \cdot \frac{\partial a_2}{\partial z_2} = 2(a_2 - y) \cdot a_2 (1 - a_2) \\[6pt]
\frac{\partial L}{\partial W_2} &= \frac{\partial L}{\partial z_2} \cdot a_1 \\
\frac{\partial L}{\partial b_2} &= \frac{\partial L}{\partial z_2} \\[6pt]
\frac{\partial L}{\partial a_1} &= \frac{\partial L}{\partial z_2} \cdot W_2 \\
\frac{\partial a_1}{\partial z_1} &= a_1 (1 - a_1) \\
\frac{\partial L}{\partial z_1} &= \frac{\partial L}{\partial a_1} \cdot \frac{\partial a_1}{\partial z_1} \\[6pt]
\frac{\partial L}{\partial W_1} &= \frac{\partial L}{\partial z_1} \cdot x \\
\frac{\partial L}{\partial b_1} &= \frac{\partial L}{\partial z_1}
\end{aligned}
```

Cada gradiente es un producto de derivadas locales rastreadas hacia atrás desde la pérdida. Eso es toda la retropropagación.

```figure
backprop-vanishing
```

## Constrúyelo

### Paso 1: El nodo Value

Cada número en nuestro cómputo se convierte en un Value. Guarda sus datos, su gradiente y cómo fue creado (así sabe cómo calcular los gradientes hacia atrás).

```python
class Value:
    def __init__(self, data, children=(), op=''):
        self.data = data
        self.grad = 0.0
        self._backward = lambda: None
        self._children = set(children)
        self._op = op

    def __repr__(self):
        return f"Value(data={self.data:.4f}, grad={self.grad:.4f})"
```

Aún sin gradiente (0.0). Aún sin función de backward (no-op). `_children` rastrea qué Values produjeron este, para que podamos ordenar topológicamente el grafo más adelante.

### Paso 2: Operaciones con funciones de backward

Cada operación crea un nuevo Value y define cómo fluyen los gradientes hacia atrás a través de él.

```python
def __add__(self, other):
    other = other if isinstance(other, Value) else Value(other)
    out = Value(self.data + other.data, (self, other), '+')

    def _backward():
        self.grad += out.grad
        other.grad += out.grad

    out._backward = _backward
    return out

def __mul__(self, other):
    other = other if isinstance(other, Value) else Value(other)
    out = Value(self.data * other.data, (self, other), '*')

    def _backward():
        self.grad += other.data * out.grad
        other.grad += self.data * out.grad

    out._backward = _backward
    return out
```

Para la suma: $\partial(a+b)/\partial a = 1$, $\partial(a+b)/\partial b = 1$. Así ambas entradas reciben el gradiente de la salida directamente.

Para la multiplicación: $\partial(ab)/\partial a = b$, $\partial(ab)/\partial b = a$. Cada entrada recibe el valor de la otra multiplicado por el gradiente de la salida.

El `+=` es clave. Un Value puede usarse en múltiples operaciones. Su gradiente es la suma de los gradientes de todos los caminos.

### Paso 3: Sigmoide y pérdida

```python
import math

def sigmoid(self):
    x = self.data
    x = max(-500, min(500, x))
    s = 1.0 / (1.0 + math.exp(-x))
    out = Value(s, (self,), 'sigmoid')

    def _backward():
        self.grad += (s * (1 - s)) * out.grad

    out._backward = _backward
    return out
```

Derivada de la sigmoide: $\text{sigmoid}(x) \cdot (1 - \text{sigmoid}(x))$. Calculamos $\text{sigmoid}(x) = s$ durante el pase hacia adelante. Reutilízalo. Sin trabajo extra.

```python
def mse_loss(predicted, target):
    diff = predicted + Value(-target)
    return diff * diff
```

MSE para una única salida: $(\text{predicted} - \text{target})^2$. Expresamos la resta como una suma con un Value negado.

### Paso 4: Pase hacia atrás

El ordenamiento topológico garantiza que procesemos los nodos en el orden correcto -- el gradiente de un nodo está totalmente acumulado antes de propagarlo a través de él.

```python
def backward(self):
    topo = []
    visited = set()

    def build_topo(v):
        if v not in visited:
            visited.add(v)
            for child in v._children:
                build_topo(child)
            topo.append(v)

    build_topo(self)
    self.grad = 1.0
    for v in reversed(topo):
        v._backward()
```

Comienza en la pérdida (gradiente = 1.0, ya que $dL/dL = 1$). Recorre el grafo ordenado hacia atrás. El `_backward` de cada nodo empuja los gradientes hacia sus hijos.

### Paso 5: Capa y red

```python
import random

class Neuron:
    def __init__(self, n_inputs):
        scale = (2.0 / n_inputs) ** 0.5
        self.weights = [Value(random.uniform(-scale, scale)) for _ in range(n_inputs)]
        self.bias = Value(0.0)

    def __call__(self, x):
        act = sum((wi * xi for wi, xi in zip(self.weights, x)), self.bias)
        return act.sigmoid()

    def parameters(self):
        return self.weights + [self.bias]


class Layer:
    def __init__(self, n_inputs, n_outputs):
        self.neurons = [Neuron(n_inputs) for _ in range(n_outputs)]

    def __call__(self, x):
        out = [n(x) for n in self.neurons]
        return out[0] if len(out) == 1 else out

    def parameters(self):
        params = []
        for n in self.neurons:
            params.extend(n.parameters())
        return params


class Network:
    def __init__(self, sizes):
        self.layers = []
        for i in range(len(sizes) - 1):
            self.layers.append(Layer(sizes[i], sizes[i + 1]))

    def __call__(self, x):
        for layer in self.layers:
            x = layer(x)
            if not isinstance(x, list):
                x = [x]
        return x[0] if len(x) == 1 else x

    def parameters(self):
        params = []
        for layer in self.layers:
            params.extend(layer.parameters())
        return params

    def zero_grad(self):
        for p in self.parameters():
            p.grad = 0.0
```

Una Neuron recibe las entradas, calcula la suma ponderada + el sesgo y aplica sigmoide. La inicialización de pesos escala por $\sqrt{2/n_{\text{inputs}}}$ para evitar la saturación de la sigmoide en redes más profundas. Una Layer es una lista de Neurons. Una Network es una lista de Layers. El método `parameters()` recopila todos los Values entrenables para que podamos actualizarlos.

### Paso 6: Entrenar en XOR

```python
random.seed(42)
net = Network([2, 4, 1])

xor_data = [
    ([0.0, 0.0], 0.0),
    ([0.0, 1.0], 1.0),
    ([1.0, 0.0], 1.0),
    ([1.0, 1.0], 0.0),
]

learning_rate = 1.0

for epoch in range(1000):
    total_loss = Value(0.0)
    for inputs, target in xor_data:
        x = [Value(i) for i in inputs]
        pred = net(x)
        loss = mse_loss(pred, target)
        total_loss = total_loss + loss

    net.zero_grad()
    total_loss.backward()

    for p in net.parameters():
        p.data -= learning_rate * p.grad

    if epoch % 100 == 0:
        print(f"Epoch {epoch:4d} | Loss: {total_loss.data:.6f}")

print("\nXOR Results:")
for inputs, target in xor_data:
    x = [Value(i) for i in inputs]
    pred = net(x)
    print(f"  {inputs} -> {pred.data:.4f} (expected {target})")
```

Observa cómo disminuye la pérdida. De predicciones aleatorias a salidas XOR correctas, impulsado por completo por la retropropagación, que calcula gradientes y ajusta los pesos en la dirección correcta.

### Paso 7: Clasificación circular

En la Lección 02, ajustaste a mano los pesos para la clasificación circular. Ahora deja que la red los aprenda.

```python
random.seed(7)

def generate_circle_data(n=100):
    data = []
    for _ in range(n):
        x1 = random.uniform(-1.5, 1.5)
        x2 = random.uniform(-1.5, 1.5)
        label = 1.0 if x1 * x1 + x2 * x2 < 1.0 else 0.0
        data.append(([x1, x2], label))
    return data

circle_data = generate_circle_data(80)

circle_net = Network([2, 8, 1])
learning_rate = 0.5

for epoch in range(2000):
    random.shuffle(circle_data)
    total_loss_val = 0.0
    for inputs, target in circle_data:
        x = [Value(i) for i in inputs]
        pred = circle_net(x)
        loss = mse_loss(pred, target)
        circle_net.zero_grad()
        loss.backward()
        for p in circle_net.parameters():
            p.data -= learning_rate * p.grad
        total_loss_val += loss.data

    if epoch % 200 == 0:
        correct = 0
        for inputs, target in circle_data:
            x = [Value(i) for i in inputs]
            pred = circle_net(x)
            predicted_class = 1.0 if pred.data > 0.5 else 0.0
            if predicted_class == target:
                correct += 1
        accuracy = correct / len(circle_data) * 100
        print(f"Epoch {epoch:4d} | Loss: {total_loss_val:.4f} | Accuracy: {accuracy:.1f}%")
```

Aquí usamos SGD en línea -- actualizamos los pesos después de cada muestra en lugar de acumular el lote completo. Esto rompe la simetría más rápido y evita la saturación de la sigmoide sobre el paisaje completo de la pérdida. Barajar los datos en cada época impide que la red memorice el orden.

Sin ajuste manual. La red descubre por sí misma la frontera de decisión circular. Ese es el poder de la retropropagación: tú defines la arquitectura, la función de pérdida y los datos. El algoritmo deduce los pesos.

## Úsalo

PyTorch hace todo lo anterior en unas pocas líneas. La idea central es idéntica -- autograd construye un grafo computacional durante el pase hacia adelante y lo recorre hacia atrás para calcular los gradientes.

```python
import torch
import torch.nn as nn

model = nn.Sequential(
    nn.Linear(2, 4),
    nn.Sigmoid(),
    nn.Linear(4, 1),
    nn.Sigmoid(),
)
optimizer = torch.optim.SGD(model.parameters(), lr=1.0)
criterion = nn.MSELoss()

X = torch.tensor([[0,0],[0,1],[1,0],[1,1]], dtype=torch.float32)
y = torch.tensor([[0],[1],[1],[0]], dtype=torch.float32)

for epoch in range(1000):
    pred = model(X)
    loss = criterion(pred, y)
    optimizer.zero_grad()
    loss.backward()
    optimizer.step()

print("PyTorch XOR Results:")
with torch.no_grad():
    for i in range(4):
        pred = model(X[i])
        print(f"  {X[i].tolist()} -> {pred.item():.4f} (expected {y[i].item()})")
```

`loss.backward()` es tu `total_loss.backward()`. `optimizer.step()` es tu `p.data -= lr * p.grad` manual. `optimizer.zero_grad()` es tu `net.zero_grad()`. El mismo algoritmo, una implementación de grado industrial. PyTorch gestiona la aceleración por GPU, la precisión mixta, el gradient checkpointing y cientos de tipos de capas. Pero el pase hacia atrás es la misma regla de la cadena aplicada al mismo grafo computacional.

El entrenamiento ejecuta el pase hacia adelante, después el pase hacia atrás y luego actualiza los pesos. La inferencia ejecuta únicamente el pase hacia adelante. Sin gradientes, sin actualizaciones. Esta distinción importa porque la inferencia es lo que ocurre en producción. Cuando llamas a una API como Claude o GPT, estás ejecutando inferencia -- tu prompt fluye hacia adelante a través de la red y los tokens salen por el otro extremo. Ningún peso cambia. Entender la retropropagación importa porque dio forma a cada peso de esa red.

## Publícalo

Esta lección produce:
- `outputs/prompt-gradient-debugger.md` -- un prompt reutilizable para diagnosticar problemas de gradiente (desvanecimiento, explosión, NaN) en cualquier red neuronal

## Ejercicios

1. Añade un método `__sub__` a la clase Value $(a - b = a + (-1 \cdot b))$. Luego implementa un método `__neg__`. Verifica que los gradientes sean correctos comparándolos con el cálculo manual para una expresión simple como $(a - b)^2$.

2. Añade un método `relu` a Value (salida $\max(0, x)$, la derivada es 1 si $x \gt 0$, y 0 en caso contrario). Reemplaza la sigmoide por relu en las capas ocultas y entrena de nuevo en XOR. Compara la velocidad de convergencia. Deberías ver un entrenamiento más rápido -- esto anticipa la Lección 04.

3. Implementa un método `__pow__` en Value para potencias enteras. Úsalo para reemplazar `mse_loss` con una expresión adecuada `(predicted - target) ** 2`. Verifica que los gradientes coincidan con la implementación original.

4. Añade recorte de gradientes al bucle de entrenamiento: después de llamar a `backward()`, recorta todos los gradientes a [-1, 1]. Entrena una red más profunda (4 capas o más con sigmoide) y compara las curvas de pérdida con y sin recorte. Esta es tu primera defensa contra los gradientes que explotan.

5. Construye una visualización: después de entrenar en XOR, imprime el gradiente de cada parámetro de la red. Identifica qué capa tiene los gradientes más pequeños. Esto demuestra el problema del gradiente desvaneciente que leíste en la sección de Concepto.

## Términos clave

| Término | Lo que dice la gente | Lo que realmente significa |
|------|----------------------|----------------------|
| Retropropagación | "La red aprende" | Un algoritmo que calcula $\partial L/\partial w$ para cada peso aplicando la regla de la cadena hacia atrás a través del grafo computacional |
| Grafo computacional | "La estructura de la red" | Un grafo dirigido acíclico donde los nodos son operaciones y las aristas llevan valores (hacia adelante) y gradientes (hacia atrás) |
| Regla de la cadena | "Multiplica las derivadas" | Si $y = f(g(x))$, entonces $\frac{dy}{dx} = f'(g(x)) \cdot g'(x)$ -- la base matemática de la retropropagación |
| Gradiente | "La dirección de máximo ascenso" | La derivada parcial de la pérdida con respecto a un parámetro -- te dice cómo cambiar ese parámetro para reducir la pérdida |
| Gradiente desvaneciente | "Las redes profundas no aprenden" | Los gradientes se reducen exponencialmente a medida que se propagan por capas con activaciones saturantes como la sigmoide |
| Pase hacia adelante | "Ejecutar la red" | Calcular la salida a partir de las entradas aplicando secuencialmente las operaciones de cada capa y almacenando los valores intermedios |
| Pase hacia atrás | "Calcular los gradientes" | Recorrer el grafo computacional en orden inverso, acumulando gradientes en cada nodo usando la regla de la cadena |
| Tasa de aprendizaje | "Qué tan rápido aprende" | Un escalar que controla el tamaño del paso al actualizar los pesos: $w_{\text{new}} = w_{\text{old}} - \text{lr} \cdot \text{gradient}$ |
| Ordenamiento topológico | "El orden correcto" | Un ordenamiento de los nodos del grafo en el que cada nodo aparece después de todos los nodos de los que depende -- garantiza que los gradientes estén completamente acumulados antes de la propagación |
| Autograd | "Diferenciación automática" | Un sistema que construye grafos computacionales durante el cálculo hacia adelante y calcula gradientes automáticamente -- es lo que hace el motor de PyTorch |

## Lecturas adicionales

- Rumelhart, Hinton & Williams, "Learning representations by back-propagating errors" (1986) -- el artículo que popularizó la retropropagación y desbloqueó el entrenamiento de redes multicapa
- 3Blue1Brown, serie "Neural Networks" (https://www.youtube.com/playlist?list=PLZHQObOWTQDNU6R1_67000Dx_ZCJB-3pi) -- la mejor explicación visual de la retropropagación y del flujo de gradientes a través de las redes