# Optimización

> Entrenar una red neuronal no es más que encontrar el fondo de un valle.

**Type:** Build
**Language:** Python
**Prerequisites:** Fase 1, Lecciones 04-05 (Derivadas, Gradientes)
**Time:** ~75 minutos

## Objetivos de aprendizaje

- Implementar desde cero el descenso de gradiente vanilla, el SGD con momentum y Adam
- Comparar la convergencia de los optimizadores en la función de Rosenbrock y explicar por qué Adam adapta las tasas de aprendizaje peso por peso
- Distinguir paisajes de pérdida convexos de los no convexos y explicar el papel de los puntos de silla en dimensiones altas
- Configurar programas de tasa de aprendizaje (decaimiento por pasos, annealing coseno, warmup) para la estabilidad del entrenamiento

## El problema

Tienes una función de pérdida. Te dice cuánto se equivoca tu modelo. Tienes gradientes. Te indican en qué dirección empeora la pérdida. Ahora necesitas una estrategia para caminar cuesta abajo.

El enfoque ingenuo es simple: muévete en la dirección opuesta al gradiente. Escala el paso por un número llamado tasa de aprendizaje. Repite. Esto es el descenso de gradiente, y funciona. Pero "funciona" tiene condiciones. Con una tasa de aprendizaje demasiado grande sobrepasas el valle por completo y rebotas entre las paredes. Con una demasiado pequeña te arrastras hacia la respuesta a lo largo de miles de pasos innecesarios. Si llegas a un punto de silla, dejas de moverte aunque no hayas encontrado un mínimo.

Cada optimizador en el aprendizaje profundo es una respuesta a la misma pregunta: ¿cómo llegas al fondo del valle más rápido y de manera más fiable?

## El concepto

### Qué significa optimización

La optimización consiste en encontrar los valores de entrada que minimizan (o maximizan) una función. En el aprendizaje automático, la función es la pérdida. Las entradas son los pesos del modelo. Entrenar es optimizar.

```
minimize L(w) where:
  L = loss function
  w = model weights (could be millions of parameters)
```

### Descenso de gradiente (vanilla)

El optimizador más simple. Calcula el gradiente de la pérdida respecto a cada peso. Mueve cada peso en la dirección opuesta a su gradiente. Escala el paso por la tasa de aprendizaje.

```math
w = w - \text{lr} \cdot \text{gradient}
```

Ese es todo el algoritmo. Una línea.

```mermaid
graph TD
    A["* Starting point (high loss)"] --> B["Moving downhill, against the gradient"]
    B --> C["Approaching minimum"]
    C --> D["o Minimum (low loss)"]
```

### Tasa de aprendizaje: el hiperparámetro más importante

La tasa de aprendizaje controla el tamaño del paso. Determina todo lo que respecta a la convergencia.

```mermaid
graph LR
    subgraph TooLarge["Too Large (lr = 1.0)"]
        A1["Step 1"] -->|overshoot| A2["Step 2"]
        A2 -->|overshoot| A3["Step 3"]
        A3 -->|diverging| A4["..."]
    end
    subgraph TooSmall["Too Small (lr = 0.0001)"]
        B1["Step 1"] -->|tiny step| B2["Step 2"]
        B2 -->|tiny step| B3["Step 3"]
        B3 -->|10,000 steps later| B4["Minimum"]
    end
    subgraph JustRight["Just Right (lr = 0.01)"]
        C1["Start"] --> C2["..."] --> C3["Converged in ~100 steps"]
    end
```

No existe una fórmula para la tasa de aprendizaje correcta. La encuentras mediante experimentos. Puntos de partida habituales: 0.001 para Adam, 0.01 para SGD con momentum.

### SGD vs batch vs mini-batch

El descenso de gradiente vanilla calcula el gradiente sobre todo el conjunto de datos antes de dar un paso. Esto se llama descenso de gradiente por lotes (batch). Es estable pero lento.

El descenso de gradiente estocástico (SGD) calcula el gradiente sobre una única muestra aleatoria y da el paso de inmediato. Es ruidoso pero rápido.

El descenso de gradiente por mini-lotes (mini-batch) adopta un punto intermedio. Calcula el gradiente sobre un lote pequeño (32, 64, 128, 256 muestras) y luego da un paso. Esto es lo que todos usan en realidad.

