# Naive Bayes

> El supuesto "naive" es incorrecto, y aun así funciona. Ahí está su belleza.

**Type:** Build
**Language:** Python
**Prerequisites:** Fase 2, Lecciones 01-07 (clasificación, teorema de Bayes)
**Time:** ~75 minutos

## Objetivos de aprendizaje

- Implementar Multinomial Naive Bayes desde cero con suavizado de Laplace para clasificación de texto
- Explicar por qué el supuesto ingenuo de independencia es matemáticamente incorrecto pero produce rankings de clases correctos en la práctica
- Comparar las variantes Multinomial, Bernoulli y Gaussian de Naive Bayes y elegir la adecuada para un tipo de característica dado
- Evaluar Naive Bayes frente a la regresión logística en datos dispersos de alta dimensión y explicar la compensación entre sesgo y varianza que está en juego

## El problema

Necesitas clasificar texto. Correos electrónicos en spam o no spam. Reseñas de clientes en positivas o negativas. Tickets de soporte en categorías. Tienes miles de características (una por palabra) y datos de entrenamiento limitados.

Aquí se atascan la mayoría de los clasificadores. La regresión logística necesita suficientes muestras para estimar miles de pesos de manera fiable. Los árboles de decisión dividen sobre una palabra a la vez y sobreajustan enormemente. KNN en 10.000 dimensiones carece de sentido porque cada punto está igual de lejos de todos los demás puntos.

Naive Bayes maneja esto. Hace un supuesto matemáticamente incorrecto (que cada característica es independiente de todas las demás dada la clase), y aun así supera a los modelos "más inteligentes" en clasificación de texto, especialmente con conjuntos de entrenamiento pequeños. Entrena en una sola pasada por los datos. Escala a millones de características. Produce estimaciones de probabilidad (aunque a menudo mal calibradas debido al supuesto de independencia).

Entender por qué un supuesto incorrecto lleva a buenas predicciones te enseña algo fundamental sobre el aprendizaje automático: el mejor modelo no es el más correcto, sino el que tiene la mejor compensación entre sesgo y varianza para tus datos.

## El concepto

### Teorema de Bayes (repaso rápido)

El teorema de Bayes invierte las probabilidades condicionales:

```math
P(\text{class} \mid \text{features}) = \frac{P(\text{features} \mid \text{class}) \cdot P(\text{class})}{P(\text{features})}
```

Queremos `P(class | features)` -- la probabilidad de que un documento pertenezca a una clase dadas las palabras que contiene. Podemos calcularla a partir de:
- `P(features | class)` -- la verosimilitud de ver estas palabras en documentos de esta clase
- `P(class)` -- la probabilidad a priori de la clase (¿qué tan común es el spam en general?)
- `P(features)` -- la evidencia, igual para todas las clases, así que podemos ignorarla al comparar

La clase con el mayor `P(class | features)` gana.

### El supuesto ingenuo de independencia

Calcular `P(features | class)` exactamente requiere estimar la probabilidad conjunta de todas las características juntas. Con un vocabulario de 10.000 palabras, tendrías que estimar una distribución sobre $2^{10{,}000}$ combinaciones posibles. Imposible.

El supuesto ingenuo: cada característica es condicionalmente independiente dada la clase.

```math
P(w_1, w_2, \ldots, w_n \mid \text{class}) = P(w_1 \mid \text{class}) \cdot P(w_2 \mid \text{class}) \cdots P(w_n \mid \text{class})
```

En lugar de una distribución conjunta imposible, estimas $n$ distribuciones simples por característica. Cada una necesita solo un recuento.

Este supuesto es obviamente incorrecto. Las palabras "machine" y "learning" no son independientes en ningún documento. Pero el clasificador no necesita estimaciones de probabilidad correctas. Necesita rankings correctos -- qué clase tiene la mayor probabilidad. El supuesto de independencia introduce errores sistemáticos, pero esos errores afectan a todas las clases de manera similar, así que el ranking sigue siendo correcto.

### Por qué sigue funcionando

Tres razones:

1. **Ranking sobre calibración.** La clasificación solo necesita que la clase mejor posicionada sea la correcta. Incluso si $P(\text{spam}) = 0.99999$ cuando la probabilidad verdadera es 0.7, el clasificador todavía elige spam correctamente. No necesitamos probabilidades correctas. Necesitamos al ganador correcto.

