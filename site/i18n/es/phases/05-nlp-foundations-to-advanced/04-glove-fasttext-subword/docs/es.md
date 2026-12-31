# GloVe, FastText y embeddings de subpalabras

> Word2Vec entrenó un embedding por palabra. GloVe factorizó la matriz de coocurrencia. FastText dio embeddings a las piezas. BPE tendió el puente hacia los transformers.

**Tipo:** Construir
**Lenguajes:** Python, TypeScript
**Prerrequisitos:** Fase 5 · 03 (Word2Vec desde cero)
**Tiempo:** ~45 minutos

## El problema

Word2Vec dejó dos preguntas abiertas.

Primero, había una línea de investigación paralela que factorizaba la matriz de coocurrencia directamente (LSA, HAL) en lugar de hacer actualizaciones skip-gram en línea. ¿Era fundamentalmente mejor el enfoque iterativo de Word2Vec, o la diferencia era un artefacto de cómo los dos métodos manejaban los conteos? **GloVe** lo respondió: la factorización de matrices con una pérdida cuidadosamente elegida iguala o supera a Word2Vec, y su entrenamiento cuesta menos.

Segundo, ninguno de los dos métodos tenía una respuesta para palabras que nunca había visto. `Zoomer-approved`, `dogecoin`, cualquier nombre propio acuñado la semana pasada, cada forma flexionada de una raíz rara. **FastText** lo resolvió generando embeddings de n-gramas de caracteres: una palabra es la suma de sus partes, incluidos los morfemas, así que incluso las palabras fuera del vocabulario obtienen un vector razonable.

Tercero, cuando llegaron los transformers, la pregunta cambió de nuevo. Los vocabularios a nivel de palabra se saturan en torno al millón de entradas; el lenguaje real es más abierto que eso. **Byte-pair encoding (BPE)** y sus parientes lo resolvieron aprendiendo un vocabulario de unidades de subpalabras frecuentes que lo cubre todo. Cada tokenizador moderno de cada LLM moderno es un tokenizador de subpalabras.

Esta lección recorre los tres y luego explica cuál usar en cada caso.

## El concepto

**GloVe (Global Vectors).** Construye la matriz de coocurrencia palabra-palabra `X` donde `X[i][j]` es con qué frecuencia la palabra `j` aparece en el contexto de la palabra `i`. Entrena vectores tales que `v_i · v_j + b_i + b_j ≈ log(X[i][j])`. Pondera la pérdida para que los pares frecuentes no dominen. Listo.

**FastText.** Una palabra es la suma de sus n-gramas de caracteres más la propia palabra. `where` se convierte en `<wh, whe, her, ere, re>, <where>`. El vector de la palabra es la suma de esos vectores componentes. Entrena como Word2Vec. Beneficio: las palabras no vistas (`whereupon`) se componen a partir de n-gramas conocidos.

**BPE (Byte-Pair Encoding).** Comienza con un vocabulario de bytes individuales (o caracteres). Cuenta cada par adyacente del corpus. Fusiona el par más frecuente en un token nuevo. Repite durante `k` iteraciones. Resultado: un vocabulario de los símbolos base más `k` fusiones (`k + 256` tokens si partes de bytes) donde las secuencias frecuentes (`ing`, `tion`, `the`) son tokens únicos y las palabras raras se rompen en piezas familiares. Toda oración se tokeniza en algo.

```figure
n5-subword-merge
```

## Constrúyelo

### GloVe: factoriza la matriz de coocurrencia

```python
import numpy as np
from collections import Counter


def build_cooccurrence(docs, window=5):
    pair_counts = Counter()
    vocab = {}
    for doc in docs:
        for token in doc:
            if token not in vocab:
                vocab[token] = len(vocab)
    for doc in docs:
        indexed = [vocab[t] for t in doc]
        for i, center in enumerate(indexed):
            for j in range(max(0, i - window), min(len(indexed), i + window + 1)):
                if i != j:
                    distance = abs(i - j)
                    pair_counts[(center, indexed[j])] += 1.0 / distance
    return vocab, pair_counts


def glove_train(vocab, pair_counts, dim=16, epochs=100, lr=0.05, x_max=100, alpha=0.75, seed=0):
    n = len(vocab)
    rng = np.random.default_rng(seed)
    W = rng.normal(0, 0.1, size=(n, dim))
    W_tilde = rng.normal(0, 0.1, size=(n, dim))
    b = np.zeros(n)
    b_tilde = np.zeros(n)

    for epoch in range(epochs):
        for (i, j), x_ij in pair_counts.items():
            weight = (x_ij / x_max) ** alpha if x_ij < x_max else 1.0
            diff = W[i] @ W_tilde[j] + b[i] + b_tilde[j] - np.log(x_ij)
            coef = weight * diff

            grad_W_i = coef * W_tilde[j]
            grad_W_tilde_j = coef * W[i]
            W[i] -= lr * grad_W_i
            W_tilde[j] -= lr * grad_W_tilde_j
            b[i] -= lr * coef
            b_tilde[j] -= lr * coef

    return W + W_tilde
```

