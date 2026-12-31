# Reconocimiento de entidades nombradas

> Extrae los nombres. Suena fácil hasta que te enfrentas a los límites ambiguos, las entidades anidadas y la jerga de dominio.

**Tipo:** Construir
**Lenguajes:** Python, TypeScript
**Prerrequisitos:** Fase 5 · 02 (BoW + TF-IDF), Fase 5 · 03 (Word Embeddings)
**Tiempo:** ~75 minutos

## El problema

"Apple demandó a Google por su acuerdo de búsqueda del iPhone en EE. UU." Cinco entidades: Apple (ORG), Google (ORG), iPhone (PRODUCT), acuerdo de búsqueda (posiblemente), EE. UU. (GPE). Un buen sistema de NER extrae todas con los tipos correctos. Uno malo deja pasar iPhone, confunde la fruta Apple con la empresa Apple y etiqueta "EE. UU." como PERSON.

NER es el caballo de batalla que sostiene todo pipeline de extracción estructurada. Parseo de currículums, escaneo de logs de cumplimiento, anonimización de historiales médicos, comprensión de consultas de búsqueda, grounding de respuestas de chatbots, extracción de contratos legales. Nunca lo ves del todo; siempre dependes de él.

Esta lección recorre el camino clásico (basado en reglas, HMM, CRF) hasta el moderno (BiLSTM-CRF y luego transformers). Cada paso resuelve una limitación concreta del anterior. El patrón es la lección.

## El concepto

El **etiquetado BIO** (o BILOU) convierte la extracción de entidades en un problema de etiquetado de secuencias. Etiqueta cada token con `B-TYPE` (inicio de entidad), `I-TYPE` (dentro de una entidad) o `O` (fuera de toda entidad).

```
Apple    B-ORG
sued     O
Google   B-ORG
over     O
its      O
iPhone   B-PRODUCT
search   O
deal     O
in       O
the      O
US       B-GPE
.        O
```

Las entidades de varios tokens se encadenan: `New B-GPE`, `York I-GPE`, `City I-GPE`. Un modelo que entiende BIO puede extraer spans arbitrarios.

La progresión de arquitecturas:

- **Basado en reglas.** Regex + búsquedas en gazetteers. Precisión alta en entidades conocidas, cobertura cero en las nuevas.
- **HMM.** Hidden Markov Model (modelo oculto de Markov). Probabilidad de emisión del token dada la etiqueta, probabilidad de transición de etiqueta a etiqueta. Decodificación con Viterbi. Entrenado con datos etiquetados.
- **CRF.** Conditional Random Field (campo aleatorio condicional). Como el HMM pero discriminativo, así que puedes combinar rasgos arbitrarios (forma de la palabra, uso de mayúsculas, palabras vecinas). Sigue siendo el caballo de batalla clásico de producción en 2026 para despliegues con pocos recursos.
- **BiLSTM-CRF.** Rasgos neuronales en lugar de hechos a mano. Un LSTM lee la oración en ambas direcciones y una capa CRF encima garantiza secuencias de etiquetas consistentes.
- **Basado en Transformer.** Ajuste fino de BERT con una cabeza de clasificación de tokens. La mejor exactitud. El mayor consumo de cómputo.

```figure
ner-bio-tagging
```

## Constrúyelo

### Paso 1: funciones auxiliares de etiquetado BIO

```python
def spans_to_bio(tokens, spans):
    labels = ["O"] * len(tokens)
    for start, end, label in spans:
        labels[start] = f"B-{label}"
        for i in range(start + 1, end):
            labels[i] = f"I-{label}"
    return labels


def bio_to_spans(tokens, labels):
    spans = []
    current = None
    for i, label in enumerate(labels):
        if label.startswith("B-"):
            if current:
                spans.append(current)
            current = (i, i + 1, label[2:])
        elif label.startswith("I-") and current and current[2] == label[2:]:
            current = (current[0], i + 1, current[2])
        else:
            if current:
                spans.append(current)
                current = None
    if current:
        spans.append(current)
    return spans
```

```python
>>> tokens = ["Apple", "sued", "Google", "over", "iPhone", "sales", "."]
>>> labels = ["B-ORG", "O", "B-ORG", "O", "B-PRODUCT", "O", "O"]
>>> bio_to_spans(tokens, labels)
[(0, 1, 'ORG'), (2, 3, 'ORG'), (4, 5, 'PRODUCT')]
```

