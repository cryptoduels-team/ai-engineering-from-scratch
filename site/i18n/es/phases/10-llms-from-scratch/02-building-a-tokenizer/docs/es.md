# Construir un tokenizador desde cero

> La Lección 01 te dio un juguete. Esta lección te da un arma.

**Tipo:** Construir
**Lenguajes:** Python
**Prerrequisitos:** Fase 10, Lección 01 (Tokenizadores: BPE, WordPiece, SentencePiece)
**Tiempo:** ~90 minutos

## Objetivos de aprendizaje

- Construir un tokenizador BPE de nivel de producción que gestione Unicode, la normalización de espacios en blanco y los tokens especiales
- Implementar el fallback a nivel de bytes para que el tokenizador pueda codificar cualquier entrada (incluidos emojis, CJK y código) sin tokens desconocidos
- Añadir patrones de regex de pre-tokenización que dividan el texto en los límites de palabra antes de aplicar las fusiones de BPE
- Entrenar un tokenizador personalizado sobre un corpus y evaluar su relación de compresión frente a tiktoken en texto multilingüe

## El problema

Tu tokenizador BPE de la Lección 01 funciona con texto en inglés. Ahora pruébalo con japonés. O con emojis. O con código Python con tabulaciones y espacios mezclados.

Se rompe.

No porque BPE esté mal, sino porque la implementación está incompleta. Un tokenizador de producción maneja bytes crudos en cualquier codificación, normaliza Unicode antes de dividir, gestiona tokens especiales que nunca se fusionan, encadena la pre-tokenización con la división en subpalabras, y hace todo esto lo bastante rápido como para no convertirse en el cuello de botella de un pipeline de entrenamiento que procesa 15 billones de tokens.

El tokenizador de GPT-2 tiene 50.257 tokens. Llama 3 tiene 128.256. GPT-4 tiene alrededor de 100.000. Estos no son números de juguete. Las tablas de fusión detrás de esos vocabularios se entrenaron con cientos de gigabytes de texto, y la maquinaria circundante —normalización, pre-tokenización, inyección de tokens especiales, formateo de plantillas de chat— es lo que separa un tokenizador que maneja "hello world" de uno que maneja todo Internet.

Vas a construir esa maquinaria.

## El concepto

### El pipeline completo

Un tokenizador de producción no es un solo algoritmo. Es un pipeline de cinco etapas, cada una de las cuales resuelve un problema distinto.

```mermaid
graph LR
    A[Texto sin procesar] --> B[Normalizar]
    B --> C[Pretokenizar]
    C --> D[Fusión BPE]
    D --> E[Tokens especiales]
    E --> F[Identificadores de tokens]

    style A fill:#1a1a2e,stroke:#e94560,color:#fff
    style B fill:#1a1a2e,stroke:#e94560,color:#fff
    style C fill:#1a1a2e,stroke:#e94560,color:#fff
    style D fill:#1a1a2e,stroke:#e94560,color:#fff
    style E fill:#1a1a2e,stroke:#e94560,color:#fff
    style F fill:#1a1a2e,stroke:#e94560,color:#fff
```

Cada etapa tiene una función específica:

| Etapa | Qué hace | Por qué importa |
|-------|-------------|----------------|
| Normalizar | NFKC Unicode, minúsculas opcional, quitar acentos opcional | La ligadura "fi" (U+FB01) se convierte en "fi" (dos caracteres). Sin esto, la misma palabra recibe tokens distintos. |
| Pre-tokenizar | Divide el texto en fragmentos antes de BPE | Evita que BPE fusione a través de los límites de palabra. "the cat" nunca debería producir un token "e c". |
| Fusión BPE | Aplica las reglas de fusión aprendidas a las secuencias de bytes | La compresión central. Convierte los bytes crudos en tokens de subpalabras. |
| Tokens especiales | Inyecta [BOS], [EOS], [PAD], marcadores de la plantilla de chat | Estos tokens tienen IDs fijos. Nunca participan en las fusiones de BPE. El modelo los necesita para la estructura. |
| Mapeo de IDs | Convierte las cadenas de tokens en IDs enteros | El modelo ve enteros, no cadenas. |

### BPE a nivel de bytes

El tokenizador de la Lección 01 operaba sobre bytes UTF-8. Era la decisión correcta. Pero pasamos por alto algo importante: ¿qué ocurre cuando esos bytes no son UTF-8 válido?

