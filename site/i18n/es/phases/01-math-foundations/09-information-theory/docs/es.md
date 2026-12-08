# Teoría de la información

> La teoría de la información mide la sorpresa. Las funciones de pérdida se construyen sobre ella.

**Type:** Learn
**Languages:** Python, TypeScript
**Prerequisites:** Fase 1, Lección 06 (Probabilidad)
**Time:** ~60 minutos

## Objetivos de aprendizaje

- Calcular la entropía, la entropía cruzada y la divergencia KL desde cero y explicar su relación
- Deducir por qué minimizar la pérdida de entropía cruzada equivale a maximizar la log-verosimilitud
- Calcular la información mutua entre características y una variable objetivo para ordenar su importancia
- Explicar la perplejidad como el tamaño efectivo de vocabulario entre el que elige un modelo de lenguaje

## El problema

Llamas a `CrossEntropyLoss()` en cada modelo de clasificación que entrenas. Ves «perplejidad» en cada artículo sobre modelos de lenguaje. Lees sobre la divergencia KL en VAEs, destilación y RLHF. Estos no son conceptos desconectados: todos son la misma idea con distintos disfraces.

La teoría de la información te da el lenguaje para razonar sobre incertidumbre, compresión y predicción. Claude Shannon la inventó en 1948 para resolver problemas de comunicación. Resulta que entrenar una red neuronal es un problema de comunicación: el modelo intenta transmitir la etiqueta correcta a través de un canal ruidoso de pesos aprendidos.

Esta lección construye cada fórmula desde cero para que veas de dónde vienen y por qué funcionan.

## El concepto

### Contenido de información (sorpresa)

Cuando ocurre algo improbable, aporta más información. ¿Una moneda que cae en cara? Nada sorprendente. ¿Ganar la lotería? Muy sorprendente.

El contenido de información de un evento con probabilidad $p$ es:

```math
I(x) = -\log(p(x))
```

Usar el logaritmo en base 2 te da bits. Usar el logaritmo natural te da nats. Misma idea, unidades distintas.

```
Event              Probability    Surprise (bits)
Fair coin heads    0.5            1.0
Rolling a 6        0.167          2.58
1-in-1000 event    0.001          9.97
Certain event      1.0            0.0
```

Los eventos ciertos aportan información cero. Ya sabías que iban a ocurrir.

### Entropía (sorpresa media)

La entropía es la sorpresa esperada entre todos los resultados posibles de una distribución.

```math
H(P) = -\sum_{x} p(x) \log(p(x))
```

Una moneda justa tiene la entropía máxima para una variable binaria: 1 bit. Una moneda sesgada (99% de caras) tiene entropía baja: 0.08 bits. Ya sabes qué va a pasar, así que cada lanzamiento casi no te dice nada.

```math
\begin{aligned}
\text{Fair coin:} \quad & H = -(0.5 \log_2(0.5) + 0.5 \log_2(0.5)) = 1.0 \text{ bit} \\
\text{Biased coin:} \quad & H = -(0.99 \log_2(0.99) + 0.01 \log_2(0.01)) = 0.08 \text{ bits}
\end{aligned}
```

La entropía mide la incertidumbre irreducible de una distribución. No puedes comprimir por debajo de ella.

### Entropía cruzada (la función de pérdida que usas a diario)

La entropía cruzada mide la sorpresa media cuando usas la distribución $Q$ para codificar eventos que en realidad provienen de la distribución $P$.

```math
H(P, Q) = -\sum_{x} p(x) \log(q(x))
```

$P$ es la distribución verdadera (las etiquetas). $Q$ son las predicciones de tu modelo. Si $Q$ coincide perfectamente con $P$, la entropía cruzada es igual a la entropía. Cualquier desajuste la hace mayor.

En clasificación, $P$ es un vector one-hot (la clase verdadera tiene probabilidad 1, todo lo demás 0). Esto simplifica la entropía cruzada a:

```math
H(P, Q) = -\log(q(\text{true\_class}))
```

