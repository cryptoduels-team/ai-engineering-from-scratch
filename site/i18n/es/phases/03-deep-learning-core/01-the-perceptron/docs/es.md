# El perceptrón

> El perceptrón es el átomo de las redes neuronales. Ábrelo y encontrarás pesos, un sesgo y una decisión.

**Type:** Construir
**Languages:** Python, Julia, Rust
**Prerequisites:** Fase 1 (Intuición de Álgebra Lineal)
**Time:** ~60 minutos

## Objetivos de Aprendizaje

- Implementar un perceptrón desde cero en Python, incluyendo la regla de actualización de pesos y la función de activación escalón
- Explicar por qué un solo perceptrón solo puede resolver problemas linealmente separables y demostrar el caso de fallo con XOR
- Construir un perceptrón multicapa componiendo compuertas OR, NAND y AND para resolver XOR
- Entrenar una red de dos capas con activación sigmoide y retropropagación para aprender XOR automáticamente

## El Problema

Ya conoces los vectores y los productos punto. Sabes que una matriz transforma entradas en salidas. Pero, ¿cómo *aprende* una máquina qué transformación usar?

El perceptrón responde a esto. Es la máquina de aprendizaje más simple posible: tomar algunas entradas, multiplicarlas por pesos, añadir un sesgo y tomar una decisión binaria. Luego ajustar. Eso es todo. Todas las redes neuronales jamás construidas son capas de esta idea apiladas entre sí.

Entender el perceptrón significa entender qué significa realmente "aprender" en código: ajustar números hasta que la salida coincida con la realidad.

## El Concepto

### Una Neurona, Una Decisión

Un perceptrón toma $n$ entradas, multiplica cada una por un peso, las suma, añade un sesgo y pasa el resultado por una función de activación.

```mermaid
graph LR
    x1["x1"] -- "w1" --> sum["Σ(wi*xi) + b"]
    x2["x2"] -- "w2" --> sum
    x3["x3"] -- "w3" --> sum
    bias["bias"] --> sum
    sum --> step["step(z)"]
    step --> out["output (0 or 1)"]
```

La función escalón es brutal: si la suma ponderada más el sesgo es $\ge 0$, produce 1. De lo contrario, produce 0.

```math
\text{step}(z) = \begin{cases} 1 & \text{if } z \ge 0 \\ 0 & \text{if } z < 0 \end{cases}
```

Esto es un clasificador lineal. Los pesos y el sesgo definen una línea (o hiperplano en dimensiones superiores) que divide el espacio de entrada en dos regiones.

### La Frontera de Decisión

Para dos entradas, el perceptrón traza una línea a través del espacio 2D:

```
  x2
  ┤
  │  Class 1        /
  │    (0)          /
  │                /
  │               / w1·x1 + w2·x2 + b = 0
  │              /
  │             /     Class 2
  │            /        (1)
  ┼───────────/──────────── x1
```

Todo lo que está a un lado de la línea produce 0. Todo lo que está al otro lado produce 1. El entrenamiento mueve esta línea hasta que separa correctamente las clases.

### La Regla de Aprendizaje

La regla de aprendizaje del perceptrón es simple:

```
For each training example (x, y_true):
    y_pred = predict(x)
    error = y_true - y_pred

    For each weight:
        w_i = w_i + learning_rate * error * x_i
    bias = bias + learning_rate * error
```

Si la predicción es correcta, $\text{error} = 0$, nada cambia. Si predice 0 pero debería ser 1, los pesos aumentan. Si predice 1 pero debería ser 0, los pesos disminuyen. La tasa de aprendizaje controla cuán grande es cada ajuste.

### El Problema de XOR

Aquí es donde falla. Mira estas compuertas lógicas:

```
AND gate:           OR gate:            XOR gate:
x1  x2  out         x1  x2  out         x1  x2  out
0   0   0           0   0   0           0   0   0
0   1   0           0   1   1           0   1   1
1   0   0           1   0   1           1   0   1
1   1   1           1   1   1           1   1   0
```

