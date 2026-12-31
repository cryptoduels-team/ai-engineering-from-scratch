# Generación de texto antes de los Transformers — Modelos de lenguaje de n-gramas

> Si una palabra es sorprendente, el modelo es malo. La perplejidad convierte la sorpresa en un número. El suavizado lo mantiene finito.

**Tipo:** Construir
**Lenguajes:** Python, TypeScript
**Prerrequisitos:** Fase 5 · 01 (Procesamiento de texto), Fase 2 · 14 (Naive Bayes)
**Tiempo:** ~45 minutos

## El problema

Antes de los transformers, antes de las RNN, antes de los embeddings de palabras, un modelo de lenguaje predecía la siguiente palabra contando con qué frecuencia aparecía después de las `n-1` palabras anteriores. Cuenta "the cat" → "sat" 47 veces, "the cat" → "jumped" 12 veces, "the cat" → "refrigerator" 0 veces. Normaliza para obtener una distribución de probabilidad.

Ese es un modelo de lenguaje de n-gramas. Hizo funcionar cada reconocedor de voz, cada corrector ortográfico y cada sistema de traducción automática basado en frases desde 1980 hasta 2015. Sigue ejecutándose cuando necesitas un modelado de lenguaje barato en el dispositivo.

El problema interesante es qué hacer con los n-gramas no vistos. Un modelo basado únicamente en conteos asigna probabilidad cero a todo lo que no ha visto, lo cual es catastrófico porque las oraciones son largas y casi toda oración larga contiene al menos una secuencia no vista. Cincuenta años de investigación en suavizado lo resolvieron. El suavizado Kneser-Ney es el resultado, y el aprendizaje profundo moderno heredó su tradición empírica.

## El concepto

![Modelo de n-gramas: recuento, suavizado y generación](../assets/ngram.svg)

### El juego de la predicción

Antes de que existiera toda esta maquinaria, un experimento definió qué es un modelo de lenguaje. Oculta la siguiente letra de una oración en inglés. Pide a alguien que la adivine, un intento a la vez, hasta que acierte. Anota el conteo de intentos. Repite durante unos cientos de letras.

Los conteos de intentos no son simple curiosidad. Son una recodificación sin pérdida del texto: dale la secuencia de conteos a un segundo adivinador idéntico y podrá reconstruir cada letra, porque en cada posición sabe exactamente qué intentos van primero. Un mensaje que puedes recodificar con menos símbolos acarrea menos información por símbolo, así que las estadísticas de conteo de intentos ponen un techo a la entropía del inglés.

Shannon hizo este experimento en 1951 y obtuvo un número que todavía rige el campo. Un alfabeto de 27 símbolos (26 letras más el espacio) podría transportar `log2(27) ≈ 4.75` bits por letra. Los adivinadores humanos con 100 letras de contexto quedaron entre 0.6 y 1.3 bits por letra. El inglés es, a grandes rasgos, tres cuartas partes de movimientos forzados. La estructura que un modelo debe aprender se midió antes de que existiera un modelo capaz de aprenderla.

Todos los modelos de lenguaje posteriores son jugadores mecánicos de este juego, y cada número de evaluación de esta lección es una puntuación de ese juego:

- **Pérdida de entropía cruzada** es el número promedio de bits que el modelo necesita por símbolo. Entrenar un LM es, literalmente, minimizar su puntuación en el juego de adivinación.
- **Perplejidad** es `2^bits` (o `e^nats`): el factor de ramificación que aún enfrenta el modelo tras sus intentos de adivinación. Adivinar uniformemente entre 27 símbolos da una perplejidad de 27; un jugador de 1 bit por letra tiene una perplejidad de 2.
- **La longitud del contexto es la memoria del jugador.** Un modelo de trigramas juega con dos tokens de memoria. Un transformer juega el mismo juego con 100K tokens. Las reglas nunca cambiaron; el jugador mejoró.

Un cambio de unidades a vigilar: el juego se puntúa por letra en bits (`log2`), mientras que las fórmulas de n-gramas de abajo puntúan por token de palabra en nats (logaritmo natural) — y dado que una perplejidad de `e^H` en nats equivale a `2^H` en bits, las dos vistas son la misma medición en unidades distintas.

