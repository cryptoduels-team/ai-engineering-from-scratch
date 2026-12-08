# Redes multicapa y pase hacia adelante

> Una neurona traza una línea. Apílalas, y podrás dibujar cualquier cosa.

**Type:** Build
**Languages:** Python, TypeScript
**Prerequisites:** Fase 01 (Fundamentos matemáticos), Lección 03.01 (El perceptrón)
**Time:** ~90 minutos

## Objetivos de aprendizaje

- Construir una red multicapa desde cero con clases Layer y Network que realicen un pase hacia adelante completo
- Rastrear las dimensiones de las matrices a través de cada capa de una red e identificar discrepancias de formas
- Explicar cómo apilar activaciones no lineales permite a una red aprender fronteras de decisión curvas
- Resolver el problema XOR usando una arquitectura 2-2-1 con pesos sigmoides ajustados a mano

## El problema

Una sola neurona es un trazador de líneas. Eso es todo. Una línea recta a través de tus datos. Cada problema real en IA -- reconocimiento de imágenes, comprensión del lenguaje, jugar Go -- requiere curvas. Apilar neuronas en capas es la forma de obtener curvas.

En 1969, Minsky y Papert demostraron que esta limitación era fatal: una red de una sola capa no puede aprender XOR. No "le cuesta aprender" -- matemáticamente no puede. La tabla de verdad de XOR coloca [0,1] y [1,0] a un lado, y [0,0] y [1,1] al otro. Ninguna línea única los separa.

Esto eliminó la financiación de las redes neuronales durante más de una década. La solución era obvia en retrospectiva: dejar de usar una sola capa. Apilar neuronas en capas. Deja que la primera capa recorte el espacio de entrada en nuevas características, y deja que la segunda capa combine esas características en decisiones que una sola línea no podría tomar.

Ese apilamiento es la red multicapa. Es el fundamento de cada modelo de deep learning en producción hoy en día. El pase hacia adelante -- los datos fluyendo desde la entrada a través de las capas ocultas hasta la salida -- es lo primero que necesitas construir antes de que cualquier otra cosa funcione.

## El concepto

### Capas: entrada, oculta y salida

Una red multicapa tiene tres tipos de capas:

**Capa de entrada** -- no es realmente una capa. Contiene tus datos crudos. Dos características significan dos nodos de entrada. Aquí no se realiza ningún cálculo.

**Capas ocultas** -- donde ocurre el trabajo. Cada neurona toma todas las salidas de la capa anterior, aplica pesos y un sesgo, y luego pasa el resultado a través de una función de activación. "Ocultas" porque nunca ves estos valores directamente en los datos de entrenamiento.

**Capa de salida** -- la respuesta final. Para clasificación binaria, una neurona con sigmoide. Para multiclase, una neurona por clase.

```mermaid
graph LR
    subgraph Input["Input Layer"]
        x1["x1"]
        x2["x2"]
    end
    subgraph Hidden["Hidden Layer (3 neurons)"]
        h1["h1"]
        h2["h2"]
        h3["h3"]
    end
    subgraph Output["Output Layer"]
        y["y"]
    end
    x1 --> h1
    x1 --> h2
    x1 --> h3
    x2 --> h1
    x2 --> h2
    x2 --> h3
    h1 --> y
    h2 --> y
    h3 --> y
```

Esta es una red 2-3-1. Dos entradas, tres neuronas ocultas, una salida. Cada conexión lleva un peso. Cada neurona (excepto la de entrada) lleva un sesgo.

Cada capa produce un vector de números llamado estado oculto. Para el texto, los estados ocultos aumentan la dimensionalidad -- codifican una palabra como 768 números para capturar el significado semántico. Para las imágenes, la reducen -- comprimen millones de píxeles en una representación manejable. El estado oculto es donde vive el aprendizaje.

### Neuronas y activaciones

Cada neurona hace tres cosas:

1. Multiplicar cada entrada por su peso correspondiente
2. Sumar todos los productos y añadir un sesgo
3. Pasar la suma a través de una función de activación

Por ahora, la activación es sigmoide:

```math
\text{sigmoid}(z) = \frac{1}{1 + e^{-z}}
```

La sigmoide comprime cualquier número al rango (0, 1). Las entradas positivas grandes empujan hacia 1. Las entradas negativas grandes empujan hacia 0. Cero se mapea a 0.5. Esta curva suave es lo que hace posible el aprendizaje -- a diferencia del escalón duro del perceptrón, la sigmoide tiene gradiente en todas partes.

### Pase hacia adelante: cómo fluyen los datos

El pase hacia adelante empuja los datos de entrada a través de la red, capa por capa, hasta que alcanza la salida. No ocurre aprendizaje durante el pase hacia adelante. Es cálculo puro: multiplicar, sumar, activar, repetir.