AND y OR son linealmente separables: puedes trazar una sola línea para separar los 0 de los 1. XOR no lo es. Ninguna sola línea puede separar [0,1] y [1,0] de [0,0] y [1,1].

```
AND (separable):        XOR (not separable):

  x2                      x2
  1 ┤  0     1            1 ┤  1     0
    │     /                 │
  0 ┤  0 / 0              0 ┤  0     1
    ┼──/──────── x1         ┼──────────── x1
       line works!          no single line works!
```

Este es un límite fundamental. Un solo perceptrón solo puede resolver problemas linealmente separables. Minsky y Papert lo demostraron en 1969 y esto casi mató la investigación en redes neuronales durante una década.

La solución: apilar perceptrones en capas. Un perceptrón multicapa puede resolver XOR combinando dos decisiones lineales en una no lineal.

```figure
perceptron-boundary
```

## Constrúyelo

### Paso 1: La clase Perceptron

```python
class Perceptron:
    def __init__(self, n_inputs, learning_rate=0.1):
        self.weights = [0.0] * n_inputs
        self.bias = 0.0
        self.lr = learning_rate

    def predict(self, inputs):
        total = sum(w * x for w, x in zip(self.weights, inputs))
        total += self.bias
        return 1 if total >= 0 else 0

    def train(self, training_data, epochs=100):
        for epoch in range(epochs):
            errors = 0
            for inputs, target in training_data:
                prediction = self.predict(inputs)
                error = target - prediction
                if error != 0:
                    errors += 1
                    for i in range(len(self.weights)):
                        self.weights[i] += self.lr * error * inputs[i]
                    self.bias += self.lr * error
            if errors == 0:
                print(f"Converged at epoch {epoch + 1}")
                return
        print(f"Did not converge after {epochs} epochs")
```

### Paso 2: Entrenar con compuertas lógicas

```python
and_data = [
    ([0, 0], 0),
    ([0, 1], 0),
    ([1, 0], 0),
    ([1, 1], 1),
]

or_data = [
    ([0, 0], 0),
    ([0, 1], 1),
    ([1, 0], 1),
    ([1, 1], 1),
]

not_data = [
    ([0], 1),
    ([1], 0),
]

print("=== AND Gate ===")
p_and = Perceptron(2)
p_and.train(and_data)
for inputs, _ in and_data:
    print(f"  {inputs} -> {p_and.predict(inputs)}")

print("\n=== OR Gate ===")
p_or = Perceptron(2)
p_or.train(or_data)
for inputs, _ in or_data:
    print(f"  {inputs} -> {p_or.predict(inputs)}")

print("\n=== NOT Gate ===")
p_not = Perceptron(1)
p_not.train(not_data)
for inputs, _ in not_data:
    print(f"  {inputs} -> {p_not.predict(inputs)}")
```

### Paso 3: Observar cómo falla XOR

```python
xor_data = [
    ([0, 0], 0),
    ([0, 1], 1),
    ([1, 0], 1),
    ([1, 1], 0),
]

print("\n=== XOR Gate (single perceptron) ===")
p_xor = Perceptron(2)
p_xor.train(xor_data, epochs=1000)
for inputs, expected in xor_data:
    result = p_xor.predict(inputs)
    status = "OK" if result == expected else "WRONG"
    print(f"  {inputs} -> {result} (expected {expected}) {status}")
```

Nunca convergerá. Esta es la prueba contundente de que un solo perceptrón no puede aprender XOR.

### Paso 4: Resolver XOR con dos capas

El truco: $\text{XOR} = (x_1 \text{ OR } x_2) \text{ AND NOT } (x_1 \text{ AND } x_2)$. Combina tres perceptrones:

```mermaid
graph LR
    x1["x1"] --> OR["OR neuron"]
    x1 --> NAND["NAND neuron"]
    x2["x2"] --> OR
    x2 --> NAND
    OR --> AND["AND neuron"]
    NAND --> AND
    AND --> out["output"]
```

