# Word Embeddings — Word2Vec desde cero

> Una palabra es la compañía que guarda. Entrena una red poco profunda sobre esa idea y la geometría emerge por sí sola.

**Tipo:** Construir
**Lenguajes:** Python
**Prerrequisitos:** Fase 5 · 02 (BoW + TF-IDF), Fase 3 · 03 (Retropropagación desde cero)
**Tiempo:** ~75 minutos

## El problema

TF-IDF sabe que `dog` y `puppy` son palabras distintas. No sabe que significan casi lo mismo. Un clasificador entrenado con `dog` no puede generalizar a una reseña sobre `puppy`. Puedes maquillar esto listando sinónimos, pero falla con términos poco frecuentes, con la jerga de cada dominio y con todos los idiomas que no previste.

Quieres una representación donde `dog` y `puppy` terminen cerca en el espacio. Donde `king - man + woman` quede cerca de `queen`. Donde un modelo entrenado con `dog` transfiera gratis algo de señal a `puppy`.

Word2Vec nos dio ese espacio. Una red neuronal de dos capas, entrenamientos sobre billones de tokens, publicado en 2013. La arquitectura es casi vergonzosamente simple. Los resultados reconfiguraron la NLP durante una década.

## El concepto

**Hipótesis distribucional** (Firth, 1957): "Conocerás una palabra por la compañía que guarda." Si dos palabras aparecen en contextos similares, probablemente significan cosas similares.

Word2Vec viene en dos variantes, y ambas explotan esa idea.

- **Skip-gram.** Dada una palabra central, predecir las palabras de alrededor. `cat -> (the, sat, on)` con una ventana de tamaño 2.
- **CBOW (continuous bag of words).** Dadas las palabras de alrededor, predecir la central. `(the, sat, on) -> cat`.

Skip-gram es más lento de entrenar pero maneja mejor las palabras poco frecuentes. Se convirtió en la opción por defecto.

La red tiene una capa oculta sin no linealidad. La entrada es un vector one-hot sobre el vocabulario. La salida es un softmax sobre el vocabulario. Tras entrenar, descartas la capa de salida. Los pesos de la capa oculta son los embeddings.

```
one-hot(center) ── W ──▶ hidden (d-dim) ── W' ──▶ softmax(vocab)
                          ^
                          this is the embedding
```

El truco: un softmax sobre 100k palabras es prohibitivamente caro. Word2Vec usa el **muestreo negativo** (*negative sampling*) para convertirlo en una tarea de clasificación binaria. Predecir "si esta palabra de contexto apareció cerca de esta palabra central, sí o no". Muestrea unas pocas palabras negativas (que no coocurren) por par de entrenamiento en lugar de calcular el softmax sobre todo el vocabulario.

```figure
word-vector-arithmetic
```

## Constrúyelo

### Paso 1: pares de entrenamiento a partir de un corpus

```python
def skipgram_pairs(docs, window=2):
    pairs = []
    for doc in docs:
        for i, center in enumerate(doc):
            for j in range(max(0, i - window), min(len(doc), i + window + 1)):
                if i == j:
                    continue
                pairs.append((center, doc[j]))
    return pairs
```

```python
>>> skipgram_pairs([["the", "cat", "sat", "on", "mat"]], window=2)
[('the', 'cat'), ('the', 'sat'),
 ('cat', 'the'), ('cat', 'sat'), ('cat', 'on'),
 ('sat', 'the'), ('sat', 'cat'), ('sat', 'on'), ('sat', 'mat'),
 ...]
```

Cada par (central, contexto) dentro de una ventana es un ejemplo de entrenamiento positivo.

### Paso 2: tablas de embeddings

Dos matrices. `W` es la tabla de embeddings de la palabra central (la que conservas). `W'` es la tabla de las palabras de contexto (a menudo se descarta, a veces se promedia con `W`).

```python
import numpy as np


def init_embeddings(vocab_size, dim, seed=0):
    rng = np.random.default_rng(seed)
    W = rng.normal(0, 0.1, size=(vocab_size, dim))
    W_prime = rng.normal(0, 0.1, size=(vocab_size, dim))
    return W, W_prime
```

Inicialización aleatoria pequeña. Un vocabulario de 10k con dim 100 es realista; para enseñar, 50 vocab x 16 dim basta para ver la geometría.

### Paso 3: objetivo de muestreo negativo

Para cada par positivo `(center, context)`, muestrea `k` palabras aleatorias del vocabulario como negativos. Entrena el modelo para que el producto punto `W[center] · W'[context]` sea alto en los positivos y bajo en los negativos.