2. **Sesgo alto, varianza baja.** El supuesto de independencia es un prior fuerte. Restringe fuertemente al modelo, lo que evita el sobreajuste. Con datos de entrenamiento limitados, un modelo ligeramente incorrecto pero estable le gana a uno teóricamente correcto pero extremadamente inestable. Esta es la compensación entre sesgo y varianza en acción.

3. **La redundancia de características se cancela.** Las características correlacionadas aportan evidencia redundante. El clasificador cuenta esta evidencia dos veces, pero también la cuenta dos veces para la clase correcta. Si "machine" y "learning" siempre aparecen juntas, ambas aportan evidencia para la clase "tech". NB las cuenta dos veces, pero las cuenta dos veces para la clase correcta.

Una cuarta razón, práctica: Naive Bayes es extremadamente rápido. El entrenamiento es una sola pasada por los datos contando frecuencias. La predicción es una multiplicación de matrices. Puedes entrenar con un millón de documentos en segundos. Esta velocidad significa que puedes iterar más rápido, probar más conjuntos de características y ejecutar más experimentos que con modelos más lentos.

### Las matemáticas paso a paso

Sigamos un ejemplo concreto. Supongamos que tenemos dos clases: spam y no spam. Nuestro vocabulario tiene tres palabras: "free", "money", "meeting".

Datos de entrenamiento:
- Los correos de spam mencionan "free" 80 veces, "money" 60 veces, "meeting" 10 veces (150 palabras en total)
- Los correos de no spam mencionan "free" 5 veces, "money" 10 veces, "meeting" 100 veces (115 palabras en total)
- El 40% de los correos son spam, el 60% no son spam

Con suavizado de Laplace ($\alpha=1$):

```math
\begin{aligned}
P(\text{free} \mid \text{spam}) &= (80 + 1) / (150 + 3) = 81/153 = 0.529 \\
P(\text{money} \mid \text{spam}) &= (60 + 1) / (150 + 3) = 61/153 = 0.399 \\
P(\text{meeting} \mid \text{spam}) &= (10 + 1) / (150 + 3) = 11/153 = 0.072 \\[6pt]
P(\text{free} \mid \text{not-spam}) &= (5 + 1) / (115 + 3) = 6/118 = 0.051 \\
P(\text{money} \mid \text{not-spam}) &= (10 + 1) / (115 + 3) = 11/118 = 0.093 \\
P(\text{meeting} \mid \text{not-spam}) &= (100 + 1) / (115 + 3) = 101/118 = 0.856
\end{aligned}
```

Un correo nuevo contiene: "free" (2 veces), "money" (1 vez), "meeting" (0 veces).

```math
\begin{aligned}
\log P(\text{spam} \mid \text{email}) &= \log(0.4) + 2 \log(0.529) + 1 \log(0.399) + 0 \log(0.072) \\
&= -0.916 + 2(-0.637) + (-0.919) + 0 \\
&= -3.109 \\[6pt]
\log P(\text{not-spam} \mid \text{email}) &= \log(0.6) + 2 \log(0.051) + 1 \log(0.093) + 0 \log(0.856) \\
&= -0.511 + 2(-2.976) + (-2.375) + 0 \\
&= -8.838
\end{aligned}
```

Spam gana por un amplio margen. Que la palabra "free" aparezca dos veces es una evidencia fuerte de spam. Nótese que la ausencia de "meeting" contribuye cero a ambas sumas logarítmicas ($0 \cdot \log P$) -- en Multinomial NB, las palabras ausentes no tienen ningún efecto. Es Bernoulli NB el que modela explícitamente la ausencia de palabras.

### Tres variantes

Naive Bayes tiene tres variantes. Cada una modela `P(feature | class)` de manera diferente.

#### Multinomial Naive Bayes

Modela cada característica como un recuento. Es la mejor opción para datos de texto donde las características son frecuencias de palabras o valores TF-IDF.

```math
P(\text{word}_i \mid \text{class}) = \frac{\text{count of } \text{word}_i \text{ in class} + \alpha}{\text{total words in class} + \alpha \cdot \text{vocab\_size}}
```

El `alpha` es el suavizado de Laplace (explicado más abajo). Esta variante es el caballo de batalla para la clasificación de texto.