El BPE a nivel de bytes resuelve esto tratando cada valor de byte posible (0-255) como un token válido. Tu vocabulario base tiene exactamente 256 entradas. Cualquier archivo —texto, binario, corrupto— puede tokenizarse sin producir un token desconocido.

GPT-2 añadió un truco: mapear cada byte a un carácter Unicode imprimible para que el vocabulario siga siendo legible para humanos. El byte 0x20 (espacio) se convierte en el carácter "G" en su mapeo. Esto es puramente cosmético. Al algoritmo no le importa.

El poder real: el BPE a nivel de bytes maneja todos los idiomas del mundo. Los caracteres chinos son 3 bytes UTF-8 cada uno. El japonés puede ocupar 3-4 bytes. Árabe, devanagari, emojis —todo son secuencias de bytes. El algoritmo BPE encuentra patrones en estas secuencias de bytes exactamente igual que encuentra patrones en los bytes ASCII del inglés.

### Pre-tokenización

Antes de que BPE toque tu texto, necesitas dividirlo en fragmentos. Esto evita que el algoritmo de fusión cree tokens que abarquen los límites de palabra.

GPT-2 usa un patrón de regex para dividir el texto:

```
'(?:[sdmt]|ll|ve|re)| ?\p{L}+| ?\p{N}+| ?[^\s\p{L}\p{N}]+|\s+(?!\S)|\s+
```

Este patrón divide por contracciones ("don't" se convierte en "don" + "'t"), palabras con espacios iniciales opcionales, números, puntuación y espacios en blanco. El espacio inicial se mantiene pegado a la palabra —así "the cat" se convierte en [" the", " cat"], y no en ["the", " ", "cat"].

Llama usa SentencePiece, que se salta por completo las regex. Trata el flujo crudo de bytes como una única secuencia larga y deja que el algoritmo BPE descubra los límites. Esto es más simple, pero le da a BPE más libertad para crear tokens que crucen palabras.

La elección importa. La regex de GPT-2 evita que el tokenizador aprenda que el "the" al final de una palabra y el "the" al principio de la siguiente deberían fusionarse. SentencePiece lo permite, lo que a veces produce una compresión más eficiente pero tokens menos interpretables.

### Tokens especiales

Todo tokenizador de producción reserva IDs de token para marcadores estructurales:

| Token | Propósito | Usado por |
|-------|---------|---------|
| `[BOS]` / `<s>` | Inicio de la secuencia | Llama 3, GPT |
| `[EOS]` / `</s>` | Fin de la secuencia | Todos los modelos |
| `[PAD]` | Relleno para la alineación de lotes | BERT, T5 |
| `[UNK]` | Token desconocido (el BPE a nivel de bytes elimina esto) | BERT, WordPiece |
| `<\|im_start\|>` | Inicio del límite de mensaje de chat | ChatGPT, Qwen |
| `<\|im_end\|>` | Fin del límite de mensaje de chat | ChatGPT, Qwen |
| `<\|user\|>` | Marcador de turno del usuario | Llama 3 |
| `<\|assistant\|>` | Marcador de turno del asistente | Llama 3 |

Los tokens especiales nunca son divididos por BPE. Se emparejan exactamente antes de que se ejecute el algoritmo de fusión, se reemplazan por su ID fijo, y el texto circundante se tokeniza con normalidad.

### Plantillas de chat

Aquí es donde la mayoría se confunde y donde la mayoría de las implementaciones fallan.

Cuando envías mensajes a un modelo de chat, la API acepta una lista de mensajes:

```
[
  {"role": "system", "content": "You are helpful."},
  {"role": "user", "content": "Hello"},
  {"role": "assistant", "content": "Hi there!"}
]
```

El modelo no ve JSON. Ve una secuencia plana de tokens. La plantilla de chat convierte los mensajes en esa secuencia plana usando tokens especiales. Cada modelo lo hace de forma distinta:

```
Llama 3:
<|begin_of_text|><|start_header_id|>system<|end_header_id|>

You are helpful.<|eot_id|><|start_header_id|>user<|end_header_id|>

Hello<|eot_id|><|start_header_id|>assistant<|end_header_id|>

Hi there!<|eot_id|>

ChatGPT:
<|im_start|>system
You are helpful.<|im_end|>
<|im_start|>user
Hello<|im_end|>
<|im_start|>assistant
Hi there!<|im_end|>
```

Si la plantilla está mal, el modelo produce basura. Fue entrenado con un formato exacto. Cualquier desviación —un salto de línea que falta, un token invertido, un espacio de más— saca la entrada de la distribución de entrenamiento.

### Velocidad