```mermaid
graph TD
    X["Input: [x1, x2]"] --> WH["Multiply by Weight Matrix W1 (2x3)"]
    WH --> BH["Add Bias Vector b1 (3,)"]
    BH --> AH["Apply sigmoid to each element"]
    AH --> H["Hidden Output: [h1, h2, h3]"]
    H --> WO["Multiply by Weight Matrix W2 (3x1)"]
    WO --> BO["Add Bias Vector b2 (1,)"]
    BO --> AO["Apply sigmoid"]
    AO --> Y["Output: y"]
```

En cada capa suceden tres operaciones en secuencia:

```math
\begin{aligned}
z &= W \cdot \text{input} + b \quad \text{(linear transformation)} \\
a &= \text{sigmoid}(z) \quad \text{(activation)}
\end{aligned}
```

La salida de una capa se convierte en la entrada de la siguiente. Ese es todo el pase hacia adelante.

### Dimensiones de las matrices

Rastrear las dimensiones es la habilidad de depuración más importante en todo el deep learning. Aquí está la red 2-3-1:

| Paso | Operación | Dimensiones | Forma del resultado |
|------|-----------|------------|-------------|
| Entrada | $x$ | -- | (2,) |
| Lineal oculta | $W_1 x + b_1$ | $W_1$: (3, 2), $b_1$: (3,) | (3,) |
| Activación oculta | $\text{sigmoid}(z_1)$ | -- | (3,) |
| Lineal de salida | $W_2 h + b_2$ | $W_2$: (1, 3), $b_2$: (1,) | (1,) |
| Activación de salida | $\text{sigmoid}(z_2)$ | -- | (1,) |

La regla: la matriz de pesos $W$ en la capa $k$ tiene la forma (neuronas_de_capa_k, neuronas_de_capa_k_menos_1). Las filas coinciden con la capa actual. Las columnas coinciden con la capa anterior. Si las formas no encajan, tienes un error.

### Teorema de aproximación universal

En 1989, George Cybenko demostró algo notable: una red neuronal con una sola capa oculta y suficientes neuronas puede aproximar cualquier función continua con cualquier precisión deseada.

Esto no significa que una sola capa oculta sea siempre la mejor opción. Significa que la arquitectura es teóricamente capaz. En la práctica, las redes más profundas (más capas, menos neuronas por capa) aprenden las mismas funciones con muchos menos parámetros totales que las redes superficiales y anchas. Por eso funciona el deep learning.

La intuición: cada neurona de la capa oculta aprende un "bulto" o característica. Suficientes bultos colocados en los lugares correctos pueden aproximar cualquier curva suave. Más neuronas, más bultos, mejor aproximación.

```mermaid
graph LR
    subgraph FewNeurons["4 Hidden Neurons"]
        A["Rough approximation"]
    end
    subgraph MoreNeurons["16 Hidden Neurons"]
        B["Close approximation"]
    end
    subgraph ManyNeurons["64 Hidden Neurons"]
        C["Near-perfect fit"]
    end
    FewNeurons --> MoreNeurons --> ManyNeurons
```

### Componibilidad

Las redes neuronales son componibles. Puedes apilarlas, encadenarlas, ejecutarlas en paralelo. Un modelo Whisper usa una red encoder para procesar audio y una red decoder separada para generar texto. Los LLM modernos son decoder-only. BERT es encoder-only. T5 es encoder-decoder. La elección de arquitectura define lo que el modelo puede hacer.

```figure
mlp-forward
```

## Constrúyelo

Python puro. Sin numpy. Cada operación de matrices escrita desde cero.

### Paso 1: Activación sigmoide

```python
import math

def sigmoid(x):
    x = max(-500.0, min(500.0, x))
    return 1.0 / (1.0 + math.exp(-x))
```

El recorte (clamp) a [-500, 500] evita el desbordamiento. `math.exp(500)` es grande pero finito. `math.exp(1000)` es infinito.

### Paso 2: La clase Layer

La operación más importante en todo el deep learning es la multiplicación de matrices. Cada capa, cada cabeza de atención, cada pase hacia adelante -- todo se reduce a matmuls. Una capa lineal toma un vector de entrada, lo multiplica por una matriz de pesos y añade un vector de sesgo: $y = Wx + b$. Esa única ecuación es el 90% del cómputo en una red neuronal.

Una capa contiene una matriz de pesos y un vector de sesgo. Su método forward toma un vector de entrada y devuelve la salida activada.

