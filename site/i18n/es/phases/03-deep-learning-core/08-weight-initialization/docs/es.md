# Inicialización de pesos y estabilidad del entrenamiento

> Si inicializas mal, el entrenamiento nunca arranca. Si inicializas bien, 50 capas se entrenan con la misma fluidez que 3.

**Type:** Build
**Languages:** Python, TypeScript
**Prerequisites:** Lección 03.04 (Funciones de activación), Lección 03.07 (Regularización)
**Time:** ~90 minutos

## Objetivos de aprendizaje

- Implementar las estrategias de inicialización cero, aleatoria, Xavier/Glorot y Kaiming/He, y medir su efecto sobre las magnitudes de activación a lo largo de 50 capas
- Deducir por qué la inicialización Xavier usa Var(w) = 2/(fan_in + fan_out) y Kaiming usa Var(w) = 2/fan_in
- Demostrar el problema de la simetría con la inicialización a cero y explicar por qué la escala aleatoria por sí sola es insuficiente
- Emparejar la estrategia de inicialización correcta con la función de activación: Xavier para sigmoid/tanh, Kaiming para ReLU/GELU

## El problema

Inicializa todos los pesos a cero. Nada aprende. Cada neurona calcula la misma función, recibe el mismo gradiente y se actualiza de forma idéntica. Tras 10.000 épocas, tu capa oculta de 512 neuronas sigue siendo 512 copias de la misma neurona. Pagaste por 512 parámetros y obtuviste 1.

Inicialízalos demasiado grandes. Las activaciones explotan a través de la red. En la capa 10, los valores alcanzan 1e15. En la capa 20, desbordan a infinito. Los gradientes siguen la misma trayectoria en sentido inverso.

Inicialízalos aleatoriamente a partir de una distribución normal estándar. Funciona con 3 capas. Con 50 capas, la señal colapsa a cero o detona a infinito dependiendo de si la escala aleatoria era ligeramente demasiado pequeña o ligeramente demasiado grande. La frontera entre «funciona» y «roto» es finísima.

La inicialización de pesos es la decisión más subestimada del aprendizaje profundo. La arquitectura se lleva los artículos. Los optimizadores se llevan las entradas de blog. La inicialización se lleva una nota al pie. Pero si te equivocas, nada de lo demás importa — tu red está muerta antes de que comience el entrenamiento.

## El concepto

### El problema de la simetría

Cada neurona de una capa tiene la misma estructura: multiplicar las entradas por los pesos, sumar el sesgo y aplicar la activación. Si todos los pesos empiezan con el mismo valor (cero es el caso extremo), cada neurona calcula la misma salida. Durante la retropropagación, cada neurona recibe el mismo gradiente. Durante el paso de actualización, cada neurona cambia en la misma cantidad.

Estás atascado. La red tiene cientos de parámetros, pero todos se mueven al unísono. Esto se llama simetría, y la inicialización aleatoria es la forma de fuerza bruta de romperla. Cada neurona parte de un punto distinto del espacio de pesos, así que cada una aprende una característica diferente.

Pero «aleatorio» no basta. La *escala* de la aleatoriedad determina si la red entrena.

### Propagación de la varianza a través de las capas

Considera una única capa con fan_in entradas:

```math
z = w_1 x_1 + w_2 x_2 + \cdots + w_n x_n
```

Si cada peso $w_i$ se extrae de una distribución con varianza $\mathrm{Var}(w)$ y cada entrada $x_i$ tiene varianza $\mathrm{Var}(x)$, la varianza de la salida es:

```math
\mathrm{Var}(z) = \text{fan}_{\text{in}} \cdot \mathrm{Var}(w) \cdot \mathrm{Var}(x)
```

Si $\mathrm{Var}(w) = 1$ y $\text{fan}_{\text{in}} = 512$, la varianza de la salida es 512 veces la varianza de la entrada. Tras 10 capas: $512^{10} = 1.2 \times 10^{27}$. Tu señal ha explotado.