Esa es la fórmula completa de la pérdida de entropía cruzada para clasificación. Maximiza la probabilidad predicha de la clase correcta.

### Divergencia KL (distancia entre distribuciones)

La divergencia KL mide cuánta sorpresa extra obtienes al usar $Q$ en lugar de $P$.

```math
\begin{aligned}
D_{KL}(P \,\|\, Q) &= \sum_{x} p(x) \log(p(x) / q(x)) \\
&= H(P, Q) - H(P)
\end{aligned}
```

La entropía cruzada es la entropía más la divergencia KL. Como la entropía de la distribución verdadera es constante durante el entrenamiento, minimizar la entropía cruzada equivale a minimizar la divergencia KL. Estás empujando la distribución de tu modelo hacia la distribución verdadera.

La divergencia KL no es simétrica: $D_{KL}(P \Vert Q) \ne D_{KL}(Q \Vert P)$. No es una métrica de distancia propiamente dicha.

### Información mutua

La información mutua mide cuánto te dice conocer una variable acerca de otra.

```math
\begin{aligned}
I(X; Y) &= H(X) - H(X \mid Y) \\
&= H(X) + H(Y) - H(X, Y)
\end{aligned}
```

Si $X$ y $Y$ son independientes, la información mutua es cero. Conocer una no te dice nada sobre la otra. Si están perfectamente correlacionadas, la información mutua es igual a la entropía de cualquiera de las dos variables.

En la selección de características, una información mutua alta entre una característica y el objetivo significa que la característica es útil. Una información mutua baja significa que es ruido.

### Entropía condicional

$H(Y \mid X)$ mide cuánta incertidumbre queda sobre $Y$ después de observar $X$.

```math
H(Y \mid X) = H(X,Y) - H(X)
```

Dos extremos:
- Si $X$ determina por completo $Y$, entonces $H(Y \mid X) = 0$. Conocer $X$ elimina toda la incertidumbre sobre $Y$. Ejemplo: $X$ = temperatura en grados Celsius, $Y$ = temperatura en grados Fahrenheit.
- Si $X$ no te dice nada sobre $Y$, entonces $H(Y \mid X) = H(Y)$. Conocer $X$ no reduce tu incertidumbre en absoluto. Ejemplo: $X$ = lanzamiento de una moneda, $Y$ = el tiempo de mañana.

La entropía condicional siempre es no negativa y nunca supera $H(Y)$:

```math
0 \le H(Y \mid X) \le H(Y)
```

En aprendizaje automático, la entropía condicional aparece en los árboles de decisión. En cada división, el algoritmo elige la característica $X$ que minimiza $H(Y \mid X)$ — la característica que elimina la mayor incertidumbre sobre la etiqueta $Y$.

### Entropía conjunta

$H(X,Y)$ es la entropía de la distribución conjunta de $X$ y $Y$ juntas.

```math
H(X,Y) = -\sum_{x} \sum_{y} p(x,y) \log(p(x,y))
```

Propiedad clave:

```math
H(X,Y) \le H(X) + H(Y)
```

La igualdad se cumple cuando $X$ y $Y$ son independientes. Si comparten información, la entropía conjunta es menor que la suma de las entropías individuales. La entropía «faltante» es exactamente la información mutua.

```mermaid
graph TD
    subgraph "Information Venn Diagram"
        direction LR
        HX["H(X)"]
        HY["H(Y)"]
        MI["I(X;Y)<br/>Mutual<br/>Information"]
        HXgY["H(X|Y)<br/>= H(X) - I(X;Y)"]
        HYgX["H(Y|X)<br/>= H(Y) - I(X;Y)"]
        HXY["H(X,Y) = H(X) + H(Y) - I(X;Y)"]
    end

    HXgY --- MI
    MI --- HYgX
    HX -.- HXgY
    HX -.- MI
    HY -.- MI
    HY -.- HYgX
    HXY -.- HXgY
    HXY -.- MI
    HXY -.- HYgX
```

