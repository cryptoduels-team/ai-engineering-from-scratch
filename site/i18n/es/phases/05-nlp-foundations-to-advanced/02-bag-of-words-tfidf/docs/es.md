# Bag of Words, TF-IDF y representación de texto

> Primero cuenta, después piensa. TF-IDF sigue superando a los embeddings en tareas bien definidas en 2026.

**Tipo:** Construir
**Lenguajes:** Python, TypeScript
**Prerrequisitos:** Fase 5 · 01 (Text Processing), Fase 2 · 02 (Linear Regression from Scratch)
**Tiempo:** ~75 minutos

## El problema

El modelo necesita números, pero tus datos son cadenas de texto.

Todo pipeline de NLP tiene que responder la misma pregunta. Cómo convertimos un flujo de tokens de longitud variable en un vector de tamaño fijo que un clasificador pueda consumir. La primera respuesta en la que se asentó el campo fue la más tonta de las que funcionan. Cuenta las palabras. Haz un vector.

Ese vector ha sostenido más NLP en producción que cualquier modelo de embeddings. Filtros de spam, clasificadores de temas, detección de anomalías en logs, ranking de búsqueda (antes de BM25), la primera ola de análisis de sentimiento, la primera década de benchmarks académicos de NLP. En 2026, los profesionales siguen recurriendo a él primero en tareas de clasificación acotadas. Es rápido, interpretable y, a menudo, indistinguible de un modelo de embeddings de 400 millones de parámetros en tareas donde lo que importa es la presencia de palabras.

Esta lección construye bag of words y luego TF-IDF, desde cero. Después muestra a scikit-learn haciendo lo mismo en tres líneas. Y finalmente nombra el modo de fallo que te hace recurrir a los embeddings.

## El concepto

**Bag of Words (BoW)** descarta el orden. Para cada documento, cuenta cuántas veces aparece cada palabra del vocabulario. La longitud del vector es el tamaño del vocabulario. La posición `i` es el conteo de la palabra `i`.

**TF-IDF** repondera el BoW. Una palabra que aparece en todos los documentos no aporta información, así que se reduce su peso. Una palabra rara en el corpus pero frecuente en un solo documento es señal, así que se aumenta su peso.

```math
\begin{aligned}
\text{TF-IDF}(w, d) &= \text{TF}(w, d) \cdot \text{IDF}(w) \\
&= \frac{\mathop{\mathrm{count}}(w \text{ en } d)}{|d|} \cdot \log\frac{N}{\mathop{\mathrm{df}}(w)}
\end{aligned}
```

Donde `TF` es la frecuencia del término en el documento, `df` es la frecuencia documental (cuántos documentos contienen la palabra) y `N` es el total de documentos. El `log` mantiene el peso acotado para las palabras ubicuas.

Propiedad clave: ambos producen vectores dispersos con ejes interpretables. Puedes mirar los pesos de un clasificador entrenado y leer qué palabras empujan un documento hacia cada clase. No puedes hacer esto con un embedding de BERT de 768 dimensiones.

```figure
bow-tfidf
```

## Constrúyelo

### Paso 1: construir el vocabulario

```python
def build_vocab(docs):
    vocab = {}
    for doc in docs:
        for token in doc:
            if token not in vocab:
                vocab[token] = len(vocab)
    return vocab
```

Entrada: lista de documentos tokenizados (sirve cualquier tokenizador que separe el texto en palabras; el archivo `code/main.py` de esta lección usa una variante simplificada en minúsculas). Salida: un diccionario `{word: index}`. El orden estable de inserción significa que la palabra con índice 0 es la primera palabra vista en el primer documento. La convención varía; scikit-learn ordena alfabéticamente.

### Paso 2: bag of words

```python
def bag_of_words(docs, vocab):
    matrix = [[0] * len(vocab) for _ in docs]
    for i, doc in enumerate(docs):
        for token in doc:
            if token in vocab:
                matrix[i][vocab[token]] += 1
    return matrix
```

