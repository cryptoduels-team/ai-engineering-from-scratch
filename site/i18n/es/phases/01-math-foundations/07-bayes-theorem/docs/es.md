# El teorema de Bayes

> La probabilidad trata sobre lo que esperas. El teorema de Bayes trata sobre lo que aprendes.

**Type:** Build
**Languages:** Python, TypeScript
**Prerequisites:** Fase 1, Lección 06 (Fundamentos de probabilidad)
**Time:** ~75 minutos

## Objetivos de aprendizaje

- Aplicar el teorema de Bayes para calcular probabilidades posteriores a partir de priors, verosimilitudes y evidencia
- Construir desde cero un clasificador de texto Naive Bayes con suavizado de Laplace y cómputo en espacio logarítmico
- Comparar la estimación MLE y MAP y explicar cómo MAP corresponde a la regularización L2
- Implementar la actualización bayesiana secuencial usando priors conjugados Beta-Binomial para pruebas A/B

## El problema

Una prueba médica tiene una precisión del 99%. Sales positivo. ¿Cuáles son las probabilidades de que realmente tengas la enfermedad?

La mayoría dice 99%. La respuesta real depende de qué tan rara sea la enfermedad. Si 1 de cada 10 000 personas la tiene, un resultado positivo solo te da alrededor de un 1% de probabilidad de estar enfermo. El otro 99% de los resultados positivos son falsas alarmas de personas sanas.

Esto no es una pregunta trampa. Es el teorema de Bayes. Cada filtro de spam, cada diagnóstico médico, cada modelo de aprendizaje automático que cuantifica incertidumbre usa exactamente este razonamiento. Partes de una creencia. Observas evidencia. Actualizas.

Si construyes sistemas de ML sin entender esto, malinterpretarás las salidas del modelo, fijarás malos umbrales y pondrás en producción predicciones sobreconfiadas.

## El concepto

### De la probabilidad conjunta a Bayes

Ya sabes de la Lección 06 que la probabilidad condicional es:

```math
P(A \mid B) = \frac{P(A \text{ and } B)}{P(B)}
```

Y simétricamente:

```math
P(B \mid A) = \frac{P(A \text{ and } B)}{P(A)}
```

Ambas expresiones comparten el mismo numerador: $P(A \text{ and } B)$. Iguálalas y reordena los términos:

```math
\begin{aligned}
P(A \text{ and } B) &= P(A \mid B) \cdot P(B) = P(B \mid A) \cdot P(A) \\[4pt]
&\text{Therefore:} \\[4pt]
P(A \mid B) &= \frac{P(B \mid A) \cdot P(A)}{P(B)}
\end{aligned}
```

Ese es el teorema de Bayes. Cuatro cantidades, una ecuación.

### Las cuatro partes

| Parte | Nombre | Qué significa |
|------|------|---------------|
| $P(A \mid B)$ | Posterior | Tu creencia actualizada sobre $A$ después de observar la evidencia $B$ |
| $P(B \mid A)$ | Verosimilitud | Cuán probable es la evidencia $B$ si $A$ es verdadera |
| $P(A)$ | Prior | Tu creencia sobre $A$ antes de observar cualquier evidencia |
| $P(B)$ | Evidencia | Probabilidad total de observar $B$ bajo todas las posibilidades |

El término de evidencia $P(B)$ actúa como normalizador. Puedes expandirlo usando la ley de probabilidad total:

```math
P(B) = P(B \mid A) \cdot P(A) + P(B \mid \text{not } A) \cdot P(\text{not } A)
```

### Ejemplo de la prueba médica

Una enfermedad afecta a 1 de cada 10 000 personas. La prueba tiene una precisión del 99% (detecta al 99% de las personas enfermas y da falsos positivos el 1% de las veces).