| Variante | Tamaño de lote | Calidad del gradiente | Velocidad por paso | Ruido |
|---------|-----------|-----------------|---------------|-------|
| GD por lotes | Todo el conjunto de datos | Exacto | Lento | Ninguno |
| SGD | 1 muestra | Muy ruidoso | Rápido | Alto |
| Mini-lotes | 32-256 | Buena estimación | Equilibrado | Moderado |

El ruido del SGD y del mini-batch no es un fallo. Ayuda a escapar de mínimos locales poco profundos y de puntos de silla.

### Momentum: la pelota que rueda cuesta abajo

El descenso de gradiente vanilla solo mira el gradiente actual. Si el gradiente zigzaguea (algo habitual en valles estrechos), el progreso es lento. El momentum lo corrige acumulando gradientes pasados en un término de velocidad.

```math
\begin{aligned}
v &= \beta \cdot v + \text{gradient} \\
w &= w - \text{lr} \cdot v
\end{aligned}
```

La analogía: una pelota que rueda cuesta abajo. No se detiene y vuelve a arrancar en cada bache. Gana velocidad en direcciones coherentes y amortigua las oscilaciones.

```mermaid
graph TD
    subgraph Without["Without Momentum (zigzag, slow)"]
        W1["Start"] -->|left| W2[" "]
        W2 -->|right| W3[" "]
        W3 -->|left| W4[" "]
        W4 -->|right| W5[" "]
        W5 -->|left| W6[" "]
        W6 --> W7["Minimum"]
    end
    subgraph With["With Momentum (smooth, fast)"]
        M1["Start"] --> M2[" "] --> M3[" "] --> M4["Minimum"]
    end
```

`beta` (típicamente 0.9) controla cuánta historia se conserva. Un beta más alto significa más momentum y trayectorias más suaves, pero una respuesta más lenta a los cambios de dirección.

### Adam: tasas de aprendizaje adaptativas

Distintos pesos necesitan distintas tasas de aprendizaje. Un peso que rara vez recibe gradientes grandes debería dar pasos mayores cuando por fin los recibe. Un peso que recibe gradientes enormes constantemente debería dar pasos más pequeños.

Adam (Adaptive Moment Estimation) registra dos cantidades por peso:

1. Primer momento ($m$): promedio móvil de los gradientes (como el momentum)
2. Segundo momento ($v$): promedio móvil de los gradientes al cuadrado (magnitud del gradiente)

```math
\begin{aligned}
m &= \beta_1 \cdot m + (1 - \beta_1) \cdot \text{gradient} \\
v &= \beta_2 \cdot v + (1 - \beta_2) \cdot \text{gradient}^2 \\[4pt]
\hat{m} &= m / (1 - \beta_1^t) \quad \text{bias correction} \\
\hat{v} &= v / (1 - \beta_2^t) \quad \text{bias correction} \\[4pt]
w &= w - \text{lr} \cdot \hat{m} / (\sqrt{\hat{v}} + \epsilon)
\end{aligned}
```

La división por `sqrt(v_hat)` es la idea clave. Los pesos con gradientes grandes quedan divididos por un número grande (paso efectivo pequeño). Los pesos con gradientes pequeños quedan divididos por un número pequeño (paso efectivo grande). Cada peso obtiene su propia tasa de aprendizaje adaptativa.

Hiperparámetros por defecto: `lr=0.001, beta1=0.9, beta2=0.999, epsilon=1e-8`. Estos valores funcionan bien para la mayoría de los problemas.

### Programas de tasa de aprendizaje

Una tasa de aprendizaje fija es un compromiso. Al principio del entrenamiento quieres pasos grandes para avanzar rápido. Hacia el final quieres pasos pequeños para ajustar con precisión cerca del mínimo.

Programas habituales:

| Programa | Fórmula | Caso de uso |
|----------|---------|----------|
| Decaimiento por pasos | $\text{lr} = \text{lr} \cdot \text{factor}$ cada $N$ épocas | Simple, control manual |
| Decaimiento exponencial | $\text{lr} = \text{lr}_0 \cdot \text{decay}^t$ | Reducción suave |
| Annealing coseno | $\text{lr} = \text{lr} _{\min} + 0.5 \cdot (\text{lr} _{\max} - \text{lr} _{\min}) \cdot (1 + \cos(\pi t / T))$ | Transformers, entrenamiento moderno |
| Warmup + decaimiento | Rampa lineal de subida y luego decaimiento | Modelos grandes, evita la inestabilidad temprana |

