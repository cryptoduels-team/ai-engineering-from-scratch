# Funciones de activación

> Sin no linealidad, tu red de 100 capas es una elegante multiplicación de matrices. Las activaciones son las compuertas que permiten a las redes neuronales pensar en curvas.

**Type:** Build
**Languages:** Python
**Prerequisites:** Lección 03.03 (Retropropagación)
**Time:** ~75 minutos

## Objetivos de aprendizaje

- Implementar sigmoide, tanh, ReLU, Leaky ReLU, GELU, Swish y softmax con sus derivadas desde cero
- Diagnosticar el problema del gradiente que se desvanece midiendo las magnitudes de activación a lo largo de 10 o más capas con distintas activaciones
- Detectar neuronas muertas en una red ReLU y explicar por qué GELU evita este modo de fallo
- Seleccionar la función de activación correcta para una arquitectura dada (transformer, CNN, RNN, capa de salida)

## El problema

Apila dos transformaciones lineales: $y = W_2(W_1 x + b_1) + b_2$. Desarróllala: $y = W_2 W_1 x + W_2 b_1 + b_2$. Eso es simplemente $y = Ax + c$ -- una única transformación lineal. Sin importar cuántas capas lineales apiles, el resultado colapsa en una única multiplicación de matrices. Tu red de 100 capas tiene la misma capacidad de representación que una sola capa.

Esto no es una curiosidad teórica. Significa que una red lineal profunda, literalmente, no puede aprender XOR, no puede clasificar un conjunto de datos en espiral, no puede reconocer un rostro. Sin funciones de activación, la profundidad es una ilusión.

Las funciones de activación rompen la linealidad. Deforman la salida de cada capa mediante una función no lineal, dándole a la red la capacidad de curvar las fronteras de decisión, aproximar funciones arbitrarias y, en realidad, aprender. Pero elige la activación equivocada y tus gradientes se desvanecen a cero (la sigmoide en redes profundas), explotan hasta el infinito (activaciones no acotadas sin una inicialización cuidadosa), o tus neuronas mueren de forma permanente (ReLU con sesgos negativos grandes). La elección de la función de activación determina directamente si tu red aprende o no.

## El concepto

### Por qué es necesaria la no linealidad

La multiplicación de matrices es componible. Multiplicar un vector por la matriz $A$ y luego por la matriz $B$ es idéntico a multiplicar por $AB$. Esto significa que apilar diez capas lineales es matemáticamente equivalente a una capa lineal con una sola matriz grande. Todos esos parámetros, toda esa profundidad -- desperdiciados. Necesitas algo que rompa la cadena. Eso es exactamente lo que hacen las funciones de activación.

Aquí está la demostración. Una capa lineal calcula $f(x) = Wx + b$. Apila dos:

```math
\begin{aligned}
\text{Layer 1:} \quad h &= W_1 x + b_1 \\
\text{Layer 2:} \quad y &= W_2 h + b_2
\end{aligned}
```

Sustituyendo:

```math
\begin{aligned}
y &= W_2 (W_1 x + b_1) + b_2 \\
y &= (W_2 W_1) x + (W_2 b_1 + b_2) \\
y &= A x + c
\end{aligned}
```

Una capa. Inserta una activación no lineal $g()$ entre las capas:

```math
\begin{aligned}
h &= g(W_1 x + b_1) \\
y &= W_2 h + b_2
\end{aligned}
```

Ahora la sustitución se rompe. $W_2 g(W_1 x + b_1) + b_2$ no puede reducirse a una única transformación lineal. La red puede representar funciones no lineales. Cada capa adicional con una activación añade capacidad de representación.

### Sigmoide

La función de activación original para las redes neuronales.

```math
\text{sigmoid}(x) = \frac{1}{1 + e^{-x}}
```

Rango de salida: (0, 1). Suave, diferenciable, mapea cualquier número real a un valor similar a una probabilidad.

La derivada:

```math
\text{sigmoid}'(x) = \text{sigmoid}(x) \cdot (1 - \text{sigmoid}(x))
```

El valor máximo de esta derivada es 0.25, que ocurre en $x = 0$. En la retropropagación, los gradientes se multiplican a través de las capas. Diez capas de sigmoide significan que el gradiente se multiplica por 0.25 como máximo diez veces:

```math
0.25^{10} = 0.000000953674
```