Python es demasiado lento para la tokenización en producción.

tiktoken (OpenAI) está escrito en Rust con bindings de Python. HuggingFace tokenizers también es Rust. SentencePiece es C++. Estos logran aceleraciones de 10-100x frente a Python puro.

Para dimensionar: tokenizar 15 billones de tokens para el preentrenamiento de Llama 3 a 1 millón de tokens por segundo (Python rápido) tomaría 174 días. A 100 millones de tokens por segundo (Rust), toma 1,7 días.

Estás construyendo en Python para entender el algoritmo. En producción usarías una implementación compilada y solo tocarías el wrapper de Python.

```figure
weight-tying
```

## Constrúyelo

### Paso 1: Codificación a nivel de bytes

La base. Convierte cualquier cadena en una secuencia de bytes, mapea cada byte a un carácter imprimible para mostrarlo y revierte el proceso.

```python
def bytes_to_tokens(text):
    return list(text.encode("utf-8"))

def tokens_to_text(token_bytes):
    return bytes(token_bytes).decode("utf-8", errors="replace")
```

Prueba con texto multilingüe para ver los recuentos de bytes:

```python
texts = [
    ("English", "hello"),
    ("Chinese", "你好"),
    ("Emoji", "🔥"),
    ("Mixed", "hello你好🔥"),
]

for label, text in texts:
    b = bytes_to_tokens(text)
    print(f"{label}: {len(text)} chars -> {len(b)} bytes -> {b}")
```

"hello" son 5 bytes. "你好" son 6 bytes (3 por carácter). El emoji de fuego son 4 bytes. Al tokenizador a nivel de bytes no le importa qué idioma sea. Los bytes son bytes.

### Paso 2: Pre-tokenizador con regex

Divide el texto en fragmentos usando el patrón de regex de GPT-2. Cada fragmento se tokeniza de forma independiente por BPE.

```python
import re

try:
    import regex
    GPT2_PATTERN = regex.compile(
        r"""'(?:[sdmt]|ll|ve|re)| ?\p{L}+| ?\p{N}+| ?[^\s\p{L}\p{N}]+|\s+(?!\S)|\s+"""
    )
except ImportError:
    GPT2_PATTERN = re.compile(
        r"""'(?:[sdmt]|ll|ve|re)| ?[^\W\d_]+| ?\d+| ?(?:[^\s\w]|_)+|\s+(?!\S)|\s+"""
    )

def pre_tokenize(text):
    return [match.group() for match in GPT2_PATTERN.finditer(text)]
```

El módulo `regex` soporta los escapes de propiedades Unicode (`\p{L}` para letras, `\p{N}` para números). El módulo `re` de la biblioteca estándar no lo hace, así que el fallback construye las mismas clases a partir de `\w`: `[^\W\d_]` coincide con cualquier letra Unicode y `\d` con cualquier dígito Unicode. Para tokenizadores multilingües de producción, instala `regex`.

Pruébalo:

```python
print(pre_tokenize("Hello, world! Don't stop."))
# ['Hello', ',', ' world', '!', ' Don', "'t", ' stop', '.']
```

El espacio inicial permanece pegado a la palabra que le sigue. La primera palabra no tiene espacio delante, así que su fragmento es `Hello`. Las contracciones se dividen en el apóstrofe. La puntuación se convierte en un fragmento propio. BPE nunca fusionará tokens a través de estos límites.

### Paso 3: BPE sobre secuencias de bytes

El algoritmo central de la Lección 01, pero ahora operando sobre fragmentos pre-tokenizados de forma independiente.

```python
from collections import Counter

def get_byte_pairs(chunks):
    pairs = Counter()
    for chunk in chunks:
        byte_seq = list(chunk.encode("utf-8"))
        for i in range(len(byte_seq) - 1):
            pairs[(byte_seq[i], byte_seq[i + 1])] += 1
    return pairs

def apply_merge(byte_seq, pair, new_id):
    merged = []
    i = 0
    while i < len(byte_seq):
        if i < len(byte_seq) - 1 and byte_seq[i] == pair[0] and byte_seq[i + 1] == pair[1]:
            merged.append(new_id)
            i += 2
        else:
            merged.append(byte_seq[i])
            i += 1
    return merged
```

### Paso 4: Manejo de tokens especiales

Los tokens especiales necesitan coincidencia exacta e IDs fijos. Eluden BPE por completo.