### Convexas vs no convexas

Una función convexa no tiene mínimos locales malos: todo mínimo local es un mínimo global. Para una función convexa y suave que tiene un mínimo, el descenso de gradiente con una tasa de aprendizaje suficientemente pequeña converge a él. Una cuadrática como $f(x) = x^2$ es convexa y su mínimo es único.

Las funciones de pérdida de las redes neuronales no son convexas. Tienen muchos mínimos locales, puntos de silla y regiones planas.

```mermaid
graph LR
    subgraph Convex["Convex: One valley, one answer"]
        direction TB
        CV1["High loss"] --> CV2["Global minimum"]
    end
    subgraph NonConvex["Non-convex: Multiple valleys, saddle points"]
        direction TB
        NC1["Start"] --> NC2["Local minimum"]
        NC1 --> NC3["Saddle point"]
        NC1 --> NC4["Global minimum"]
    end
```

En la práctica, los mínimos locales en redes neuronales de alta dimensión rara vez son un problema. La mayoría de los mínimos locales tienen valores de pérdida cercanos al mínimo global. Los puntos de silla (planos en algunas direcciones, curvados en otras) son el obstáculo real. El momentum y el ruido de los mini-lotes ayudan a escapar de ellos.

### Visualización del paisaje de pérdida

La pérdida es una función de todos los pesos. Para un modelo con 1 millón de pesos, el paisaje de pérdida vive en un espacio de 1.000.001 dimensiones. Lo visualizamos eligiendo dos direcciones aleatorias en el espacio de pesos y graficando la pérdida a lo largo de esas direcciones, lo que produce una superficie 2D.

```mermaid
graph TD
    HL["High loss region"] --> SP["Saddle point"]
    HL --> LM["Local minimum"]
    SP --> LM
    SP --> GM["Global minimum"]
    LM -.->|"shallow barrier"| GM
    style HL fill:#ff6666,color:#000
    style SP fill:#ffcc66,color:#000
    style LM fill:#66ccff,color:#000
    style GM fill:#66ff66,color:#000
```

Los mínimos agudos generalizan mal. Los mínimos planos generalizan bien. Esta es una de las razones por las que SGD con momentum suele superar a Adam en la precisión final sobre el conjunto de prueba: su ruido evita asentarse en mínimos agudos.

```figure
gradient-descent
```

## Constrúyelo

### Paso 1: Define una función de prueba

La función de Rosenbrock es un banco de pruebas clásico de optimización. Su mínimo está en (1, 1), dentro de un valle estrecho y curvado que es fácil de encontrar pero difícil de recorrer.

```math
f(x, y) = (1 - x)^2 + 100 \cdot (y - x^2)^2
```

```python
def rosenbrock(params):
    x, y = params
    return (1 - x) ** 2 + 100 * (y - x ** 2) ** 2

def rosenbrock_gradient(params):
    x, y = params
    df_dx = -2 * (1 - x) + 200 * (y - x ** 2) * (-2 * x)
    df_dy = 200 * (y - x ** 2)
    return [df_dx, df_dy]
```

### Paso 2: Descenso de gradiente vanilla

```python
class GradientDescent:
    def __init__(self, lr=0.001):
        self.lr = lr

    def step(self, params, grads):
        return [p - self.lr * g for p, g in zip(params, grads)]
```

### Paso 3: SGD con momentum

```python
class SGDMomentum:
    def __init__(self, lr=0.001, momentum=0.9):
        self.lr = lr
        self.momentum = momentum
        self.velocity = None

    def step(self, params, grads):
        if self.velocity is None:
            self.velocity = [0.0] * len(params)
        self.velocity = [
            self.momentum * v + g
            for v, g in zip(self.velocity, grads)
        ]
        return [p - self.lr * v for p, v in zip(params, self.velocity)]
```

### Paso 4: Adam