Las relaciones:
- $H(X,Y) = H(X) + H(Y \mid X) = H(Y) + H(X \mid Y)$
- $I(X;Y) = H(X) - H(X \mid Y) = H(Y) - H(Y \mid X)$
- $H(X,Y) = H(X) + H(Y) - I(X;Y)$

### Información mutua (en profundidad)

La información mutua $I(X;Y)$ cuantifica en qué medida conocer una variable reduce la incertidumbre sobre la otra.

```math
\begin{aligned}
I(X;Y) &= H(X) - H(X \mid Y) \\
&= H(Y) - H(Y \mid X) \\
&= H(X) + H(Y) - H(X,Y) \\
&= \sum_{x} \sum_{y} p(x,y) \log\left(\frac{p(x,y)}{p(x) \, p(y)}\right)
\end{aligned}
```

Propiedades:
- $I(X;Y) \ge 0$ siempre. Nunca pierdes información por observar algo.
- $I(X;Y) = 0$ si y solo si $X$ y $Y$ son independientes.
- $I(X;Y) = I(Y;X)$. Es simétrica, a diferencia de la divergencia KL.
- $I(X;X) = H(X)$. Una variable comparte toda su información consigo misma.

**Información mutua para la selección de características.** En ML, quieres características que aporten información sobre el objetivo. La información mutua te da una forma fundamentada de ordenar las características:

1. Para cada característica $X_i$, calcula $I(X_i; Y)$ donde $Y$ es la variable objetivo.
2. Ordena las características por su puntuación de información mutua.
3. Conserva las $k$ mejores características.

Esto funciona para cualquier relación entre característica y objetivo — lineal, no lineal, monótona o no. La correlación de Pearson solo detecta relaciones lineales. La información mutua detecta cualquier dependencia, pero con datos finitos su estimación necesita suficientes muestras y un binning sensato.

| Método | Detecta | Coste computacional | ¿Maneja categóricas? |
|--------|---------|-------------------|---------------------|
| Correlación de Pearson | Relaciones lineales | $O(n)$ | No |
| Correlación de Spearman | Relaciones monótonas | $O(n \log n)$ | No |
| Información mutua | Cualquier dependencia estadística | $O(n \log n)$ con binning | Sí |

### Label smoothing y entropía cruzada

La clasificación estándar usa objetivos duros (hard targets): [0, 0, 1, 0]. La clase verdadera recibe probabilidad 1, todo lo demás recibe 0. El label smoothing los sustituye por objetivos suaves (soft targets):

```math
\text{soft\_target} = (1 - \epsilon) \cdot \text{hard\_target} + \epsilon / \text{num\_classes}
```

Con $\epsilon = 0.1$ y 4 clases:
- Objetivo duro:  [0, 0, 1, 0]
- Objetivo suave:  [0.025, 0.025, 0.925, 0.025]

Desde la perspectiva de la teoría de la información, el label smoothing aumenta la entropía de la distribución objetivo. Los objetivos one-hot duros tienen entropía 0 — no hay incertidumbre. Los objetivos suaves tienen entropía positiva.

Por qué es útil:
- Evita que el modelo lleve los logits a valores extremos (se necesitarían logits infinitos para igualar perfectamente un objetivo one-hot bajo la entropía cruzada)
- Actúa como regularización: el modelo no puede estar 100% seguro
- Mejora la calibración: las probabilidades predichas reflejan mejor la incertidumbre real
- Reduce la brecha entre el comportamiento en entrenamiento y en inferencia

La pérdida de entropía cruzada con label smoothing queda como:

```math
L = (1 - \epsilon) \cdot \text{CE}(\text{hard\_target}, \text{prediction}) + \epsilon \cdot H_{\text{uniform}}(\text{prediction})
```

El segundo término penaliza las predicciones alejadas de la distribución uniforme — una regularización directa sobre la confianza.

### Por qué la entropía cruzada es LA pérdida de clasificación

Tres perspectivas, la misma conclusión.