Menos de una millonésima parte de la señal original. Este es el problema del gradiente que se desvanece. Los gradientes en las primeras capas se vuelven tan pequeños que los pesos apenas se actualizan. La red parece aprender -- la pérdida disminuye en las capas posteriores -- pero las primeras capas están congeladas. Las redes profundas con sigmoide simplemente no entrenan.

Problema adicional: las salidas de la sigmoide son siempre positivas (de 0 a 1), lo que significa que los gradientes sobre los pesos tienen siempre el mismo signo. Esto provoca un movimiento en zigzag durante el descenso de gradiente.

### Tanh

La versión centrada de la sigmoide.

```math
\tanh(x) = \frac{e^x - e^{-x}}{e^x + e^{-x}}
```

Rango de salida: (-1, 1). Centrada en cero, lo que elimina el problema del zigzag.

La derivada:

```math
\tanh'(x) = 1 - \tanh(x)^2
```

La derivada máxima es 1.0 en $x = 0$ -- cuatro veces mejor que la sigmoide. Pero el problema del gradiente que se desvanece sigue existiendo. Para entradas grandes, positivas o negativas, la derivada tiende a cero. Diez capas todavía aplastan el gradiente, solo que con menos agresividad.

### ReLU: el gran avance

Rectified Linear Unit. Popularizada para el aprendizaje profundo por Nair y Hinton en 2010 (la función en sí se remonta al trabajo de Fukushima de 1969), lo cambió todo.

```math
\text{relu}(x) = \max(0, x)
```

Rango de salida: $[0, \infty)$. La derivada es trivialmente simple:

```math
\text{relu}'(x) = \begin{cases} 1 & \text{if } x > 0 \\ 0 & \text{if } x \le 0 \end{cases}
```

No hay gradiente que se desvanezca para entradas positivas. El gradiente es exactamente 1 y pasa directo. Por esto las redes profundas se volvieron entrenables -- ReLU preserva la magnitud del gradiente a través de las capas.

Pero existe un modo de fallo: el problema de la neurona muerta. Si la entrada ponderada de una neurona es siempre negativa (debido a un sesgo negativo grande o a una inicialización desafortunada de los pesos), su salida es siempre cero, su gradiente es siempre cero y nunca se actualiza. Está permanentemente muerta. En la práctica, entre el 10% y el 40% de las neuronas de una red ReLU pueden morir durante el entrenamiento.

### Leaky ReLU

La solución más simple para las neuronas muertas.

```math
\text{leaky\_relu}(x) = \begin{cases} x & \text{if } x > 0 \\ \alpha x & \text{if } x \le 0 \end{cases}
```

Donde $\alpha$ es una constante pequeña, típicamente 0.01. El lado negativo tiene una pendiente pequeña en lugar de cero, así que las neuronas muertas siguen recibiendo una señal de gradiente y pueden recuperarse.

### GELU: el estándar moderno

Gaussian Error Linear Unit. Introducida por Hendrycks y Gimpel en 2016. La activación predeterminada en BERT, GPT y la mayoría de los transformers modernos.

```math
\text{gelu}(x) = x \cdot \Phi(x)
```

Donde $\Phi(x)$ es la función de distribución acumulativa de la distribución normal estándar. La aproximación que se usa en la práctica:

```math
\text{gelu}(x) \approx 0.5 \cdot x \cdot \left(1 + \tanh\left(\sqrt{2/\pi} \cdot (x + 0.044715 \cdot x^3)\right)\right)
```

GELU es suave en todas partes, permite valores negativos pequeños (a diferencia de ReLU, que recorta de forma abrupta a cero) y tiene una interpretación probabilística: pondera cada entrada según su probabilidad de ser positiva bajo una distribución gaussiana. Esta compuerta suave supera a ReLU en las arquitecturas transformer porque proporciona un mejor flujo de gradiente y evita por completo el problema de la neurona muerta.

### Swish / SiLU

Activación con autocompuerta descubierta por Ramachandran et al. en 2017 mediante búsqueda automatizada.

```math
\text{swish}(x) = x \cdot \text{sigmoid}(x)
```

Formalmente, Swish es $x \cdot \text{sigmoid}(x)$. Google la descubrió mediante una búsqueda automatizada sobre el espacio de funciones de activación -- una red neuronal diseñando partes de redes neuronales.

Como GELU, es suave, no monótona y permite valores negativos pequeños. La diferencia es sutil: Swish usa la sigmoide para la compuerta mientras que GELU usa la CDF gaussiana. En la práctica, el rendimiento es casi idéntico. Swish se usa en EfficientNet y en algunos modelos de visión. GELU domina en los modelos de lenguaje.