#### Gaussian Naive Bayes

Modela cada característica como una distribución normal. Es la mejor opción para características continuas.

```math
P(x_i \mid \text{class}) = \frac{1}{\sqrt{2 \pi \cdot \text{var}}} \cdot \exp\left(-\frac{(x_i - \text{mean})^2}{2 \cdot \text{var}}\right)
```

Cada clase tiene su propia media y su propia varianza por característica. Esto funciona bien cuando las características realmente siguen una curva de campana dentro de cada clase.

#### Bernoulli Naive Bayes

Modela cada característica como binaria (presente o ausente). Es la mejor opción para texto corto o vectores de características binarios.

```math
P(\text{word}_i \mid \text{class}) = \frac{\text{docs in class containing } \text{word}_i + \alpha}{\text{total docs in class} + 2 \alpha}
```

A diferencia de Multinomial, Bernoulli penaliza explícitamente la ausencia de una palabra. Si "free" típicamente aparece en spam pero está ausente en este correo, Bernoulli cuenta eso como evidencia en contra del spam.

### Cuándo usar cada variante

| Variante | Tipo de característica | Mejor para | Ejemplo |
|---------|-------------|----------|---------|
| Multinomial | Recuentos o frecuencias | Clasificación de texto, bolsa de palabras | Spam de correo electrónico, clasificación temática |
| Gaussian | Valores continuos | Datos tabulares con características casi normales | Clasificación de Iris, datos de sensores |
| Bernoulli | Binario (0/1) | Texto corto, vectores de características binarios | Spam de SMS, características de presencia/ausencia |

### Suavizado de Laplace

¿Qué sucede cuando una palabra aparece en los datos de prueba pero nunca apareció en los datos de entrenamiento de una clase en particular?

Sin suavizado: `P(word | class) = 0/N = 0`. Un solo cero multiplicado a través de todo el producto da `P(class | features) = 0`, sin importar toda la demás evidencia. Una única palabra no vista destruye toda la predicción, sin importar cuánta otra evidencia la respalde.

El suavizado de Laplace añade un pequeño recuento `alpha` (normalmente 1) al recuento de cada característica:

```math
P(\text{word}_i \mid \text{class}) = \frac{\text{count}(\text{word}_i, \text{class}) + \alpha}{\text{total\_words\_in\_class} + \alpha \cdot \text{vocab\_size}}
```

Con $\alpha=1$, cada palabra recibe al menos una probabilidad minúscula. Que la palabra "discombobulate" aparezca en un correo de prueba ya no mata la probabilidad de spam. El suavizado tiene una interpretación bayesiana: equivale a colocar un prior Dirichlet uniforme sobre las distribuciones de palabras.

Un alpha más alto significa un suavizado más fuerte (distribuciones más uniformes). Un alpha más bajo significa que el modelo confía más en los datos. Alpha es un hiperparámetro que se ajusta.

El efecto de alpha:

| Alpha | Efecto | Cuándo usarlo |
|-------|--------|-------------|
| 0.001 | Casi sin suavizado, se confía en los datos | Conjunto de entrenamiento muy grande, no se esperan características no vistas |
| 0.1 | Suavizado ligero | Conjunto de entrenamiento grande |
| 1.0 | Suavizado de Laplace estándar | Punto de partida por defecto |
| 10.0 | Suavizado fuerte, aplana las distribuciones | Conjunto de entrenamiento muy pequeño, se esperan muchas características no vistas |

### Cálculo en espacio logarítmico

Multiplicar cientos de probabilidades (cada una menor que 1) provoca subdesbordamiento de coma flotante. El producto se convierte en cero en coma flotante aunque el valor verdadero sea un número positivo muy pequeño.

La solución: trabajar en espacio logarítmico. En lugar de multiplicar probabilidades, suma sus logaritmos:

```math
\log P(\text{class} \mid x_1, x_2, \ldots, x_n) = \log P(\text{class}) + \sum_i \log P(x_i \mid \text{class})
```

Esto convierte la predicción en un producto punto:

```
log_scores = X @ log_feature_probs.T + log_class_priors
prediction = argmax(log_scores)
```

Multiplicación de matrices. Por eso la predicción de Naive Bayes es tan rápida -- es la misma operación que la de un modelo lineal de una sola capa.