**Perspectiva de la teoría de la información.** La entropía cruzada mide cuántos bits desperdicias al usar la distribución de tu modelo en lugar de la distribución verdadera. Minimizarla convierte a tu modelo en el codificador más eficiente de la realidad.

**Perspectiva de máxima verosimilitud.** Para $N$ muestras de entrenamiento con clases verdaderas $y_i$:

```math
\begin{aligned}
\text{Likelihood} &= \prod_i q(y_i) \\
\text{Log-likelihood} &= \sum_i \log(q(y_i)) \\
\text{Negative log-likelihood} &= -\sum_i \log(q(y_i))
\end{aligned}
```

Esa última línea es la pérdida de entropía cruzada. Minimizar la entropía cruzada = maximizar la verosimilitud de los datos de entrenamiento bajo tu modelo.

**Perspectiva del gradiente.** El gradiente de la entropía cruzada con respecto a los logits es simplemente (predicho - verdadero). Limpio, estable y rápido de calcular. Por eso combina perfectamente con softmax.

### Bits frente a nats

La única diferencia es la base del logaritmo.

```
log base 2   -> bits      (information theory tradition)
log base e   -> nats      (machine learning convention)
log base 10  -> hartleys  (rarely used)
```

1 nat = $1/\ln(2)$ bits = 1.4427 bits. PyTorch y TensorFlow usan el logaritmo natural (nats) por defecto.

### Perplejidad

La perplejidad es la exponencial de la entropía cruzada. Te dice el número efectivo de opciones equiprobables entre las que el modelo duda.

```math
\begin{aligned}
\text{Perplexity} &= 2^{H(P,Q)} \quad \text{(if using bits)} \\
\text{Perplexity} &= e^{H(P,Q)} \quad \text{(if using nats)}
\end{aligned}
```

Un modelo de lenguaje con perplejidad 50 está, en promedio, tan confundido como si tuviera que elegir uniformemente entre 50 posibles tokens siguientes. Cuanto más baja, mejor.

GPT-2 alcanzó una perplejidad de ~30 en benchmarks comunes. Los modelos modernos están en un solo dígito para los dominios bien representados.

```figure
entropy-kl
```

## Constrúyelo

### Paso 1: Contenido de información y entropía

```python
import math

def information_content(p, base=2):
    if p <= 0 or p > 1:
        return float('inf') if p <= 0 else 0.0
    return -math.log(p) / math.log(base)

def entropy(probs, base=2):
    return sum(
        p * information_content(p, base)
        for p in probs if p > 0
    )

fair_coin = [0.5, 0.5]
biased_coin = [0.99, 0.01]
fair_die = [1/6] * 6

print(f"Fair coin entropy:   {entropy(fair_coin):.4f} bits")
print(f"Biased coin entropy: {entropy(biased_coin):.4f} bits")
print(f"Fair die entropy:    {entropy(fair_die):.4f} bits")
```

### Paso 2: Entropía cruzada y divergencia KL

```python
def cross_entropy(p, q, base=2):
    total = 0.0
    for pi, qi in zip(p, q):
        if pi > 0:
            if qi <= 0:
                return float('inf')
            total += pi * (-math.log(qi) / math.log(base))
    return total

def kl_divergence(p, q, base=2):
    return cross_entropy(p, q, base) - entropy(p, base)

true_dist = [0.7, 0.2, 0.1]
good_model = [0.6, 0.25, 0.15]
bad_model = [0.1, 0.1, 0.8]

print(f"Entropy of true dist:     {entropy(true_dist):.4f} bits")
print(f"CE (good model):          {cross_entropy(true_dist, good_model):.4f} bits")
print(f"CE (bad model):           {cross_entropy(true_dist, bad_model):.4f} bits")
print(f"KL divergence (good):     {kl_divergence(true_dist, good_model):.4f} bits")
print(f"KL divergence (bad):      {kl_divergence(true_dist, bad_model):.4f} bits")
```

### Paso 3: Entropía cruzada como pérdida de clasificación

