---
id: text-processing-classic
title: Classic Text Processing and TF-IDF
code: CT
subtitle: Tokeniza, extrae raíces y lemas, pondera con TF-IDF, clasifica sentimientos y detecta temas con LDA o BERTopic.
hue: 30
sources: phases/05-nlp-foundations-to-advanced/01-text-processing, phases/05-nlp-foundations-to-advanced/02-bag-of-words-tfidf, phases/05-nlp-foundations-to-advanced/05-sentiment-analysis, phases/05-nlp-foundations-to-advanced/15-topic-modeling
source_hash: 8993666a55a0debd
---

## Pipeline clásico de texto
type: flow
from: phases/05-nlp-foundations-to-advanced/01-text-processing/docs/en.md, phases/05-nlp-foundations-to-advanced/02-bag-of-words-tfidf/docs/en.md, phases/05-nlp-foundations-to-advanced/05-sentiment-analysis/docs/en.md

1. **Tokenizar**: parte el string en tokens de palabra. Conserva la puntuación como tokens propios.
2. **Stem o lematizar**: stem por velocidad. Lematiza con una etiqueta POS cuando importa el significado.
3. **Alcance de la negación**: prefija con `NOT_` los tokens tras una palabra de negación hasta la puntuación.
4. **Contar**: bag of words. Una fila por documento, una columna por palabra del vocabulario.
5. **Pesar**: TF-IDF reduce las palabras comunes. Las filas L2 hacen que el coseno sea un producto punto.
6. **Clasificar**: Naive Bayes como línea base, regresión logística para producción.
7. **Evaluar**: precisión y recall por clase, macro-F1, matriz de confusión.

## Tareas en código
type: task-table
span: 2
from: phases/05-nlp-foundations-to-advanced/01-text-processing/code/main.py, phases/05-nlp-foundations-to-advanced/02-bag-of-words-tfidf/code/main.py, phases/05-nlp-foundations-to-advanced/05-sentiment-analysis/docs/en.md, phases/05-nlp-foundations-to-advanced/15-topic-modeling/code/main.py

| Tarea | Código |
|---|---|
| Tokenizar, aplicar stemming y lematizar | `preprocess(text, pos_tagger=demo_pos_tagger)` |
| Paso 1a de Porter | `stem_step_1a(word)` |
| Lematizador de tabla con alternativa | `lemmatize(word, pos)` |
| Matriz de conteo | `bag_of_words(docs, build_vocab(docs))` |
| Filas TF-IDF en la esfera unitaria | `l2_normalize(tfidf(bow))` |
| Alcance de la negación | `apply_negation(tokens)` |
| Línea base de Naive Bayes | `train_nb(docs_by_class, vocab, alpha=1.0)` |
| LDA por collapsed Gibbs sampling | `collapsed_gibbs_lda(docs, n_topics=3, n_iters=300, seed=42)` |

## NLTK: tokens, raíces, lemas
type: annotated-code
lang: python
from: phases/05-nlp-foundations-to-advanced/01-text-processing/docs/en.md

```python
nltk.download("punkt_tab")
nltk.download("wordnet")
nltk.download("averaged_perceptron_tagger_eng")
tokens = word_tokenize(text)                      # contracciones y Unicode
stems = [PorterStemmer().stem(t) for t in tokens] # las cinco fases
tagged = pos_tag(tokens)                          # etiquetas de Penn Treebank
lemmatizer = WordNetLemmatizer()
lemmas = [lemmatizer.lemmatize(t, nltk_pos_to_wordnet(tag)) for t, tag in tagged]  # V>v J>a R>r y n en los demás casos
```

## Modelo de referencia de sentimiento en scikit-learn
type: annotated-code
lang: python
from: phases/05-nlp-foundations-to-advanced/05-sentiment-analysis/docs/en.md