### Naive Bayes vs regresión logística

Ambos son clasificadores lineales para texto. La diferencia está en lo que modelan.

| Aspecto | Naive Bayes | Regresión logística |
|--------|------------|-------------------|
| Tipo | Generativo (modela $P(X \mid Y){}$) | Discriminativo (modela $P(Y \mid X){}$) |
| Entrenamiento | Contar frecuencias | Optimizar la función de pérdida |
| Pocos datos | Mejor (el prior fuerte ayuda) | Peor (insuficiente para estimar los pesos) |
| Muchos datos | Peor (el supuesto incorrecto perjudica) | Mejor (frontera flexible) |
| Características | Supone independencia | Maneja correlaciones |
| Velocidad | Una sola pasada, muy rápido | Optimización iterativa |
| Calibración | Probabilidades pobres | Mejores probabilidades |

Regla práctica: empieza con Naive Bayes. Si tienes suficientes datos y NB se estanca, cambia a la regresión logística.

### Pipeline de clasificación

```mermaid
flowchart LR
    A[Raw Text] --> B[Tokenize]
    B --> C[Build Vocabulary]
    C --> D[Count Word Frequencies]
    D --> E[Apply Smoothing]
    E --> F[Compute Log Probabilities]
    F --> G[Predict: argmax P class given words]

    style A fill:#f9f,stroke:#333
    style G fill:#9f9,stroke:#333
```

En la práctica, trabajamos en espacio logarítmico para evitar el subdesbordamiento de coma flotante. En lugar de multiplicar muchas probabilidades pequeñas, sumamos sus logaritmos:

```math
\log P(\text{class} \mid \text{features}) = \log P(\text{class}) + \sum_i \log P(\text{feature}_i \mid \text{class})
```

```figure
naive-bayes
```

## Constrúyelo

El código en `code/naive_bayes.py` implementa tanto MultinomialNB como GaussianNB desde cero.

### MultinomialNB

La implementación desde cero:

1. **fit(X, y)**: Para cada clase, cuenta la frecuencia de cada característica. Añade suavizado de Laplace. Calcula las probabilidades logarítmicas. Guarda los priors de clase (el log de las frecuencias de clase).

2. **predict_log_proba(X)**: Para cada muestra, calcula $\log P(\text{class})$ + la suma de $\log P(\text{feature}_i \mid \text{class})$ para todas las clases. Esto es una multiplicación de matrices: X @ log_probs.T + log_priors.

3. **predict(X)**: Devuelve la clase con la mayor probabilidad logarítmica.

```python
class MultinomialNB:
    def __init__(self, alpha=1.0):
        self.alpha = alpha

    def fit(self, X, y):
        classes = np.unique(y)
        n_classes = len(classes)
        n_features = X.shape[1]

        self.classes_ = classes
        self.class_log_prior_ = np.zeros(n_classes)
        self.feature_log_prob_ = np.zeros((n_classes, n_features))

        for i, c in enumerate(classes):
            X_c = X[y == c]
            self.class_log_prior_[i] = np.log(X_c.shape[0] / X.shape[0])
            counts = X_c.sum(axis=0) + self.alpha
            self.feature_log_prob_[i] = np.log(counts / counts.sum())

        return self
```

La idea clave: tras el ajuste, la predicción es solo una multiplicación de matrices más un término de sesgo (bias). Por eso Naive Bayes es tan rápido.

### GaussianNB

Para características continuas, estimamos la media y la varianza por clase y por característica:

```python
class GaussianNB:
    def __init__(self):
        pass

    def fit(self, X, y):
        classes = np.unique(y)
        self.classes_ = classes
        self.means_ = np.zeros((len(classes), X.shape[1]))
        self.vars_ = np.zeros((len(classes), X.shape[1]))
        self.priors_ = np.zeros(len(classes))

        for i, c in enumerate(classes):
            X_c = X[y == c]
            self.means_[i] = X_c.mean(axis=0)
            self.vars_[i] = X_c.var(axis=0) + 1e-9
            self.priors_[i] = X_c.shape[0] / X.shape[0]

        return self
```

La predicción usa la PDF gaussiana por característica, multiplicada entre las características (sumada en espacio logarítmico).

### Demo: clasificación de texto