```python
def softmax(logits):
    max_logit = max(logits)
    exps = [math.exp(z - max_logit) for z in logits]
    total = sum(exps)
    return [e / total for e in exps]

def cross_entropy_loss(true_class, logits):
    probs = softmax(logits)
    return -math.log(probs[true_class])

logits = [2.0, 1.0, 0.1]
true_class = 0

probs = softmax(logits)
loss = cross_entropy_loss(true_class, logits)

print(f"Logits:      {logits}")
print(f"Softmax:     {[f'{p:.4f}' for p in probs]}")
print(f"True class:  {true_class}")
print(f"Loss:        {loss:.4f} nats")
print(f"Perplexity:  {math.exp(loss):.2f}")
```

### Paso 4: La entropía cruzada equivale a la log-verosimilitud negativa

```python
import random

random.seed(42)

n_samples = 1000
n_classes = 3
true_labels = [random.randint(0, n_classes - 1) for _ in range(n_samples)]
model_logits = [[random.gauss(0, 1) for _ in range(n_classes)] for _ in range(n_samples)]

ce_loss = sum(
    cross_entropy_loss(label, logits)
    for label, logits in zip(true_labels, model_logits)
) / n_samples

nll = -sum(
    math.log(softmax(logits)[label])
    for label, logits in zip(true_labels, model_logits)
) / n_samples

print(f"Cross-entropy loss:      {ce_loss:.6f}")
print(f"Negative log-likelihood: {nll:.6f}")
print(f"Difference:              {abs(ce_loss - nll):.2e}")
```

### Paso 5: Información mutua

```python
def mutual_information(joint_probs, base=2):
    rows = len(joint_probs)
    cols = len(joint_probs[0])

    margin_x = [sum(joint_probs[i][j] for j in range(cols)) for i in range(rows)]
    margin_y = [sum(joint_probs[i][j] for i in range(rows)) for j in range(cols)]

    mi = 0.0
    for i in range(rows):
        for j in range(cols):
            pxy = joint_probs[i][j]
            if pxy > 0:
                mi += pxy * math.log(pxy / (margin_x[i] * margin_y[j])) / math.log(base)
    return mi

independent = [[0.25, 0.25], [0.25, 0.25]]
dependent = [[0.45, 0.05], [0.05, 0.45]]

print(f"MI (independent): {mutual_information(independent):.4f} bits")
print(f"MI (dependent):   {mutual_information(dependent):.4f} bits")
```

## Utilízalo

Los mismos conceptos usando NumPy, de la forma en que los usarás en la práctica:

```python
import numpy as np

def np_entropy(p):
    p = np.asarray(p, dtype=float)
    mask = p > 0
    result = np.zeros_like(p)
    result[mask] = p[mask] * np.log(p[mask])
    return -result.sum()

def np_cross_entropy(p, q):
    p, q = np.asarray(p, dtype=float), np.asarray(q, dtype=float)
    mask = p > 0
    return -(p[mask] * np.log(q[mask])).sum()

def np_kl_divergence(p, q):
    return np_cross_entropy(p, q) - np_entropy(p)

true = np.array([0.7, 0.2, 0.1])
pred = np.array([0.6, 0.25, 0.15])
print(f"Entropy:    {np_entropy(true):.4f} nats")
print(f"Cross-ent:  {np_cross_entropy(true, pred):.4f} nats")
print(f"KL div:     {np_kl_divergence(true, pred):.4f} nats")
```

Has construido desde cero lo que `torch.nn.CrossEntropyLoss()` hace internamente. Ahora sabes por qué la pérdida baja durante el entrenamiento: la distribución predicha por tu modelo se acerca cada vez más a la distribución verdadera, medido en nats de información desperdiciada.

## Ejercicios

1. Calcula la entropía del alfabeto inglés asumiendo una distribución uniforme (26 letras). Luego estímala usando las frecuencias reales de las letras. ¿Cuál es mayor y por qué?

2. Un modelo genera los logits [5.0, 2.0, 0.5] para una muestra cuya clase verdadera es 1. Calcula la pérdida de entropía cruzada a mano y luego verifícala con tu función `cross_entropy_loss`. ¿Qué logits darían una pérdida de cero?

