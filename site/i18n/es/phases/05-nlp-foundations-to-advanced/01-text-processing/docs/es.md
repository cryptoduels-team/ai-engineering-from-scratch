# Procesamiento de texto — Tokenización, stemming, lematización

> El lenguaje es continuo. Los modelos son discretos. El preprocesamiento es el puente.

**Tipo:** Construcción
**Lenguajes:** Python, TypeScript
**Prerrequisitos:** Fase 2 · 14 (Naive Bayes)
**Tiempo:** ~45 minutos

## El problema

Un modelo no puede leer "The cats were running.". Lee enteros.

Todo sistema de PLN abre con las mismas tres preguntas. Dónde empieza una palabra. Cuál es la raíz de la palabra. Cómo tratamos "run", "running" y "ran" como lo mismo cuando conviene, y como cosas distintas cuando no.

Si la tokenización sale mal, el modelo aprende de basura. Si tu tokenizador trata `don't` como un token pero `do n't` como dos, la distribución de entrenamiento se divide. Si tu stemmer colapsa `organization` y `organ` en el mismo stem, el modelado de temas muere. Si tu lematizador necesita contexto de categoría gramatical pero no se lo pasas, los verbos se tratan como sustantivos.

Esta lección construye los tres pasos del preprocesamiento desde cero y luego muestra cómo NLTK y spaCy hacen el mismo trabajo, para que veas las compensaciones.

## El concepto

Tres operaciones. Cada una tiene su función y su modo de fallo.

**Tokenización** divide una cadena en tokens. "Token" es deliberadamente vago porque la granularidad correcta depende de la tarea. A nivel de palabra para PLN clásico. A nivel de subword para Transformers. A nivel de carácter para lenguajes sin espacios.

**Stemming** recorta sufijos con reglas. Rápido, agresivo, tonto. `running -> run`. `organization -> organ`. Ese segundo es el modo de fallo.

**Lematización** reduce una palabra a su forma de diccionario usando conocimiento gramatical. Más lenta, precisa, necesita una tabla de búsqueda o un analizador morfológico. `ran -> run` (necesita saber que "ran" es el pasado de "run"). `better -> good` (necesita conocer las formas comparativas).

Regla práctica. Stemming cuando importa la velocidad y puedes tolerar ruido (indexación de búsqueda, clasificación aproximada). Lematización cuando importa el significado (pregunta y respuesta, búsqueda semántica, cualquier cosa que el usuario vaya a leer).

```figure
edit-distance
```

## Constrúyelo

### Paso 1: un tokenizador de palabras con regex

El tokenizador útil más simple divide por caracteres no alfanuméricos, manteniendo la puntuación como tokens propios. No es perfecto, no es definitivo, pero corre en una sola línea.

```python
import re

def tokenize(text):
    return re.findall(r"[A-Za-z]+(?:'[A-Za-z]+)?|[0-9]+|[^\sA-Za-z0-9]", text)
```

Tres patrones en orden de precedencia. Palabras con apóstrofo interno opcional (`don't`, `it's`). Números puros. Cualquier carácter suelto que no sea espacio en blanco ni alfanumérico, como token autónomo (puntuación).

```python
>>> tokenize("The cats weren't running at 3pm.")
['The', 'cats', "weren't", 'running', 'at', '3', 'pm', '.']
```

Modos de fallo a observar. `3pm` se divide en `['3', 'pm']` porque alternamos entre secuencias de letras y secuencias de dígitos. Suficiente para la mayoría de las tareas. URLs, correos y hashtags se rompen. Para producción, añade patrones antes de los generales.

### Paso 2: un stemmer de Porter (solo el paso 1a)

El algoritmo completo de Porter tiene cinco fases de reglas. El paso 1a por sí solo cubre los sufijos ingleses más frecuentes y enseña el patrón.

```python
def stem_step_1a(word):
    if word.endswith("sses"):
        return word[:-2]
    if word.endswith("ies"):
        return word[:-2]
    if word.endswith("ss"):
        return word
    if word.endswith("s") and len(word) > 1:
        return word[:-1]
    return word
```

```python
>>> [stem_step_1a(w) for w in ["caresses", "ponies", "caress", "cats"]]
['caress', 'poni', 'caress', 'cat']
```

Lee las reglas de arriba hacia abajo. La regla `ies -> i` es la razón por la que se obtiene `ponies -> poni` y no `pony`. El Porter real tiene un paso 1b que lo corregiría. Las reglas compiten. Las que van antes ganan. El orden importa más que cualquier regla individual.