### Softmax: la activación de salida

No se usa en las capas ocultas. Softmax convierte un vector de puntuaciones brutas (logits) en una distribución de probabilidad.

```math
\text{softmax}(x_i) = \frac{e^{x_i}}{\sum_j e^{x_j}}
```

Cada salida está entre 0 y 1. Todas las salidas suman 1. Esto la convierte en la activación final estándar para la clasificación multiclase. El logit más grande recibe la probabilidad más alta, pero a diferencia de argmax, softmax es diferenciable y preserva la información sobre la confianza relativa.

### Comparación de formas

```mermaid
graph LR
    subgraph "Activation Functions"
        S["Sigmoid<br/>Range: (0,1)<br/>Saturates both ends"]
        T["Tanh<br/>Range: (-1,1)<br/>Zero-centered"]
        R["ReLU<br/>Range: [0,inf)<br/>Dead neurons"]
        G["GELU<br/>Range: ~(-0.17,inf)<br/>Smooth gating"]
    end
    S -->|"Vanishing gradient"| Problem["Deep networks<br/>don't train"]
    T -->|"Less severe but<br/>still vanishes"| Problem
    R -->|"Gradient = 1<br/>for x > 0"| Solution["Deep networks<br/>train fast"]
    G -->|"Smooth gradient<br/>everywhere"| Solution
```

### Comparación del flujo de gradientes

```mermaid
graph TD
    Input["Input Signal"] --> L1["Layer 1"]
    L1 --> L5["Layer 5"]
    L5 --> L10["Layer 10"]
    L10 --> Output["Output"]

    subgraph "Gradient at Layer 1"
        SigGrad["Sigmoid: ~0.000001"]
        TanhGrad["Tanh: ~0.001"]
        ReluGrad["ReLU: ~1.0"]
        GeluGrad["GELU: ~0.8"]
    end
```

### Qué activación y cuándo

```mermaid
flowchart TD
    Start["What are you building?"] --> Hidden{"Hidden layers<br/>or output?"}

    Hidden -->|"Hidden layers"| Arch{"Architecture?"}
    Hidden -->|"Output layer"| Task{"Task type?"}

    Arch -->|"Transformer / NLP"| GELU["Use GELU"]
    Arch -->|"CNN / Vision"| ReLU["Use ReLU or Swish"]
    Arch -->|"RNN / LSTM"| Tanh["Use Tanh"]
    Arch -->|"Simple MLP"| ReLU2["Use ReLU"]

    Task -->|"Binary classification"| Sigmoid["Use Sigmoid"]
    Task -->|"Multi-class classification"| Softmax["Use Softmax"]
    Task -->|"Regression"| Linear["Use Linear (no activation)"]
```

```figure
softmax-temperature
```

## Constrúyelo

### Paso 1: implementar todas las funciones de activación con sus derivadas

Cada función toma un único float y devuelve un float. Cada función derivada toma la misma entrada y devuelve el gradiente.

```python
import math

def sigmoid(x):
    x = max(-500, min(500, x))
    return 1.0 / (1.0 + math.exp(-x))

def sigmoid_derivative(x):
    s = sigmoid(x)
    return s * (1 - s)

def tanh_act(x):
    return math.tanh(x)

def tanh_derivative(x):
    t = math.tanh(x)
    return 1 - t * t

def relu(x):
    return max(0.0, x)

def relu_derivative(x):
    return 1.0 if x > 0 else 0.0

def leaky_relu(x, alpha=0.01):
    return x if x > 0 else alpha * x

def leaky_relu_derivative(x, alpha=0.01):
    return 1.0 if x > 0 else alpha

def gelu(x):
    return 0.5 * x * (1 + math.tanh(math.sqrt(2 / math.pi) * (x + 0.044715 * x ** 3)))

def gelu_derivative(x):
    phi = 0.5 * (1 + math.erf(x / math.sqrt(2)))
    pdf = math.exp(-0.5 * x * x) / math.sqrt(2 * math.pi)
    return phi + x * pdf

def swish(x):
    return x * sigmoid(x)

def swish_derivative(x):
    s = sigmoid(x)
    return s + x * s * (1 - s)

def softmax(xs):
    max_x = max(xs)
    exps = [math.exp(x - max_x) for x in xs]
    total = sum(exps)
    return [e / total for e in exps]
```

