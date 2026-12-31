# Análisis de Sentimiento

> La tarea canónica de PLN. La mayor parte de lo que necesitas saber sobre la clasificación clásica de texto aparece aquí.

**Tipo:** Construir
**Lenguajes:** Python, TypeScript
**Prerrequisitos:** Fase 5 · 02 (BoW + TF-IDF), Fase 2 · 14 (Naive Bayes)
**Tiempo:** ~75 minutos

## El Problema

"The food was not great." ¿Positivo o negativo?

El sentimiento suena simple. Un revisor dijo que le gustó o que no le gustó algo. Etiqueta la oración. La razón por la que se convirtió en la tarea canónica de PLN es que cada caso de apariencia fácil esconde uno difícil. La negación voltea el significado. El sarcasmo lo invierte. "Not bad at all" es positivo a pesar de dos palabras con codificación negativa. Los emojis portan más señal que el texto circundante. El vocabulario del dominio importa (`tight` en una reseña de música frente a `tight` en una reseña de moda).

El sentimiento es un laboratorio práctico para el PLN clásico. Si entiendes por qué cada línea base ingenua tiene un modo de fallo específico, entiendes por qué se inventó cada modelo más rico. Esta lección construye una línea base de Naive Bayes desde cero, añade regresión logística y nombra las trampas que hacen del sentimiento en producción un problema de nivel de cumplimiento.

## El Concepto

El sentimiento clásico es una receta de dos pasos.

1. **Representar.** Convierte el texto en un vector de características. BoW, TF-IDF o n-gramas.
2. **Clasificar.** Ajusta un modelo lineal (Naive Bayes, regresión logística, SVM) sobre ejemplos etiquetados.

Naive Bayes es el modelo más tonto que funciona. Asume que cada característica es independiente dada la etiqueta. Estima `P(word | positive)` y `P(word | negative)` a partir de conteos. En la inferencia, multiplica las probabilidades. El supuesto de independencia "naive" es risiblemente incorrecto y, sin embargo, los resultados son sorprendentemente fuertes. La razón: con características de texto dispersas y una cantidad moderada de datos, al clasificador le importa más hacia qué lado se inclina cada palabra que cuánto se inclina.

La regresión logística corrige el supuesto de independencia. Aprende un peso por característica, incluidos pesos negativos. `not good` como característica de bigrama recibe un peso negativo. Naive Bayes no puede hacer eso con bigramas que nunca ha etiquetado.

```figure
sentiment-logits
```

## Constrúyelo

### Paso 1: un miniconjunto de datos real

```python
POSITIVE = [
    "absolutely loved this movie",
    "beautiful cinematography and a great story",
    "one of the best films of the year",
    "brilliant acting from the lead",
    "heartwarming and funny",
]

NEGATIVE = [
    "boring and far too long",
    "not worth your time",
    "the plot made no sense",
    "terrible acting, awful script",
    "i want my two hours back",
]
```

Pequeño a propósito. El trabajo real usa decenas de miles de ejemplos (IMDb, SST-2, Yelp polarity). Las matemáticas son idénticas.

### Paso 2: Naive Bayes multinomial desde cero

```python
import math
from collections import Counter


def train_nb(docs_by_class, vocab, alpha=1.0):
    class_priors = {}
    class_word_probs = {}
    total_docs = sum(len(d) for d in docs_by_class.values())

    for cls, docs in docs_by_class.items():
        class_priors[cls] = len(docs) / total_docs
        counts = Counter()
        for doc in docs:
            for token in doc:
                counts[token] += 1
        total = sum(counts.values()) + alpha * len(vocab)
        class_word_probs[cls] = {
            w: (counts[w] + alpha) / total for w in vocab
        }
    return class_priors, class_word_probs


def predict_nb(doc, class_priors, class_word_probs):
    scores = {}
    for cls in class_priors:
        s = math.log(class_priors[cls])
        for token in doc:
            if token in class_word_probs[cls]:
                s += math.log(class_word_probs[cls][token])
        scores[cls] = s
    return max(scores, key=scores.get)
```

El suavizado aditivo (alpha=1.0) es el suavizado de Laplace. Sin él, una palabra no vista en una clase tiene probabilidad cero y el logaritmo explota. `alpha=0.01` es común en la práctica. `alpha=1.0` es el valor predeterminado didáctico.

### Paso 3: regresión logística desde cero

```python
import numpy as np


def sigmoid(x):
    return 1.0 / (1.0 + np.exp(-np.clip(x, -20, 20)))


def train_lr(X, y, epochs=500, lr=0.05, l2=0.01):
    n_features = X.shape[1]
    w = np.zeros(n_features)
    b = 0.0
    for _ in range(epochs):
        logits = X @ w + b
        preds = sigmoid(logits)
        err = preds - y
        grad_w = X.T @ err / len(y) + l2 * w
        grad_b = err.mean()
        w -= lr * grad_w
        b -= lr * grad_b
    return w, b


def predict_lr(X, w, b):
    return (sigmoid(X @ w + b) >= 0.5).astype(int)
```

