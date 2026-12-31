# Tokenización por subpalabras — BPE, WordPiece, Unigram, SentencePiece

> Los tokenizadores de palabras se atascan ante palabras no vistas. Los tokenizadores de caracteres disparan la longitud de la secuencia. Los tokenizadores de subpalabras quedan en el punto medio. Todo LLM moderno se basa en uno.

**Tipo:** Aprender
**Lenguajes:** Python
**Prerrequisitos:** Fase 5 · 01 (Procesamiento de texto), Fase 5 · 04 (GloVe / FastText / Subpalabras)
**Tiempo:** ~60 minutos

## El problema

Tu vocabulario tiene 50.000 palabras. Un usuario escribe "untokenizable". Tu tokenizador devuelve `[UNK]`. El modelo ya no tiene ninguna señal sobre esa palabra. Peor aún: el documento del percentil 90 de tu corpus contiene 40 palabras raras, lo que significa 40 bits de información descartada por documento.

La tokenización por subpalabras resuelve esto. Las palabras frecuentes se mantienen como un solo token. Las palabras raras se descomponen en piezas con significado: `untokenizable` → `un`, `token`, `izable`. Los datos de entrenamiento cubren todo porque cualquier cadena es, en última instancia, una secuencia de bytes.

Todos los LLM de frontera de 2026 usan uno de tres algoritmos (BPE, Unigram, WordPiece), envuelto en una de tres bibliotecas (tiktoken, SentencePiece, HF Tokenizers). No puedes lanzar un modelo de lenguaje sin elegir uno.

## El concepto

![Comparación de BPE, Unigram y WordPiece carácter por carácter](../assets/subword-tokenization.svg)

**BPE (Byte-Pair Encoding).** Empieza con un vocabulario a nivel de caracteres. Cuenta todos los pares adyacentes. Fusiona el par más frecuente en un token nuevo. Repite hasta alcanzar el tamaño de vocabulario objetivo. Algoritmo dominante: GPT-2/3/4, Llama, Gemma, Qwen2, Mistral.

**BPE a nivel de bytes.** El mismo algoritmo pero sobre bytes crudos (256 tokens base) en lugar de caracteres Unicode. Garantiza cero tokens `[UNK]` — cualquier secuencia de bytes se codifica. GPT-2 usa 50.257 tokens (256 bytes + 50.000 fusiones + 1 especial).

**Unigram.** Empieza con un vocabulario enorme. Asigna a cada token una probabilidad unigrama. Poda iterativamente los tokens cuya eliminación aumenta menos la log-verosimilitud del corpus. Probabilístico en inferencia: puede muestrear tokenizaciones (útil para el aumento de datos mediante regularización de subpalabras). Usado por T5, mBART, ALBERT, XLNet, Gemma.

**WordPiece.** Fusiona los pares que maximizan la verosimilitud del corpus de entrenamiento en lugar de la frecuencia bruta. Usado por BERT, DistilBERT, ELECTRA.

**SentencePiece vs tiktoken.** SentencePiece es la biblioteca que *entrena* vocabularios (BPE o Unigram) directamente sobre texto Unicode crudo, codificando los espacios en blanco como `▁`. tiktoken es el *codificador* rápido de OpenAI para vocabularios preconstruidos; no entrena.

Regla práctica:

- **Entrenar un vocabulario nuevo:** SentencePiece (multilingüe, sin pre-tokenización) o HF Tokenizers.
- **Inferencia rápida contra vocabularios de GPT:** tiktoken (cl100k_base, o200k_base).
- **Ambos:** HF Tokenizers — una sola biblioteca, entrenamiento + servicio.

```figure
bpe-merge
```

## Constrúyelo

### Paso 1: BPE desde cero

Véase `code/main.py`. El bucle:

```python
def train_bpe(corpus, num_merges):
    vocab = {tuple(word) + ("</w>",): count for word, count in corpus.items()}
    merges = []
    for _ in range(num_merges):
        pairs = Counter()
        for symbols, freq in vocab.items():
            for a, b in zip(symbols, symbols[1:]):
                pairs[(a, b)] += freq
        if not pairs:
            break
        best = pairs.most_common(1)[0][0]
        merges.append(best)
        vocab = apply_merge(vocab, best)
    return merges
```