```math
\begin{aligned}
P(\text{sick}) &= 0.0001 \quad \text{(prior: disease is rare)} \\
P(\text{positive} \mid \text{sick}) &= 0.99 \quad \text{(likelihood: test catches it)} \\
P(\text{positive} \mid \text{healthy}) &= 0.01 \quad \text{(false positive rate)} \\[6pt]
P(\text{positive}) &= P(\text{positive} \mid \text{sick}) \cdot P(\text{sick}) + P(\text{positive} \mid \text{healthy}) \cdot P(\text{healthy}) \\
&= 0.99 \cdot 0.0001 + 0.01 \cdot 0.9999 \\
&= 0.000099 + 0.009999 \\
&= 0.010098 \\[6pt]
P(\text{sick} \mid \text{positive}) &= P(\text{positive} \mid \text{sick}) \cdot P(\text{sick}) / P(\text{positive}) \\
&= 0.99 \cdot 0.0001 / 0.010098 \\
&= 0.0098 \\
&= 0.98\%
\end{aligned}
```

Menos del 1%. El prior domina. Cuando una condición es rara, incluso las pruebas precisas producen en su mayoría falsos positivos. Por eso los médicos ordenan pruebas de confirmación.

### Ejemplo del filtro de spam

Recibes un correo que contiene la palabra "lottery". ¿Es spam?

```math
\begin{aligned}
P(\text{spam}) &= 0.3 \quad \text{(30\% of email is spam)} \\
P(\text{"lottery"} \mid \text{spam}) &= 0.05 \quad \text{(5\% of spam emails contain "lottery")} \\
P(\text{"lottery"} \mid \text{not spam}) &= 0.001 \quad \text{(0.1\% of legitimate emails contain "lottery")} \\[6pt]
P(\text{"lottery"}) &= 0.05 \cdot 0.3 + 0.001 \cdot 0.7 \\
&= 0.015 + 0.0007 \\
&= 0.0157 \\[6pt]
P(\text{spam} \mid \text{"lottery"}) &= 0.05 \cdot 0.3 / 0.0157 \\
&= 0.955 \\
&= 95.5\%
\end{aligned}
```

Una sola palabra desplaza la probabilidad del 30% al 95.5%. Un filtro de spam real aplica Bayes simultáneamente a cientos de palabras.

### Naive Bayes: supuesto de independencia

Naive Bayes extiende esto a múltiples características al suponer que todas son condicionalmente independientes dada la clase:

```math
P(\text{class} \mid \text{feature}_1, \text{feature}_2, \ldots, \text{feature}_n) = \frac{P(\text{class}) \cdot P(\text{feature}_1 \mid \text{class}) \cdot P(\text{feature}_2 \mid \text{class}) \cdots P(\text{feature}_n \mid \text{class})}{P(\text{feature}_1, \text{feature}_2, \ldots, \text{feature}_n)}
```

La parte "naive" es el supuesto de independencia. En texto, las ocurrencias de palabras no son independientes ("New" y "York" están correlacionadas). Pero el supuesto funciona sorprendentemente bien en la práctica porque el clasificador solo necesita ordenar las clases, no producir probabilidades calibradas.

Como el denominador es el mismo para todas las clases, puedes omitirlo y comparar solo los numeradores:

```math
\text{score}(\text{class}) = P(\text{class}) \cdot \prod_i P(\text{feature}_i \mid \text{class})
```

Elige la clase con la puntuación más alta.

### Estimación por máxima verosimilitud (MLE)

¿Cómo obtienes $P(\text{feature} \mid \text{class})$ a partir de los datos de entrenamiento? Contando.

```math
P(\text{"free"} \mid \text{spam}) = \frac{\text{number of spam emails containing "free"}}{\text{total spam emails}}
```

Esto es MLE: elegir los valores de los parámetros que hacen más probables los datos observados. Estás maximizando la función de verosimilitud, que para conteos discretos se reduce a la frecuencia relativa.

Problema: si una palabra nunca aparece en spam durante el entrenamiento, MLE le asigna probabilidad cero. Una sola palabra no vista destruye el producto completo. Arréglalo con el suavizado de Laplace:

```math
P(\text{word} \mid \text{class}) = \frac{\text{count}(\text{word}, \text{class}) + 1}{\text{total\_words\_in\_class} + \text{vocabulary\_size}}
```