Si $\mathrm{Var}(w) = 0.001$, la varianza de la salida se reduce en $0.001 \cdot 512 = 0.512$ por capa. Tras 10 capas: $0.512^{10} = 0.00013$. Tu señal se ha desvanecido.

El objetivo: elegir $\mathrm{Var}(w)$ de modo que $\mathrm{Var}(z) = \mathrm{Var}(x)$. La magnitud de la señal se mantiene constante a través de las capas.

### Inicialización Xavier/Glorot

Glorot y Bengio (2010) dedujeron la solución para las activaciones sigmoid y tanh. Para mantener la varianza constante tanto en la propagación hacia adelante como en la hacia atrás:

```math
\mathrm{Var}(w) = \frac{2}{\text{fan}_{\text{in}} + \text{fan}_{\text{out}}}
```

En la práctica, los pesos se extraen de:

```math
w \sim \text{Uniform}(-\text{limit}, \text{limit}) \quad \text{where } \text{limit} = \sqrt{\frac{6}{\text{fan}_{\text{in}} + \text{fan}_{\text{out}}}}
```

o:

```math
w \sim \text{Normal}\left(0, \sqrt{\frac{2}{\text{fan}_{\text{in}} + \text{fan}_{\text{out}}}}\right)
```

Esto funciona porque sigmoid y tanh son aproximadamente lineales cerca de cero, que es donde viven las activaciones correctamente inicializadas. La varianza se mantiene estable a lo largo de decenas de capas.

### Inicialización Kaiming/He

ReLU anula la mitad de las salidas (todo lo negativo se convierte en cero). El fan_in efectivo se reduce a la mitad porque, en promedio, la mitad de las entradas quedan en cero. La inicialización Xavier no tiene esto en cuenta — subestima la varianza necesaria.

He et al. (2015) ajustaron la fórmula:

```math
\mathrm{Var}(w) = \frac{2}{\text{fan}_{\text{in}}}
```

Los pesos se extraen de:

```math
w \sim \text{Normal}\left(0, \sqrt{\frac{2}{\text{fan}_{\text{in}}}}\right)
```

El factor de 2 compensa que ReLU anule la mitad de las activaciones. Sin él, la señal se reduce en ~0.5x por capa. Con 50 capas: $0.5^{50} = 8.8 \times 10^{-16}$. La inicialización Kaiming evita esto.

### Inicialización del Transformer

GPT-2 introdujo un patrón diferente. Las conexiones residuales suman la salida de cada subcapa a su entrada:

```math
x = x + \text{sublayer}(x)
```

Cada suma aumenta la varianza. Con $N$ capas residuales, la varianza crece proporcionalmente a $N$. GPT-2 escala los pesos de las capas residuales por $1/\sqrt{2N}$, donde $N$ es el número de capas. Esto mantiene estable la magnitud de la señal acumulada.

Llama 3 (405B parámetros, 126 capas) usa un esquema similar. Sin este escalado, el flujo residual crecería sin límite a través de 126 capas de bloques de atención y feedforward.

```mermaid
flowchart TD
    subgraph "Zero Init"
        Z1["Layer 1<br/>All weights = 0"] --> Z2["Layer 2<br/>All neurons identical"]
        Z2 --> Z3["Layer 3<br/>Still identical"]
        Z3 --> ZR["Result: 1 effective neuron<br/>regardless of width"]
    end

    subgraph "Xavier Init"
        X1["Layer 1<br/>Var = 2/(fan_in+fan_out)"] --> X2["Layer 2<br/>Signal stable"]
        X2 --> X3["Layer 50<br/>Signal stable"]
        X3 --> XR["Result: Trains with<br/>sigmoid/tanh"]
    end

    subgraph "Kaiming Init"
        K1["Layer 1<br/>Var = 2/fan_in"] --> K2["Layer 2<br/>Signal stable"]
        K2 --> K3["Layer 50<br/>Signal stable"]
        K3 --> KR["Result: Trains with<br/>ReLU/GELU"]
    end
```

### Magnitud de activación a lo largo de 50 capas

