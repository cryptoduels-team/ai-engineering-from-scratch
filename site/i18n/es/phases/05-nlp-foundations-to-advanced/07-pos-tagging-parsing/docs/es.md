# Etiquetado POS y análisis sintáctico

> La gramática estuvo pasada de moda durante un tiempo. Luego todos los pipelines de LLM necesitaron validar la extracción estructurada, y volvió.

**Tipo:** Construir
**Lenguajes:** Python, TypeScript
**Prerrequisitos:** Fase 5 · 01 (Procesamiento de texto), Fase 2 · 14 (Naive Bayes)
**Tiempo:** ~45 minutos

## El problema

La lección 01 prometió que la lematización necesita una etiqueta gramatical (part-of-speech). Sin saber que `running` es un verbo, un lematizador no puede reducir esa palabra a `run`. Sin saber que `better` es un adjetivo, no puede reducirse a `good`.

Esa promesa escondía todo un subcampo. El etiquetado gramatical asigna categorías gramaticales. El análisis sintáctico recupera la estructura de árbol de la oración: qué palabra modifica a cuál, qué verbo rige qué argumentos. La NLP clásica pasó veinte años refinando ambas tareas. Luego el deep learning las colapsó en una tarea de clasificación de tokens sobre un transformer preentrenado, y la comunidad investigadora siguió adelante.

No la comunidad aplicada. Todo pipeline de extracción estructurada sigue usando POS y árboles de dependencias bajo el capó. El JSON generado por LLMs se valida contra restricciones gramaticales. Los sistemas de respuesta a preguntas descomponen consultas usando análisis de dependencias. Los evaluadores de calidad de traducción automática comprueban la alineación de árboles sintácticos.

Vale la pena saberlo. Esta lección presenta los tagsets, los baselines y el punto en el que dejas de implementar desde cero y llamas a spaCy.

## El concepto

El **etiquetado POS** etiqueta cada token con una categoría gramatical. El tagset de **Penn Treebank (PTB)** es el predeterminado para el inglés. 36 etiquetas con distinciones que al lector casual le parecen pedantes: `NN` sustantivo singular, `NNS` sustantivo plural, `NNP` nombre propio singular, `VBD` verbo en pasado, `VBZ` verbo en presente de 3ª persona del singular, y así sucesivamente. El tagset de **Universal Dependencies (UD)** es más grueso (17 etiquetas) e independiente del idioma; se convirtió en el estándar para el trabajo cross-lingual.

```
The/DET cats/NOUN were/AUX running/VERB at/ADP 3pm/NOUN ./PUNCT
```

El **análisis sintáctico** produce un árbol. Dos estilos principales:

- **Análisis de constituyentes.** Los sintagmas nominales, verbales y preposicionales se anidan unos dentro de otros. La salida es un árbol de categorías no terminales (NP, VP, PP) con las palabras como hojas.
- **Análisis de dependencias.** Cada palabra tiene una única palabra cabeza de la que depende, etiquetada con una relación gramatical. La salida es un árbol donde cada arista es una terna (cabeza, dependiente, relación).

El análisis de dependencias ganó en la década de 2010 porque generaliza de forma limpia entre lenguas, especialmente las de orden de palabras libre.

```
running is ROOT
cats is nsubj of running
were is aux of running
at is prep of running
3pm is pobj of at
```

```figure
pos-tagger
```

```figure
dependency-arcs
```

## Constrúyelo

### Paso 1: baseline de la etiqueta más frecuente

El etiquetador POS más tonto que funciona. Para cada palabra, predice la etiqueta que tuvo con mayor frecuencia en el entrenamiento.