### Paso 2: rasgos hechos a mano

Para el NER clásico (no neuronal), los rasgos lo son todo. Algunos útiles:

```python
def token_features(token, prev_token, next_token):
    return {
        "lower": token.lower(),
        "is_upper": token.isupper(),
        "is_title": token.istitle(),
        "has_digit": any(c.isdigit() for c in token),
        "suffix_3": token[-3:].lower(),
        "shape": word_shape(token),
        "prev_lower": prev_token.lower() if prev_token else "<BOS>",
        "next_lower": next_token.lower() if next_token else "<EOS>",
    }


def word_shape(word):
    out = []
    for c in word:
        if c.isupper():
            out.append("X")
        elif c.islower():
            out.append("x")
        elif c.isdigit():
            out.append("d")
        else:
            out.append(c)
    return "".join(out)
```

`word_shape("iPhone")` devuelve `xXxxxx`. `word_shape("USA-2024")` devuelve `XXX-dddd`. Los patrones de mayúsculas y minúsculas dan mucha señal sobre nombres propios.

### Paso 3: una línea base simple de reglas + diccionario

```python
ORG_GAZETTEER = {"Apple", "Google", "Microsoft", "OpenAI", "Meta", "Amazon", "Netflix"}
GPE_GAZETTEER = {"US", "USA", "UK", "India", "Germany", "France"}
PRODUCT_GAZETTEER = {"iPhone", "Android", "Windows", "ChatGPT", "Claude"}


def rule_based_ner(tokens):
    labels = []
    for token in tokens:
        if token in ORG_GAZETTEER:
            labels.append("B-ORG")
        elif token in GPE_GAZETTEER:
            labels.append("B-GPE")
        elif token in PRODUCT_GAZETTEER:
            labels.append("B-PRODUCT")
        else:
            labels.append("O")
    return labels
```

Los gazetteers de producción tienen millones de entradas recopiladas de Wikipedia y DBpedia. La cobertura es buena. La desambiguación (`Apple` la empresa frente a la fruta) es terrible. Por eso ganaron los modelos estadísticos.

### Paso 4: el paso CRF (bosquejo, no implementación completa)

Un CRF completo desde cero en 50 líneas no enseña nada sin los fundamentos de teoría de probabilidad. Usa `sklearn-crfsuite` en su lugar:

```python
import sklearn_crfsuite

def to_features(tokens):
    out = []
    for i, tok in enumerate(tokens):
        prev = tokens[i - 1] if i > 0 else ""
        nxt = tokens[i + 1] if i + 1 < len(tokens) else ""
        out.append({
            "word.lower()": tok.lower(),
            "word.isupper()": tok.isupper(),
            "word.istitle()": tok.istitle(),
            "word.isdigit()": tok.isdigit(),
            "word.suffix3": tok[-3:].lower(),
            "word.shape": word_shape(tok),
            "prev.word.lower()": prev.lower(),
            "next.word.lower()": nxt.lower(),
            "BOS": i == 0,
            "EOS": i == len(tokens) - 1,
        })
    return out


crf = sklearn_crfsuite.CRF(algorithm="lbfgs", c1=0.1, c2=0.1, max_iterations=100, all_possible_transitions=True)
X_train = [to_features(s) for s in sentences_tokenized]
crf.fit(X_train, bio_labels_train)
```

`c1` y `c2` son regularización L1 y L2. `all_possible_transitions=True` permite que el modelo aprenda que las secuencias ilegales (p. ej., `I-ORG` después de `O`) son improbables, y así es como un CRF garantiza la consistencia BIO sin que escribas la restricción.

### Paso 5: qué añade un BiLSTM-CRF

Los rasgos pasan a estar aprendidos. Entradas: embeddings de tokens (GloVe o fastText). El LSTM lee de izquierda a derecha y de derecha a izquierda. Los estados ocultos concatenados pasan por una capa de salida CRF. El CRF sigue garantizando la consistencia de la secuencia de etiquetas; el LSTM sustituye los rasgos hechos a mano por rasgos aprendidos.