```mermaid
graph LR
    subgraph "Mean Activation Magnitude"
        direction LR
        L1["Layer 1"] --> L10["Layer 10"] --> L25["Layer 25"] --> L50["Layer 50"]
    end

    subgraph "Results"
        R1["Random N(0,1): EXPLODES by layer 5"]
        R2["Random N(0,0.01): Vanishes by layer 10"]
        R3["Xavier + Sigmoid: ~1.0 at layer 50"]
        R4["Kaiming + ReLU: ~1.0 at layer 50"]
    end
```

### Elegir la inicialización correcta

```mermaid
flowchart TD
    Start["What activation?"] --> Act{"Activation type?"}

    Act -->|"Sigmoid / Tanh"| Xavier["Xavier/Glorot<br/>Var = 2/(fan_in + fan_out)"]
    Act -->|"ReLU / Leaky ReLU"| Kaiming["Kaiming/He<br/>Var = 2/fan_in"]
    Act -->|"GELU / Swish"| Kaiming2["Kaiming/He<br/>(same as ReLU)"]
    Act -->|"Transformer residual"| GPT["Scale by 1/sqrt(2N)<br/>N = num layers"]

    Xavier --> Check["Verify: activation magnitudes<br/>stay between 0.5 and 2.0<br/>through all layers"]
    Kaiming --> Check
    Kaiming2 --> Check
    GPT --> Check
```

```figure
weight-init-variance
```

## Constrúyelo

### Paso 1: Estrategias de inicialización

Cuatro formas de inicializar una matriz de pesos. Cada una devuelve una lista de listas (una matriz 2D) con fan_in columnas y fan_out filas.

```python
import math
import random


def zero_init(fan_in, fan_out):
    return [[0.0 for _ in range(fan_in)] for _ in range(fan_out)]


def random_init(fan_in, fan_out, scale=1.0):
    return [[random.gauss(0, scale) for _ in range(fan_in)] for _ in range(fan_out)]


def xavier_init(fan_in, fan_out):
    std = math.sqrt(2.0 / (fan_in + fan_out))
    return [[random.gauss(0, std) for _ in range(fan_in)] for _ in range(fan_out)]


def kaiming_init(fan_in, fan_out):
    std = math.sqrt(2.0 / fan_in)
    return [[random.gauss(0, std) for _ in range(fan_in)] for _ in range(fan_out)]
```

### Paso 2: Funciones de activación

Necesitamos sigmoid, tanh y ReLU para probar cada estrategia de inicialización con la activación para la que fue diseñada.

```python
def sigmoid(x):
    x = max(-500, min(500, x))
    return 1.0 / (1.0 + math.exp(-x))


def tanh_act(x):
    return math.tanh(x)


def relu(x):
    return max(0.0, x)
```

### Paso 3: Propagación hacia adelante a través de 50 capas

Pasa datos aleatorios a través de una red profunda y mide la magnitud media de activación en cada capa.

```python
def forward_deep(init_fn, activation_fn, n_layers=50, width=64, n_samples=100):
    random.seed(42)
    layer_magnitudes = []

    inputs = [[random.gauss(0, 1) for _ in range(width)] for _ in range(n_samples)]

    for layer_idx in range(n_layers):
        weights = init_fn(width, width)
        biases = [0.0] * width

        new_inputs = []
        for sample in inputs:
            output = []
            for neuron_idx in range(width):
                z = sum(weights[neuron_idx][j] * sample[j] for j in range(width)) + biases[neuron_idx]
                output.append(activation_fn(z))
            new_inputs.append(output)
        inputs = new_inputs

        magnitudes = []
        for sample in inputs:
            magnitudes.append(sum(abs(v) for v in sample) / width)
        mean_mag = sum(magnitudes) / len(magnitudes)
        layer_magnitudes.append(mean_mag)

    return layer_magnitudes
```

### Paso 4: El experimento

Ejecuta todas las combinaciones: inicialización a cero, aleatoria N(0,1), aleatoria N(0,0.01), Xavier con sigmoid, Xavier con tanh, Kaiming con ReLU. Imprime la magnitud en las capas clave.