```python
def sigmoid(x):
    return 1.0 / (1.0 + np.exp(-np.clip(x, -20, 20)))


def train_pair(W, W_prime, center_idx, context_idx, negative_indices, lr):
    v_c = W[center_idx]
    u_pos = W_prime[context_idx]
    u_negs = W_prime[negative_indices]

    pos_score = sigmoid(v_c @ u_pos)
    neg_scores = sigmoid(u_negs @ v_c)

    grad_center = (pos_score - 1) * u_pos
    for i, u in enumerate(u_negs):
        grad_center += neg_scores[i] * u

    W[context_idx] = W[context_idx]
    W_prime[context_idx] -= lr * (pos_score - 1) * v_c
    for i, neg_idx in enumerate(negative_indices):
        W_prime[neg_idx] -= lr * neg_scores[i] * v_c
    W[center_idx] -= lr * grad_center
```

La fórmula mágica: pérdida logística sobre el par positivo (queremos sigmoid cerca de 1) más pérdida logística sobre los pares negativos (queremos sigmoid cerca de 0). Los gradientes fluyen hacia ambas tablas. La derivación completa está en el artículo original; recórrela una vez con lápiz y papel si quieres que se te quede.

### Paso 4: entrenar sobre un corpus de juguete

```python
def train(docs, dim=16, window=2, k_neg=5, epochs=100, lr=0.05, seed=0):
    vocab = build_vocab(docs)
    vocab_size = len(vocab)
    rng = np.random.default_rng(seed)
    W, W_prime = init_embeddings(vocab_size, dim, seed=seed)
    pairs = skipgram_pairs(docs, window=window)

    for epoch in range(epochs):
        rng.shuffle(pairs)
        for center, context in pairs:
            c_idx = vocab[center]
            ctx_idx = vocab[context]
            negs = rng.integers(0, vocab_size, size=k_neg)
            negs = [n for n in negs if n != ctx_idx and n != c_idx]
            train_pair(W, W_prime, c_idx, ctx_idx, negs, lr)
    return vocab, W
```

Tras suficientes épocas sobre un corpus grande, las palabras que comparten contextos tienen embeddings centrales similares. En un corpus de juguete ves el efecto tenue. Sobre miles de millones de tokens, lo ves de forma dramática.

### Paso 5: el truco de las analogías

```python
def nearest(vocab, W, target_vec, topk=5, exclude=None):
    exclude = exclude or set()
    inv_vocab = {i: w for w, i in vocab.items()}
    norms = np.linalg.norm(W, axis=1, keepdims=True) + 1e-9
    W_norm = W / norms
    target = target_vec / (np.linalg.norm(target_vec) + 1e-9)
    sims = W_norm @ target
    order = np.argsort(-sims)
    out = []
    for i in order:
        if i in exclude:
            continue
        out.append((inv_vocab[i], float(sims[i])))
        if len(out) == topk:
            break
    return out


def analogy(vocab, W, a, b, c, topk=5):
    v = W[vocab[b]] - W[vocab[a]] + W[vocab[c]]
    return nearest(vocab, W, v, topk=topk, exclude={vocab[a], vocab[b], vocab[c]})
```

Sobre los vectores preentrenados de 300d de Google News:

```python
>>> analogy(vocab, W, "man", "king", "woman")
[('queen', 0.71), ('monarch', 0.62), ('princess', 0.59), ...]
```

`king - man + woman = queen`. No porque el modelo sepa qué es la realeza. Sino porque el vector `(king - man)` captura algo como "royal", es decir, "real", y al sumarlo a `woman` se llega cerca de la región real-femenina.

## Úsalo

Escribir Word2Vec desde cero es un ejercicio didáctico. La NLP de producción usa `gensim`.

```python
from gensim.models import Word2Vec

sentences = [
    ["the", "cat", "sat", "on", "the", "mat"],
    ["the", "dog", "ran", "across", "the", "room"],
]

model = Word2Vec(
    sentences,
    vector_size=100,
    window=5,
    min_count=1,
    sg=1,
    negative=5,
    workers=4,
    epochs=30,
)

print(model.wv["cat"])
print(model.wv.most_similar("cat", topn=3))
```

Para trabajo real, casi nunca entrenas Word2Vec tú mismo. Descargas vectores preentrenados.

- **GloVe** — el enfoque de Stanford: factorización de la matriz de coocurrencia. Checkpoints de 50d, 100d, 200d, 300d. Buena cobertura general. La lección 04 está dedicada específicamente a GloVe.
- **fastText** — la extensión de Word2Vec de Facebook que genera embeddings de n-gramas de caracteres. Maneja palabras fuera del vocabulario componiendo subpalabras. Lección 04.
- **Word2Vec preentrenado en Google News** — 300d, vocabulario de 3M palabras, publicado en 2013. Sigue descargándose a diario.

### Cuándo Word2Vec sigue ganando en 2026

- Recuperación ligera y específica de dominio. Entrena sobre resúmenes médicos durante una hora en una laptop y obtén vectores especializados que ningún modelo general captura.
- Ingeniería de features al estilo de las analogías. `gender_vector = mean(man - woman pairs)`. Déjalo de otras palabras para obtener un eje neutro respecto al género. Aún se usa en investigación sobre equidad (fairness).
- Interpretabilidad. 100d es tan pequeño que puedes graficarlo con PCA o t-SNE y ver cómo, de hecho, se forman los clusters.
- Cualquier escenario donde la inferencia deba correr en el dispositivo sin GPU. El lookup de Word2Vec es leer una única fila.