### Paso 2: visualizar dónde mueren los gradientes

Calcula el gradiente en 100 puntos equiespaciados de -5 a 5. Imprime un histograma de texto que muestre dónde el gradiente de cada activación está cerca de cero.

```python
def gradient_scan(name, derivative_fn, start=-5, end=5, n=100):
    step = (end - start) / n
    near_zero = 0
    healthy = 0
    for i in range(n):
        x = start + i * step
        g = derivative_fn(x)
        if abs(g) < 0.01:
            near_zero += 1
        else:
            healthy += 1
    pct_dead = near_zero / n * 100
    print(f"{name:15s}: {healthy:3d} healthy, {near_zero:3d} near-zero ({pct_dead:.0f}% dead zone)")

gradient_scan("Sigmoid", sigmoid_derivative)
gradient_scan("Tanh", tanh_derivative)
gradient_scan("ReLU", relu_derivative)
gradient_scan("Leaky ReLU", leaky_relu_derivative)
gradient_scan("GELU", gelu_derivative)
gradient_scan("Swish", swish_derivative)
```

### Paso 3: experimento del gradiente que se desvanece

Propaga una señal hacia adelante a través de N capas usando sigmoide vs ReLU. Mide cómo cambia la magnitud de la activación.

```python
import random

def vanishing_gradient_experiment(activation_fn, name, n_layers=10, n_inputs=5):
    random.seed(42)
    values = [random.gauss(0, 1) for _ in range(n_inputs)]

    print(f"\n{name} through {n_layers} layers:")
    for layer in range(n_layers):
        weights = [random.gauss(0, 1) for _ in range(n_inputs)]
        z = sum(w * v for w, v in zip(weights, values))
        activated = activation_fn(z)
        magnitude = abs(activated)
        bar = "#" * int(magnitude * 20)
        print(f"  Layer {layer+1:2d}: magnitude = {magnitude:.6f} {bar}")
        values = [activated] * n_inputs

vanishing_gradient_experiment(sigmoid, "Sigmoid")
vanishing_gradient_experiment(relu, "ReLU")
vanishing_gradient_experiment(gelu, "GELU")
```

### Paso 4: detector de neuronas muertas

Crea una red ReLU, pásale entradas aleatorias y cuenta cuántas neuronas nunca se activan.

```python
def dead_neuron_detector(n_inputs=5, hidden_size=20, n_samples=1000):
    random.seed(0)
    weights = [[random.gauss(0, 1) for _ in range(n_inputs)] for _ in range(hidden_size)]
    biases = [random.gauss(0, 1) for _ in range(hidden_size)]

    fire_counts = [0] * hidden_size

    for _ in range(n_samples):
        inputs = [random.gauss(0, 1) for _ in range(n_inputs)]
        for neuron_idx in range(hidden_size):
            z = sum(w * x for w, x in zip(weights[neuron_idx], inputs)) + biases[neuron_idx]
            if relu(z) > 0:
                fire_counts[neuron_idx] += 1

    dead = sum(1 for c in fire_counts if c == 0)
    rarely_fire = sum(1 for c in fire_counts if 0 < c < n_samples * 0.05)
    healthy = hidden_size - dead - rarely_fire

    print(f"\nDead Neuron Report ({hidden_size} neurons, {n_samples} samples):")
    print(f"  Dead (never fired):     {dead}")
    print(f"  Barely alive (<5%):     {rarely_fire}")
    print(f"  Healthy:                {healthy}")
    print(f"  Dead neuron rate:       {dead/hidden_size*100:.1f}%")

    for i, c in enumerate(fire_counts):
        status = "DEAD" if c == 0 else "WEAK" if c < n_samples * 0.05 else "OK"
        bar = "#" * (c * 40 // n_samples)
        print(f"  Neuron {i:2d}: {c:4d}/{n_samples} fires [{status:4s}] {bar}")

dead_neuron_detector()
```

### Paso 5: comparación de entrenamiento -- sigmoide vs ReLU vs GELU

Entrena la misma red de dos capas en el conjunto de datos del círculo (puntos dentro del círculo = clase 1, fuera = clase 0) con tres activaciones diferentes. Compara la velocidad de convergencia.