```python
class SpecialTokenHandler:
    def __init__(self):
        self.special_tokens = {}
        self.pattern = None

    def add_token(self, token_str, token_id):
        self.special_tokens[token_str] = token_id
        escaped = [re.escape(t) for t in sorted(self.special_tokens.keys(), key=len, reverse=True)]
        self.pattern = re.compile("|".join(escaped))

    def split_with_specials(self, text):
        if not self.pattern:
            return [(text, False)]
        parts = []
        last_end = 0
        for match in self.pattern.finditer(text):
            if match.start() > last_end:
                parts.append((text[last_end:match.start()], False))
            parts.append((match.group(), True))
            last_end = match.end()
        if last_end < len(text):
            parts.append((text[last_end:], False))
        return parts
```

### Paso 5: La clase completa del tokenizador

Encadena todo junto: normalizar, dividir en tokens especiales, pre-tokenizar, fusionar con BPE, mapear a IDs.

```python
import unicodedata

class ProductionTokenizer:
    def __init__(self):
        self.merges = {}
        self.vocab = {i: bytes([i]) for i in range(256)}
        self.special_handler = SpecialTokenHandler()
        self.next_id = 256

    def normalize(self, text):
        return unicodedata.normalize("NFKC", text)

    def train(self, text, num_merges):
        text = self.normalize(text)
        chunks = pre_tokenize(text)
        chunk_bytes = [list(chunk.encode("utf-8")) for chunk in chunks]

        for i in range(num_merges):
            pairs = Counter()
            for seq in chunk_bytes:
                for j in range(len(seq) - 1):
                    pairs[(seq[j], seq[j + 1])] += 1
            if not pairs:
                break
            best = max(pairs, key=pairs.get)
            new_id = self.next_id
            self.next_id += 1
            self.merges[best] = new_id
            self.vocab[new_id] = self.vocab[best[0]] + self.vocab[best[1]]
            chunk_bytes = [apply_merge(seq, best, new_id) for seq in chunk_bytes]

    def add_special_token(self, token_str):
        token_id = self.next_id
        self.next_id += 1
        self.special_handler.add_token(token_str, token_id)
        self.vocab[token_id] = token_str.encode("utf-8")
        return token_id

    def encode(self, text):
        text = self.normalize(text)
        parts = self.special_handler.split_with_specials(text)
        all_ids = []
        for part_text, is_special in parts:
            if is_special:
                all_ids.append(self.special_handler.special_tokens[part_text])
            else:
                for chunk in pre_tokenize(part_text):
                    byte_seq = list(chunk.encode("utf-8"))
                    for pair, new_id in self.merges.items():
                        byte_seq = apply_merge(byte_seq, pair, new_id)
                    all_ids.extend(byte_seq)
        return all_ids

    def decode(self, ids):
        byte_parts = []
        for token_id in ids:
            if token_id in self.vocab:
                byte_parts.append(self.vocab[token_id])
        return b"".join(byte_parts).decode("utf-8", errors="replace")

    def vocab_size(self):
        return len(self.vocab)
```

### Paso 6: Prueba multilingüe

La prueba real. Lánzale inglés, chino, emojis y código.

```python
corpus = (
    "The quick brown fox jumps over the lazy dog. "
    "The quick brown fox runs through the forest. "
    "Machine learning models process natural language. "
    "Deep learning transforms how we build software. "
    "def train(model, data): return model.fit(data) "
    "def predict(model, x): return model(x) "
)

tok = ProductionTokenizer()
tok.train(corpus, num_merges=50)

bos = tok.add_special_token("<|begin|>")
eos = tok.add_special_token("<|end|>")

test_texts = [
    "The quick brown fox.",
    "你好世界",
    "Hello 🌍 World",
    "def foo(x): return x + 1",
    f"<|begin|>Hello<|end|>",
]

for text in test_texts:
    ids = tok.encode(text)
    decoded = tok.decode(ids)
    print(f"Input:   {text}")
    print(f"Tokens:  {len(ids)} ids")
    print(f"Decoded: {decoded}")
    print()
```

Los caracteres chinos producen 3 bytes cada uno. El emoji produce 4 bytes. Ninguno de estos casos rompe el tokenizador. Ninguno produce tokens desconocidos. Ese es el poder del BPE a nivel de bytes.

## Úsalo

### Comparando tokenizadores reales

Carga los tokenizadores reales de Llama 3, GPT-4 y Mistral. Observa cómo maneja cada uno el mismo párrafo multilingüe.