```python
from collections import Counter, defaultdict


def train_mft(train_examples):
    word_tag_counts = defaultdict(Counter)
    all_tags = Counter()
    for tokens, tags in train_examples:
        for token, tag in zip(tokens, tags):
            word_tag_counts[token.lower()][tag] += 1
            all_tags[tag] += 1
    word_best = {w: c.most_common(1)[0][0] for w, c in word_tag_counts.items()}
    default_tag = all_tags.most_common(1)[0][0]
    return word_best, default_tag


def predict_mft(tokens, word_best, default_tag):
    return [word_best.get(t.lower(), default_tag) for t in tokens]
```

Sobre el corpus Brown, este baseline alcanza ~85% de exactitud. No es bueno, pero es el piso por debajo del cual ningún modelo serio debería caer.

### Paso 2: etiquetador HMM de bigramas

Modela la probabilidad conjunta de la secuencia:

```math
P(\text{etiquetas}, \text{palabras}) = \prod_i P(\text{etiqueta}_i \mid \text{etiqueta}_{i-1}) \cdot P(\text{palabra}_i \mid \text{etiqueta}_i)
```

Dos tablas: probabilidades de transición (etiqueta dada la etiqueta anterior), probabilidades de emisión (palabra dada la etiqueta). Estima ambas a partir de conteos con suavizado de Laplace. Decodifica con Viterbi (programación dinámica sobre la retícula de etiquetas).

```python
import math


def train_hmm(train_examples, alpha=0.01):
    transitions = defaultdict(Counter)
    emissions = defaultdict(Counter)
    tags = set()
    vocab = set()

    for tokens, ts in train_examples:
        prev = "<BOS>"
        for token, tag in zip(tokens, ts):
            transitions[prev][tag] += 1
            emissions[tag][token.lower()] += 1
            tags.add(tag)
            vocab.add(token.lower())
            prev = tag
        transitions[prev]["<EOS>"] += 1

    return transitions, emissions, tags, vocab


def log_prob(table, given, key, smooth_denom, alpha):
    return math.log((table[given].get(key, 0) + alpha) / smooth_denom)


def viterbi(tokens, transitions, emissions, tags, vocab, alpha=0.01):
    tags_list = list(tags)
    n = len(tokens)
    V = [[0.0] * len(tags_list) for _ in range(n)]
    back = [[0] * len(tags_list) for _ in range(n)]

    for j, tag in enumerate(tags_list):
        em_denom = sum(emissions[tag].values()) + alpha * (len(vocab) + 1)
        tr_denom = sum(transitions["<BOS>"].values()) + alpha * (len(tags_list) + 1)
        tr = log_prob(transitions, "<BOS>", tag, tr_denom, alpha)
        em = log_prob(emissions, tag, tokens[0].lower(), em_denom, alpha)
        V[0][j] = tr + em
        back[0][j] = 0

    for i in range(1, n):
        for j, tag in enumerate(tags_list):
            em_denom = sum(emissions[tag].values()) + alpha * (len(vocab) + 1)
            em = log_prob(emissions, tag, tokens[i].lower(), em_denom, alpha)
            best_prev = 0
            best_score = -1e30
            for k, prev_tag in enumerate(tags_list):
                tr_denom = sum(transitions[prev_tag].values()) + alpha * (len(tags_list) + 1)
                tr = log_prob(transitions, prev_tag, tag, tr_denom, alpha)
                score = V[i - 1][k] + tr + em
                if score > best_score:
                    best_score = score
                    best_prev = k
            V[i][j] = best_score
            back[i][j] = best_prev

    last_best = max(range(len(tags_list)), key=lambda j: V[n - 1][j])
    path = [last_best]
    for i in range(n - 1, 0, -1):
        path.append(back[i][path[-1]])
    return [tags_list[j] for j in reversed(path)]
```

El HMM de bigramas sobre Brown alcanza ~93% de exactitud. El salto de 85% a 93% se debe sobre todo a las probabilidades de transición — el modelo aprende que `DET NOUN` es frecuente y `NOUN DET` poco frecuente.

### Paso 3: por qué los etiquetadores modernos superan esto