Sumar 1 a cada conteo garantiza que ninguna probabilidad sea cero.

Una palabra que nunca apareció en ningún mensaje de entrenamiento no está en el vocabulario. `predict` la omite, porque no aporta evidencia para ninguna de las dos clases.

### Máximo a posteriori (MAP)

MLE pregunta: ¿qué parámetros maximizan $P(\text{data} \mid \text{parameters})$?

MAP pregunta: ¿qué parámetros maximizan $P(\text{parameters} \mid \text{data})$?

Por el teorema de Bayes:

```math
P(\text{parameters} \mid \text{data}) \propto P(\text{data} \mid \text{parameters}) \cdot P(\text{parameters})
```

MAP añade un prior sobre los propios parámetros. Si crees que los parámetros deberían ser pequeños, lo codificas como un prior que penaliza los valores grandes. Esto es idéntico a la regularización L2 en ML. La penalización "ridge" en la regresión ridge es literalmente un prior gaussiano sobre los pesos.

| Estimación | Optimiza | Equivalente en ML |
|------------|-----------|---------------|
| MLE | $P(\text{data} \mid \text{params})$ | Entrenamiento sin regularización |
| MAP | $P(\text{data} \mid \text{params}) \cdot P(\text{params})$ | Regularización L2 / L1 |

### Bayesiano vs. frecuentista: la diferencia práctica

Los frecuentistas tratan los parámetros como incógnitas fijas. Preguntan: "Si repitiera este experimento muchas veces, ¿qué pasaría?"

Los bayesianos tratan los parámetros como distribuciones. Preguntan: "Dado lo que he observado, ¿qué creo sobre los parámetros?"

Para construir sistemas de ML, la diferencia práctica:

| Aspecto | Frecuentista | Bayesiano |
|--------|-------------|----------|
| Salida | Estimación puntual | Distribución sobre los valores |
| Incertidumbre | Intervalos de confianza (sobre el procedimiento) | Intervalos de credibilidad (sobre el parámetro) |
| Datos escasos | Puede sobreajustar | El prior actúa como regularización |
| Cómputo | Normalmente más rápido | A menudo requiere muestreo (MCMC) |

La mayoría del ML en producción es frecuentista (SGD, estimaciones puntuales). Los métodos bayesianos brillan cuando necesitas incertidumbre calibrada (decisiones médicas, sistemas de seguridad crítica) o cuando los datos son escasos (few-shot learning, cold start).

### Por qué importa el pensamiento bayesiano para el ML

La conexión es más profunda que una analogía:

**Los priors son regularización.** Un prior gaussiano sobre los pesos es regularización L2. Un prior de Laplace es L1. Cada vez que añades un término de regularización, estás haciendo una afirmación bayesiana sobre qué valores de los parámetros esperas.

**Los posteriores son incertidumbre.** Una única probabilidad predicha no te dice nada sobre cuán confiado está el modelo en esa estimación. Los métodos bayesianos te dan una distribución: "Creo que $P(\text{spam})$ está entre 0.8 y 0.95."

**Las actualizaciones de Bayes son aprendizaje en línea.** El posterior de hoy se convierte en el prior de mañana. Cuando tu modelo ve datos nuevos, actualiza sus creencias de forma incremental en lugar de reentrenar desde cero.

**La comparación de modelos es bayesiana.** El criterio de información bayesiano (BIC), la verosimilitud marginal y los factores de Bayes usan todos razonamiento bayesiano para elegir entre modelos sin sobreajustar.

```figure
bayes-update
```

## Constrúyelo

### Paso 1: función del teorema de Bayes

```python
def bayes(prior, likelihood, false_positive_rate):
    evidence = likelihood * prior + false_positive_rate * (1 - prior)
    posterior = likelihood * prior / evidence
    return posterior

result = bayes(prior=0.0001, likelihood=0.99, false_positive_rate=0.01)
print(f"P(sick|positive) = {result:.4f}")
```

### Paso 2: clasificador Naive Bayes