El código genera datos sintéticos de bolsa de palabras que simulan dos clases (artículos de tecnología frente a artículos de deportes). Cada clase tiene una distribución de frecuencias de palabras diferente. MultinomialNB las clasifica usando recuentos de palabras.

Los datos sintéticos funcionan así: creamos 200 "palabras" (columnas de características). Las palabras 0-39 tienen alta frecuencia en artículos de tecnología y baja en deportes. Las palabras 80-119 tienen alta frecuencia en deportes y baja en tecnología. Las palabras 40-79 tienen frecuencia media en ambas. Esto crea un escenario realista en el que algunas palabras son indicadores fuertes de clase y otras son ruido.

### Demo: características continuas

El código genera datos similares a Iris (3 clases, 4 características, clústeres gaussianos). GaussianNB clasifica usando la media y la varianza por clase. Cada clase tiene un centro diferente (vector de medias) y una dispersión diferente (varianza), imitando datos del mundo real donde las mediciones difieren sistemáticamente entre categorías.

El código también muestra:
- **Comparación de suavizado:** Entrenar MultinomialNB con diferentes valores de alpha para mostrar el efecto de la fuerza del suavizado sobre la exactitud.
- **Experimento de tamaño de entrenamiento:** Cómo mejora la exactitud de NB a medida que los datos de entrenamiento crecen de 20 a 1600 muestras. NB alcanza una exactitud decente incluso con muy pocas muestras -- esta es su principal ventaja.
- **Matriz de confusión:** Precisión, recall y puntuación F1 por clase para mostrar dónde se equivoca NB.

### Velocidad de predicción

La predicción de Naive Bayes es una multiplicación de matrices. Para $n$ muestras con $d$ características y $k$ clases:
- MultinomialNB: una multiplicación de matrices $(n \times d) \mathbin{@} (d \times k) = O(n \cdot d \cdot k)$
- GaussianNB: $n \cdot k$ evaluaciones de la PDF gaussiana, cada una sobre $d$ características = $O(n \cdot d \cdot k)$

Ambos son lineales en cada dimensión. Compáralo con KNN (que requiere calcular distancias a todos los puntos de entrenamiento) o SVM con kernel RBF (que requiere evaluar el kernel contra todos los vectores de soporte). NB es órdenes de magnitud más rápido en tiempo de predicción.

## Úsalo

Con sklearn, ambas variantes son una sola línea de código:

```python
from sklearn.naive_bayes import GaussianNB, MultinomialNB

gnb = GaussianNB()
gnb.fit(X_train, y_train)
print(f"GaussianNB accuracy: {gnb.score(X_test, y_test):.3f}")

mnb = MultinomialNB(alpha=1.0)
mnb.fit(X_train_counts, y_train)
print(f"MultinomialNB accuracy: {mnb.score(X_test_counts, y_test):.3f}")
```

Para clasificación de texto con sklearn:

```python
from sklearn.feature_extraction.text import CountVectorizer
from sklearn.naive_bayes import MultinomialNB
from sklearn.pipeline import Pipeline

text_clf = Pipeline([
    ("vectorizer", CountVectorizer()),
    ("classifier", MultinomialNB(alpha=1.0)),
])

text_clf.fit(train_texts, train_labels)
accuracy = text_clf.score(test_texts, test_labels)
```

El código en `naive_bayes.py` compara las implementaciones desde cero contra sklearn sobre los mismos datos para verificar su corrección.

### TF-IDF con Naive Bayes

Los recuentos brutos de palabras dan a cada palabra el mismo peso por aparición. Pero las palabras comunes como "the" e "is" aparecen con frecuencia en todas las clases -- no aportan información. TF-IDF (Term Frequency - Inverse Document Frequency) reduce el peso de las palabras comunes y aumenta el de las palabras raras y discriminativas.

```python
from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.naive_bayes import MultinomialNB
from sklearn.pipeline import Pipeline

text_clf = Pipeline([
    ("tfidf", TfidfVectorizer()),
    ("classifier", MultinomialNB(alpha=0.1)),
])
```

Los valores de TF-IDF son no negativos, así que funcionan con MultinomialNB. La combinación de TF-IDF + MultinomialNB es uno de los baselines más fuertes para la clasificación de texto. Con frecuencia supera a modelos más complejos en conjuntos de datos con menos de 10.000 muestras de entrenamiento.

### BernoulliNB para texto corto