Las probabilidades de transición + emisión son locales. No pueden capturar que `saw` es un sustantivo en "I bought a saw" pero un verbo en "I saw the movie". Un CRF con características arbitrarias (sufijo, forma de la palabra, palabra anterior y siguiente, la palabra en sí) alcanza ~97%. Un BiLSTM-CRF o un transformer alcanza ~98% o más.

El techo de esta tarea lo fija el desacuerdo entre anotadores. Los anotadores humanos coinciden aproximadamente el 97% de las veces en Penn Treebank. Los modelos por encima de 98% probablemente están sobreajustando el conjunto de prueba.

### Paso 4: esbozo del análisis de dependencias

El análisis de dependencias completo desde cero queda fuera del alcance; el tratamiento canónico en libros de texto está en Jurafsky y Martin. Dos familias clásicas que conviene conocer:

- Los parsers **basados en transiciones** (arc-eager, arc-standard) actúan como un parser shift-reduce: leen los tokens, los desplazan a una pila y aplican acciones de reducción que crean arcos. La decodificación greedy es rápida. La implementación clásica es MaltParser. La versión neuronal moderna: el parser basado en transiciones de Chen y Manning.
- Los parsers **basados en grafos** (el algoritmo de Eisner, el biaffine de Dozat-Manning) puntúan cada posible arista cabeza-dependiente y eligen el árbol de expansión máxima. Más lentos, pero más precisos.

Para la mayoría del trabajo aplicado, llama a spaCy:

```python
import spacy

nlp = spacy.load("en_core_web_sm")
doc = nlp("The cats were running at 3pm.")
for token in doc:
    print(f"{token.text:10s} tag={token.tag_:5s} pos={token.pos_:6s} dep={token.dep_:10s} head={token.head.text}")
```

```
The        tag=DT    pos=DET    dep=det        head=cats
cats       tag=NNS   pos=NOUN   dep=nsubj      head=running
were       tag=VBD   pos=AUX    dep=aux        head=running
running    tag=VBG   pos=VERB   dep=ROOT       head=running
at         tag=IN    pos=ADP    dep=prep       head=running
3pm        tag=NN    pos=NOUN   dep=pobj       head=at
.          tag=.     pos=PUNCT  dep=punct      head=running
```

Lee la columna `dep` de abajo hacia arriba y la estructura gramatical de la oración se desprende sola.

## Úsalo

Todas las bibliotecas de NLP de producción incluyen parsers de POS y de dependencias como parte de un pipeline estándar.

- **spaCy** (`en_core_web_sm` / `md` / `lg` / `trf`). Rápido, preciso, integrado con tokenización + NER + lematización. `token.tag_` (Penn), `token.pos_` (UD), `token.dep_` (relación de dependencia).
- **Stanford NLP (stanza)**. El sucesor de CoreNLP hecho por Stanford. Estado del arte en más de 60 idiomas.
- **trankit**. Basado en transformers, buena exactitud en UD.
- **NLTK**. `pos_tag`. Utilizable, lento, más antiguo. Aceptable para enseñar.

### Dónde esto sigue siendo relevante en 2026

- **Lematización.** La lección 01 necesita POS para lematizar correctamente. Siempre.
- **Extracción estructurada de salidas de LLM.** Validar que una oración generada respete las restricciones gramaticales (p. ej., concordancia sujeto-verbo, modificadores requeridos).
- **Análisis de sentimiento basado en aspectos.** Los análisis de dependencias te dicen qué adjetivo modifica a qué sustantivo.
- **Comprensión de consultas.** "movies directed by Wes Anderson starring Bill Murray" se descompone en restricciones estructuradas mediante el análisis.
- **Transferencia cross-lingual.** Las etiquetas UD y las relaciones de dependencia son independientes del idioma, lo que permite análisis estructurado zero-shot de nuevas lenguas.
- **Pipelines de bajo cómputo.** Si no puedes desplegar un transformer, POS + análisis de dependencias + gazetteer te lleva sorprendentemente lejos.