### Paso 3: un lematizador basado en tabla de búsqueda

La lematización en serio necesita morfología. Una versión didáctica manejable usa una tabla pequeña de lemas y un fallback.

```python
LEMMA_TABLE = {
    ("running", "VERB"): "run",
    ("ran", "VERB"): "run",
    ("runs", "VERB"): "run",
    ("better", "ADJ"): "good",
    ("best", "ADJ"): "good",
    ("cats", "NOUN"): "cat",
    ("cat", "NOUN"): "cat",
    ("were", "VERB"): "be",
    ("was", "VERB"): "be",
    ("is", "VERB"): "be",
}

def lemmatize(word, pos):
    key = (word.lower(), pos)
    if key in LEMMA_TABLE:
        return LEMMA_TABLE[key]
    if pos == "VERB" and word.endswith("ing"):
        return word[:-3]
    if pos == "NOUN" and word.endswith("s"):
        return word[:-1]
    return word.lower()
```

```python
>>> lemmatize("running", "VERB")
'run'
>>> lemmatize("cats", "NOUN")
'cat'
>>> lemmatize("better", "ADJ")
'good'
>>> lemmatize("watched", "VERB")
'watched'
```

El último caso es el momento clave de la lección. `watched` no está en nuestra tabla y nuestro fallback solo maneja `ing`. La lematización real cubre `ed`, verbos irregulares, adjetivos comparativos y plurales con cambios de sonido (`children -> child`). Por eso los sistemas de producción usan WordNet, el morphologizer de spaCy, o un analizador morfológico completo.

### Paso 4: encadénalos

```python
def preprocess(text, pos_tagger=None):
    tokens = tokenize(text)
    stems = [stem_step_1a(t.lower()) for t in tokens]
    tags = pos_tagger(tokens) if pos_tagger else [(t, "NOUN") for t in tokens]
    lemmas = [lemmatize(word, pos) for word, pos in tags]
    return {"tokens": tokens, "stems": stems, "lemmas": lemmas}
```

La pieza que falta es un etiquetador POS. La Fase 5 · 07 (POS Tagging) construye uno. Por ahora, asigna por defecto `NOUN` a todo y reconoce la limitación.

## Úsalo

NLTK y spaCy traen las versiones de producción. Unas pocas líneas en cada caso.

### NLTK

```python
import nltk
nltk.download("punkt_tab")
nltk.download("wordnet")
nltk.download("averaged_perceptron_tagger_eng")

from nltk.tokenize import word_tokenize
from nltk.stem import PorterStemmer, WordNetLemmatizer
from nltk import pos_tag

text = "The cats were running."
tokens = word_tokenize(text)
stems = [PorterStemmer().stem(t) for t in tokens]
lemmatizer = WordNetLemmatizer()
tagged = pos_tag(tokens)


def nltk_pos_to_wordnet(tag):
    if tag.startswith("V"):
        return "v"
    if tag.startswith("J"):
        return "a"
    if tag.startswith("R"):
        return "r"
    return "n"


lemmas = [lemmatizer.lemmatize(t, nltk_pos_to_wordnet(tag)) for t, tag in tagged]
```

`word_tokenize` maneja contracciones, Unicode y casos límite que tu regex no captura. `PorterStemmer` ejecuta las cinco fases. `WordNetLemmatizer` necesita la etiqueta POS traducida del esquema Penn Treebank de NLTK al conjunto de abreviaturas de WordNet. El cableado de traducción que aparece arriba es la parte que la mayoría de los tutoriales se saltan.

### spaCy

```python
import spacy

nlp = spacy.load("en_core_web_sm")
doc = nlp("The cats were running.")

for token in doc:
    print(token.text, token.lemma_, token.pos_)
```

```
The      the     DET
cats     cat     NOUN
were     be      AUX
running  run     VERB
.        .       PUNCT
```

spaCy oculta todo el pipeline detrás de `nlp(text)`. Tokenización, etiquetado POS y lematización se ejecutan todos. Más rápido que NLTK a escala. Más preciso por defecto. La contrapartida es que no puedes intercambiar componentes individuales con facilidad.

### Cuándo elegir cada uno

| Situación | Elección |
|-----------|------|
| Enseñanza, investigación, intercambiar componentes | NLTK |
| Producción, multilenguaje, importa la velocidad | spaCy |
| Pipeline de Transformer (de todos modos tokenizarás con el tokenizador del modelo) | Usa `tokenizers` / `transformers` y omite el preprocesamiento clásico |