```python
class Layer:
    def __init__(self, n_inputs, n_neurons, weights=None, biases=None):
        if weights is not None:
            self.weights = weights
        else:
            import random
            self.weights = [
                [random.uniform(-1, 1) for _ in range(n_inputs)]
                for _ in range(n_neurons)
            ]
        if biases is not None:
            self.biases = biases
        else:
            self.biases = [0.0] * n_neurons

    def forward(self, inputs):
        self.last_input = inputs
        self.last_output = []
        for neuron_idx in range(len(self.weights)):
            z = sum(
                w * x for w, x in zip(self.weights[neuron_idx], inputs)
            )
            z += self.biases[neuron_idx]
            self.last_output.append(sigmoid(z))
        return self.last_output
```

La matriz de pesos tiene forma (n_neurons, n_inputs). Cada fila son los pesos de una neurona para todas las entradas. El método forward itera sobre las neuronas, calcula la suma ponderada más el sesgo, aplica la sigmoide y recopila los resultados.

### Paso 3: La clase Network

Una red es una lista de capas. El pase hacia adelante las encadena: la salida de la capa $k$ alimenta a la capa $k+1$.

```python
class Network:
    def __init__(self, layers):
        self.layers = layers

    def forward(self, inputs):
        current = inputs
        for layer in self.layers:
            current = layer.forward(current)
        return current
```

Ese es el pase hacia adelante completo. Cuatro líneas de lógica. Los datos entran, fluyen a través de cada capa y salen por el otro lado.

### Paso 4: XOR con pesos ajustados a mano

En la Lección 01, resolvimos XOR combinando perceptrones OR, NAND y AND. Ahora haz lo mismo con nuestras clases Layer y Network. La arquitectura 2-2-1: dos entradas, dos neuronas ocultas, una salida.

```python
hidden = Layer(
    n_inputs=2,
    n_neurons=2,
    weights=[[20.0, 20.0], [-20.0, -20.0]],
    biases=[-10.0, 30.0],
)

output = Layer(
    n_inputs=2,
    n_neurons=1,
    weights=[[20.0, 20.0]],
    biases=[-30.0],
)

xor_net = Network([hidden, output])

xor_data = [
    ([0, 0], 0),
    ([0, 1], 1),
    ([1, 0], 1),
    ([1, 1], 0),
]

for inputs, expected in xor_data:
    result = xor_net.forward(inputs)
    predicted = 1 if result[0] >= 0.5 else 0
    print(f"  {inputs} -> {result[0]:.6f} (rounded: {predicted}, expected: {expected})")
```

Los pesos grandes (20, -20) hacen que la sigmoide actúe como una función escalón. La primera neurona oculta aproxima OR. La segunda aproxima NAND. La neurona de salida las combina en un AND, que es XOR.

### Paso 5: Clasificación de círculos

Un problema más difícil: clasificar puntos 2D como dentro o fuera de un círculo de radio 0.5 centrado en el origen. Esto requiere una frontera de decisión curva -- imposible para un solo perceptrón.

```python
import random
import math

random.seed(42)

data = []
for _ in range(200):
    x = random.uniform(-1, 1)
    y = random.uniform(-1, 1)
    label = 1 if (x * x + y * y) < 0.25 else 0
    data.append(([x, y], label))

circle_net = Network([
    Layer(n_inputs=2, n_neurons=8),
    Layer(n_inputs=8, n_neurons=1),
])
```

Con pesos aleatorios, la red no clasificará bien. Pero el pase hacia adelante igualmente se ejecuta. Ese es el punto -- el pase hacia adelante es solo cálculo. Aprender los pesos correctos es backpropagation, que llega en la Lección 03.

```python
correct = 0
for inputs, expected in data:
    result = circle_net.forward(inputs)
    predicted = 1 if result[0] >= 0.5 else 0
    if predicted == expected:
        correct += 1

print(f"Accuracy with random weights: {correct}/{len(data)} ({100*correct/len(data):.1f}%)")
```

Los pesos aleatorios dan una precisión pobre -- a menudo peor que adivinar la clase mayoritaria. Después del entrenamiento (Lección 03), esta misma arquitectura con 8 neuronas ocultas trazará una frontera curva que separa el interior del exterior.

## Úsalo

PyTorch hace todo lo anterior en cuatro líneas:

```python
import torch
import torch.nn as nn

model = nn.Sequential(
    nn.Linear(2, 8),
    nn.Sigmoid(),
    nn.Linear(8, 1),
    nn.Sigmoid(),
)

x = torch.tensor([[0.0, 0.0], [0.0, 1.0], [1.0, 0.0], [1.0, 1.0]])
output = model(x)
print(output)
```

`nn.Linear(2, 8)` es tu clase Layer: matriz de pesos de forma (8, 2), vector de sesgo de forma (8,). `nn.Sigmoid()` es tu función sigmoide aplicada elemento a elemento. `nn.Sequential` es tu clase Network: encadena capas en orden.