```figure
prediction-game
```

**Probabilidad de n-grama:** `P(w_i | w_{i-n+1}, ..., w_{i-1})`. Fija `n` (típicamente 3 para trigramas, 4 para 4-gramas). Calcúlala a partir de los conteos:

```math
P(w \mid \text{contexto}) = \frac{\mathop{\mathrm{count}}(\text{contexto}, w)}{\mathop{\mathrm{count}}(\text{contexto})}
```

**El problema del conteo cero.** Cualquier n-grama no visto en entrenamiento recibe probabilidad cero. Un estudio de 2007 sobre el corpus Brown encontró que incluso un modelo de 4-gramas tenía un 30% de los 4-gramas de evaluación sin ver en el entrenamiento. No puedes evaluar sobre ningún texto real sin suavizado.

**Enfoques de suavizado, en orden de sofisticación:**

1. **Laplace (add-one).** Suma 1 a cada conteo. Simple, terrible con los eventos raros.
2. **Good-Turing.** Reasigna masa de probabilidad de los eventos de mayor frecuencia a los no vistos según la frecuencia de las frecuencias.
3. **Interpolación.** Combina estimaciones de n-gramas, (n-1)-gramas, etc., con pesos ajustables.
4. **Backoff.** Si un n-grama tiene conteo cero, recurre al (n-1)-grama. El backoff de Katz normaliza esto.
5. **Descuento absoluto.** Resta un descuento fijo `D` a todos los conteos y redistribuye a los no vistos.
6. **Kneser-Ney.** Descuento absoluto más una elección astuta para el modelo de orden inferior: usa la *probabilidad de continuación* (en cuántos contextos aparece una palabra) en lugar de la frecuencia en bruto.

La idea de Kneser-Ney es profunda. "San Francisco" es un bigrama común. El unigrama "Francisco" aparece casi siempre después de "San". El descuento absoluto ingenuo le da a "Francisco" una alta probabilidad de unigrama (porque el conteo es alto). Kneser-Ney nota que "Francisco" aparece en un solo contexto y reduce su probabilidad de continuación en consecuencia. Resultado: un bigrama novedoso que termina en "Francisco" recibe la probabilidad baja apropiada.

**Evaluación: perplejidad.** El exponente de la log-verosimilitud negativa promedio por palabra sobre un conjunto de evaluación. Menor es mejor. Una perplejidad de 100 significa que el modelo está tan confundido como estaría eligiendo uniformemente entre 100 palabras.

```math
\text{perplejidad} = \exp\left(-\frac{1}{N} \sum_i \log P(w_i \mid \text{contexto}_i)\right)
```

```figure
ngram-backoff
```

## Constrúyelo

### Paso 1: conteos de trigramas

```python
from collections import Counter, defaultdict


def train_ngram(corpus_tokens, n=3):
    ngrams = Counter()
    contexts = Counter()
    for sentence in corpus_tokens:
        padded = ["<s>"] * (n - 1) + sentence + ["</s>"]
        for i in range(len(padded) - n + 1):
            ctx = tuple(padded[i:i + n - 1])
            word = padded[i + n - 1]
            ngrams[ctx + (word,)] += 1
            contexts[ctx] += 1
    return ngrams, contexts


def raw_probability(ngrams, contexts, context, word):
    ctx = tuple(context)
    if contexts.get(ctx, 0) == 0:
        return 0.0
    return ngrams.get(ctx + (word,), 0) / contexts[ctx]
```

La entrada es una lista de oraciones tokenizadas. La salida son conteos de n-gramas y conteos de contextos. `<s>` y `</s>` son los límites de oración.

### Paso 2: suavizado de Laplace

```python
def laplace_probability(ngrams, contexts, vocab_size, context, word):
    ctx = tuple(context)
    numerator = ngrams.get(ctx + (word,), 0) + 1
    denominator = contexts.get(ctx, 0) + vocab_size
    return numerator / denominator
```