```python
import math
from collections import defaultdict

class NaiveBayes:
    def __init__(self, smoothing=1.0):
        self.smoothing = smoothing
        self.class_counts = defaultdict(int)
        self.word_counts = defaultdict(lambda: defaultdict(int))
        self.class_word_totals = defaultdict(int)
        self.vocab = set()

    def train(self, documents, labels):
        for doc, label in zip(documents, labels):
            self.class_counts[label] += 1
            words = doc.lower().split()
            for word in words:
                self.word_counts[label][word] += 1
                self.class_word_totals[label] += 1
                self.vocab.add(word)

    def predict(self, document):
        words = [word for word in document.lower().split() if word in self.vocab]
        total_docs = sum(self.class_counts.values())
        vocab_size = len(self.vocab)
        best_class = None
        best_score = float("-inf")
        for cls in self.class_counts:
            score = math.log(self.class_counts[cls] / total_docs)
            for word in words:
                count = self.word_counts[cls].get(word, 0)
                total = self.class_word_totals[cls]
                score += math.log((count + self.smoothing) / (total + self.smoothing * vocab_size))
            if score > best_score:
                best_score = score
                best_class = cls
        return best_class
```

Las probabilidades en log evitan el underflow. Multiplicar muchas probabilidades pequeñas produce números demasiado pequeños para el punto flotante. Sumar log-probabilidades es numéricamente estable y matemáticamente equivalente.

### Paso 3: entrenar con datos de spam

```python
train_docs = [
    "win free money now",
    "free lottery ticket winner",
    "claim your prize today free",
    "urgent offer free cash",
    "congratulations you won free",
    "meeting tomorrow at noon",
    "project update attached",
    "can we schedule a call",
    "quarterly report review",
    "lunch on thursday sounds good",
    "team standup notes attached",
    "please review the pull request",
]

train_labels = [
    "spam", "spam", "spam", "spam", "spam",
    "ham", "ham", "ham", "ham", "ham", "ham", "ham",
]

classifier = NaiveBayes()
classifier.train(train_docs, train_labels)

test_messages = [
    "free money waiting for you",
    "meeting rescheduled to friday",
    "you won a free prize",
    "please review the attached report",
]

for msg in test_messages:
    print(f"  '{msg}' -> {classifier.predict(msg)}")
```

### Paso 4: inspeccionar las probabilidades aprendidas

```python
def show_top_words(classifier, cls, n=5):
    vocab_size = len(classifier.vocab)
    total = classifier.class_word_totals[cls]
    probs = {}
    for word in classifier.vocab:
        count = classifier.word_counts[cls].get(word, 0)
        probs[word] = (count + classifier.smoothing) / (total + classifier.smoothing * vocab_size)
    sorted_words = sorted(probs.items(), key=lambda x: x[1], reverse=True)
    for word, prob in sorted_words[:n]:
        print(f"    {word}: {prob:.4f}")

print("\nTop spam words:")
show_top_words(classifier, "spam")
print("\nTop ham words:")
show_top_words(classifier, "ham")
```

## Utilízalo

Scikit-learn incluye implementaciones de Naive Bayes listas para producción:

```python
from sklearn.feature_extraction.text import CountVectorizer
from sklearn.naive_bayes import MultinomialNB
from sklearn.metrics import classification_report

vectorizer = CountVectorizer()
X_train = vectorizer.fit_transform(train_docs)
clf = MultinomialNB()
clf.fit(X_train, train_labels)

X_test = vectorizer.transform(test_messages)
predictions = clf.predict(X_test)
for msg, pred in zip(test_messages, predictions):
    print(f"  '{msg}' -> {pred}")
```

El mismo algoritmo. CountVectorizer se encarga de la tokenización y de la construcción del vocabulario. MultinomialNB gestiona internamente el suavizado y las log-probabilidades. Tu versión desde cero hace lo mismo en 40 líneas.

## Ponlo en producción