```python
>>> docs = [["cat", "sat", "on", "mat"], ["cat", "cat", "ran"]]
>>> vocab = build_vocab(docs)
>>> bag_of_words(docs, vocab)
[[1, 1, 1, 1, 0], [2, 0, 0, 0, 1]]
```

Las filas son documentos. Las columnas son índices del vocabulario. La entrada `[i][j]` es «cuántas veces aparece la palabra `j` en el documento `i`». El doc 1 tiene `cat` dos veces porque sí. El doc 0 tiene `ran` cero veces porque no.

### Paso 3: frecuencia de término y frecuencia documental

```python
import math


def term_frequency(doc_bow, doc_length):
    return [c / doc_length if doc_length else 0 for c in doc_bow]


def document_frequency(bow_matrix):
    df = [0] * len(bow_matrix[0])
    for row in bow_matrix:
        for j, count in enumerate(row):
            if count > 0:
                df[j] += 1
    return df


def inverse_document_frequency(df, n_docs):
    return [math.log((n_docs + 1) / (d + 1)) + 1 for d in df]
```

Dos trucos de suavizado que vale la pena mencionar. El `(n+1)/(d+1)` evita `log(x/0)`. El `+1` final garantiza que una palabra presente en todos los documentos siga teniendo IDF 1 (no 0), en línea con el valor por defecto de scikit-learn. Otras implementaciones usan `log(N/df)` en bruto. Ambas funcionan; la versión suavizada es más amigable.

### Paso 4: TF-IDF

```python
def tfidf(bow_matrix):
    n_docs = len(bow_matrix)
    df = document_frequency(bow_matrix)
    idf = inverse_document_frequency(df, n_docs)
    out = []
    for row in bow_matrix:
        length = sum(row)
        tf = term_frequency(row, length)
        out.append([tf_j * idf_j for tf_j, idf_j in zip(tf, idf)])
    return out
```

```python
>>> docs = [
...     ["the", "cat", "sat"],
...     ["the", "dog", "sat"],
...     ["the", "cat", "ran"],
... ]
>>> vocab = build_vocab(docs)
>>> bow = bag_of_words(docs, vocab)
>>> tfidf(bow)
```

Tres documentos, cinco palabras de vocabulario (`the`, `cat`, `sat`, `dog`, `ran`). `the` aparece en los tres, así que su IDF es bajo. `dog` aparece en uno, así que su IDF es alto. Con un vocabulario real de miles de palabras, estos vectores son dispersos (la mayoría de las entradas son cero). Incluso en este ejemplo de juguete, las palabras discriminativas destacan.

### Paso 5: normalización L2 de las filas

```python
def l2_normalize(matrix):
    out = []
    for row in matrix:
        norm = math.sqrt(sum(x * x for x in row))
        out.append([x / norm if norm else 0 for x in row])
    return out
```

Sin normalización, un documento más largo obtiene un vector más grande y domina las puntuaciones de similitud. La normalización L2 coloca cada documento sobre la hiperesfera unitaria. La similitud coseno entre filas es ahora simplemente un producto punto.

## Úsalo

scikit-learn incluye la versión de producción.

```python
from sklearn.feature_extraction.text import CountVectorizer, TfidfVectorizer

docs = ["the cat sat on the mat", "the dog sat on the mat", "the cat ran"]

bow_vectorizer = CountVectorizer()
bow = bow_vectorizer.fit_transform(docs)
print(bow_vectorizer.get_feature_names_out())
print(bow.toarray())

tfidf_vectorizer = TfidfVectorizer()
tfidf = tfidf_vectorizer.fit_transform(docs)
print(tfidf.toarray().round(3))
```

`CountVectorizer` hace la tokenización, el vocabulario y el BoW en una sola llamada. `TfidfVectorizer` añade la ponderación IDF y la normalización L2. Ambos devuelven matrices dispersas. Para 100k documentos, la versión densa no cabe en memoria; mantén los datos dispersos hasta que el clasificador los pida densos.