La regularización L2 importa aquí. Las características de texto son dispersas; sin L2 el modelo memoriza los ejemplos de entrenamiento. Empieza en `0.01` y ajusta.

### Paso 4: manejo de la negación (el modo de fallo)

Considera "not good" y "not bad". Un clasificador BoW ve `{not, good}` y `{not, bad}` y aprende de la que apareció más veces en el entrenamiento. Un clasificador de bigramas ve `not_good` y `not_bad` y los aprende como características distintas. Eso suele ser suficiente.

Una solución más burda que funciona cuando no tienes bigramas: **ámbito de la negación**. Antepone el prefijo `NOT_` a los tokens que siguen a una palabra de negación hasta la siguiente puntuación.

```python
NEGATION_WORDS = {"not", "no", "never", "nor", "none", "nothing", "neither"}
NEGATION_TERMINATORS = {".", "!", "?", ",", ";"}


def apply_negation(tokens):
    out = []
    negate = False
    for token in tokens:
        if token in NEGATION_TERMINATORS:
            negate = False
            out.append(token)
            continue
        if token in NEGATION_WORDS:
            negate = True
            out.append(token)
            continue
        out.append(f"NOT_{token}" if negate else token)
    return out
```

```python
>>> apply_negation(["not", "good", "at", "all", ".", "but", "funny"])
['not', 'NOT_good', 'NOT_at', 'NOT_all', '.', 'but', 'funny']
```

Ahora `good` y `NOT_good` son características distintas. El clasificador puede ponderarlas de forma opuesta. Tres líneas de preprocesamiento, un salto medible de exactitud en los benchmarks de sentimiento.

### Paso 5: métricas de evaluación que importan

La exactitud por sí sola es engañosa si las clases están desbalanceadas. Los corpus de sentimiento reales suelen ser 70-80% positivos o 70-80% negativos; un clasificador constante de la clase mayoritaria obtiene 80% de exactitud y no vale nada. Reporta todos los elementos siguientes:

- **Precisión y recall por clase.** Un par por clase. Hazles un promedio macro para obtener un solo número que respete el balance entre clases.
- **Macro-F1 (métrica principal para datos desbalanceados).** Media de las puntuaciones F1 por clase, con la misma ponderación. Úsala en lugar de la exactitud cuando las clases estén desbalanceadas.
- **F1 ponderada (alternativa).** Igual que la macro pero ponderada por la frecuencia de clase. Repórtala junto con la macro-F1 cuando el desbalance en sí tiene significado de negocio.
- **Matriz de confusión.** Conteos crudos. Inspecciónala siempre antes de confiar en cualquier métrica escalar; revela qué par de clases confunde el modelo.
- **Muestras de errores por clase.** Extrae 5 predicciones erróneas por clase. Léelas. Nada reemplaza leer los errores reales.

Para datos severamente desbalanceados (proporción > 95-5), reporta **AUROC** y **AUPRC** en lugar de la exactitud. El AUPRC es más sensible a la clase minoritaria, que suele ser la que te importa (spam, fraude, sentimiento infrecuente).

**Error común que evitar.** Reportar micro-F1 en lugar de macro-F1 en datos desbalanceados produce un número que parece alto porque está dominado por la clase mayoritaria. La macro-F1 te obliga a ver el desempeño de la clase minoritaria.

```python
def evaluate(y_true, y_pred):
    tp = sum(1 for t, p in zip(y_true, y_pred) if t == 1 and p == 1)
    fp = sum(1 for t, p in zip(y_true, y_pred) if t == 0 and p == 1)
    fn = sum(1 for t, p in zip(y_true, y_pred) if t == 1 and p == 0)
    tn = sum(1 for t, p in zip(y_true, y_pred) if t == 0 and p == 0)
    precision = tp / (tp + fp) if tp + fp else 0
    recall = tp / (tp + fn) if tp + fn else 0
    f1 = 2 * precision * recall / (precision + recall) if precision + recall else 0
    return {"tp": tp, "fp": fp, "tn": tn, "fn": fn, "precision": precision, "recall": recall, "f1": f1}
```

## Úsalo

scikit-learn lo hace en seis líneas, correctamente.

```python
from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.linear_model import LogisticRegression
from sklearn.pipeline import Pipeline

pipe = Pipeline([
    ("tfidf", TfidfVectorizer(ngram_range=(1, 2), min_df=2, sublinear_tf=True, stop_words=None)),
    ("clf", LogisticRegression(C=1.0, max_iter=1000)),
])
pipe.fit(X_train, y_train)
print(pipe.score(X_test, y_test))
```

Tres cosas que observar. `stop_words=None` conserva las negaciones. `ngram_range=(1, 2)` añade bigramas, de modo que `not good` se convierte en una característica (scikit-learn une las dos palabras con un espacio). `sublinear_tf=True` amortigua las palabras repetidas. Estas tres opciones son la diferencia entre una línea base con 75% de exactitud y una con 85% de exactitud en SST-2.