### Los dos modos de fallo de los que nadie te advierte

La mayoría de los tutoriales enseñan los algoritmos y se detienen ahí. Dos cosas pasarán factura a un pipeline de preprocesamiento real, y casi nunca se cubren.

**Deriva de reproducibilidad.** NLTK y spaCy cambian el comportamiento de la tokenización y del lematizador entre versiones. Lo que producía `['do', "n't"]` en spaCy 2.x puede producir `["don't"]` en 3.x. Tu modelo se entrenó con una distribución. La inferencia ahora corre sobre otra distinta. La precisión se degrada en silencio y nadie sabe por qué. Fija las versiones de las bibliotecas en `requirements.txt`. Escribe una prueba de regresión del preprocesamiento que congele la tokenización esperada de 20 frases de muestra. Ejecútala en cada actualización.

**Desajuste entrenamiento / inferencia.** Entrena con preprocesamiento agresivo (minúsculas, eliminación de stopwords, stemming), despliega sobre entrada cruda del usuario y observa cómo se desploma el rendimiento. Este es, con diferencia, el fallo de PLN en producción más común. Si preprocesas durante el entrenamiento, debes ejecutar la función idéntica durante la inferencia. Entrega el preprocesamiento como una función dentro del paquete del modelo, no como una celda de notebook que el equipo de serving reescribe.

## Publícalo

Un prompt reutilizable que ayuda a los ingenieros a elegir una estrategia de preprocesamiento sin leerse tres libros de texto.

Guarda como `outputs/prompt-preprocessing-advisor.md`:

```markdown
---
name: preprocessing-advisor
description: Recomienda una configuración de tokenización, stemming y lematización para una tarea de NLP.
phase: 5
lesson: 01
---

Asesoras sobre preprocesamiento de NLP clásico. Dada la descripción de una tarea, devuelves:

1. Elección de tokenización (regex, `word_tokenize` de NLTK, spaCy o tokenizador de transformer). Explica por qué.
2. Si conviene aplicar stemming, lematización, ambas cosas o ninguna. Explica por qué.
3. Llamadas concretas a la biblioteca. Nombra las funciones. Cita la traducción de etiquetas POS si interviene NLTK.
4. Un modo de fallo que el usuario debe probar.

Rechaza recomendar stemming para texto visible para el usuario. Rechaza recomendar lematización sin etiquetas POS. Señala como candidata a otro pipeline la entrada que no esté en inglés.
```

## Ejercicios

1. **Fácil.** Extiende `tokenize` para que las URLs se mantengan como tokens únicos. Prueba: `tokenize("Visit https://example.com today.")` debería producir un solo token de URL.
2. **Medio.** Implementa el paso 1b de Porter. Si una palabra contiene una vocal y termina en `ed` o `ing`, elimínalo. Maneja la regla de la consonante doble (`hopping -> hop`, no `hopp`).
3. **Difícil.** Construye un lematizador que use WordNet como tabla de búsqueda pero recurra a tu stemmer de Porter cuando WordNet no tenga ninguna entrada. Mide la precisión sobre un corpus etiquetado frente a WordNet a secas y frente a Porter a secas.

## Términos clave

| Término | Lo que dice la gente | Lo que realmente significa |
|------|-----------------|-----------------------|
| Token | Una palabra | Cualquier unidad que consuma el modelo. Puede ser palabra, subword, carácter o byte. |
| Stem | Raíz de una palabra | Resultado del recorte de sufijos por reglas. No siempre es una palabra real. |
| Lemma | Forma de diccionario | La forma que buscarías. Requiere contexto gramatical para calcularse correctamente. |
| POS tag | Parte del discurso | Categoría como NOUN, VERB, ADJ. Necesaria para lematizar con precisión. |
| Morfología | Reglas de forma de la palabra | Cómo cambia de forma una palabra según tiempo, número y caso. La lematización depende de ella. |

## Lecturas adicionales

- [Porter, M. F. (1980). An algorithm for suffix stripping](https://tartarus.org/martin/PorterStemmer/def.txt) — el artículo original, cinco páginas, sigue siendo la explicación más clara.
- [spaCy 101 — linguistic features](https://spacy.io/usage/linguistic-features) — cómo se cablea un pipeline real.
- [NLTK book, chapter 3](https://www.nltk.org/book/ch03.html) — casos límite de tokenización que aún no se te han ocurrido.