### Dónde falla Word2Vec

El muro de la polisemia. `bank` tiene un solo vector. `river bank` y `financial bank` lo comparten. `table` (tabla de cálculo vs. mueble) lo comparte. Un clasificador aguas abajo no puede distinguir los sentidos a partir del vector.

Los embeddings contextuales (ELMo, BERT y cada transformer posterior) resolvieron esto produciendo un vector distinto para cada aparición de la palabra según el contexto circundante. Ese es el salto de Word2Vec a BERT: de estático a contextual. La fase 7 cubre la parte del transformer.

El otro fallo es el problema de las palabras fuera del vocabulario. Word2Vec nunca ha visto `Zoomer-approved` si no estaba en los datos de entrenamiento. No hay fallback. fastText lo soluciona con composición de subpalabras (lección 04).

## Ponlo en producción

Guarda como `outputs/skill-embedding-probe.md`:

```markdown
---
name: embedding-probe
description: Inspecciona un modelo word2vec. Ejecuta analogías, busca vecinos y diagnostica la calidad.
version: 1.0.0
phase: 5
lesson: 03
tags: [nlp, embeddings, debugging]
---

Sondeas embeddings de palabras entrenados para verificar que funcionan. Dado un objeto `gensim.models.KeyedVectors` y un vocabulario, ejecutas:

1. Tres pruebas de analogía canónicas. `king : man :: queen : woman`. `paris : france :: tokyo : japan`. `walking : walked :: swimming : ?`. Informa del resultado top-1 y de su coseno.
2. Cinco pruebas de vecinos más cercanos con palabras de dominio que aporte el usuario. Imprime los 5 vecinos principales con sus cosenos.
3. Una comprobación de simetría. `similarity(a, b) == similarity(b, a)` hasta la precisión de punto flotante.
4. Una comprobación de degeneración. Si algún embedding tiene una norma por debajo de 0.01 o por encima de 100, el modelo tiene un error de entrenamiento. Señálalo.

Rechaza declarar bueno un modelo solo por su precisión en analogías. Los benchmarks de analogía se pueden jugar y no se transfieren a las tareas posteriores. Recomienda evaluar juntos los aspectos intrínseco y extrínseco.
```

## Ejercicios

1. **Fácil.** Ejecuta el bucle de entrenamiento sobre un corpus minúsculo (20 frases sobre gatos y perros). Tras 200 épocas, verifica que `nearest(vocab, W, W[vocab["cat"]])` devuelva `dog` entre sus 3 primeros resultados. Si no, aumenta las épocas o el vocabulario.
2. **Intermedio.** Añade submuestreo de palabras frecuentes. Las palabras con frecuencia superior a `10^-5` se eliminan de los pares de entrenamiento con probabilidad proporcional a su frecuencia. Mide el efecto sobre la similitud de palabras poco frecuentes.
3. **Difícil.** Entrena un modelo sobre el corpus 20 Newsgroups. Calcula dos ejes de sesgo: `he - she` y `doctor - nurse`. Proyecta las palabras de ocupaciones sobre ambos ejes. Indica qué ocupaciones tienen la mayor brecha de sesgo. Este es el tipo de prueba que usan los investigadores de equidad.

## Términos clave

| Término | Lo que dice la gente | Qué significa en realidad |
|------|-----------------|-----------------------|
| Word embedding | Una palabra como vector | Una representación densa y de baja dimensión (típicamente 100-300) aprendida a partir del contexto. |
| Skip-gram | El truco de Word2Vec | Predecir las palabras de contexto a partir de la palabra central. Más lento que CBOW, mejor para palabras poco frecuentes. |
| Negative sampling | Atajo de entrenamiento | Reemplazar el softmax sobre el vocabulario completo por una clasificación binaria contra `k` palabras aleatorias. |
| Static embedding | Un vector por palabra | El mismo vector sin importar el contexto. Falla ante la polisemia. |
| Contextual embedding | Vector sensible al contexto | Un vector distinto para cada aparición según las palabras circundantes. Lo que producen los transformers. |
| OOV | Fuera del vocabulario (out of vocabulary) | Palabra no vista durante el entrenamiento. Word2Vec no puede producir un vector para estas. |

## Lecturas adicionales

- [Mikolov et al. (2013). Distributed Representations of Words and Phrases and their Compositionality](https://arxiv.org/abs/1310.4546) — el artículo del muestreo negativo. Corto y legible.
- [Rong, X. (2014). word2vec Parameter Learning Explained](https://arxiv.org/abs/1411.2738) — la derivación más clara de los gradientes, si las matemáticas del artículo original resultan densas.
- [gensim Word2Vec tutorial](https://radimrehurek.com/gensim/models/word2vec.html) — los ajustes de entrenamiento de producción que realmente funcionan.