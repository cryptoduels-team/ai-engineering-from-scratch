---
id: word-embeddings
title: Word2Vec, GloVe and FastText
code: WG
subtitle: Count words, weight them with TF-IDF, train dense vectors and split rare words into subwords. Python from the lessons.
hue: 25
sources: phases/05-nlp-foundations-to-advanced/02-bag-of-words-tfidf, phases/05-nlp-foundations-to-advanced/03-word-embeddings-word2vec, phases/05-nlp-foundations-to-advanced/04-glove-fasttext-subword
source_hash: 0383ae27ed824c5a
---

## Skip-gram con negative sampling
type: architecture
from: phases/05-nlp-foundations-to-advanced/03-word-embeddings-word2vec/docs/en.md

```arch
node | in | 1,1 | one-hot(center) | vocab size | client
node | w | 2,1 | W | center table, kept | store
node | h | 3,1 | hidden | d-dim, no nonlinearity | process
node | wp | 2,2 | W' | context table | store
node | out | 4,1 | sigmoid scores | 1 positive, k negatives | model
edge | in | w |
edge | w | h | lookup
edge | h | out | dot product
edge | wp | out | u_pos, u_negs
```

## Un paso de entrenamiento: train_pair
type: flow
from: phases/05-nlp-foundations-to-advanced/03-word-embeddings-word2vec/code/main.py, phases/05-nlp-foundations-to-advanced/03-word-embeddings-word2vec/docs/en.md

1. **Pares**: `skipgram_pairs` emite cada par (center, context) dentro de `window`.
2. **Negativos**: saca `k_neg` ids aleatorios. Descarta el center y el id del context.
3. **Scores**: `sigmoid(v_c @ u_pos)` debería estar cerca de 1. `sigmoid(u_negs @ v_c)` cerca de 0.
4. **Errores**: `pos_err` es el score positivo menos 1.0. `neg_errs` son los scores negativos.
5. **Actualiza W'**: resta `lr` por el error por `v_c` en cada fila de context.
6. **Actualiza W**: resta `lr * grad_center` de la fila del center.

## Tareas en código
type: task-table
span: 2
from: phases/05-nlp-foundations-to-advanced/02-bag-of-words-tfidf/code/main.py, phases/05-nlp-foundations-to-advanced/03-word-embeddings-word2vec/docs/en.md, phases/05-nlp-foundations-to-advanced/04-glove-fasttext-subword/docs/en.md

| Tarea | Código |
|---|---|
| Matriz de conteos | `bag_of_words(docs, vocab)` |
| Filas TF-IDF de longitud unitaria | `l2_normalize(tfidf(bow))` |
| Entrenar skip-gram desde cero | `train(docs, dim=16, window=2, k_neg=5, epochs=100, lr=0.05, seed=0)` |
| Query de analogía | `analogy(vocab, W, "man", "king", "woman")` |
| Conteos de co-ocurrencia | `build_cooccurrence(docs, window=5)` |
| Entrenar GloVe | `glove_train(vocab, pair_counts, dim=16, epochs=100, lr=0.05, x_max=100, alpha=0.75, seed=0)` |
| N-gramas de caracteres FastText | `char_ngrams(word, n_min=3, n_max=6)` |
| Aprender y aplicar BPE | `apply_bpe("lowest", learn_bpe(corpus, k_merges=10))` |

## Librerías en producción
type: annotated-code
lang: python
from: phases/05-nlp-foundations-to-advanced/02-bag-of-words-tfidf/docs/en.md, phases/05-nlp-foundations-to-advanced/03-word-embeddings-word2vec/docs/en.md, phases/05-nlp-foundations-to-advanced/04-glove-fasttext-subword/docs/en.md

```python
tfidf = TfidfVectorizer().fit_transform(docs)  # IDF weights plus L2 norm
model = Word2Vec(sentences, vector_size=100, window=5,
                 min_count=1, sg=1, negative=5, workers=4, epochs=30)
model.wv.most_similar("cat", topn=3)           # nearest neighbours
fasttext.util.download_model("en", if_exists="ignore")
ft = fasttext.load_model("cc.en.300.bin")
ft.get_word_vector("zoomerapproved")           # OOV word still gets a vector
tok = AutoTokenizer.from_pretrained("gpt2")
tok.tokenize("unbelievably tokenized")         # Ġ marks a word boundary
```

## Fórmulas
type: concepts
from: phases/05-nlp-foundations-to-advanced/02-bag-of-words-tfidf/docs/en.md, phases/05-nlp-foundations-to-advanced/04-glove-fasttext-subword/docs/en.md

- **TF-IDF**: $\frac{\mathrm{count}(w \text{ in } d)}{|d|} \cdot \log\frac{N}{\mathrm{df}(w)}$
- **IDF suavizado**: $\log\frac{n+1}{d+1} + 1$. Una palabra en todos los docs mantiene IDF 1.
- **Coseno**: dot product de filas normalizadas L2. 1 es idéntico, 0 es ortogonal.
- **Ajuste GloVe**: $v_i \cdot v_j + b_i + b_j \approx \log X_{ij}$
- **Peso GloVe**: $f(x) = (x / x_{max})^{\alpha}$ por debajo de `x_max`, si no 1.0.
- **Salida GloVe**: `W + W_tilde`. La suma gana a una sola tabla.
- **Vector FastText**: la suma de los vectores de los n-gramas de caracteres de la palabra.
- **Vocabulario BPE**: `k + 256` tokens tras `k` merges.

