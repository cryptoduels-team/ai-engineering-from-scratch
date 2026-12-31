---
id: word-embeddings
title: Word2Vec, GloVe and FastText
code: WG
subtitle: Cuenta palabras, pondera con TF-IDF, entrena vectores densos y divide términos raros en subpalabras con Python.
hue: 25
sources: phases/05-nlp-foundations-to-advanced/02-bag-of-words-tfidf, phases/05-nlp-foundations-to-advanced/03-word-embeddings-word2vec, phases/05-nlp-foundations-to-advanced/04-glove-fasttext-subword
source_hash: 0383ae27ed824c5a
---

## Skip-gram con muestreo negativo
type: architecture
from: phases/05-nlp-foundations-to-advanced/03-word-embeddings-word2vec/docs/en.md

```arch
node | in | 1,1 | one-hot(centro) | tamaño del vocabulario | client
node | w | 2,1 | W | tabla central, se conserva | store
node | h | 3,1 | Capa oculta | dimensión d, sin no linealidad | process
node | wp | 2,2 | W' | tabla de contexto | store
node | out | 4,1 | Puntuaciones sigmoides | 1 positivo, k negativos | model
edge | in | w |
edge | w | h | consulta
edge | h | out | producto escalar
edge | wp | out | u_pos, u_negs
```

## Un paso de entrenamiento: train_pair
type: flow
from: phases/05-nlp-foundations-to-advanced/03-word-embeddings-word2vec/code/main.py, phases/05-nlp-foundations-to-advanced/03-word-embeddings-word2vec/docs/en.md

1. **Pares**: `skipgram_pairs` emite cada par (centro, contexto) dentro de `window`.
2. **Negativos**: saca `k_neg` identificadores aleatorios. Descarta el centro y el id del contexto.
3. **Puntuaciones**: `sigmoid(v_c @ u_pos)` debería estar cerca de 1. `sigmoid(u_negs @ v_c)` cerca de 0.
4. **Errores**: `pos_err` es la puntuación positiva menos 1.0. `neg_errs` son las puntuaciones negativas.
5. **Actualiza W'**: resta `lr` por el error por `v_c` en cada fila de contexto.
6. **Actualiza W**: resta `lr * grad_center` de la fila del centro.

## Tareas en código
type: task-table
span: 2
from: phases/05-nlp-foundations-to-advanced/02-bag-of-words-tfidf/code/main.py, phases/05-nlp-foundations-to-advanced/03-word-embeddings-word2vec/docs/en.md, phases/05-nlp-foundations-to-advanced/04-glove-fasttext-subword/docs/en.md

| Tarea | Código |
|---|---|
| Matriz de conteos | `bag_of_words(docs, vocab)` |
| Filas TF-IDF de longitud unitaria | `l2_normalize(tfidf(bow))` |
| Entrenar skip-gram desde cero | `train(docs, dim=16, window=2, k_neg=5, epochs=100, lr=0.05, seed=0)` |
| Consulta de analogía | `analogy(vocab, W, "man", "king", "woman")` |
| Conteos de co-ocurrencia | `build_cooccurrence(docs, window=5)` |
| Entrenar GloVe | `glove_train(vocab, pair_counts, dim=16, epochs=100, lr=0.05, x_max=100, alpha=0.75, seed=0)` |
| N-gramas de caracteres FastText | `char_ngrams(word, n_min=3, n_max=6)` |
| Aprender y aplicar BPE | `apply_bpe("lowest", learn_bpe(corpus, k_merges=10))` |

## Bibliotecas en producción
type: annotated-code
lang: python
from: phases/05-nlp-foundations-to-advanced/02-bag-of-words-tfidf/docs/en.md, phases/05-nlp-foundations-to-advanced/03-word-embeddings-word2vec/docs/en.md, phases/05-nlp-foundations-to-advanced/04-glove-fasttext-subword/docs/en.md