```python
class Adam:
    def __init__(self, lr=0.001, beta1=0.9, beta2=0.999, epsilon=1e-8):
        self.lr = lr
        self.beta1 = beta1
        self.beta2 = beta2
        self.epsilon = epsilon
        self.m = None
        self.v = None
        self.t = 0

    def step(self, params, grads):
        if self.m is None:
            self.m = [0.0] * len(params)
            self.v = [0.0] * len(params)

        self.t += 1

        self.m = [
            self.beta1 * m + (1 - self.beta1) * g
            for m, g in zip(self.m, grads)
        ]
        self.v = [
            self.beta2 * v + (1 - self.beta2) * g ** 2
            for v, g in zip(self.v, grads)
        ]

        m_hat = [m / (1 - self.beta1 ** self.t) for m in self.m]
        v_hat = [v / (1 - self.beta2 ** self.t) for v in self.v]

        return [
            p - self.lr * mh / (vh ** 0.5 + self.epsilon)
            for p, mh, vh in zip(params, m_hat, v_hat)
        ]
```

### Paso 5: Ejecuta y compara

```python
def optimize(optimizer, func, grad_func, start, steps=5000):
    params = list(start)
    history = [params[:]]
    for _ in range(steps):
        grads = grad_func(params)
        params = optimizer.step(params, grads)
        history.append(params[:])
    return history

start = [-1.0, 1.0]

gd_history = optimize(GradientDescent(lr=0.0005), rosenbrock, rosenbrock_gradient, start)
sgd_history = optimize(SGDMomentum(lr=0.0001, momentum=0.9), rosenbrock, rosenbrock_gradient, start)
adam_history = optimize(Adam(lr=0.01), rosenbrock, rosenbrock_gradient, start)

for name, history in [("GD", gd_history), ("SGD+M", sgd_history), ("Adam", adam_history)]:
    final = history[-1]
    loss = rosenbrock(final)
    print(f"{name:6s} -> x={final[0]:.6f}, y={final[1]:.6f}, loss={loss:.8f}")
```

Salida esperada: Adam converge más rápido. SGD con momentum sigue una trayectoria más suave. El GD vanilla avanza con lentitud a lo largo del valle estrecho.

## Utilízalo

En la práctica, usa los optimizadores de PyTorch o JAX. Gestionan grupos de parámetros, weight decay, recorte de gradientes y aceleración por GPU.

```python
import torch

model = torch.nn.Linear(784, 10)

sgd = torch.optim.SGD(model.parameters(), lr=0.01, momentum=0.9)
adam = torch.optim.Adam(model.parameters(), lr=0.001)
adamw = torch.optim.AdamW(model.parameters(), lr=0.001, weight_decay=0.01)

scheduler = torch.optim.lr_scheduler.CosineAnnealingLR(adam, T_max=100)
```

Reglas prácticas:

- Empieza con Adam (lr=0.001). Funciona para la mayoría de los problemas sin ajuste.
- Cambia a SGD con momentum (lr=0.01, momentum=0.9) cuando necesites la mejor precisión final y puedas permitirte más ajuste.
- Usa AdamW (Adam con weight decay desacoplado) para transformers.
- Usa siempre un programa de tasa de aprendizaje en entrenamientos de más de unas pocas épocas.
- Si el entrenamiento es inestable, reduce la tasa de aprendizaje. Si el entrenamiento es demasiado lento, auméntala.

## Envíalo

Esta lección produce un prompt para elegir el optimizador adecuado. Consulta `outputs/prompt-optimizer-guide.md`.

Las clases de optimizadores construidas aquí reaparecen en la Fase 3, cuando entrenemos una red neuronal desde cero.

## Ejercicios

1. **Barrido de la tasa de aprendizaje.** Ejecuta descenso de gradiente vanilla en la función de Rosenbrock con tasas de aprendizaje [0.0001, 0.0005, 0.001, 0.005, 0.01]. Grafica o imprime la pérdida final después de 5000 pasos para cada una. Encuentra la tasa de aprendizaje más grande que aún converja.

2. **Comparación de momentum.** Ejecuta SGD con valores de momentum [0.0, 0.5, 0.9, 0.99] en la función de Rosenbrock. Registra la pérdida en cada paso. ¿Qué valor de momentum converge más rápido? ¿Cuál sobrepasa?

3. **Escape del punto de silla.** Define la función $f(x, y) = x^2 - y^2$ (un punto de silla en el origen). Empieza en (0.01, 0.01). Compara el comportamiento de GD vanilla, SGD con momentum y Adam. ¿Cuál escapa del punto de silla?

4. **Implementa el decaimiento de la tasa de aprendizaje.** Añade un programa de decaimiento exponencial a la clase GradientDescent: `lr = lr_0 * 0.999^step`. Compara la convergencia con y sin decaimiento en la función de Rosenbrock.

### Pistas