## Perillas del vectorizer
type: command-table
from: phases/05-nlp-foundations-to-advanced/02-bag-of-words-tfidf/docs/en.md

| Comando | Qué hace |
|---|---|
| `ngram_range=(1, 2)` | Añade bigramas. Normalmente ayuda a la clasificación |
| `min_df=2` | Descarta palabras en menos de 2 docs |
| `max_df=0.95` | Descarta palabras en más del 95% de los docs |
| `stop_words="english"` | Lista de stopwords integrada. No para sentiment |
| `sublinear_tf=True` | Usa `1 + log(tf)` para términos repetidos |
| `get_feature_names_out` | Lista las columnas del vocabulario |

## Valores por defecto y números
type: defaults
from: phases/05-nlp-foundations-to-advanced/03-word-embeddings-word2vec/docs/en.md, phases/05-nlp-foundations-to-advanced/04-glove-fasttext-subword/docs/en.md

| Ajuste | Valor por defecto | Nota |
|---|---|---|
| `vector_size` de gensim | 100 | Los vectores densos son típicamente 100-300 |
| `window` de gensim | 5 | El código desde cero usa 2 |
| `negative`, `k_neg` | 5 | Negativos por cada par positivo |
| `sg` | 1 | Skip-gram. Mejor para palabras raras |
| Std del init | 0.1 | `rng.normal(0, 0.1, size=(vocab_size, dim))` |
| `x_max` de GloVe | 100 | Los pares por encima o igual reciben peso 1.0 |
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
| Los docs largos dominan la similitud | Filas sin normalizar | Aplica `l2_normalize` |
| Señal de negación perdida | Eliminación de stopwords | Conserva stopwords para sentiment |
| Norma por debajo de 0.01 o por encima de 100 | Bug de entrenamiento | Marca el modelo |
| Salida de producción mala en silencio | Desajuste entre tokenizer y modelo | Usa el tokenizer con el que se envió el modelo |
| La matriz densa de 100k docs no cabe | Conversión densa demasiado pronto | Quédate sparse |

## Abreviaturas
type: glossary
from: phases/05-nlp-foundations-to-advanced/02-bag-of-words-tfidf/docs/en.md, phases/05-nlp-foundations-to-advanced/03-word-embeddings-word2vec/docs/en.md, phases/05-nlp-foundations-to-advanced/04-glove-fasttext-subword/docs/en.md

- **BoW**: Bag of Words. Conteos de palabras del vocabulario. El orden se pierde.
- **TF / DF**: frecuencia del término en un doc, y el conteo de docs con la palabra.
- **IDF**: inverse document frequency. Baja el peso de palabras que aparecen en todas partes.
- **CBOW**: Continuous Bag of Words. Predice el center desde su contexto.
- **Skip-gram**: predice el contexto desde el center. El default.
- **GloVe**: Global Vectors. Factoriza la matriz de co-ocurrencia.
- **OOV**: Out of vocabulary. Word2Vec y GloVe fallan con él.
- **BPE**: Byte-Pair Encoding. Fusiona el par adyacente más frecuente, repite.

## Preguntas
type: qa
from: phases/05-nlp-foundations-to-advanced/02-bag-of-words-tfidf/docs/en.md, phases/05-nlp-foundations-to-advanced/03-word-embeddings-word2vec/docs/en.md, phases/05-nlp-foundations-to-advanced/04-glove-fasttext-subword/docs/en.md

- **¿Cuándo TF-IDF sigue ganando?** Spam, topics, logs, poca data, latencia justa, salida explicable.
- **¿Por qué negative sampling?** El softmax sobre 100k palabras es demasiado lento. Una tarea binaria lo reemplaza.
- **¿Por qué funciona una analogía?** `(king - man)` guarda una dirección "real". Súmala a `woman`.
- **¿GloVe o FastText?** FastText para erratas, palabras nuevas y morfología rica.
- **¿Entreno un tokenizer para el fine-tuning?** No. Usa el tokenizer del modelo preentrenado.

## Consejos
type: tips
from: phases/05-nlp-foundations-to-advanced/02-bag-of-words-tfidf/docs/en.md, phases/05-nlp-foundations-to-advanced/03-word-embeddings-word2vec/docs/en.md, phases/05-nlp-foundations-to-advanced/04-glove-fasttext-subword/docs/en.md

- Con menos de 500 ejemplos etiquetados, empieza con un baseline TF-IDF.
- Por debajo de unas 50k etiquetas, prueba embeddings ponderados con TF-IDF.
- No juzgues los embeddings solo por la exactitud en analogía. Añade un test downstream.
- Descarga vectores preentrenados. Casi nunca entrenas Word2Vec tú mismo.
- Los tokenizers de GPT, BERT y T5 aprenden 30k-100k merges.