Suma 1 a cada conteo. Suaviza, pero asigna en exceso masa a los eventos no vistos, perjudicando también a los eventos raros conocidos.

### Paso 3: Kneser-Ney (bigrama, interpolado)

```python
def kneser_ney_bigram_model(corpus_tokens, discount=0.75):
    unigrams = Counter()
    bigrams = Counter()
    unigram_contexts = defaultdict(set)

    for sentence in corpus_tokens:
        padded = ["<s>"] + sentence + ["</s>"]
        for i, w in enumerate(padded):
            unigrams[w] += 1
            if i > 0:
                prev = padded[i - 1]
                bigrams[(prev, w)] += 1
                unigram_contexts[w].add(prev)

    total_unique_bigrams = sum(len(ctx_set) for ctx_set in unigram_contexts.values())
    continuation_prob = {
        w: len(ctx_set) / total_unique_bigrams for w, ctx_set in unigram_contexts.items()
    }

    context_totals = Counter()
    for (prev, w), count in bigrams.items():
        context_totals[prev] += count

    unique_follow = defaultdict(set)
    for (prev, w) in bigrams:
        unique_follow[prev].add(w)

    def prob(prev, w):
        count = bigrams.get((prev, w), 0)
        denom = context_totals.get(prev, 0)
        if denom == 0:
            return continuation_prob.get(w, 1e-9)
        first_term = max(count - discount, 0) / denom
        lambda_prev = discount * len(unique_follow[prev]) / denom
        return first_term + lambda_prev * continuation_prob.get(w, 1e-9)

    return prob
```

Tres piezas móviles. `continuation_prob` captura "¿en cuántos contextos distintos aparece esta palabra?" (la innovación de Kneser-Ney). `lambda_prev` es la masa liberada por el descuento, que se usa para ponderar el backoff. La probabilidad final es el término principal descontado más el término de continuación ponderado.

### Paso 4: generación de texto con muestreo

```python
import random


def generate(prob_fn, vocab, prefix, max_len=30, seed=0):
    rng = random.Random(seed)
    tokens = list(prefix)
    for _ in range(max_len):
        candidates = [(w, prob_fn(tokens[-1], w)) for w in vocab]
        total = sum(p for _, p in candidates)
        r = rng.random() * total
        acc = 0.0
        for w, p in candidates:
            acc += p
            if r <= acc:
                tokens.append(w)
                break
        if tokens[-1] == "</s>":
            break
    return tokens
```

Muestreo proporcional a la probabilidad. Siempre da una salida distinta por semilla. Para una salida tipo beam search, elige el argmax en cada paso (greedy) y añade un pequeño control de aleatoriedad (temperatura).

### Paso 5: perplejidad

```python
import math


def perplexity(prob_fn, sentences):
    total_log_prob = 0.0
    total_tokens = 0
    for sentence in sentences:
        padded = ["<s>"] + sentence + ["</s>"]
        for i in range(1, len(padded)):
            p = prob_fn(padded[i - 1], padded[i])
            total_log_prob += math.log(max(p, 1e-12))
            total_tokens += 1
    return math.exp(-total_log_prob / total_tokens)
```

Menor es mejor. Para el corpus Brown, un modelo KN de 4-gramas bien ajustado alcanza una perplejidad de alrededor de 140. Un LM transformer alcanza 15-30 en el mismo conjunto de prueba. La brecha es de aproximadamente 10x. Esa brecha es la razón por la que el campo siguió adelante.

## Úsalo

- **Enseñanza del NLP clásico.** La exposición más clara al suavizado, al MLE y a la perplejidad que puedes conseguir.
- **KenLM.** Biblioteca de n-gramas para producción. Se usa como rescorer en sistemas de voz y MT donde la baja latencia importa.
- **Autocompletado en el dispositivo.** Modelos de trigramas en los teclados. Todavía.
- **Líneas base.** Calcula siempre la perplejidad de un LM de n-gramas antes de declarar que tu LM neuronal es bueno. Si tu transformer no supera a KN con un margen amplio, algo está mal.

## Llévalo a producción

Guarda como `outputs/prompt-lm-baseline.md`:

```markdown
---
name: lm-baseline
description: Construye una línea base reproducible de modelo de lenguaje n-grama antes de entrenar un LM neuronal.
phase: 5
lesson: 16
---

Dado un corpus y un uso objetivo (predicción de la siguiente palabra, re-puntuación, línea base de perplejidad), devuelves:

1. Orden del n-grama. Trigrama para inglés general, 4-grama si el corpus es grande, 5-grama para re-puntuación de voz.
2. Suavizado. Kneser-Ney modificado es la opción por defecto; Laplace solo para enseñar.
3. Biblioteca. `kenlm` para producción, `nltk.lm` para enseñar, escribir el tuyo solo para aprender.
4. Evaluación. Perplejidad sobre un conjunto reservado, con tokenización consistente entre entrenamiento y prueba.

Rechaza informar de una perplejidad calculada con tokenización distinta entre los sistemas comparados: los números de perplejidad solo son comparables con una tokenización idéntica. Señala la tasa de OOV en el conjunto de prueba; KN maneja mal los OOV a menos que reserves un token especial <UNK> durante el entrenamiento.
```

## Ejercicios

1. **Fácil.** Entrena un LM de trigramas sobre un corpus de Shakespeare de 1000 oraciones. Genera 20 oraciones. Serán localmente plausibles pero globalmente incoherentes. Esta es la demo canónica.
2. **Medio.** Implementa la perplejidad de tu modelo KN sobre una partición de Shakespeare reservada para evaluación. Compárala con la de Laplace. Deberías ver que KN reduce la perplejidad un 30-50%.
3. **Difícil.** Construye un corrector ortográfico de trigramas: dada una palabra mal escrita y su contexto, genera correcciones y clasifícalas por probabilidad de contexto bajo el LM. Evalúa con el corpus ortográfico Birkbeck (público).

## Términos clave

| Término | Lo que dice la gente | Lo que realmente significa |
|------|-----------------|-----------------------|
| N-grama | Secuencia de palabras | Secuencia de `n` tokens consecutivos. |
| Suavizado | Evitar los ceros | Reasignar masa de probabilidad para que los eventos no vistos reciban probabilidad distinta de cero. |
| Perplejidad | Métrica de calidad de un LM | `exp(-average log-prob)` sobre datos de evaluación. Menor es mejor. |
| Backoff | Recurso a un contexto más corto | Si el conteo del trigrama es cero, usa el bigrama. El backoff de Katz lo formaliza. |
| Kneser-Ney | El mejor suavizado para n-gramas | Descuento absoluto + probabilidad de continuación para el modelo de orden inferior. |
| Probabilidad de continuación | Específico de KN | `P(w)` ponderada por el número de contextos en que aparece `w`, no por el conteo en bruto. |
| Entropía del texto | Información por símbolo | Bits promedio necesarios para codificar el siguiente símbolo dado el contexto. La estimación de Shannon de 1951 para el inglés impreso con hasta 100 letras de contexto: 0.6-1.3 bits/letra, medida antes de que existiera cualquier modelo. |

## Lecturas adicionales

- [Shannon (1951). Prediction and Entropy of Printed English](https://www.princeton.edu/~wbialek/rome/refs/shannon_51.pdf) — el experimento del juego de adivinación que definió el objetivo que todo modelo de lenguaje sigue optimizando.
- [Jurafsky and Martin — Speech and Language Processing, Chapter 3 (2026 draft)](https://web.stanford.edu/~jurafsky/slp3/3.pdf) — el tratamiento canónico de los LM de n-gramas y del suavizado.
- [Chen and Goodman (1998). An Empirical Study of Smoothing Techniques for Language Modeling](https://dash.harvard.edu/handle/1/25104739) — el artículo que consolidó a Kneser-Ney como el mejor suavizador de n-gramas.
- [Kneser and Ney (1995). Improved Backing-off for M-gram Language Modeling](https://ieeexplore.ieee.org/document/479394) — el artículo original de KN.
- [KenLM](https://kheafield.com/code/kenlm/) — LM de n-gramas rápido para producción, todavía en uso en 2026 para aplicaciones sensibles a la latencia.