```python
import torch
import torch.nn as nn


class BiLSTM_CRF_Head(nn.Module):
    def __init__(self, vocab_size, embed_dim, hidden_dim, n_labels):
        super().__init__()
        self.embed = nn.Embedding(vocab_size, embed_dim)
        self.lstm = nn.LSTM(embed_dim, hidden_dim, bidirectional=True, batch_first=True)
        self.fc = nn.Linear(hidden_dim * 2, n_labels)

    def forward(self, token_ids):
        e = self.embed(token_ids)
        h, _ = self.lstm(e)
        emissions = self.fc(h)
        return emissions
```

Para la capa CRF, usa `torchcrf.CRF` (pip install pytorch-crf). La mejora frente a un CRF con rasgos hechos a mano es medible, pero menor de lo que esperas, salvo que tengas decenas de miles de oraciones etiquetadas.

## Úsalo

spaCy incluye NER de nivel de producción listo para usar.

```python
import spacy

nlp = spacy.load("en_core_web_sm")
doc = nlp("Apple sued Google over its iPhone search deal in the US.")
for ent in doc.ents:
    print(f"{ent.text:20s} {ent.label_}")
```

```
Apple                ORG
Google               ORG
iPhone               ORG
US                   GPE
```

Fíjate en que `iPhone` aparece etiquetado `ORG` y no `PRODUCT` — el modelo pequeño de spaCy tiene una cobertura débil de entidades de producto. El modelo grande (`en_core_web_lg`) lo hace mejor. El modelo Transformer (`en_core_web_trf`), todavía mejor.

Hugging Face para NER basado en BERT:

```python
from transformers import pipeline

ner = pipeline("ner", model="dslim/bert-base-NER", aggregation_strategy="simple")
print(ner("Apple sued Google over its iPhone in the US."))
```

```
[{'entity_group': 'ORG', 'word': 'Apple', ...},
 {'entity_group': 'ORG', 'word': 'Google', ...},
 {'entity_group': 'MISC', 'word': 'iPhone', ...},
 {'entity_group': 'LOC', 'word': 'US', ...}]
```

`aggregation_strategy="simple"` fusiona los tokens contiguos B-X, I-X en un solo span. Sin él, obtienes etiquetas a nivel de token y tienes que hacer la fusión tú.

### NER basado en LLM (la opción de 2026)

El NER con LLM zero-shot y few-shot ya es competitivo con los modelos ajustados por ajuste fino en muchos dominios, y drásticamente mejor cuando los datos etiquetados escasean.

- **Prompting zero-shot.** Dale al LLM una lista de tipos de entidad y un esquema de ejemplo. Pide la salida en JSON. Funciona de inmediato; la precisión es moderada en dominios nuevos.
- **Prompting estilo ZeroTuneBio.** Descompón la tarea en extracción de candidatos → explicación del significado → juicio → re-verificación. Un prompt de varias etapas (no de una sola pasada) eleva sustancialmente la precisión en NER biomédico. El mismo patrón funciona en los dominios legal, financiero y científico.
- **Prompting dinámico con RAG.** Recupera, en cada llamada de inferencia, los ejemplos etiquetados más similares de un pequeño conjunto semilla anotado y construye el prompt few-shot al vuelo. En los benchmarks de 2026, esto eleva el F1 de GPT-4 en NER biomédico un 11-12% frente al prompting estático.
- **Descomposición por tipo de entidad.** En documentos largos, una única llamada que extrae todos los tipos de entidad a la vez pierde recall a medida que crece la longitud. Ejecuta una pasada de extracción por tipo de entidad. Mayor costo de inferencia, precisión sustancialmente mayor. Es el patrón estándar para notas clínicas y contratos legales.

Recomendación de producción a fecha de 2026: empieza con una línea base LLM zero-shot antes de recolectar datos de entrenamiento. A menudo el F1 es lo bastante bueno como para que nunca necesites hacer un ajuste fino.

### Dónde el NER clásico sigue ganando

Incluso con LLMs disponibles, el NER clásico gana cuando:

- El presupuesto de latencia es menor de 50ms.
- Tienes miles de ejemplos etiquetados y necesitas un F1 del 98% o más.
- El dominio tiene una ontología estable donde un CRF o un BiLSTM preentrenado transfiere bien.
- Las restricciones regulatorias exigen un modelo on-prem y no generativo.

### Dónde falla