```python
def run_experiment():
    configs = [
        ("Zero init + Sigmoid", lambda fi, fo: zero_init(fi, fo), sigmoid),
        ("Random N(0,1) + ReLU", lambda fi, fo: random_init(fi, fo, 1.0), relu),
        ("Random N(0,0.01) + ReLU", lambda fi, fo: random_init(fi, fo, 0.01), relu),
        ("Xavier + Sigmoid", xavier_init, sigmoid),
        ("Xavier + Tanh", xavier_init, tanh_act),
        ("Kaiming + ReLU", kaiming_init, relu),
    ]

    print(f"{'Strategy':<30} {'L1':>10} {'L5':>10} {'L10':>10} {'L25':>10} {'L50':>10}")
    print("-" * 80)

    for name, init_fn, act_fn in configs:
        mags = forward_deep(init_fn, act_fn)
        row = f"{name:<30}"
        for idx in [0, 4, 9, 24, 49]:
            val = mags[idx]
            if val > 1e6:
                row += f" {'EXPLODED':>10}"
            elif val < 1e-6:
                row += f" {'VANISHED':>10}"
            else:
                row += f" {val:>10.4f}"
        print(row)
```

### Paso 5: Demostración de la simetría

Muestra que la inicialización a cero produce neuronas idénticas.

```python
def symmetry_demo():
    random.seed(42)
    weights = zero_init(2, 4)
    biases = [0.0] * 4

    inputs = [0.5, -0.3]
    outputs = []
    for neuron_idx in range(4):
        z = sum(weights[neuron_idx][j] * inputs[j] for j in range(2)) + biases[neuron_idx]
        outputs.append(sigmoid(z))

    print("\nSymmetry Demo (4 neurons, zero init):")
    for i, out in enumerate(outputs):
        print(f"  Neuron {i}: output = {out:.6f}")
    all_same = all(abs(outputs[i] - outputs[0]) < 1e-10 for i in range(len(outputs)))
    print(f"  All identical: {all_same}")
    print(f"  Effective parameters: 1 (not {len(weights) * len(weights[0])})")
```

### Paso 6: Informe de magnitudes capa por capa

Imprime un gráfico de barras visual de las magnitudes de activación a lo largo de 50 capas.

```python
def magnitude_report(name, magnitudes):
    print(f"\n{name}:")
    for i, mag in enumerate(magnitudes):
        if i % 5 == 0 or i == len(magnitudes) - 1:
            if mag > 1e6:
                bar = "X" * 50 + " EXPLODED"
            elif mag < 1e-6:
                bar = "." + " VANISHED"
            else:
                bar_len = min(50, max(1, int(mag * 10)))
                bar = "#" * bar_len
            print(f"  Layer {i+1:3d}: {bar} ({mag:.6f})")
```

## Utilízalo

PyTorch ofrece estas estrategias como funciones integradas:

```python
import torch
import torch.nn as nn

layer = nn.Linear(512, 256)

nn.init.xavier_uniform_(layer.weight)
nn.init.xavier_normal_(layer.weight)

nn.init.kaiming_uniform_(layer.weight, nonlinearity='relu')
nn.init.kaiming_normal_(layer.weight, nonlinearity='relu')

nn.init.zeros_(layer.bias)
```

Cuando llamas a `nn.Linear(512, 256)`, PyTorch usa por defecto la inicialización uniforme de Kaiming. Por eso la mayoría de las redes sencillas «simplemente funcionan» — PyTorch ya tomó la decisión correcta. Pero cuando construyes arquitecturas personalizadas o superas las 20 capas, necesitas entender qué está pasando y, potencialmente, sobrescribir el valor por defecto.

Para los transformers, los modelos de HuggingFace suelen gestionar la inicialización en su método `_init_weights`. La implementación de GPT-2 escala las proyecciones residuales por $1/\sqrt{N}$. Si estás construyendo un transformer desde cero, debes añadir esto por tu cuenta.

## Publícalo