Para texto corto (tuits, SMS, mensajes de chat), BernoulliNB puede superar a MultinomialNB. Los textos cortos tienen recuentos de palabras bajos, así que la información de frecuencia en la que se basa MultinomialNB es ruidosa. BernoulliNB solo se fija en la presencia o ausencia, lo cual es más fiable con texto corto.

```python
from sklearn.naive_bayes import BernoulliNB
from sklearn.feature_extraction.text import CountVectorizer

text_clf = Pipeline([
    ("vectorizer", CountVectorizer(binary=True)),
    ("classifier", BernoulliNB(alpha=1.0)),
])
```

El flag `binary=True` en CountVectorizer convierte todos los recuentos a 0/1. Sin él, BernoulliNB sigue funcionando, pero está viendo recuentos para los que no fue diseñado.

### Calibrar las probabilidades de NB

Las probabilidades de NB están mal calibradas. Cuando NB dice $P(\text{spam}) = 0.95$, la probabilidad verdadera puede ser 0.7. Si necesitas estimaciones de probabilidad fiables (por ejemplo, para fijar un umbral o para combinar con otros modelos), usa el CalibratedClassifierCV de sklearn:

```python
from sklearn.calibration import CalibratedClassifierCV

calibrated_nb = CalibratedClassifierCV(MultinomialNB(), cv=5, method="sigmoid")
calibrated_nb.fit(X_train, y_train)
proba = calibrated_nb.predict_proba(X_test)
```

Esto ajusta una regresión logística sobre las puntuaciones brutas de NB usando validación cruzada. Las probabilidades resultantes están mucho más cerca de las frecuencias de clase verdaderas.

### Problemas comunes

1. **Valores de características negativos.** MultinomialNB requiere características no negativas. Si tienes valores negativos (como TF-IDF con ciertas configuraciones o características estandarizadas), usa GaussianNB en su lugar, o desplaza las características para que sean positivas.

2. **Características con varianza cero.** GaussianNB divide por la varianza. Si una característica tiene varianza cero para una clase (todos los valores idénticos), el cálculo de la probabilidad se rompe. El código añade un pequeño término de suavizado (1e-9) a todas las varianzas para evitarlo.

3. **Desbalance de clases.** Si el 99% de los correos son no spam, el prior $P(\text{not-spam}) = 0.99$ es tan fuerte que sobrepasa la evidencia de la verosimilitud. Puedes fijar los priors de clase manualmente o usar el parámetro class_prior en sklearn.

4. **Escalado de características.** MultinomialNB no necesita escalado (trabaja con recuentos). GaussianNB tampoco lo necesita (estima estadísticas por característica). Esto es una ventaja frente a la regresión logística y SVM, que son sensibles a las escalas de las características.

## Publícalo

Esta lección produce:
- `outputs/skill-naive-bayes-chooser.md` -- una habilidad de decisión para elegir la variante de NB correcta
- `code/naive_bayes.py` -- MultinomialNB y GaussianNB desde cero, con comparación con sklearn

### Cuándo falla Naive Bayes

NB falla cuando el supuesto de independencia causa rankings incorrectos (no solo probabilidades incorrectas). Esto ocurre cuando:

1. **Interacciones fuertes entre características.** Si la clase depende de la combinación de dos características pero no de ninguna por separado (patrones tipo XOR), NB lo pasará por alto por completo. Cada característica por sí sola no aporta evidencia, y NB no puede combinarlas de manera no lineal.

2. **Características altamente correlacionadas con evidencia opuesta.** Si la característica A dice "spam" y la característica B dice "no spam", pero A y B están perfectamente correlacionadas (siempre coinciden en la realidad), NB verá evidencia en conflicto donde no la hay.

3. **Conjuntos de entrenamiento muy grandes.** Con suficientes datos, los modelos discriminativos como la regresión logística aprenden la verdadera frontera de decisión y superan a NB. El supuesto de independencia que ayudaba con los datos pequeños ahora frena al modelo.

En la práctica, estos modos de fallo son raros en la clasificación de texto. Las características de texto son numerosas, individualmente débiles, y los errores del supuesto de independencia tienden a cancelarse. Para datos tabulares con pocas características fuertemente correlacionadas, considera primero la regresión logística o los modelos basados en árboles.

## Ejercicios