```python
pipe = Pipeline([
    ("tfidf", TfidfVectorizer(
        ngram_range=(1, 2),       # bigramas, not_good es una característica
        min_df=2,
        sublinear_tf=True,        # reduce el peso de palabras repetidas
        stop_words=None)),        # conserva las negaciones
    ("clf", LogisticRegression(C=1.0, max_iter=1000)),
])
pipe.fit(X_train, y_train)
print(pipe.score(X_test, y_test))  # del 75% al 85% en SST-2 con las 3 opciones
```

## Ajustes del vectorizador
type: command-table
from: phases/05-nlp-foundations-to-advanced/02-bag-of-words-tfidf/docs/en.md

| Comando | Qué hace |
|---|---|
| `CountVectorizer()` | Tokenización, vocabulario y BoW en una llamada |
| `TfidfVectorizer()` | Añade pesaje IDF y normalización L2 |
| `ngram_range=(1, 2)` | Incluye bigramas. Normalmente sube la clasificación |
| `min_df=2` | Descarta palabras en menos de 2 docs |
| `max_df=0.95` | Descarta palabras en más del 95% de los docs |
| `stop_words="english"` | Lista de stopwords integrada. No para sentimiento |
| `sublinear_tf=True` | Usa `1 + log(tf)` en vez del `tf` crudo |
| `get_feature_names_out()` | Lista el vocabulario en orden de columnas |

## Modelos de temas
type: annotated-code
lang: python
from: phases/05-nlp-foundations-to-advanced/15-topic-modeling/docs/en.md

```python
cv = CountVectorizer(max_features=max_features, stop_words="english",
                     min_df=2, max_df=0.9)   # LDA necesita recuentos sin normalizar
X = cv.fit_transform(documents)
lda = LatentDirichletAllocation(n_components=n_topics, random_state=42,
                                max_iter=50, learning_method="online")
doc_topic = lda.fit_transform(X)           # (n_docs, n_topics), cada fila suma 1
topic_model = BERTopic(
    embedding_model="sentence-transformers/all-MiniLM-L6-v2",
    min_topic_size=15)                     # la biblioteca usa 10 por defecto
topics, probs = topic_model.fit_transform(documents)
info = topic_model.get_topic_info()       # el tema -1 agrupa valores atípicos
```

## Fórmulas
type: concepts
from: phases/05-nlp-foundations-to-advanced/02-bag-of-words-tfidf/docs/en.md, phases/05-nlp-foundations-to-advanced/05-sentiment-analysis/docs/en.md, phases/05-nlp-foundations-to-advanced/15-topic-modeling/docs/en.md

- **TF-IDF**: $\frac{\mathrm{count}(w \text{ in } d)}{|d|} \cdot \log\frac{N}{\mathrm{df}(w)}$
- **IDF suavizado**: $\log\frac{n + 1}{d + 1} + 1$. Una palabra que aparece en todos los documentos conserva IDF 1.
- **Fila L2**: divide cada fila por su norma. Los documentos largos dejan de dominar.
- **Naive Bayes**: log del prior más la suma de log $P(\text{word} \mid \text{class})$. Toma el máximo.
- **Laplace**: $(\mathrm{count} + \alpha) / (\mathrm{total} + \alpha |V|)$. Sin probabilidades cero.
- **Regresión logística**: sigmoide de $Xw + b$. Predice 1 en 0.5 o más.
- **Macro-F1**: media del F1 por clase, con peso igual.
- **Coherencia c_v**: NPMI de pares de top-words, comparada por coseno. Más alto es mejor.

## Valores por defecto
type: defaults
from: phases/05-nlp-foundations-to-advanced/05-sentiment-analysis/docs/en.md, phases/05-nlp-foundations-to-advanced/15-topic-modeling/docs/en.md, phases/05-nlp-foundations-to-advanced/15-topic-modeling/code/main.py