```python
def make_circle_data(n=200, seed=42):
    random.seed(seed)
    data = []
    for _ in range(n):
        x = random.uniform(-2, 2)
        y = random.uniform(-2, 2)
        label = 1.0 if x * x + y * y < 1.5 else 0.0
        data.append(([x, y], label))
    return data


class ActivationNetwork:
    def __init__(self, activation_fn, activation_deriv, hidden_size=8, lr=0.1):
        random.seed(0)
        self.act = activation_fn
        self.act_d = activation_deriv
        self.lr = lr
        self.hidden_size = hidden_size

        self.w1 = [[random.gauss(0, 0.5) for _ in range(2)] for _ in range(hidden_size)]
        self.b1 = [0.0] * hidden_size
        self.w2 = [random.gauss(0, 0.5) for _ in range(hidden_size)]
        self.b2 = 0.0

    def forward(self, x):
        self.x = x
        self.z1 = []
        self.h = []
        for i in range(self.hidden_size):
            z = self.w1[i][0] * x[0] + self.w1[i][1] * x[1] + self.b1[i]
            self.z1.append(z)
            self.h.append(self.act(z))

        self.z2 = sum(self.w2[i] * self.h[i] for i in range(self.hidden_size)) + self.b2
        self.out = sigmoid(self.z2)
        return self.out

    def backward(self, target):
        error = self.out - target
        d_out = error * self.out * (1 - self.out)

        for i in range(self.hidden_size):
            d_h = d_out * self.w2[i] * self.act_d(self.z1[i])
            self.w2[i] -= self.lr * d_out * self.h[i]
            for j in range(2):
                self.w1[i][j] -= self.lr * d_h * self.x[j]
            self.b1[i] -= self.lr * d_h
        self.b2 -= self.lr * d_out

    def train(self, data, epochs=200):
        losses = []
        for epoch in range(epochs):
            total_loss = 0
            correct = 0
            for x, y in data:
                pred = self.forward(x)
                self.backward(y)
                total_loss += (pred - y) ** 2
                if (pred >= 0.5) == (y >= 0.5):
                    correct += 1
            avg_loss = total_loss / len(data)
            accuracy = correct / len(data) * 100
            losses.append(avg_loss)
            if epoch % 50 == 0 or epoch == epochs - 1:
                print(f"    Epoch {epoch:3d}: loss={avg_loss:.4f}, accuracy={accuracy:.1f}%")
        return losses


data = make_circle_data()

configs = [
    ("Sigmoid", sigmoid, sigmoid_derivative),
    ("ReLU", relu, relu_derivative),
    ("GELU", gelu, gelu_derivative),
]

results = {}
for name, act_fn, act_d_fn in configs:
    print(f"\n=== Training with {name} ===")
    net = ActivationNetwork(act_fn, act_d_fn, hidden_size=8, lr=0.1)
    losses = net.train(data, epochs=200)
    results[name] = losses

print("\n=== Final Loss Comparison ===")
for name, losses in results.items():
    print(f"  {name:10s}: start={losses[0]:.4f} -> end={losses[-1]:.4f} (improvement: {(1 - losses[-1]/losses[0])*100:.1f}%)")
```

## Úsalo

PyTorch proporciona todas estas funciones tanto en su forma funcional como en forma de módulos:

```python
import torch
import torch.nn as nn
import torch.nn.functional as F

x = torch.randn(4, 10)

relu_out = F.relu(x)
gelu_out = F.gelu(x)
sigmoid_out = torch.sigmoid(x)
swish_out = F.silu(x)

logits = torch.randn(4, 5)
probs = F.softmax(logits, dim=1)

model = nn.Sequential(
    nn.Linear(10, 64),
    nn.GELU(),
    nn.Linear(64, 32),
    nn.GELU(),
    nn.Linear(32, 5),
)
```

Capas ocultas en un transformer: GELU. Capas ocultas en una CNN: ReLU. Capa de salida para clasificación: softmax. Capa de salida para regresión: ninguna (lineal). Capa de salida para probabilidades: sigmoide. Eso es todo. Empieza con estos valores predeterminados. Cámbialos solo cuando tengas evidencia.

Las RNN y las LSTM usan tanh para el estado oculto y sigmoide para las compuertas, pero si estás construyendo desde cero hoy, probablemente no estés usando RNN. Si las neuronas de tu red ReLU están muriendo, cambia a GELU. No recurras a Leaky ReLU a menos que tengas una razón específica -- GELU resuelve el problema de la neurona muerta y da un mejor flujo de gradiente.

## Entrégalo

Esta lección produce:
- `outputs/prompt-activation-selector.md` -- un prompt reutilizable que te ayuda a elegir la función de activación correcta para cualquier arquitectura