Parámetros que lo cambian todo:

| Argumento | Efecto |
|-----|--------|
| `ngram_range=(1, 2)` | Incluye bigramas. Suele mejorar la clasificación. |
| `min_df=2` | Elimina palabras que aparecen en menos de 2 documentos. Recorta el vocabulario con datos ruidosos. |
| `max_df=0.95` | Elimina palabras presentes en más del 95% de los documentos. Aproxima la eliminación de stopwords sin una lista hardcodeada. |
| `stop_words="english"` | Lista de stopwords integrada de scikit-learn. Depende de la tarea — el análisis de sentimiento *no* debería eliminar las negaciones. |
| `sublinear_tf=True` | Usa `1 + log(tf)` en lugar de `tf` en bruto. Ayuda cuando un término se repite muchas veces en un mismo documento. |

### Cuándo TF-IDF todavía gana (a fecha de 2026)

- Detección de spam, etiquetado de temas, señalización de anomalías en logs. Lo que importa es la presencia de palabras; el matiz semántico no.
- Regímenes con pocos datos (cientos de ejemplos etiquetados). TF-IDF junto con regresión logística no tiene costo de preentrenamiento.
- En cualquier parte donde la latencia importe. TF-IDF más un modelo lineal responde en microsegundos. Pasar un documento por un transformer para obtener su embedding tarda 10-100ms.
- Sistemas que deben poder explicar sus predicciones. Inspecciona los coeficientes del clasificador. Las palabras con mayor peso positivo son la razón.

### Cuándo TF-IDF falla

El fallo de ceguera semántica. Considera estos dos documentos:

- "The movie was not good at all."
- "The movie was excellent."

Una es una reseña negativa. La otra es positiva. Su solapamiento TF-IDF es exactamente `{the, movie, was}`. Un clasificador bag-of-words tiene que memorizar que la palabra `not` cerca de `good` invierte la etiqueta. Puede aprenderlo con suficientes datos, pero nunca tan elegantemente como un modelo que entiende la sintaxis.

El otro fallo: palabras fuera del vocabulario en la inferencia. Un modelo BoW entrenado con reseñas de IMDb no tiene idea de qué hacer con `Zoomer-approved` si ese token nunca apareció en el entrenamiento. Los embeddings de subpalabras (lección 04) lo manejan. TF-IDF no puede.

### Híbrido: embeddings ponderados con TF-IDF

El valor pragmático por defecto de 2026 para clasificación con datos medianos: usar los pesos TF-IDF como atención sobre embeddings de palabras.

```python
def tfidf_weighted_embedding(doc, tfidf_scores, embedding_table, dim):
    vec = [0.0] * dim
    total_weight = 0.0
    for token in doc:
        if token not in embedding_table or token not in tfidf_scores:
            continue
        weight = tfidf_scores[token]
        emb = embedding_table[token]
        for i in range(dim):
            vec[i] += weight * emb[i]
        total_weight += weight
    if total_weight == 0:
        return vec
    return [v / total_weight for v in vec]
```

Obtienes capacidad semántica de los embeddings, y énfasis en las palabras raras de TF-IDF. El clasificador se entrena sobre el vector pooled. Esto supera a cualquiera de los dos por separado en clasificación de sentimiento, temas e intención por debajo de unos 50k ejemplos etiquetados.

## Ponlo en producción

Guarda como `outputs/prompt-vectorization-picker.md`:

```markdown
---
name: vectorization-picker
description: Dada una tarea de clasificación de texto, recomienda BoW, TF-IDF, embeddings o un híbrido.
phase: 5
lesson: 02
---

Recomiendas una estrategia de vectorización de texto. Dada la descripción de una tarea, devuelves:

1. Representación (BoW, TF-IDF, embeddings de transformer o un híbrido). Explica por qué en una frase.
2. Configuración concreta del vectorizador. Nombra la biblioteca. Cita los argumentos (`ngram_range`, `min_df`, `max_df`, `sublinear_tf`, `stop_words`).
3. Un modo de fallo que conviene probar antes de desplegar.

Rechaza recomendar embeddings cuando el usuario tiene menos de 500 ejemplos etiquetados, salvo que muestre evidencia de fallo semántico en una línea base TF-IDF. Rechaza eliminar las stopwords para análisis de sentimiento (las negaciones aportan señal). Señala el desbalance de clases como algo que exige más que cambiar el vectorizador.

Ejemplo de entrada: "Clasificar 30 000 tickets de soporte al cliente en 12 categorías. La mayoría de los tickets tienen 2-3 frases. Solo en inglés. Se necesita explicabilidad para registros de auditoría."

Ejemplo de salida:

- Representación: TF-IDF. 30 000 ejemplos no es poco; el requisito de explicabilidad descarta los embeddings densos.
- Configuración: `TfidfVectorizer(ngram_range=(1, 2), min_df=3, max_df=0.95, sublinear_tf=True, stop_words=None)`. Conserva las stopwords porque las palabras clave de las categorías a veces son stopwords ("not working" frente a "working").
- Fallo a probar: verifica que `min_df=3` no elimina palabras clave poco frecuentes de las categorías. Ejecuta `get_feature_names_out` filtrado por clase y revisa los resultados a ojo.
```

## Ejercicios

1. **Fácil.** Implementa `cosine_similarity(doc_vec_a, doc_vec_b)` sobre la salida TF-IDF normalizada con L2. Verifica que documentos idénticos puntúan 1.0 y documentos con vocabularios disjuntos puntúan 0.0.
2. **Medio.** Añade soporte de `n-gram` a `bag_of_words`. El parámetro `n` produce conteos sobre `n`-gramas. Prueba que `n=2` sobre `["the", "cat", "sat"]` produce conteos de bigramas para `["the cat", "cat sat"]`.
3. **Difícil.** Construye el híbrido de embeddings ponderados con TF-IDF de arriba usando vectores GloVe de 100d (descarga una vez, cachea). Compara la precisión de clasificación contra TF-IDF puro y embeddings mean-pooled simples en el dataset 20 Newsgroups. Indica cuál gana en cada caso.

## Términos clave

| Término | Lo que dice la gente | Lo que realmente significa |
|------|-----------------|-----------------------|
| BoW | Vector de frecuencias de palabras | Conteos de las palabras del vocabulario en un documento. Descarta el orden. |
| TF | Frecuencia de término | Conteo de una palabra en un documento, opcionalmente normalizado por la longitud del documento. |
| DF | Frecuencia documental | Conteo de documentos que contienen la palabra al menos una vez. |
| IDF | Frecuencia inversa de documento | `log(N / df)` suavizado. Reduce el peso de las palabras que aparecen en todas partes. |
| Vector disperso | Mayormente ceros | El vocabulario tiene típicamente 10k-100k palabras; la mayoría están ausentes en cualquier documento dado. |
| Similitud coseno | Ángulo entre vectores | Producto punto de vectores normalizados con L2. 1 significa idénticos, 0 significa ortogonales. |

## Lecturas adicionales

- [scikit-learn — feature extraction from text](https://scikit-learn.org/stable/modules/feature_extraction.html#text-feature-extraction) — la referencia canónica de la API, además de notas sobre cada parámetro.
- [Salton, G., & Buckley, C. (1988). Term-weighting approaches in automatic text retrieval](https://www.sciencedirect.com/science/article/pii/0306457388900210) — el artículo que convirtió a TF-IDF en el estándar por defecto durante una década.
- ["Why TF-IDF Still Beats Embeddings" — Ashfaque Thonikkadavan (Medium)](https://medium.com/@cmtwskb/why-tf-idf-still-beats-embeddings-ad85c123e1b2) — la perspectiva de 2026 sobre cuándo gana el método antiguo y por qué.