Tres hechos que el algoritmo codifica. `</w>` marca el final de palabra para que "low" (sufijo) y "lower" (prefijo) permanezcan distintos. La ponderación por frecuencia hace que los pares de alta frecuencia ganen al principio. La lista de fusiones está ordenada — la inferencia aplica las fusiones en el orden de entrenamiento.

### Paso 2: codificar con las fusiones aprendidas

```python
def encode_bpe(word, merges):
    symbols = list(word) + ["</w>"]
    for a, b in merges:
        i = 0
        while i < len(symbols) - 1:
            if symbols[i] == a and symbols[i + 1] == b:
                symbols = symbols[:i] + [a + b] + symbols[i + 2:]
            else:
                i += 1
    return symbols
```

Enfoque ingenuo: $O(n \cdot \lvert \text{fusiones} \rvert)$. Las implementaciones de producción (tiktoken, HF Tokenizers) usan búsqueda por rango de fusión con colas de prioridad y se ejecutan en tiempo casi lineal.

### Paso 3: SentencePiece en la práctica

```python
import sentencepiece as spm

spm.SentencePieceTrainer.train(
    input="corpus.txt",
    model_prefix="my_tokenizer",
    vocab_size=8000,
    model_type="bpe",          # o "unigram"
    character_coverage=0.9995, # menor para CJK (p. ej., 0.9995 para inglés y 0.995 para japonés)
    normalization_rule_name="nmt_nfkc",
)

sp = spm.SentencePieceProcessor(model_file="my_tokenizer.model")
print(sp.encode("untokenizable", out_type=str))
# ['▁un', 'token', 'izable']
```

Observa: no se requiere pre-tokenización, el espacio se codifica como `▁`, `character_coverage` controla con qué agresividad se conservan los caracteres raros frente a mapearlos a `<unk>`.

### Paso 4: tiktoken para vocabularios compatibles con OpenAI

```python
import tiktoken
enc = tiktoken.get_encoding("o200k_base")
print(enc.encode("untokenizable"))        # [127340, 101028]
print(len(enc.encode("Hello, world!")))   # 4
```

Solo codificación. Rápido (backend en Rust). Coincidencia exacta con la tokenización de GPT-4/5 para conteo de bytes, estimación de costos y cálculo del presupuesto de la ventana de contexto.

## Errores que siguen llegando a producción en 2026

- **Deriva del tokenizador.** Entrenar con el vocabulario A, desplegar contra el vocabulario B. Los IDs de tokens difieren; el modelo produce basura. Verifica el hash de `tokenizer.json` en CI.
- **Ambigüedad de espacios en blanco.** BPE de "hello" vs " hello" produce tokens distintos. Especifica siempre `add_special_tokens` y `add_prefix_space` explícitamente.
- **Subentrenamiento multilingüe.** Los corpus dominados por el inglés producen vocabularios que dividen las escrituras no latinas en 5-10 veces más tokens. El mismo prompt cuesta 5-10 veces más en japonés/árabe en GPT-3.5. o200k_base corrigió esto parcialmente.
- **Divisiones de emojis.** Un solo emoji puede ocupar 5 tokens. Verifica el manejo de emojis al calcular el presupuesto de contexto.

## Úsalo

El stack de 2026:

| Situación | Elección |
|-----------|------|
| Entrenar un modelo monolingüe desde cero | HF Tokenizers (BPE) |
| Entrenar un modelo multilingüe | SentencePiece (Unigram, `character_coverage=0.9995`) |
| Servir una API compatible con OpenAI | tiktoken (`o200k_base` para GPT-4+) |
| Vocabulario específico de dominio (código, matemáticas, proteínas) | Entrena un BPE personalizado sobre el corpus del dominio y fusiónalo con el vocabulario base |
| Inferencia en el borde, modelo pequeño | Unigram (los vocabularios más pequeños funcionan mejor) |

El tamaño del vocabulario es una decisión de escalado, no una constante. Heurística aproximada: 32k para <1B de parámetros, 50-100k para 1-10B, 200k+ para multilingüe/frontera.

## Pásalo a producción