La clase NaiveBayes construida aquí demuestra el pipeline completo: tokenización, estimación de probabilidades con suavizado de Laplace y predicción en espacio logarítmico. El código en `code/bayes.py` se ejecuta de principio a fin sin dependencias más allá de la biblioteca estándar de Python. El port a TypeScript en `code/bayes.ts` usa solo la biblioteca estándar de Node.

### Priors conjugados

Cuando el prior y el posterior pertenecen a la misma familia de distribuciones, el prior se llama "conjugado". Esto hace que la actualización bayesiana sea algebraicamente limpia -- obtienes un posterior en forma cerrada sin integración numérica.

| Verosimilitud | Prior conjugado | Posterior | Ejemplo |
|-----------|----------------|-----------|---------|
| Bernoulli | $\text{Beta}(a, b)$ | $\text{Beta}(a + \text{successes}, b + \text{failures})$ | Estimación del sesgo de una moneda |
| Normal (varianza conocida) | $\text{Normal}(\mu_0, \sigma_0)$ | Normal(media ponderada, varianza menor) | Calibración de sensores |
| Poisson | $\text{Gamma}(a, b)$ | $\text{Gamma}(a + \text{sum of counts}, b + n)$ | Modelado de tasas de llegada |
| Multinomial | $\text{Dirichlet}(\alpha)$ | $\text{Dirichlet}(\alpha + \text{counts})$ | Modelado de temas, modelos de lenguaje |

Por qué importa: sin priors conjugados, necesitas muestreo de Monte Carlo o inferencia variacional para aproximar el posterior. Con priors conjugados, solo actualizas dos números.

La distribución Beta es el prior conjugado más común en la práctica. $\text{Beta}(a, b)$ representa tu creencia sobre un parámetro de probabilidad. La media es $a/(a+b)$. Cuanto mayor sea $a+b$, más concentrada (confiada) está la distribución.

Casos especiales del prior Beta:
- $\text{Beta}(1, 1)$ = uniforme. No tienes opinión sobre el parámetro.
- $\text{Beta}(10, 10)$ = con pico en 0.5. Crees firmemente que el parámetro está cerca de 0.5.
- $\text{Beta}(1, 10)$ = sesgado hacia 0. Crees que el parámetro es pequeño.

La regla de actualización es muy simple:

```math
\begin{aligned}
\text{Prior:} \quad & \text{Beta}(a, b) \\
\text{Data:} \quad & s \text{ successes}, f \text{ failures} \\
\text{Posterior:} \quad & \text{Beta}(a + s, b + f)
\end{aligned}
```

Sin integrales. Sin muestreo. Solo sumas.

### Actualización bayesiana secuencial

La inferencia bayesiana es naturalmente secuencial. El posterior de hoy se convierte en el prior de mañana. Así es como los sistemas reales aprenden de forma incremental sin reprocesar todos los datos históricos.

Ejemplo concreto: estimar si una moneda es equilibrada.

**Día 1: Aún no hay datos.**
Comienza con $\text{Beta}(1, 1)$ -- un prior uniforme. No tienes ninguna opinión.
- Media del prior: 0.5
- El prior es plano en [0, 1]

**Día 2: Se observan 7 caras y 3 cruces.**
$\text{Posterior} = \text{Beta}(1 + 7, 1 + 3) = \text{Beta}(8, 4)$
- Media del posterior: $8/12 = 0.667$
- La evidencia sugiere que la moneda está sesgada hacia las caras

**Día 3: Se observan 5 caras y 5 cruces más.**
Usa el posterior de ayer como el prior de hoy.
$\text{Posterior} = \text{Beta}(8 + 5, 4 + 5) = \text{Beta}(13, 9)$
- Media del posterior: $13/22 = 0.591$
- Los nuevos datos equilibrados devolvieron la estimación hacia 0.5

```mermaid
graph LR
    A["Prior<br/>Beta(1,1)<br/>mean = 0.50"] -->|"7H, 3T"| B["Posterior 1<br/>Beta(8,4)<br/>mean = 0.67"]
    B -->|"becomes prior"| C["Prior 2<br/>Beta(8,4)"]
    C -->|"5H, 5T"| D["Posterior 2<br/>Beta(13,9)<br/>mean = 0.59"]
```