```python
tfidf = TfidfVectorizer().fit_transform(docs)  # pesos IDF más norma L2
model = Word2Vec(sentences, vector_size=100, window=5,
                 min_count=1, sg=1, negative=5, workers=4, epochs=30)
model.wv.most_similar("cat", topn=3)           # vecinos más cercanos
fasttext.util.download_model("en", if_exists="ignore")
ft = fasttext.load_model("cc.en.300.bin")
ft.get_word_vector("zoomerapproved")           # una palabra fuera de vocabulario igualmente obtiene vector
tok = AutoTokenizer.from_pretrained("gpt2")
tok.tokenize("unbelievably tokenized")         # Ġ marca un límite de palabra
```

## Fórmulas
type: concepts
from: phases/05-nlp-foundations-to-advanced/02-bag-of-words-tfidf/docs/en.md, phases/05-nlp-foundations-to-advanced/04-glove-fasttext-subword/docs/en.md

- **TF-IDF**: $\frac{\mathrm{count}(w \text{ in } d)}{|d|} \cdot \log\frac{N}{\mathrm{df}(w)}$
- **IDF suavizado**: $\log\frac{n+1}{d+1} + 1$. Una palabra presente en todos los documentos conserva IDF 1.
- **Coseno**: producto escalar de filas normalizadas L2. 1 es idéntico, 0 es ortogonal.
- **Ajuste GloVe**: $v_i \cdot v_j + b_i + b_j \approx \log X_{ij}$
- **Peso GloVe**: $f(x) = (x / x_{max})^{\alpha}$ por debajo de `x_max`; si no, 1.0.
- **Salida GloVe**: `W + W_tilde`. La suma gana a una sola tabla.
- **Vector FastText**: la suma de los vectores de los n-gramas de caracteres de la palabra.
- **Vocabulario BPE**: `k + 256` tokens tras `k` fusiones.

## Ajustes del vectorizador
type: command-table
from: phases/05-nlp-foundations-to-advanced/02-bag-of-words-tfidf/docs/en.md

| Comando | Qué hace |
|---|---|
| `ngram_range=(1, 2)` | Añade bigramas. Normalmente ayuda a la clasificación |
| `min_df=2` | Descarta palabras presentes en menos de 2 documentos |
| `max_df=0.95` | Descarta palabras presentes en más del 95% de los documentos |
| `stop_words="english"` | Lista de palabras vacías integrada. No sirve para análisis de sentimiento |
| `sublinear_tf=True` | Usa `1 + log(tf)` para términos repetidos |
| `get_feature_names_out` | Lista las columnas del vocabulario |

## Valores por defecto y números
type: defaults
from: phases/05-nlp-foundations-to-advanced/03-word-embeddings-word2vec/docs/en.md, phases/05-nlp-foundations-to-advanced/04-glove-fasttext-subword/docs/en.md

| Ajuste | Valor por defecto | Nota |
|---|---|---|
| `vector_size` de gensim | 100 | Los vectores densos suelen tener 100-300 dimensiones |
| `window` de gensim | 5 | El código desde cero usa 2 |
| `negative`, `k_neg` | 5 | Negativos por cada par positivo |
| `sg` | 1 | Skip-gram. Mejor para palabras poco frecuentes |
| Desviación estándar de la inicialización | 0.1 | `rng.normal(0, 0.1, size=(vocab_size, dim))` |
| `x_max` de GloVe | 100 | Los pares que lo alcanzan o superan reciben peso 1.0 |
| `alpha` de GloVe | 0.75 | Baja el peso de los pares frecuentes |
| Longitud de n-grama FastText | 3 a 6 | Caracteres, con marcas `<` y `>` |

## Solución de problemas
type: troubleshooting
from: phases/05-nlp-foundations-to-advanced/02-bag-of-words-tfidf/docs/en.md, phases/05-nlp-foundations-to-advanced/03-word-embeddings-word2vec/docs/en.md, phases/05-nlp-foundations-to-advanced/04-glove-fasttext-subword/docs/en.md