Esta lección produce:
- `outputs/prompt-init-strategy.md` — un prompt que diagnostica problemas de inicialización de pesos y recomienda la estrategia correcta

## Ejercicios

1. Añade la inicialización de LeCun ($\mathrm{Var} = 1/\text{fan}_{\text{in}}$, diseñada para la activación SELU). Ejecuta el experimento de 50 capas con inicialización LeCun + tanh y compárala con Xavier + tanh.

2. Implementa el escalado residual de GPT-2: multiplica la salida de cada capa por $1/\sqrt{2N}$ antes de sumarla al flujo residual. Ejecuta 50 capas con y sin escalado y mide con qué rapidez crece la magnitud residual.

3. Crea una función de «chequeo de salud de la inicialización» que reciba las dimensiones de las capas de una red y el tipo de activación, y luego recomiende la inicialización correcta y avise si la inicialización actual causará problemas.

4. Ejecuta el experimento con $\text{fan} _{\text{in}} = 16$ frente a $\text{fan} _{\text{in}} = 1024$. Xavier y Kaiming se adaptan al fan_in, pero la inicialización aleatoria no. Muestra cómo la brecha entre «funciona» y «se rompe» se amplía con capas más grandes.

5. Implementa la inicialización ortogonal (genera una matriz aleatoria, calcula su SVD y usa la matriz ortogonal U). Compárala con Kaiming en redes ReLU de 50 capas.

## Términos clave

| Término | Lo que dice la gente | Lo que realmente significa |
|------|----------------|----------------------|
| Inicialización de pesos | «Fijar los pesos iniciales al azar» | La estrategia para elegir los valores iniciales de los pesos, que determina si una red puede entrenar o no |
| Ruptura de la simetría | «Hacer que las neuronas sean diferentes» | Usar la inicialización aleatoria para garantizar que las neuronas aprendan características distintas en lugar de calcular funciones idénticas |
| Fan-in | «Número de entradas de una neurona» | El número de conexiones entrantes, que determina cómo se acumula la varianza de la entrada en la suma ponderada |
| Fan-out | «Número de salidas de una neurona» | El número de conexiones salientes, relevante para mantener la varianza del gradiente durante la retropropagación |
| Inicialización Xavier/Glorot | «La inicialización para sigmoid» | $\mathrm{Var}(w) = 2/(\text{fan} _{\text{in}} + \text{fan} _{\text{out}})$, diseñada para preservar la varianza a través de las activaciones sigmoid y tanh |
| Inicialización Kaiming/He | «La inicialización para ReLU» | $\mathrm{Var}(w) = 2/\text{fan}_{\text{in}}$, tiene en cuenta que ReLU anula la mitad de las activaciones |
| Propagación de la varianza | «Cómo las señales crecen o se reducen a través de las capas» | El análisis matemático de cómo cambia la varianza de las activaciones capa por capa según la escala de los pesos |
| Escalado residual | «El truco de inicialización de GPT-2» | Escalar los pesos de las conexiones residuales por $1/\sqrt{2N}$ para evitar el crecimiento de la varianza a través de las $N$ capas del transformer |
| Red muerta | «Nada entrena» | Una red en la que una mala inicialización hace que todos los gradientes sean cero o que todas las activaciones se saturen |
| Explosión de activaciones | «Los valores se van a infinito» | Cuando la varianza de los pesos es demasiado alta, lo que hace que las magnitudes de activación crezcan exponencialmente a través de las capas |

## Lecturas adicionales

- Glorot & Bengio, "Understanding the difficulty of training deep feedforward neural networks" (2010) — el artículo original de la inicialización Xavier, con análisis de varianza
- He et al., "Delving Deep into Rectifiers" (2015) — introdujo la inicialización Kaiming para redes ReLU
- Radford et al., "Language Models are Unsupervised Multitask Learners" (2019) — el artículo de GPT-2, con inicialización de escalado residual
- Mishkin & Matas, "All You Need is a Good Init" (2016) — inicialización de varianza unitaria secuencial por capas (layer-sequential unit-variance), una alternativa empírica a las fórmulas analíticas