| Ajuste | Valor por defecto | Nota |
|---|---|---|
| `alpha` de NB | 1.0 | Valor didáctico. 0.01 es común en la práctica |
| `l2` de LR | 0.01 | Empieza aquí y ajusta. Las características dispersas se sobreajustan |
| `epochs`, `lr` de LR | 500 | Learning rate 0.05 |
| `C` de LR | 1.0 | Con `max_iter=1000` en scikit-learn |
| `min_topic_size` de BERTopic | 10 | Usa 50 o 100 sobre 10 000 docs |
| `alpha`, `beta` de Gibbs | 0.1 | Beta es 0.01. Ambos deben ser positivos |
| `n_iters` de Gibbs | 200 | El demo ejecuta 300 |
| Conteo de temas | `max(5, round(sqrt(n_docs)))` | Clamp a 200 bajo 40 000 docs |

## Solución de problemas
type: troubleshooting
from: phases/05-nlp-foundations-to-advanced/01-text-processing/docs/en.md, phases/05-nlp-foundations-to-advanced/02-bag-of-words-tfidf/docs/en.md, phases/05-nlp-foundations-to-advanced/05-sentiment-analysis/docs/en.md, phases/05-nlp-foundations-to-advanced/15-topic-modeling/docs/en.md

| Síntoma | Causa | Arreglo |
|---|---|---|
| La exactitud cae tras el despliegue | El preprocesado de entrenamiento y el de inferencia difieren | Envía una sola función de preprocesado dentro del modelo |
| Los tokens cambian tras una actualización | Deriva de versión de librería | Fija versiones. Congela 20 frases de muestra |
| `ponies` stea a `poni` | La regla `ies` del paso 1a sola | Usa Porter completo con el paso 1b |
| `watched` queda `watched` | La tabla de lemas no tiene regla `ed` | Usa WordNet o spaCy |
| "not good" se lee como positivo | La lista de stopwords descarta negaciones | `stop_words=None` más bigramas |
| Puntuación alta, mala clase minoritaria | Micro-F1 o accuracy con desbalance | Reporta macro-F1, AUPRC sobre 95-5 |
| Temas basura de LDA | Stopwords y términos frecuentes | Fija `min_df` y `max_df` |
| Muchos docs en el tema -1 | Grupo de valores atípicos de HDBSCAN | Revisa `min_topic_size`, lee los docs del -1 |

## Qué opción elegir
type: qa
from: phases/05-nlp-foundations-to-advanced/01-text-processing/docs/en.md, phases/05-nlp-foundations-to-advanced/02-bag-of-words-tfidf/docs/en.md, phases/05-nlp-foundations-to-advanced/05-sentiment-analysis/docs/en.md, phases/05-nlp-foundations-to-advanced/15-topic-modeling/docs/en.md

- **¿Stem o lematizar?** Stem para indexación de búsqueda. Lematiza para texto que lee el usuario.
- **¿NLTK o spaCy?** NLTK para enseñar y cambiar piezas. spaCy por velocidad en producción.
- **¿TF-IDF o embeddings?** TF-IDF para spam, logs, pocos datos y modelos explicables.
- **¿Cuándo un transformer?** Sarcasmo, aspectos, cambios de sentimiento e idiomas de bajos recursos.
- **¿LDA o BERTopic?** LDA para docs largos con mezclas de temas. BERTopic para texto corto.
- **¿Sin GPU?** Usa LDA o NMF.

## Consejos
type: tips
from: phases/05-nlp-foundations-to-advanced/02-bag-of-words-tfidf/docs/en.md, phases/05-nlp-foundations-to-advanced/05-sentiment-analysis/docs/en.md, phases/05-nlp-foundations-to-advanced/15-topic-modeling/docs/en.md

- Mantente disperso. Un TF-IDF denso de 100k documentos no cabe en memoria.
- Lee 5 predicciones erróneas por clase antes de confiar en una métrica.
- Regenera la línea base en tu propio pipeline, no el número del paper.