| Síntoma | Causa | Arreglo |
|---|---|---|
| "not good" y "excellent" se ven iguales | El BoW pierde el orden de palabras | Añade bigramas o usa embeddings |
| `Zoomer-approved` no tiene vector | OOV en BoW y Word2Vec | Usa FastText o BPE |
| `bank` tiene un vector para dos sentidos | Embedding estático | Usa embeddings contextuales |
| Los documentos largos dominan la similitud | Filas sin normalizar | Aplica `l2_normalize` |
| Señal de negación perdida | Eliminación de palabras vacías | Conserva las palabras vacías para el análisis de sentimiento |
| Norma por debajo de 0.01 o por encima de 100 | Error de entrenamiento | Marca el modelo |
| Salida de producción mala en silencio | Desajuste entre tokenizador y modelo | Usa el tokenizador con el que se envió el modelo |
| La matriz densa de 100k documentos no cabe | Conversión densa demasiado pronto | Quédate en formato disperso |

## Abreviaturas
type: glossary
from: phases/05-nlp-foundations-to-advanced/02-bag-of-words-tfidf/docs/en.md, phases/05-nlp-foundations-to-advanced/03-word-embeddings-word2vec/docs/en.md, phases/05-nlp-foundations-to-advanced/04-glove-fasttext-subword/docs/en.md

- **BoW**: bolsa de palabras. Conteos de palabras del vocabulario. El orden se pierde.
- **TF / DF**: frecuencia del término en un documento y número de documentos que contienen la palabra.
- **IDF**: frecuencia inversa de documento. Baja el peso de palabras que aparecen en todas partes.
- **CBOW**: bolsa de palabras continua. Predice la palabra central desde su contexto.
- **Skip-gram**: predice el contexto desde la palabra central. Es la opción por defecto.
- **GloVe**: vectores globales. Factoriza la matriz de co-ocurrencia.
- **OOV**: fuera de vocabulario. Word2Vec y GloVe fallan con él.
- **BPE**: codificación por pares de bytes. Fusiona el par adyacente más frecuente y repite.

## Preguntas
type: qa
from: phases/05-nlp-foundations-to-advanced/02-bag-of-words-tfidf/docs/en.md, phases/05-nlp-foundations-to-advanced/03-word-embeddings-word2vec/docs/en.md, phases/05-nlp-foundations-to-advanced/04-glove-fasttext-subword/docs/en.md

- **¿Cuándo TF-IDF sigue ganando?** Spam, temas, registros, pocos datos, latencia ajustada, salida explicable.
- **¿Por qué sampling negativo?** El softmax sobre 100k palabras es demasiado lento. Una tarea binaria lo reemplaza.
- **¿Por qué funciona una analogía?** `(king - man)` guarda una dirección "real". Súmala a `woman`.
- **¿GloVe o FastText?** FastText para erratas, palabras nuevas y morfología rica.
- **¿Entreno un tokenizador para el fine-tuning?** No. Usa el tokenizador del modelo preentrenado.

## Consejos
type: tips
from: phases/05-nlp-foundations-to-advanced/02-bag-of-words-tfidf/docs/en.md, phases/05-nlp-foundations-to-advanced/03-word-embeddings-word2vec/docs/en.md, phases/05-nlp-foundations-to-advanced/04-glove-fasttext-subword/docs/en.md

- Con menos de 500 ejemplos etiquetados, empieza con una línea base TF-IDF.
- Por debajo de unas 50k etiquetas, prueba embeddings ponderados con TF-IDF.
- No juzgues los embeddings solo por la exactitud en analogía. Añade una prueba posterior.
- Descarga vectores preentrenados. Casi nunca entrenas Word2Vec tú mismo.
- Los tokenizadores de GPT, BERT y T5 aprenden entre 30k y 100k fusiones.