## Ejercicios

1. Implementa la Parametric ReLU (PReLU), donde la pendiente negativa $\alpha$ es un parámetro entrenable. Entrénala en el conjunto de datos del círculo y compárala con una Leaky ReLU fija.

2. Ejecuta el experimento del gradiente que se desvanece con 50 capas en lugar de 10. Grafica la magnitud en cada capa para sigmoide, tanh, ReLU y GELU. ¿En qué capa la señal de cada activación llega efectivamente a cero?

3. Implementa la ELU (Exponential Linear Unit): $\text{elu}(x) = x$ si $x \gt 0$, $\alpha (e^x - 1)$ si $x \le 0$. Compara su tasa de neuronas muertas con la de ReLU en la misma red.

4. Construye un "monitor de salud del gradiente" que se ejecute durante el entrenamiento: en cada época, calcula la magnitud promedio del gradiente en cada capa. Imprime una advertencia cuando el gradiente de alguna capa caiga por debajo de 0.001 o supere 100.

5. Modifica la comparación de entrenamiento para usar el conjunto de datos XOR de la Lección 01 en lugar de círculos. ¿Qué activación converge más rápido en XOR? ¿Por qué difiere esto de los resultados del círculo?

## Términos clave

| Término | Lo que dice la gente | Lo que realmente significa |
|------|----------------|----------------------|
| Función de activación | "La parte no lineal" | Una función aplicada a la salida de cada neurona que rompe la linealidad, permitiendo que la red aprenda mapeos no lineales |
| Desvanecimiento del gradiente | "Los gradientes desaparecen en redes profundas" | Los gradientes se encogen exponencialmente a través de las capas cuando la derivada de la activación es menor que 1, dejando las primeras capas imposibles de entrenar |
| Explosión del gradiente | "Los gradientes explotan" | Los gradientes crecen exponencialmente a través de las capas cuando el multiplicador efectivo supera 1, causando un entrenamiento inestable |
| Neurona muerta | "Una neurona que dejó de aprender" | Una neurona ReLU cuya entrada es permanentemente negativa, produciendo salida cero y gradiente cero |
| Sigmoide | "Aplasta los valores a 0-1" | La función logística $1/(1+e^{-x})$, históricamente importante pero causa desvanecimiento del gradiente en redes profundas |
| ReLU | "Recorta los negativos a cero" | $\max(0, x)$ -- la activación que hizo práctico el aprendizaje profundo al preservar la magnitud del gradiente |
| GELU | "La activación del transformer" | Gaussian Error Linear Unit, una activación suave que pondera las entradas según su probabilidad de ser positivas |
| Swish/SiLU | "ReLU con autocompuerta" | $x \cdot \text{sigmoid}(x)$, descubierta mediante búsqueda automatizada, usada en EfficientNet |
| Softmax | "Convierte puntuaciones en probabilidades" | Normaliza un vector de logits en una distribución de probabilidad donde todos los valores están en (0,1) y suman 1 |
| Leaky ReLU | "ReLU que no muere" | $\max(\alpha x, x)$ donde $\alpha$ es pequeño (0.01), previniendo neuronas muertas al permitir pequeños gradientes negativos |
| Saturación | "La parte plana de la sigmoide" | Regiones donde la derivada de una activación se aproxima a cero, bloqueando el flujo del gradiente |
| Logit | "La puntuación bruta antes del softmax" | La salida sin normalizar de la última capa antes de aplicar softmax o sigmoide |

## Lecturas adicionales

- Nair & Hinton, "Rectified Linear Units Improve Restricted Boltzmann Machines" (2010) -- el artículo que introdujo ReLU y permitió el entrenamiento de redes profundas
- Hendrycks & Gimpel, "Gaussian Error Linear Units (GELUs)" (2016) -- introdujo la función de activación que se convirtió en el estándar para los transformers
- Ramachandran et al., "Searching for Activation Functions" (2017) -- usó búsqueda automatizada para descubrir Swish, mostrando que el diseño de activaciones puede automatizarse
- Glorot & Bengio, "Understanding the difficulty of training deep feedforward neural networks" (2010) -- el artículo que diagnosticó los gradientes que se desvanecen/explotan y propuso la inicialización de Xavier
- Goodfellow, Bengio, Courville, "Deep Learning" capítulo 6.3 (https://www.deeplearningbook.org/) -- tratamiento riguroso de las unidades ocultas y las funciones de activación