1. **Experimento de suavizado.** Entrena MultinomialNB en datos de texto con valores de alpha de 0.01, 0.1, 1.0, 10.0 y 100.0. Grafica la exactitud frente a alpha. ¿Dónde alcanza su punto máximo el rendimiento? ¿Por qué un alpha muy alto perjudica?

2. **Prueba de independencia de características.** Toma un conjunto de datos de texto real. Elige dos palabras obviamente correlacionadas ("machine" y "learning"). Calcula $P(\text{word}_1 \mid \text{class}) \cdot P(\text{word}_2 \mid \text{class})$ y compáralo con $P(\text{word}_1 \text{ AND } \text{word}_2 \mid \text{class})$. ¿Qué tan incorrecto es el supuesto de independencia? ¿Afecta a la exactitud de la clasificación?

3. **Implementación de Bernoulli.** Extiende el código con una clase BernoulliNB. Convierte la bolsa de palabras a binario (presente/ausente) y compara la exactitud con MultinomialNB en datos de texto. ¿Cuándo gana Bernoulli?

4. **NB vs regresión logística.** Entrena ambos en datos de texto. Empieza con 100 muestras de entrenamiento y aumenta hasta 10.000. Grafica la exactitud frente al tamaño del conjunto de entrenamiento para ambos. ¿En qué punto la regresión logística supera a Naive Bayes?

5. **Filtro de spam.** Construye un clasificador de spam completo: tokeniza el texto bruto de los correos, construye un vocabulario, crea características de bolsa de palabras, entrena MultinomialNB y evalúa con precisión y recall (no solo exactitud -- ¿por qué?).

## Términos clave

| Término | Lo que dice la gente | Lo que realmente significa |
|------|----------------|----------------------|
| Naive Bayes | "Clasificador probabilístico simple" | Un clasificador que aplica el teorema de Bayes con el supuesto de que las características son condicionalmente independientes dada la clase |
| Independencia condicional | "Las características no se afectan entre sí" | $P(A, B \mid C) = P(A \mid C) \cdot P(B \mid C)$ -- conocer $B$ no te dice nada nuevo sobre $A$ una vez que conoces $C$ |
| Suavizado de Laplace | "Suavizado de suma uno" | Añadir un pequeño recuento a cada característica para evitar que las probabilidades cero dominen la predicción |
| Prior | "En lo que creías antes de ver los datos" | $P(\text{class})$ -- la probabilidad de cada clase antes de observar cualquier característica |
| Verosimilitud | "Qué tan bien se ajustan los datos" | $P(\text{features} \mid \text{class})$ -- la probabilidad de observar estas características si la clase es conocida |
| Posterior | "En lo que crees después de ver los datos" | $P(\text{class} \mid \text{features})$ -- la probabilidad actualizada de la clase después de observar las características |
| Modelo generativo | "Modela cómo se generan los datos" | Un modelo que aprende $P(X \mid Y)$ y $P(Y)$, y luego usa el teorema de Bayes para obtener $P(Y \mid X)$ |
| Modelo discriminativo | "Modela la frontera de decisión" | Un modelo que aprende directamente $P(Y \mid X)$ sin modelar cómo se genera $X$ |
| Probabilidad logarítmica | "Evitar el subdesbordamiento" | Trabajar con $\log P$ en lugar de $P$ para evitar que el producto de muchos números pequeños se convierta en cero en coma flotante |

## Lecturas adicionales

- [Documentación de Naive Bayes de scikit-learn](https://scikit-learn.org/stable/modules/naive_bayes.html) -- las tres variantes con detalles matemáticos
- [McCallum and Nigam, A Comparison of Event Models for Naive Bayes Text Classification (1998)](https://www.cs.cmu.edu/~knigam/papers/multinomial-aaaiws98.pdf) -- la comparación clásica de Multinomial vs Bernoulli para texto
- [Rennie et al., Tackling the Poor Assumptions of Naive Bayes Text Classifiers (2003)](https://people.csail.mit.edu/jrennie/papers/icml03-nb.pdf) -- mejoras a NB para texto
- [Ng and Jordan, On Discriminative vs. Generative Classifiers (2001)](https://ai.stanford.edu/~ang/papers/nips01-discriminativegenerative.pdf) -- demuestra que NB converge más rápido que la regresión logística con menos datos