La diferencia es velocidad y escala. PyTorch se ejecuta en GPUs, maneja lotes de millones de muestras y calcula automáticamente los gradientes para backpropagation. Pero la lógica del pase hacia adelante es idéntica a la que acabas de construir desde cero.

## Lánzalo

Esta lección produce un prompt reutilizable para diseñar arquitecturas de redes:

- `outputs/prompt-network-architect.md`

Úsalo cuando necesites decidir cuántas capas, cuántas neuronas por capa y qué funciones de activación usar para un problema determinado.

## Ejercicios

1. Construye una red 2-4-2-1 (dos capas ocultas) y ejecuta el pase hacia adelante sobre datos XOR con pesos aleatorios. Imprime las salidas intermedias de las capas ocultas para ver cómo se transforma la representación en cada capa.

2. Cambia el tamaño de la capa oculta en el clasificador de círculos de 8 a 2, y luego a 32. Ejecuta el pase hacia adelante con pesos aleatorios cada vez. ¿Cambia el número de neuronas ocultas el rango o la distribución de la salida? ¿Por qué?

3. Implementa un método `count_parameters` en la clase Network que devuelva el número total de pesos y sesgos entrenables. Pruébalo en una red 784-256-128-10 (la arquitectura clásica de MNIST). ¿Cuántos parámetros tiene?

4. Construye un pase hacia adelante para una red 3-4-4-2. Aliméntala con valores de color RGB (normalizados a 0-1) y observa las dos salidas. Esta es la arquitectura de un clasificador de colores sencillo con dos clases.

5. Reemplaza la sigmoide por una función de "escalón con fugas" (leaky step): devuelve 0.01 * z si z < 0; en caso contrario, 1.0. Ejecuta el pase hacia adelante sobre XOR con los mismos pesos ajustados a mano del Paso 4. ¿Sigue funcionando? ¿Por qué se prefiere la sigmoide suave sobre los cortes duros?

## Términos clave

| Término | Lo que la gente dice | Lo que realmente significa |
|------|----------------|----------------------|
| Pase hacia adelante | "Ejecutar el modelo" | Empujar la entrada a través de cada capa -- multiplicar por los pesos, añadir el sesgo, activar -- para producir una salida |
| Capa oculta | "La parte del medio" | Cualquier capa entre la entrada y la salida cuyos valores no se observan directamente en los datos |
| Red multicapa | "Una red neuronal profunda" | Capas de neuronas apiladas secuencialmente, donde la salida de cada capa alimenta la entrada de la siguiente |
| Función de activación | "La no linealidad" | Una función aplicada tras la transformación lineal que introduce curvas en la frontera de decisión |
| Sigmoide | "La curva en S" | $\sigma(z) = 1/(1+e^{-z})$, comprime cualquier número real al rango (0,1), suave y diferenciable en todas partes |
| Matriz de pesos | "Los parámetros" | Una matriz $W$ de forma (neuronas_de_capa_actual, neuronas_de_capa_anterior) que contiene fuerzas de conexión entrenables |
| Vector de sesgo | "El desplazamiento" | Un vector que se suma después de la multiplicación de matrices que permite que las neuronas se activen incluso cuando todas las entradas son cero |
| Aproximación universal | "Las redes neuronales pueden aprender cualquier cosa" | Una sola capa oculta con suficientes neuronas puede aproximar cualquier función continua -- pero "suficientes" puede significar miles de millones |
| Transformación lineal | "El paso de la multiplicación de matrices" | $z = W x + b$, el cálculo anterior a la activación, que mapea las entradas a un nuevo espacio |
| Frontera de decisión | "Donde el clasificador cambia" | La superficie en el espacio de entrada donde la salida de la red cruza el umbral de clasificación |

## Lecturas adicionales

- Michael Nielsen, "Neural Networks and Deep Learning", capítulos 1-2 (http://neuralnetworksanddeeplearning.com/) -- la explicación gratuita más clara de los pases hacia adelante y la estructura de las redes, con visualizaciones interactivas
- Cybenko, "Approximation by Superpositions of a Sigmoidal Function" (1989) -- el artículo original del teorema de aproximación universal, sorprendentemente legible
- 3Blue1Brown, "But what is a neural network?" (https://www.youtube.com/watch?v=aircAruvnKk) -- un recorrido visual de 20 minutos sobre capas, pesos y pases hacia adelante que construye el modelo mental correcto
- Goodfellow, Bengio, Courville, "Deep Learning", capítulo 6 (https://www.deeplearningbook.org/) -- la referencia estándar sobre redes multicapa, gratuita en línea