**Ejercicio 1.** Itera sobre las tasas de aprendizaje, crea un `GradientDescent(lr=...)` para cada una y pásalo a `optimize` con `rosenbrock` y `rosenbrock_gradient`. Una ejecución que diverge muestra una pérdida que crece o se convierte en `nan`; el mínimo está en $(1, 1)$ con pérdida 0.

**Ejercicio 2.** Crea `SGDMomentum(momentum=m)` para cada valor y registra la pérdida después de cada paso. Usa `find_convergence_step` para comparar la velocidad, y busca pérdidas que suben y bajan para detectar el sobrepaso.

**Ejercicio 3.** Escribe el gradiente $(2x, -2y)$ y ejecuta los tres optimizadores desde (0.01, 0.01). Imprime $y$ cada 100 pasos: el optimizador que escapa es aquel en el que $\lvert y \rvert$ crece mucho.

**Ejercicio 4.** Almacena `lr_0` y un contador de pasos en `GradientDescent`, y calcula `lr = lr_0 * 0.999 ** step` dentro de `step`. Imprime la tasa de aprendizaje en el paso 0 y en el paso 1000; debe bajar de `lr_0` a aproximadamente $0.37 \times \text{lr}_0$.

## Términos clave

| Término | Lo que dice la gente | Qué significa en realidad |
|------|----------------|----------------------|
| Descenso de gradiente | "Ir cuesta abajo" | Actualiza los pesos restando el gradiente escalado por la tasa de aprendizaje. El optimizador más básico. |
| Tasa de aprendizaje | "Tamaño de paso" | Un escalar que controla cuánto se mueven los pesos en cada actualización. Demasiado grande causa divergencia. Demasiado pequeño desperdicia cómputo. |
| Momentum | "Sigue rodando" | Acumula gradientes pasados en un vector de velocidad. Amortigua las oscilaciones y acelera el movimiento en direcciones coherentes. |
| SGD | "Muestreo aleatorio" | Descenso de gradiente estocástico. Calcula el gradiente sobre un subconjunto aleatorio en lugar de todo el conjunto de datos. En la práctica casi siempre significa SGD por mini-lotes. |
| Mini-batch | "Un trozo de datos" | Un subconjunto pequeño de los datos de entrenamiento (32-256 muestras) usado para estimar el gradiente. Equilibra velocidad y precisión del gradiente. |
| Adam | "El optimizador por defecto" | Adaptive Moment Estimation. Registra promedios móviles por peso de los gradientes y de los gradientes al cuadrado para dar a cada peso su propia tasa de aprendizaje. |
| Corrección de sesgo | "Corregir el arranque en frío" | El primer y el segundo momento de Adam se inicializan en cero. La corrección de sesgo divide por $(1 - \beta^t)$ para compensar los primeros pasos. |
| Programa de tasa de aprendizaje | "Cambiar la lr con el tiempo" | Una función que ajusta la tasa de aprendizaje durante el entrenamiento. Pasos grandes al principio, pasos pequeños al final. |
| Función convexa | "Un solo valle" | Una función en la que todo mínimo local es el mínimo global. El descenso de gradiente siempre la encuentra. Las pérdidas de redes neuronales no son convexas. |
| Punto de silla | "Plano pero no es un mínimo" | Un punto donde el gradiente es cero pero que es un mínimo en algunas direcciones y un máximo en otras. Habitual en dimensiones altas. |
| Paisaje de pérdida | "El terreno" | La función de pérdida graficada sobre el espacio de pesos. Se visualiza cortando a lo largo de dos direcciones aleatorias. |
| Convergencia | "Ir llegando" | El optimizador ha llegado a un punto en el que más pasos no reducen la pérdida de manera significativa. |

## Lecturas recomendadas

- [Sebastian Ruder: An overview of gradient descent optimization algorithms](https://ruder.io/optimizing-gradient-descent/) - una revisión exhaustiva de todos los optimizadores principales
- [Why Momentum Really Works (Distill)](https://distill.pub/2017/momentum/) - visualización interactiva de la dinámica del momentum
- [Adam: A Method for Stochastic Optimization (Kingma & Ba, 2014)](https://arxiv.org/abs/1412.6980) - el paper original de Adam, legible y breve
- [Visualizing the Loss Landscape of Neural Nets (Li et al., 2018)](https://arxiv.org/abs/1712.09913) - el paper que mostró los mínimos agudos frente a los planos