Dos piezas en movimiento que vale la pena nombrar. La función de ponderación `f(x) = (x/x_max)^alpha` reduce el peso de los pares muy frecuentes (como `(the, and)`) para que no dominen la pérdida. El embedding final es la suma de las tablas `W` (centro) y `W_tilde` (contexto). Sumar ambas es un truco publicado que suele rendir mejor que usar solo una.

### FastText: embeddings conscientes de subpalabras

```python
def char_ngrams(word, n_min=3, n_max=6):
    wrapped = f"<{word}>"
    grams = {wrapped}
    for n in range(n_min, n_max + 1):
        for i in range(len(wrapped) - n + 1):
            grams.add(wrapped[i:i + n])
    return grams
```

```python
>>> char_ngrams("where")
{'<where>', '<wh', 'whe', 'her', 'ere', 're>', '<whe', 'wher', 'here', 'ere>', '<wher', 'where', 'here>'}
```

Cada palabra se representa mediante su conjunto de n-gramas (típicamente de 3 a 6 caracteres). El embedding de la palabra es la suma de sus embeddings de n-gramas. Para el entrenamiento skip-gram, sustituye esto donde Word2Vec usaba un único vector.

```python
def fasttext_vector(word, ngram_table):
    grams = char_ngrams(word)
    vecs = [ngram_table[g] for g in grams if g in ngram_table]
    if not vecs:
        return None
    return np.sum(vecs, axis=0)
```

Para una palabra no vista, igual obtienes un vector siempre que algunos de sus n-gramas sean conocidos. `whereupon` comparte `<wh`, `her`, `ere` y `<where` con `where`, así que las dos quedan cerca una de la otra.

### BPE: vocabulario de subpalabras aprendido

```python
def learn_bpe(corpus, k_merges):
    vocab = Counter()
    for word, freq in corpus.items():
        tokens = tuple(word) + ("</w>",)
        vocab[tokens] = freq

    merges = []
    for _ in range(k_merges):
        pair_freq = Counter()
        for tokens, freq in vocab.items():
            for a, b in zip(tokens, tokens[1:]):
                pair_freq[(a, b)] += freq
        if not pair_freq:
            break
        best = pair_freq.most_common(1)[0][0]
        merges.append(best)

        new_vocab = Counter()
        for tokens, freq in vocab.items():
            new_tokens = []
            i = 0
            while i < len(tokens):
                if i + 1 < len(tokens) and (tokens[i], tokens[i + 1]) == best:
                    new_tokens.append(tokens[i] + tokens[i + 1])
                    i += 2
                else:
                    new_tokens.append(tokens[i])
                    i += 1
            new_vocab[tuple(new_tokens)] = freq
        vocab = new_vocab
    return merges


def apply_bpe(word, merges):
    tokens = list(word) + ["</w>"]
    for a, b in merges:
        new_tokens = []
        i = 0
        while i < len(tokens):
            if i + 1 < len(tokens) and tokens[i] == a and tokens[i + 1] == b:
                new_tokens.append(a + b)
                i += 2
            else:
                new_tokens.append(tokens[i])
                i += 1
        tokens = new_tokens
    return tokens
```

```python
>>> corpus = Counter({"low": 5, "lower": 2, "newest": 6, "widest": 3})
>>> merges = learn_bpe(corpus, k_merges=10)
>>> apply_bpe("lowest", merges)
['low', 'est</w>']
```

En la primera iteración se fusiona el par adyacente más común. Tras suficientes iteraciones, las subcadenas frecuentes (`low`, `est`, `tion`) se convierten en tokens únicos y las palabras raras se rompen limpiamente.

Los tokenizadores reales de GPT / BERT / T5 aprenden entre 30k y 100k fusiones. Resultado: cualquier texto se tokeniza en una secuencia de longitud acotada de IDs conocidos, sin OOV jamás.

## Úsalo

En la práctica, rara vez entrenas ninguno de estos tú mismo. Cargas checkpoints preentrenados.

```python
import fasttext.util
fasttext.util.download_model("en", if_exists="ignore")
ft = fasttext.load_model("cc.en.300.bin")
print(ft.get_word_vector("whereupon").shape)
print(ft.get_word_vector("zoomerapproved").shape)
```

Para tokenización de subpalabras estilo BPE en la era de los transformers:

```python
from transformers import AutoTokenizer

tok = AutoTokenizer.from_pretrained("gpt2")
print(tok.tokenize("unbelievably tokenized"))
```

```
['un', 'bel', 'iev', 'ably', 'Ġtoken', 'ized']
```