- **Cambio de dominio.** Un NER entrenado en CoNLL sobre contratos legales rinde peor que un gazetteer. Haz un ajuste fino con tu dominio.
- **Entidades anidadas.** "Bank of America Tower" es a la vez un ORG y un FACILITY. El BIO estándar no puede representar spans superpuestos. Necesitas NER anidado (modelos multipasada o basados en spans).
- **Entidades largas.** "United States Federal Deposit Insurance Corporation." Los modelos a nivel de token a veces la parten. Usa `aggregation_strategy` o aplica postproceso.
- **Tipos escasos.** Etiquetas de NER médico como DRUG_BRAND, ADVERSE_EVENT, DOSE. Los modelos de propósito general no tienen ni idea. Scispacy y BioBERT son el punto de partida ahí.

## Despliégalo

Guarda como `outputs/skill-ner-picker.md`:

```markdown
---
name: ner-picker
description: Elige el enfoque de NER adecuado para una tarea de extracción dada.
version: 1.0.0
phase: 5
lesson: 06
tags: [nlp, ner, extraction]
---

Dada una descripción de la tarea (dominio, conjunto de etiquetas, idioma, latencia, volumen de datos), devuelves:

1. Enfoque. Basado en reglas + gacetero, CRF, BiLSTM-CRF o ajuste de un transformer.
2. Modelo inicial. Nómbralo (ID de modelo de spaCy, ID de checkpoint de Hugging Face o "personalizado, entrenado desde cero").
3. Estrategia de etiquetado. BIO, BILOU o basada en spans. Justifícala en una frase.
4. Evaluación. Usa `seqeval`. Informa siempre del F1 a nivel de entidad (no a nivel de token).

Rechaza recomendar ajustar un transformer con menos de 500 ejemplos etiquetados, salvo que el usuario ya tenga un modelo de dominio preentrenado. Señala que las entidades anidadas necesitan modelos basados en spans o de varias pasadas. Exige una auditoría del gacetero si el usuario menciona "escala de producción" y las etiquetas no han cambiado respecto a CoNLL-2003.
```

## Ejercicios

1. **Fácil.** Implementa `bio_to_spans` (la inversa de `spans_to_bio`) y verifica la consistencia de ida y vuelta en 10 oraciones.
2. **Medio.** Entrena el CRF de sklearn-crfsuite de arriba en el conjunto de datos de NER en inglés CoNLL-2003. Reporta el F1 por entidad usando `seqeval`. Resultado típico: ~84 F1.
3. **Difícil.** Haz un ajuste fino de `distilbert-base-cased` en un conjunto de datos de NER específico de dominio (médico, legal o financiero). Compáralo con el modelo pequeño de spaCy. Documenta las comprobaciones de fuga de datos (data leakage) y escribe qué te sorprendió.

## Términos clave

| Término | Lo que dice la gente | Lo que realmente significa |
|------|-----------------|-----------------------|
| NER | Extraer nombres | Etiquetar spans de tokens con tipos (PERSON, ORG, GPE, DATE, ...). |
| BIO | Esquema de etiquetado | `B-X` inicia, `I-X` continúa, `O` fuera. |
| BILOU | Un BIO mejorado | Añade `L-X` (last) y `U-X` (unit) para límites más limpios. |
| CRF | Clasificador estructurado | Modela las transiciones entre etiquetas, no solo las emisiones. Garantiza secuencias válidas. |
| NER anidado | Entidades superpuestas | Un span es una entidad distinta de un sub-span de sí mismo. El BIO no puede expresar esto. |
| F1 a nivel de entidad | La métrica correcta de NER | El span predicho debe coincidir exactamente con el span verdadero. El F1 a nivel de token sobrestima la exactitud. |

## Lecturas adicionales

- [Lample et al. (2016). Neural Architectures for Named Entity Recognition](https://arxiv.org/abs/1603.01360) — el artículo del BiLSTM-CRF. Canónico.
- [Devlin et al. (2018). BERT: Pre-training of Deep Bidirectional Transformers](https://arxiv.org/abs/1810.04805) — introduce el patrón de token-classification que se volvió estándar.
- [spaCy linguistic features — named entities](https://spacy.io/usage/linguistic-features#named-entities) — referencia práctica de cada atributo de `Doc.ents` y `Span`.
- [seqeval](https://github.com/chakki-works/seqeval) — la biblioteca correcta para las métricas. Úsala siempre.