### Cuándo recurrir a un transformer

- Detección de sarcasmo. Los modelos clásicos fracasan aquí. Punto.
- Reseñas largas donde el sentimiento cambia a mitad del documento.
- Sentimiento basado en aspectos. "Camera was great but battery was terrible." Necesitas atribuir el sentimiento a aspectos. Solo transformers o modelos con salida estructurada.
- Idiomas distintos del inglés y de bajos recursos. Multilingual BERT te da gratis una línea base zero-shot.

Si necesitas cualquiera de lo anterior, salta a la fase 7 (profundización en transformers). De lo contrario, Naive Bayes o regresión logística sobre TF-IDF más bigramas más manejo de la negación es tu línea base de producción en 2026.

### La trampa de la reproducibilidad (otra vez)

Reentrenar modelos de sentimiento es rutinario. Re-evaluarlos no lo es. Los números de exactitud reportados en los artículos usan divisiones específicas (splits), preprocesamiento específico, tokenizadores específicos. Si comparas tu nuevo modelo con una línea base sin usar el pipeline idéntico, obtendrás diferencias engañosas. Regenera siempre la línea base en tu pipeline; no confíes en el número del artículo.

## Ponlo en producción

Guarda como `outputs/prompt-sentiment-baseline.md`:

```markdown
---
name: sentiment-baseline
description: Diseña una línea base de análisis de sentimiento para un nuevo conjunto de datos.
phase: 5
lesson: 05
---

Dada una descripción del conjunto de datos (dominio, idioma, tamaño, granularidad de etiquetas, presupuesto de latencia), devuelves:

1. Receta de extracción de características. Especifica tokenizador, rango de n-gramas, política de stopwords (normalmente conservarlas) y manejo de la negación (prefijo acotado o bigramas).
2. Clasificador. Naive Bayes como línea base, regresión logística para producción, transformer solo si el dominio necesita sarcasmo, aspectos o multilingüe.
3. Plan de evaluación. Informa de precisión, exhaustividad, F1, matriz de confusión y muestras de errores por clase (no solo escalares).
4. Un modo de fallo que vigilar tras el despliegue. La deriva del dominio y el sarcasmo son los dos principales.

Rechaza recomendar descartar las stopwords en tareas de sentimiento. Rechaza informar de la exactitud como única métrica cuando las clases están desbalanceadas (por ejemplo, 90% positivas). Señala que los idiomas ricos en subpalabras necesitan FastText o embeddings de transformer en lugar de TF-IDF a nivel de palabra.
```

## Ejercicios

1. **Fácil.** Añade `apply_negation` como paso de preprocesamiento en el pipeline de scikit-learn y mide el delta de F1 en un pequeño conjunto de datos de sentimiento.
2. **Medio.** Implementa una regresión logística con ponderación de clases (pasa `class_weight="balanced"` a scikit-learn, o deriva el gradiente por tu cuenta). Mide el efecto en un desbalance de clases sintético de 90-10.
3. **Difícil.** Construye un detector de sarcasmo entrenando un segundo clasificador sobre los residuos del modelo de sentimiento. Documenta tu montaje experimental. Advierte al lector cuando tu exactitud esté por debajo del azar (el nivel de azar en sarcasmo de 2 clases es ~50%, y la mayoría de los primeros intentos cae ahí).

## Términos Clave

| Término | Lo que dice la gente | Qué significa realmente |
|------|-----------------|-----------------------|
| Polaridad | Positivo o negativo | Etiqueta binaria; a veces extendida a neutro o de grano fino (5 estrellas). |
| Sentimiento basado en aspectos | Polaridad por aspecto | Atribuir sentimiento a entidades o atributos específicos mencionados en el texto. |
| Ámbito de la negación | Invertir los tokens cercanos | Anteponer a los tokens posteriores a "not" el prefijo `NOT_` hasta la puntuación. |
| Suavizado de Laplace | Sumar 1 a los conteos | Evita características con probabilidad cero en Naive Bayes. |
| Regularización L2 | Reducir los pesos | Añade `lambda * sum(w^2)` a la pérdida. Esencial para características de texto dispersas. |

## Lecturas Adicionales

- [Pang and Lee (2008). Opinion Mining and Sentiment Analysis](https://www.cs.cornell.edu/home/llee/opinion-mining-sentiment-analysis-survey.html) — el estudio fundacional. Largo, pero las primeras cuatro secciones cubren todo lo clásico.
- [Wang and Manning (2012). Baselines and Bigrams: Simple, Good Sentiment and Topic Classification](https://aclanthology.org/P12-2018/) — el artículo que demostró que la combinación de bigramas y Naive Bayes es difícil de superar en texto corto.
- [Documentación de extracción de características de texto de scikit-learn](https://scikit-learn.org/stable/modules/feature_extraction.html#text-feature-extraction) — referencia de `CountVectorizer`, `TfidfVectorizer` y cada parámetro que ajustarás.