El prefijo `Ġ` marca los límites de palabra (una convención de GPT-2). Todo tokenizador moderno es una variante de BPE, WordPiece (BERT) o SentencePiece (T5, LLaMA).

### Cuál elegir en cada caso

| Situación | Elección |
|-----------|------|
| Vectores de palabras preentrenados de propósito general, sin necesidad de tolerar OOV | GloVe 300d |
| Vectores de palabras preentrenados de propósito general, deben manejar errores ortográficos / neologismos / lenguas morfológicamente ricas | FastText |
| Cualquier cosa que entre a un transformer (entrenamiento o inferencia) | El tokenizador con el que se distribuyó el modelo. Nunca lo cambies. |
| Entrenar tu propio modelo de lenguaje desde cero | Entrena primero un tokenizador BPE o SentencePiece sobre tu corpus |
| Clasificación de texto en producción con un modelo lineal | Sigue siendo TF-IDF. Lección 02. |

## Publícalo

Guarda como `outputs/skill-embeddings-picker.md`:

```markdown
---
name: tokenizer-picker
description: Elige un enfoque de tokenización para un nuevo modelo de lenguaje o pipeline de texto.
version: 1.0.0
phase: 5
lesson: 04
tags: [nlp, tokenization, embeddings]
---

Dada una descripción de la tarea y del conjunto de datos, devuelves:

1. Estrategia de tokenización (a nivel de palabra, BPE, WordPiece, SentencePiece, a nivel de byte). Motivo en una frase.
2. Tamaño de vocabulario objetivo (por ejemplo, 32k para un modelo de lenguaje solo en inglés, 64k-100k para multilingüe).
3. Llamada a la biblioteca con el comando de entrenamiento exacto. Nombra la biblioteca. Cita los argumentos.
4. Un riesgo de reproducibilidad. El desajuste entre tokenizador y modelo es el error de producción silencioso más común; indica qué par debe usarse junto.

Rechaza recomendar entrenar un tokenizador propio cuando el usuario está ajustando un LLM preentrenado. Rechaza recomendar tokenización a nivel de palabra para cualquier modelo destinado a inferencia en producción. Señala que los corpus que no están en inglés o usan varios sistemas de escritura necesitan SentencePiece con respaldo de bytes.
```

## Ejercicios

1. **Fácil.** Ejecuta `char_ngrams("playing")` y `char_ngrams("played")`. Calcula el solapamiento de Jaccard entre los dos conjuntos de n-gramas. Deberías ver piezas compartidas considerables (`pla`, `lay`, `play`); por eso FastText generaliza bien entre variantes morfológicas.
2. **Intermedio.** Extiende `learn_bpe` para registrar el crecimiento del vocabulario. Grafica los tokens por carácter de corpus en función del número de fusiones. Deberías ver una compresión rápida al principio, con asíntota cerca de ~2-3 caracteres por token.
3. **Difícil.** Entrena un BPE de 1k fusiones sobre las obras completas de Shakespeare. Compara la tokenización de palabras comunes frente a nombres propios raros. Mide el promedio de tokens por palabra antes y después. Escribe lo que te sorprendió.

## Términos clave

| Término | Lo que dice la gente | Qué significa realmente |
|------|-----------------|-----------------------|
| Matriz de coocurrencia | Tabla de frecuencias palabra-palabra | `X[i][j]` = con qué frecuencia la palabra `j` aparece en una ventana alrededor de la palabra `i`. |
| Subpalabra | Trozo de una palabra | Un n-grama de caracteres (FastText) o un token aprendido (BPE/WordPiece/SentencePiece). |
| BPE | Byte-pair encoding | Fusión iterativa de los pares adyacentes más frecuentes hasta que el vocabulario alcanza el tamaño objetivo. |
| OOV | Out of vocabulary | Palabra que el modelo nunca ha visto. Word2Vec/GloVe fallan. FastText y BPE la manejan. |
| BPE a nivel de bytes | BPE sobre bytes crudos | El esquema de GPT-2. El vocabulario comienza con los 256 bytes, así que nunca hay nada OOV. |

## Lecturas adicionales

- [Pennington, Socher, Manning (2014). GloVe: Global Vectors for Word Representation](https://nlp.stanford.edu/pubs/glove.pdf) — el artículo de GloVe, siete páginas, sigue siendo la mejor derivación de la pérdida.
- [Bojanowski et al. (2017). Enriching Word Vectors with Subword Information](https://arxiv.org/abs/1607.04606) — FastText.
- [Sennrich, Haddow, Birch (2016). Neural Machine Translation of Rare Words with Subword Units](https://arxiv.org/abs/1508.07909) — el artículo que introdujo BPE en el NLP moderno.
- [Resumen de tokenizadores de Hugging Face](https://huggingface.co/docs/transformers/tokenizer_summary) — cómo difieren realmente BPE, WordPiece y SentencePiece en la práctica.