3. Demuestra que la divergencia KL no es simétrica. Elige dos distribuciones $P$ y $Q$ y calcula $D_{KL}(P \Vert Q)$ y $D_{KL}(Q \Vert P)$. Explica por qué difieren.

4. Construye una función que calcule la perplejidad de una secuencia de predicciones de tokens. Dada una lista de pares (true_token_index, predicted_logits), devuelve la perplejidad de la secuencia.

### Pistas

**Ejercicio 1.** Llama a `entropy` con 26 probabilidades iguales; el resultado debe ser $\log_2 26 \approx 4.70$ bits. Las frecuencias reales de las letras no son uniformes, así que la entropía con ellas debe ser menor.

**Ejercicio 2.** Calcula `softmax` de los logits, luego $-\ln$ de la probabilidad en el índice 1, y compáralo con `cross_entropy_loss(1, logits)`; ambos deben estar cerca de 3.06. La pérdida se acerca a 0 solo cuando el logit de la clase 1 es mucho mayor que los otros dos.

**Ejercicio 3.** Usa dos distribuciones pequeñas con formas distintas, por ejemplo $P = [0.9, 0.1]$ y $Q = [0.5, 0.5]$, y llama a `kl_divergence` en ambos órdenes. Los dos valores deben diferir, porque cada dirección pondera el logaritmo del cociente con una distribución distinta.

**Ejercicio 4.** Para cada par, calcula `cross_entropy_loss(true_token_index, predicted_logits)`, toma la media y pásasela a `perplexity`. Compruébalo con logits uniformes sobre $V$ tokens: la perplejidad debe ser $V$.

## Términos clave

| Término | Lo que dice la gente | Lo que realmente significa |
|------|----------------|----------------------|
| Contenido de información | «Sorpresa» | El número de bits (o nats) necesarios para codificar un evento: $-\log(p)$ |
| Entropía | «Aleatoriedad» | La sorpresa media entre todos los resultados de una distribución. Mide la incertidumbre irreducible. |
| Entropía cruzada | «La función de pérdida» | Sorpresa media al usar la distribución del modelo $Q$ para codificar eventos de la distribución verdadera $P$. |
| Divergencia KL | «Distancia entre distribuciones» | Bits extra desaprovechados al usar $Q$ en lugar de $P$. Es igual a la entropía cruzada menos la entropía. No es simétrica. |
| Información mutua | «Cuán relacionadas están X e Y» | Reducción de la incertidumbre sobre $X$ al conocer $Y$. Cero significa independientes. |
| Softmax | «Convertir logits en probabilidades» | Exponencia y normaliza. Mapea cualquier vector de valores reales a una distribución de probabilidad válida. |
| Perplejidad | «Cuán confundido está el modelo» | Exponencial de la entropía cruzada. El tamaño efectivo de vocabulario entre el que el modelo elige en cada paso. |
| Bits | «La unidad de Shannon» | Información medida con logaritmo en base 2. Un bit resuelve un lanzamiento de una moneda justa. |
| Nats | «La unidad del ML» | Información medida con logaritmo natural. La usan PyTorch y TensorFlow por defecto. |
| Log-verosimilitud negativa | «Pérdida NLL» | Idéntica a la pérdida de entropía cruzada con etiquetas one-hot. Minimizarla maximiza la probabilidad de las predicciones correctas. |

## Lecturas adicionales

- [Shannon 1948: A Mathematical Theory of Communication](https://people.math.harvard.edu/~ctm/home/text/others/shannon/entropy/entropy.pdf) - el artículo original, que sigue siendo legible
- [Visual Information Theory (Chris Olah)](https://colah.github.io/posts/2015-09-Visual-Information/) - la mejor explicación visual de la entropía y la divergencia KL
- [Documentación de CrossEntropyLoss de PyTorch](https://pytorch.org/docs/stable/generated/torch.nn.CrossEntropyLoss.html) - cómo el framework implementa lo que acabas de construir