El orden de las observaciones no importa. $\text{Beta}(1,1)$ actualizado con las 12 caras y las 8 cruces de una sola vez da $\text{Beta}(13, 9)$ -- el mismo resultado. La actualización secuencial y la actualización por lotes son matemáticamente equivalentes. Pero la actualización secuencial te permite tomar decisiones en cada paso sin almacenar los datos crudos.

Esta es la base del aprendizaje en línea en los sistemas de ML en producción. Thompson sampling para bandidos, sistemas de recomendación incrementales y detectores de anomalías en streaming usan todos este patrón.

### Conexión con las pruebas A/B

Las pruebas A/B son inferencia bayesiana disfrazada.

Planteamiento: estás probando dos colores de botón. Variante A (azul) y variante B (verde). Quieres saber cuál obtiene más clics.

La prueba A/B bayesiana:

1. **Prior.** Comienza con $\text{Beta}(1, 1)$ para ambas variantes. Sin preferencia previa.
2. **Datos.** Variante A: 50 clics de 1000 vistas. Variante B: 65 clics de 1000 vistas.
3. **Posteriores.**
   - A: $\text{Beta}(1 + 50, 1 + 950) = \text{Beta}(51, 951)$. Media = 0.051
   - B: $\text{Beta}(1 + 65, 1 + 935) = \text{Beta}(66, 936)$. Media = 0.066
4. **Decisión.** Calcula $P(B > A)$ -- la probabilidad de que la tasa de conversión real de B sea mayor que la de A.

Calcular $P(B > A)$ analíticamente es difícil. Pero Monte Carlo lo vuelve trivial:

```
1. Draw 100,000 samples from Beta(51, 951)  -> samples_A
2. Draw 100,000 samples from Beta(66, 936)  -> samples_B
3. P(B > A) = fraction of samples where B > A
```

Si $P(B > A) > 0.95$, lanzas la variante B. Si está entre 0.05 y 0.95, sigues recolectando datos. Si $P(B > A) < 0.05$, lanzas la variante A.

Ventajas frente a las pruebas A/B frecuentistas:
- Obtienes una afirmación probabilística directa: "hay un 97% de probabilidad de que B sea mejor"
- Sin confusión con el valor p. Sin evasivas del tipo "no se puede rechazar la hipótesis nula".
- Puedes revisar los resultados en cualquier momento sin inflar la tasa de falsos positivos (sin "peeking problem")
- Puedes incorporar conocimiento previo (p. ej., pruebas anteriores sugieren que las tasas de conversión suelen estar entre 3-8%)

| Aspecto | A/B frecuentista | A/B bayesiana |
|--------|----------------|--------------|
| Salida | Valor p | $P(B > A)$ |
| Interpretación | "¿Qué tan sorprendentes son estos datos si A=B?" | "¿Qué tan probable es que B sea mejor que A?" |
| Parada temprana | Infla los falsos positivos | Segura en cualquier momento (dado un prior bien elegido y un modelo correctamente especificado) |
| Conocimiento previo | No se usa | Codificado como prior Beta |
| Regla de decisión | $p < 0.05$ | $P(B > A) > \text{threshold}$ |

## Ejercicios

1. **Pruebas múltiples.** Un paciente da positivo dos veces en pruebas independientes (ambas con una precisión del 99%, prevalencia de la enfermedad de 1 en 10 000). ¿Cuánto vale $P(\text{sick})$ después de ambas pruebas? Usa el posterior de la primera prueba como prior de la segunda.

2. **Impacto del suavizado.** Ejecuta el clasificador de spam con valores de suavizado de 0.01, 0.1, 1.0 y 10.0. ¿Cómo cambian las probabilidades de las palabras principales? ¿Qué ocurre con smoothing=0 y una palabra que aparece solo en ham?

3. **Añade características.** Extiende la clase NaiveBayes para usar también la longitud del mensaje (corta/larga) como característica junto con los conteos de palabras. Estima $P(\text{short} \mid \text{spam})$ y $P(\text{short} \mid \text{ham})$ a partir de los datos de entrenamiento e incorpórala en la puntuación de predicción.