## Publícalo

Guarda como `outputs/skill-grammar-pipeline.md`:

```markdown
---
name: grammar-pipeline
description: Diseña un pipeline clásico de POS + dependencias para una tarea de NLP posterior.
version: 1.0.0
phase: 5
lesson: 07
tags: [nlp, pos, parsing]
---

Dada una tarea posterior (extracción de información, validación de reescrituras, descomposición de consultas, lematización), devuelves:

1. Conjunto de etiquetas a usar. Penn Treebank para pipelines heredados solo en inglés, Universal Dependencies para multilingüe o multilingüe cruzado.
2. Biblioteca. spaCy para la mayoría de casos en producción, stanza para multilingüe con calidad académica, trankit para la mayor exactitud en UD. Nombra el ID de modelo concreto.
3. Patrón de integración. Muestra las 3-5 líneas que llaman a la biblioteca y consumen los atributos necesarios (`.pos_`, `.dep_`, `.head`).
4. Modo de fallo que probar. La ambigüedad nombre-verbo (`saw`, `book`, `can`) y la ambigüedad de adjunción de sintagmas preposicionales son las trampas clásicas. Muestrea 20 salidas y revísalas a ojo.

Rechaza recomendar escribir tu propio analizador sintáctico. Construir analizadores desde cero es un proyecto de investigación, no una tarea de aplicación. Señala como frágil cualquier pipeline que consuma etiquetas POS sin manejar las variantes en minúsculas y mayúsculas.
```

## Ejercicios

1. **Fácil.** Usando el baseline de la etiqueta más frecuente sobre un corpus etiquetado pequeño (p. ej., el subconjunto Brown de NLTK), mide la exactitud sobre oraciones held-out. Verifica el resultado de ~85%.
2. **Intermedio.** Entrena el HMM de bigramas de arriba y reporta precisión/recall por etiqueta. ¿Qué etiquetas confunde más el HMM?
3. **Difícil.** Usa el análisis de dependencias de spaCy para extraer ternas sujeto-verbo-objeto de una muestra de 1000 oraciones. Evalúa sobre 50 ternas etiquetadas a mano. Documenta dónde falla la extracción (a menudo en pasivas, coordinaciones y sujetos elididos).

## Términos clave

| Término | Lo que la gente dice | Lo que realmente significa |
|------|-----------------|-----------------------|
| Etiqueta POS | Tipo de palabra | Categoría gramatical. PTB tiene 36; UD tiene 17. |
| Penn Treebank | Tagset estándar | Específico del inglés. Distinciones finas de tiempo verbal y de número del sustantivo. |
| Universal Dependencies | Tagset multilingüe | Más grueso que PTB; neutral al idioma; predeterminado para trabajo cross-lingual. |
| Análisis de dependencias | Árbol de la oración | Cada palabra tiene una cabeza; cada arista tiene una relación gramatical. |
| Viterbi | Programación dinámica | Encuentra la secuencia de etiquetas de mayor probabilidad dadas las emisiones y las transiciones. |

## Lecturas adicionales

- [Jurafsky y Martin — Speech and Language Processing, capítulos 8 y 18](https://web.stanford.edu/~jurafsky/slp3/) — el tratamiento canónico en libros de texto del etiquetado POS y del parsing.
- [Proyecto Universal Dependencies](https://universaldependencies.org/) — el tagset cross-lingual y la colección de treebanks que usan todos los parsers multilingües.
- [Guía de características lingüísticas de spaCy](https://spacy.io/usage/linguistic-features) — referencia práctica de cada atributo expuesto en `Token`.
- [Chen y Manning (2014). A Fast and Accurate Dependency Parser using Neural Networks](https://nlp.stanford.edu/pubs/emnlp2014-depparser.pdf) — el artículo que llevó a los parsers neuronales al mainstream.