Guarda como `outputs/skill-bpe-vs-wordpiece.md`:

```markdown
---
name: tokenizer-picker
description: Elige algoritmo de tokenizador, tamaño de vocabulario y biblioteca para un corpus y un destino de despliegue dados.
version: 1.0.0
phase: 5
lesson: 19
tags: [nlp, tokenization]
---

Dado un corpus (tamaño, idiomas, dominio) y un destino de despliegue (entrenamiento desde cero / ajuste fino / inferencia compatible con API), devuelves:

1. Algoritmo. BPE, Unigram o WordPiece. Motivo en una frase.
2. Biblioteca. SentencePiece, HF Tokenizers o tiktoken. Motivo.
3. Tamaño de vocabulario. Redondeado al millar más cercano. Motivo ligado al tamaño del modelo y a la cobertura de idiomas.
4. Ajustes de cobertura. `character_coverage`, `byte_fallback`, lista de tokens especiales.
5. Plan de validación. Media de tokens por palabra en un conjunto reservado, tasa de OOV, ratio de compresión, igualdad de decodificación de ida y vuelta.

Rechaza entrenar un tokenizador con `character_coverage` <0.995 en corpus con contenido de sistemas de escritura poco frecuentes. Rechaza publicar un vocabulario sin una comprobación congelada del hash de `tokenizer.json` en CI. Señala como probablemente insuficiente cualquier tokenizador monolingüe con un vocabulario por debajo de 16k.
```

## Ejercicios

1. **Fácil.** Entrena un BPE de 500 fusiones sobre el corpus diminuto de `code/main.py`. Codifica tres palabras held-out. ¿Cuántas produjeron exactamente 1 token vs >1 token?
2. **Medio.** Compara los conteos de tokens en 100 oraciones de la Wikipedia en inglés entre `cl100k_base`, `o200k_base` y un BPE de SentencePiece que entrenes con vocab=32k. Reporta la relación de compresión de cada uno.
3. **Difícil.** Entrena el mismo corpus con BPE, Unigram y WordPiece. Mide la precisión downstream al usar cada uno en un pequeño clasificador de sentimiento. ¿La elección cambia el resultado en más de 1 punto de F1?

## Términos clave

| Término | Lo que dice la gente | Qué significa en realidad |
|------|-----------------|-----------------------|
| BPE | Byte-Pair Encoding | Fusión voraz de los pares de caracteres más frecuentes hasta alcanzar el tamaño de vocabulario objetivo. |
| BPE a nivel de bytes | Nunca hay tokens desconocidos | BPE sobre los 256 bytes crudos; GPT-2 / Llama lo usan. |
| Unigram | Tokenizador probabilístico | Poda desde un gran conjunto de candidatos usando log-verosimilitud; lo usan T5, Gemma. |
| SentencePiece | El de los espacios en blanco | Biblioteca que entrena BPE/Unigram sobre texto crudo; el espacio se codifica como `▁`. |
| tiktoken | El rápido | Codificador BPE de OpenAI con backend en Rust para vocabularios preconstruidos. Sin entrenamiento. |
| Lista de fusiones | Los números mágicos | Lista ordenada de `(a, b) → ab` fusiones; la inferencia las aplica en orden. |
| Cobertura de caracteres | ¿Qué tan raro es demasiado raro? | Fracción de los caracteres del corpus de entrenamiento que el tokenizador debe cubrir; ~0.9995 típico. |

## Lecturas adicionales

- [Sennrich, Haddow, Birch (2015). Neural Machine Translation of Rare Words with Subword Units](https://arxiv.org/abs/1508.07909) — el artículo de BPE.
- [Kudo (2018). Subword Regularization with Unigram Language Model](https://arxiv.org/abs/1804.10959) — el artículo de Unigram.
- [Kudo, Richardson (2018). SentencePiece: A simple and language independent subword tokenizer](https://arxiv.org/abs/1808.06226) — la biblioteca.
- [Hugging Face — Summary of the tokenizers](https://huggingface.co/docs/transformers/tokenizer_summary) — referencia concisa.
- [OpenAI tiktoken repo](https://github.com/openai/tiktoken) — cookbook + lista de codificaciones.