4. **MAP a mano.** Dados los datos observados (7 caras en 10 lanzamientos de moneda), calcula la estimación MAP del sesgo usando un prior $\text{Beta}(2,2)$. Compárala con la estimación MLE ($7/10$).

### Pistas

**Ejercicio 1.** Llama a `bayes` una vez para obtener el posterior tras la prueba 1, y luego llámala de nuevo con ese posterior como prior. `sequential_bayes(prior, likelihood, false_positive_rate, 2)` debe dar el mismo valor, cercano a 0.5.

**Ejercicio 2.** Crea un `NaiveBayes(smoothing=s)` para cada valor, entrénalo con los mismos datos e imprime `top_words` para cada uno. Con suavizado 0, una palabra que nunca aparece en spam recibe probabilidad 0, por lo que su logaritmo no está definido.

**Ejercicio 3.** Cuenta cuántos mensajes spam y ham son cortos, divide entre el número de mensajes de cada clase y suma el logaritmo de esa proporción a la puntuación en `predict`. Comprueba que las dos probabilidades de cada clase suman 1.

**Ejercicio 4.** Con un prior $\text{Beta}(\alpha, \beta)$, la estimación MAP es $\frac{h + \alpha - 1}{n + \alpha + \beta - 2}$. Introduce $h = 7$, $n = 10$; el resultado debe estar entre el MLE (0.7) y la moda del prior (0.5).

## Términos clave

| Término | Lo que dice la gente | Lo que significa en realidad |
|------|----------------|----------------------|
| Prior | "Mi suposición inicial" | $P(\text{hypothesis})$ antes de observar la evidencia. En ML: el término de regularización. |
| Verosimilitud | "Qué tan bien encajan los datos" | $P(\text{evidence} \mid \text{hypothesis})$. Cuán probables son los datos observados bajo una hipótesis concreta. |
| Posterior | "Mi creencia actualizada" | $P(\text{hypothesis} \mid \text{evidence})$. El prior multiplicado por la verosimilitud y luego normalizado. |
| Evidencia | "La constante de normalización" | $P(\text{data})$ sobre todas las hipótesis. Garantiza que el posterior sume 1. |
| Naive Bayes | "Ese clasificador de texto sencillo" | Un clasificador que supone que las características son independientes dada la clase. Funciona bien pese a que el supuesto es falso. |
| Suavizado de Laplace | "Suavizado de suma uno" | Añadir un conteo pequeño a cada característica para evitar probabilidades cero debidas a datos no vistos. |
| MLE | "Solo usa las frecuencias" | Elegir los parámetros que maximizan $P(\text{data} \mid \text{parameters})$. Sin prior. Puede sobreajustar con pocos datos. |
| MAP | "MLE con un prior" | Elegir los parámetros que maximizan $P(\text{data} \mid \text{parameters}) \cdot P(\text{parameters})$. Equivalente a MLE con regularización. |
| Log-probabilidad | "Trabaja en espacio log" | Usar $\log(P)$ en lugar de $P$ para evitar el underflow de punto flotante al multiplicar muchos números pequeños. |
| Falso positivo | "Una alarma errónea" | La prueba da positivo, pero el estado real es negativo. Es el origen de la falacia de la tasa base. |

## Lecturas adicionales

- [3Blue1Brown: el teorema de Bayes](https://www.youtube.com/watch?v=HZGCoVF3YvM) - explicación visual con el ejemplo de la prueba médica
- [Stanford CS229: Generative Learning Algorithms](https://cs229.stanford.edu/main_notes.pdf) - Naive Bayes y su conexión con los modelos discriminativos
- [Think Bayes](https://greenteapress.com/wp/think-bayes/) - libro gratuito, estadística bayesiana con código Python
- [scikit-learn Naive Bayes](https://scikit-learn.org/stable/modules/naive_bayes.html) - implementaciones para producción y cuándo usar cada variante