```python
import tiktoken

gpt4_enc = tiktoken.get_encoding("cl100k_base")

test_paragraph = "Machine learning is powerful. 机器学习很强大。 L'apprentissage automatique est puissant. 🤖💪"

tokens = gpt4_enc.encode(test_paragraph)
pieces = [gpt4_enc.decode([t]) for t in tokens]
print(f"GPT-4 ({len(tokens)} tokens): {pieces}")
```

```python
from transformers import AutoTokenizer

llama_tok = AutoTokenizer.from_pretrained("meta-llama/Meta-Llama-3-8B")
mistral_tok = AutoTokenizer.from_pretrained("mistralai/Mistral-7B-v0.1")

for name, tok in [("Llama 3", llama_tok), ("Mistral", mistral_tok)]:
    tokens = tok.encode(test_paragraph)
    pieces = tok.convert_ids_to_tokens(tokens)
    print(f"{name} ({len(tokens)} tokens): {pieces[:20]}...")
```

Verás recuentos de tokens distintos para el mismo texto. Llama 3 con vocabulario de 128K es más agresivo al fusionar patrones comunes. GPT-4 con 100K se queda en un punto intermedio. Mistral con 32K produce más tokens pero tiene una capa de embeddings más pequeña.

La contrapartida es siempre la misma: un vocabulario más grande significa secuencias más cortas pero más parámetros.

## Publícalo

Esta lección produce un prompt para construir y depurar tokenizadores de producción. Consulta `outputs/prompt-tokenizer-builder.md`.

## Ejercicios

1. **Fácil:** Añade un método `get_token_bytes(id)` que muestre los bytes crudos de cualquier ID de token. Úsalo para inspeccionar qué representan realmente tus tokens fusionados más comunes.
2. **Intermedio:** Implementa el pre-tokenizador al estilo Llama que divide en espacios en blanco y dígitos pero mantiene los espacios iniciales. Compara su vocabulario con el enfoque de regex de GPT-2 en el mismo corpus.
3. **Difícil:** Añade un método de plantilla de chat que tome una lista de `{"role": ..., "content": ...}` mensajes y produzca la secuencia de tokens correcta para el formato de chat de Llama 3. Pruébalo contra la implementación de HuggingFace.

## Términos clave

| Término | Lo que dice la gente | Lo que realmente significa |
|------|----------------|----------------------|
| BPE a nivel de bytes | "Tokenizador que trabaja con bytes" | BPE con un vocabulario base de 256 valores de byte — maneja cualquier entrada sin tokens desconocidos |
| Pre-tokenización | "Dividir antes de BPE" | División por regex o por reglas que evita que BPE fusione a través de los límites de palabra |
| Normalización NFKC | "Limpieza Unicode" | Descomposición canónica seguida de composición por compatibilidad — la ligadura "fi" se convierte en "fi", la "A" de ancho completo se convierte en "A" |
| Plantilla de chat | "Cómo los mensajes se vuelven tokens" | El formato exacto para convertir una lista de mensajes de rol/contenido en una secuencia plana de tokens — específico de cada modelo y debe coincidir con el formato de entrenamiento |
| Tokens especiales | "Tokens de control" | IDs de token reservados que eluden BPE — [BOS], [EOS], [PAD], marcadores de chat — se emparejan exactamente antes de la fusión |
| Fertilidad | "Tokens por palabra" | Relación entre los tokens de salida y las palabras de entrada — 1,3 para inglés en GPT-4, 2-3 para coreano; más alto significa contexto desperdiciado |
| tiktoken | "Tokenizador de OpenAI" | Implementación de BPE en Rust con bindings de Python — 10-100x más rápido que Python puro |
| Tabla de fusión | "El vocabulario" | Lista ordenada de fusiones de pares de bytes aprendidas durante el entrenamiento — esto ES el conocimiento aprendido del tokenizador |

## Lecturas adicionales

- [Fuente de tiktoken de OpenAI](https://github.com/openai/tiktoken) — implementación de BPE en Rust usada por GPT-3.5/4
- [HuggingFace tokenizers](https://github.com/huggingface/tokenizers) — biblioteca de tokenizadores en Rust con soporte para BPE, WordPiece, Unigram
- [Paper de Llama 3 (Meta, 2024)](https://arxiv.org/abs/2407.21783) — detalles sobre el vocabulario de 128K y el entrenamiento del tokenizador
- [SentencePiece (Kudo & Richardson, 2018)](https://arxiv.org/abs/1808.06226) — tokenización independiente del idioma
- [Fuente del tokenizador de GPT-2](https://github.com/openai/gpt-2/blob/master/src/encoder.py) — el mapeo original de bytes a Unicode