```python
def xor_network(x1, x2):
    or_neuron = Perceptron(2)
    or_neuron.weights = [1.0, 1.0]
    or_neuron.bias = -0.5

    nand_neuron = Perceptron(2)
    nand_neuron.weights = [-1.0, -1.0]
    nand_neuron.bias = 1.5

    and_neuron = Perceptron(2)
    and_neuron.weights = [1.0, 1.0]
    and_neuron.bias = -1.5

    hidden1 = or_neuron.predict([x1, x2])
    hidden2 = nand_neuron.predict([x1, x2])
    output = and_neuron.predict([hidden1, hidden2])
    return output


print("\n=== XOR Gate (multi-layer network) ===")
for inputs, expected in xor_data:
    result = xor_network(inputs[0], inputs[1])
    print(f"  {inputs} -> {result} (expected {expected})")
```

Los cuatro casos correctos. Apilar perceptrones en capas crea fronteras de decisión que ningún perceptrón individual puede producir.

### Paso 5: Entrenar una Red de Dos Capas

El Paso 4 fijó los pesos a mano. Eso funciona para XOR, pero no para problemas reales donde no conoces de antemano los pesos correctos. La solución: reemplazar la función escalón por la sigmoide y aprender los pesos automáticamente mediante retropropagación.

```python
class TwoLayerNetwork:
    def __init__(self, learning_rate=0.5):
        import random
        random.seed(0)
        self.w_hidden = [[random.uniform(-1, 1), random.uniform(-1, 1)] for _ in range(2)]
        self.b_hidden = [random.uniform(-1, 1), random.uniform(-1, 1)]
        self.w_output = [random.uniform(-1, 1), random.uniform(-1, 1)]
        self.b_output = random.uniform(-1, 1)
        self.lr = learning_rate

    def sigmoid(self, x):
        import math
        x = max(-500, min(500, x))
        return 1.0 / (1.0 + math.exp(-x))

    def forward(self, inputs):
        self.inputs = inputs
        self.hidden_outputs = []
        for i in range(2):
            z = sum(w * x for w, x in zip(self.w_hidden[i], inputs)) + self.b_hidden[i]
            self.hidden_outputs.append(self.sigmoid(z))
        z_out = sum(w * h for w, h in zip(self.w_output, self.hidden_outputs)) + self.b_output
        self.output = self.sigmoid(z_out)
        return self.output

    def train(self, training_data, epochs=10000):
        for epoch in range(epochs):
            total_error = 0
            for inputs, target in training_data:
                output = self.forward(inputs)
                error = target - output
                total_error += error ** 2

                d_output = error * output * (1 - output)

                saved_w_output = self.w_output[:]
                hidden_deltas = []
                for i in range(2):
                    h = self.hidden_outputs[i]
                    hd = d_output * saved_w_output[i] * h * (1 - h)
                    hidden_deltas.append(hd)

                for i in range(2):
                    self.w_output[i] += self.lr * d_output * self.hidden_outputs[i]
                self.b_output += self.lr * d_output

                for i in range(2):
                    for j in range(len(inputs)):
                        self.w_hidden[i][j] += self.lr * hidden_deltas[i] * inputs[j]
                    self.b_hidden[i] += self.lr * hidden_deltas[i]
```

```python
net = TwoLayerNetwork(learning_rate=2.0)
net.train(xor_data, epochs=10000)
for inputs, expected in xor_data:
    result = net.forward(inputs)
    predicted = 1 if result >= 0.5 else 0
    print(f"  {inputs} -> {result:.4f} (rounded: {predicted}, expected {expected})")
```

Dos diferencias clave respecto al Paso 4. Primero, la sigmoide reemplaza la función escalón -- es suave, así que existen los gradientes. Segundo, el método `train` propaga el error hacia atrás desde la capa de salida hasta la capa oculta, ajustando cada peso proporcionalmente a su contribución al error. Eso es retropropagación en 20 líneas.

Este es el puente hacia la Lección 03. Las matemáticas detrás de `d_output` y `hidden_deltas` son la regla de la cadena aplicada al grafo de la red. La derivaremos correctamente allí.

## Úsalo

Todo lo que acabas de construir desde cero existe en un solo import:

```python
from sklearn.linear_model import Perceptron as SkPerceptron
import numpy as np

X = np.array([[0,0],[0,1],[1,0],[1,1]])
y = np.array([0, 0, 0, 1])

clf = SkPerceptron(max_iter=100, tol=1e-3)
clf.fit(X, y)
print([clf.predict([x])[0] for x in X])
```

Cinco líneas. Tu clase `Perceptron` de 30 líneas hace lo mismo. La versión de sklearn añade verificaciones de convergencia, múltiples funciones de pérdida y soporte para entradas dispersas -- pero el bucle central es idéntico: suma ponderada, función escalón, actualización de pesos ante el error.

La verdadera diferencia aparece a escala. Lo que cambia en las redes de producción:

- La función escalón se convierte en sigmoide, ReLU u otras activaciones suaves
- Los pesos se aprenden automáticamente mediante retropropagación (Lección 03)
- Las capas se hacen más profundas: 3, 10, 100+ capas
- Se mantiene el mismo principio: cada capa crea nuevas características a partir de las salidas de la capa anterior

Un perceptrón individual solo puede trazar líneas rectas. Apílalos, y podrás dibujar cualquier forma.

## Publícalo

Esta lección produce:
- `outputs/skill-perceptron.md` - una habilidad que cubre cuándo se necesitan arquitecturas de una capa frente a las multicapa

## Ejercicios

1. Entrena un perceptrón en una compuerta NAND (la compuerta universal - cualquier circuito lógico puede construirse a partir de NAND). Verifica que sus pesos y su sesgo formen una frontera de decisión válida.
2. Modifica la clase Perceptron para registrar la frontera de decisión ($w_1 x_1 + w_2 x_2 + b = 0$) en cada época. Imprime cómo se desplaza la línea durante el entrenamiento con la compuerta AND.
3. Construye un perceptrón de 3 entradas que produzca 1 solo cuando al menos 2 de las 3 entradas son 1 (una función de voto por mayoría). ¿Es esto linealmente separable? ¿Por qué?

## Términos Clave

| Término | Lo que dice la gente | Lo que realmente significa |
|------|----------------|----------------------|
| Perceptrón | "Una neurona falsa" | Un clasificador lineal: producto punto de entradas y pesos, más sesgo, a través de una función escalón |
| Peso | "Cuán importante es una entrada" | Un multiplicador que escala la contribución de cada entrada a la decisión |
| Sesgo | "El umbral" | Una constante que desplaza la frontera de decisión, permitiendo que el perceptrón se active incluso con entradas cero |
| Función de activación | "Lo que aplasta los valores" | Una función aplicada después de la suma ponderada - función escalón para perceptrones, sigmoide/ReLU para redes modernas |
| Linealmente separable | "Puedes trazar una línea entre ellos" | Un conjunto de datos donde un solo hiperplano puede separar perfectamente las clases |
| Problema de XOR | "Lo que los perceptrones no pueden hacer" | Prueba de que las redes de una sola capa no pueden aprender funciones no linealmente separables |
| Frontera de decisión | "Donde el clasificador cambia" | El hiperplano $w \cdot x + b = 0$ que divide el espacio de entrada en dos clases |
| Perceptrón multicapa | "Una red neuronal de verdad" | Perceptrones apilados en capas, donde la salida de cada capa alimenta la entrada de la siguiente capa |

## Lecturas Adicionales

- Frank Rosenblatt, "The Perceptron: A Probabilistic Model for Information Storage and Organization in the Brain" (1958) -- el artículo original que lo inició todo
- Minsky & Papert, "Perceptrons" (1969) -- el libro que demostró que XOR era insoluble para las redes de una sola capa y que mató la investigación sobre perceptrones durante una década
- Michael Nielsen, "Neural Networks and Deep Learning", Capítulo 1 (http://neuralnetworksanddeeplearning.com/) -- gratis en línea, la mejor explicación visual de cómo los perceptrones se componen en redes