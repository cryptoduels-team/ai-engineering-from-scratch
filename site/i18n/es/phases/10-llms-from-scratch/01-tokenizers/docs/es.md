# Tokenizadores: BPE, WordPiece, SentencePiece

> Tu LLM no lee inglés. Lee enteros. El tokenizador decide si esos enteros transportan significado o lo desperdician.

**Tipo:** Construir
**Lenguajes:** Python
**Prerrequisitos:** Fase 05 (Fundamentos de NLP)
**Tiempo:** ~90 minutos

## Objetivos de aprendizaje

- Implementar los algoritmos de tokenización BPE, WordPiece y Unigram desde cero y comparar sus estrategias de fusión
- Explicar cómo el tamaño del vocabulario afecta la eficiencia del modelo: si es muy pequeño genera secuencias largas, si es muy grande desperdicia parámetros de embedding
- Analizar los artefactos de tokenización en distintos idiomas y en código, identificando dónde fallan los tokenizadores específicos
- Usar las bibliotecas tiktoken y sentencepiece para tokenizar texto e inspeccionar los IDs de token resultantes

## El problema

Tu LLM no lee inglés. No lee ningún idioma. Lee números.

La brecha entre "Hello, world!" y [15496, 11, 995, 0] es el tokenizador. Cada palabra, cada espacio, cada signo de puntuación debe convertirse en un entero antes de que un modelo pueda procesarlo. Esta conversión no es neutra. Incorpora supuestos en el modelo que no se pueden deshacer después.

Si te equivocas aquí, tu modelo desperdicia capacidad codificando palabras comunes con múltiples tokens. "unfortunately" se convierte en cuatro tokens en lugar de uno. Tu ventana de contexto de 128K acaba de encogerse un 75% para textos con muchas palabras de varias sílabas. Si lo haces bien, la misma ventana de contexto contiene el doble de significado. La diferencia entre "este modelo maneja bien el código" y "este modelo se atasca con Python" suele reducirse a cómo se entrenó el tokenizador.

Cada llamada a la API que haces a GPT-4 o Claude se cobra por token. Cada token que tu modelo genera cuesta cómputo. Cuantos menos tokens se necesiten para representar una salida, más rápida será la inferencia de extremo a extremo. La tokenización no es preprocesamiento. Es arquitectura.

## El concepto

### Tres enfoques que fracasaron (y uno que ganó)

Hay tres formas obvias de convertir texto en números. Dos de ellas no funcionan a escala.

**Tokenización a nivel de palabra** divide por espacios y puntuación. "The cat sat" se convierte en ["The", "cat", "sat"]. Simple. Pero ¿qué pasa con "tokenization"? ¿O "GPT-4o"? ¿O una palabra compuesta alemana como "Geschwindigkeitsbegrenzung"? La tokenización a nivel de palabra requiere un vocabulario masivo para cubrir cada palabra de cada idioma. Si falta una palabra, obtienes el temido token `[UNK]` -- la forma en que el modelo dice "no tengo ni idea de qué es esto". Solo el inglés tiene más de un millón de formas de palabra. Añade código, URLs, notación científica y 100 idiomas más, y necesitas un vocabulario infinito.

**Tokenización a nivel de caracteres** va en la dirección opuesta. "hello" se convierte en ["h", "e", "l", "l", "o"]. El vocabulario es diminuto (unos cientos de caracteres). Nunca hay tokens desconocidos. Pero las secuencias se vuelven extremadamente largas. Una oración que serían 10 tokens a nivel de palabra se convierte en 50 tokens a nivel de caracteres. El modelo debe aprender que "t", "h", "e" juntas significan "the" -- quemando capacidad de atención en algo que un ser humano aprende a los tres años.

**Tokenización por subpalabras** encuentra el punto óptimo. Las palabras comunes permanecen enteras: "the" es un token. Las palabras raras se descomponen en piezas con significado: "unhappiness" se convierte en ["un", "happi", "ness"]. El vocabulario se mantiene manejable (de 30K a 128K tokens). Las secuencias se mantienen cortas. Los tokens desconocidos desaparecen esencialmente porque cualquier palabra puede construirse con piezas de subpalabras.

Cada LLM moderno usa tokenización por subpalabras. GPT-2, GPT-4, BERT, Llama 3, Claude -- todos. La pregunta es qué algoritmo.

```mermaid
graph TD
    A["Texto: 'unhappiness'"] --> B{"Estrategia de tokenización"}
    B -->|Nivel de palabra| C["['unhappiness']\n1 token si está en el vocabulario\n[UNK] si no"]
    B -->|Nivel de carácter| D["['u','n','h','a','p','p','i','n','e','s','s']\n11 tokens"]
    B -->|Subpalabra BPE| E["['un','happi','ness']\n3 tokens"]

    style C fill:#ff6b6b,color:#fff
    style D fill:#ffa500,color:#fff
    style E fill:#51cf66,color:#fff
```

### BPE: Byte Pair Encoding

BPE es un algoritmo de compresión voraz reutilizado para tokenización. La idea es lo bastante simple para caber en una ficha.

Empieza con caracteres individuales. Cuenta cada par adyacente en el corpus de entrenamiento. Fusiona el par más frecuente en un nuevo token. Repite hasta alcanzar el tamaño de vocabulario objetivo.

```figure
tokenizer-bpe
```

Aquí está BPE ejecutándose sobre un corpus diminuto con las palabras "lower", "lowest" y "newest":

```
Corpus (con frecuencias de palabra):
  "lower"  x5
  "lowest" x2
  "newest" x6

Paso 0 -- Empieza con caracteres:
  l o w e r       (x5)
  l o w e s t     (x2)
  n e w e s t     (x6)

Paso 1 -- Cuenta los pares adyacentes:
  (e,s): 8    (s,t): 8    (l,o): 7    (o,w): 7
  (w,e): 13   (e,r): 5    (n,e): 6    ...

Paso 2 -- Fusiona el par más frecuente (w,e) -> "we":
  l o we r        (x5)
  l o we s t      (x2)
  n e we s t      (x6)

Paso 3 -- Recuenta y fusiona (e,s) -> "es":
  l o we r        (x5)
  l o we s t      (x2)    <- 'es' solo se forma con 'e'+'s', no 'we'+'s'
  n e we s t      (x6)    <- ojo: la 'e' antes de 'we' y la 's' después de 'we'

En realidad, siguiendo esto con precisión:
  Tras la fusión "we", los pares restantes son:
  (l,o): 7   (o,we): 7   (we,r): 5   (we,s): 8
  (s,t): 8   (n,e): 6    (e,we): 6

Paso 3 -- Fusiona (we,s) -> "wes" o (s,t) -> "st" (empate a 8, elige el primero):
  Fusiona (we,s) -> "wes":
  l o we r        (x5)
  l o wes t       (x2)
  n e wes t       (x6)

Paso 4 -- Fusiona (wes,t) -> "west":
  l o we r        (x5)
  l o west        (x2)
  n e west        (x6)

...continúa hasta alcanzar el tamaño de vocabulario objetivo.
```

La tabla de fusiones es el tokenizador. Para codificar texto nuevo, aplica las fusiones en el orden en que se aprendieron. El corpus de entrenamiento determina qué fusiones existen, y esa elección moldea de forma permanente lo que el modelo ve.

```mermaid
graph LR
    subgraph Training["Bucle de entrenamiento BPE"]
        direction TB
        T1["Inicio: vocabulario de caracteres"] --> T2["Cuenta todos los pares adyacentes"]
        T2 --> T3["Fusiona el par más frecuente"]
        T3 --> T4["Añade el token fusionado al vocabulario"]
        T4 --> T5{"¿Alcanzó el objetivo de\ntamaño de vocabulario?"}
        T5 -->|No| T2
        T5 -->|Sí| T6["Listo: guarda la tabla de fusiones"]
    end
```

### BPE a nivel de bytes (GPT-2, GPT-3, GPT-4)

El BPE estándar opera sobre caracteres Unicode. El BPE a nivel de bytes opera sobre bytes crudos (0-255). Esto te da un vocabulario base de exactamente 256, maneja cualquier idioma o codificación, y nunca produce un token desconocido.

GPT-2 introdujo este enfoque. El vocabulario base cubre cada byte posible. Las fusiones de BPE se construyen sobre eso. La biblioteca tiktoken de OpenAI implementa BPE a nivel de bytes con estos tamaños de vocabulario:

- GPT-2: 50,257 tokens
- GPT-3.5/GPT-4: ~100,256 tokens (codificación cl100k_base)
- GPT-4o: 200,019 tokens (codificación o200k_base)

### WordPiece (BERT)

WordPiece se parece a BPE pero elige las fusiones de otra manera. En lugar de la frecuencia bruta, maximiza la verosimilitud de los datos de entrenamiento:

```
BPE merge criterion:      count(A, B)
WordPiece merge criterion: count(AB) / (count(A) * count(B))
```

BPE pregunta: "¿Qué par aparece más a menudo?" WordPiece pregunta: "¿Qué par aparece junto más a menudo de lo que esperarías por azar?" Esta sutil diferencia produce vocabularios distintos. WordPiece favorece las fusiones donde la co-ocurrencia es sorprendente, no solo frecuente.

WordPiece también usa un prefijo "##" para las subpalabras de continuación:

```
"unhappiness" -> ["un", "##happi", "##ness"]
"embedding"   -> ["em", "##bed", "##ding"]
```

El prefijo "##" te indica que esta pieza continúa un token anterior. BERT usa WordPiece con un vocabulario de 30,522 tokens. Cada variante de BERT -- DistilBERT, el tokenizador de RoBERTa es en realidad BPE, pero el propio BERT es WordPiece.

### SentencePiece (Llama, T5)

SentencePiece trata la entrada como un flujo crudo de caracteres Unicode, incluidos los espacios en blanco. Sin paso de pre-tokenización. Sin reglas específicas del idioma sobre los límites de palabra. Esto lo hace genuinamente independiente del idioma -- funciona con chino, japonés, tailandés y otros idiomas donde los espacios no separan palabras.

SentencePiece admite dos algoritmos:
- **Modo BPE**: la misma lógica de fusión que el BPE estándar, aplicada a secuencias crudas de caracteres
- **Modo Unigram**: empieza con un vocabulario grande y elimina iterativamente los tokens que menos afectan la verosimilitud general. Lo inverso de BPE -- podar en lugar de fusionar.

Llama 2 usa SentencePiece BPE con un vocabulario de 32,000 tokens. T5 usa SentencePiece Unigram con 32,000 tokens. Nota: Llama 3 cambió a un tokenizador de BPE a nivel de bytes basado en tiktoken con 128,256 tokens.

### Contrapartidas del tamaño del vocabulario

Esta es una decisión de ingeniería real con consecuencias medibles.

```mermaid
graph LR
    subgraph Small["Vocabulario pequeño (32K) · p. ej., BERT, T5"]
        S1["Más tokens por texto"]
        S2["Secuencias más largas"]
        S3["Matriz de embeddings más pequeña"]
        S4["Mejor manejo de palabras raras"]
    end
    subgraph Large["Vocabulario grande (128K+) · p. ej., Llama 3, GPT-4o"]
        L1["Menos tokens por texto"]
        L2["Secuencias más cortas"]
        L3["Matriz de embeddings más grande"]
        L4["Inferencia más rápida"]
    end
```

Números concretos. Para un vocabulario de 128K con embeddings de 4,096 dimensiones, solo la matriz de embeddings son 128,000 x 4,096 = 524 millones de parámetros. Para un vocabulario de 32K, son 131 millones de parámetros. Es una diferencia de 400M de parámetros solo por la elección del tokenizador.

Pero los vocabularios más grandes comprimen el texto de forma más agresiva. El mismo párrafo en inglés que toma 100 tokens con un vocabulario de 32K podría tomar 70 tokens con un vocabulario de 128K. Eso significa un 30% menos de pases hacia adelante durante la generación. Para un modelo que atiende millones de peticiones, es una reducción directa del costo de cómputo.

La tendencia es clara: los tamaños de vocabulario crecen. GPT-2 usaba 50,257. GPT-4 usa ~100K. Llama 3 usa 128K. GPT-4o usa 200K.

| Modelo | Tamaño de vocabulario | Tipo de tokenizador | Tokens promedio por palabra en inglés |
|-------|----------------------|--------------------|--------------------------------------|
| BERT | 30,522 | WordPiece | ~1.4 |
| GPT-2 | 50,257 | BPE a nivel de bytes | ~1.3 |
| Llama 2 | 32,000 | SentencePiece BPE | ~1.4 |
| GPT-4 | ~100,256 | BPE a nivel de bytes | ~1.2 |
| Llama 3 | 128,256 | BPE a nivel de bytes (tiktoken) | ~1.1 |
| GPT-4o | 200,019 | BPE a nivel de bytes | ~1.0 |

### El impuesto multilingüe

Los tokenizadores entrenados principalmente en inglés son brutales con otros idiomas. El texto coreano en el tokenizador de GPT-2 promedia 2-3 tokens por palabra. El chino puede ser peor. Esto significa que un usuario coreano tiene, en efecto, una ventana de contexto de la mitad del tamaño que la de un usuario de inglés -- pagando el mismo precio por menos densidad de información.

Por eso Llama 3 cuadruplicó su vocabulario de 32K a 128K. Más tokens dedicados a escrituras no inglesas significa una compresión más justa entre idiomas.

```figure
tokenizer-tradeoff
```

## Constrúyelo

### Paso 1: Tokenizador a nivel de caracteres

Empieza por la base. Un tokenizador a nivel de caracteres mapea cada carácter a su punto de código Unicode. Sin entrenamiento. Sin tokens desconocidos. Solo un mapeo directo.

```python
class CharTokenizer:
    def encode(self, text):
        return [ord(c) for c in text]

    def decode(self, tokens):
        return "".join(chr(t) for t in tokens)
```

"hello" se convierte en [104, 101, 108, 108, 111]. Cada carácter es su propio token. Esta es la línea base sobre la que mejoramos.

### Paso 2: Tokenizador BPE desde cero

La implementación real. Entrenamos sobre bytes crudos (como GPT-2), contamos pares, fusionamos el más frecuente y registramos cada fusión en orden. La tabla de fusiones es el tokenizador.

```python
from collections import Counter

class BPETokenizer:
    def __init__(self):
        self.merges = {}
        self.vocab = {}

    def _get_pairs(self, tokens):
        pairs = Counter()
        for i in range(len(tokens) - 1):
            pairs[(tokens[i], tokens[i + 1])] += 1
        return pairs

    def _merge_pair(self, tokens, pair, new_token):
        merged = []
        i = 0
        while i < len(tokens):
            if i < len(tokens) - 1 and tokens[i] == pair[0] and tokens[i + 1] == pair[1]:
                merged.append(new_token)
                i += 2
            else:
                merged.append(tokens[i])
                i += 1
        return merged

    def train(self, text, num_merges):
        tokens = list(text.encode("utf-8"))
        self.vocab = {i: bytes([i]) for i in range(256)}

        for i in range(num_merges):
            pairs = self._get_pairs(tokens)
            if not pairs:
                break
            best_pair = max(pairs, key=pairs.get)
            new_token = 256 + i
            tokens = self._merge_pair(tokens, best_pair, new_token)
            self.merges[best_pair] = new_token
            self.vocab[new_token] = self.vocab[best_pair[0]] + self.vocab[best_pair[1]]

        return self

    def encode(self, text):
        tokens = list(text.encode("utf-8"))
        for pair, new_token in self.merges.items():
            tokens = self._merge_pair(tokens, pair, new_token)
        return tokens

    def decode(self, tokens):
        byte_sequence = b"".join(self.vocab[t] for t in tokens)
        return byte_sequence.decode("utf-8", errors="replace")
```

El bucle de entrenamiento es el núcleo de BPE: contar pares, fusionar el par ganador, repetir. Cada fusión reduce el recuento total de tokens. Tras `num_merges` rondas, el vocabulario crece de 256 (bytes base) a 256 + num_merges.

La codificación aplica las fusiones en el orden exacto en que se aprendieron. Esto importa. Si la fusión 1 creó "th" y la fusión 5 creó "the", la codificación debe aplicar primero la fusión 1 para que "the" pueda formarse a partir de "th" + "e" en la fusión 5.

La decodificación es la inversa: busca cada ID de token en el vocabulario, concatena los bytes y decodifica a UTF-8.

### Paso 3: Ida y vuelta de codificación y decodificación

```python
corpus = (
    "The cat sat on the mat. The cat ate the rat. "
    "The dog sat on the log. The dog ate the frog. "
    "Natural language processing is the study of how computers "
    "understand and generate human language. "
    "Tokenization is the first step in any NLP pipeline."
)

tokenizer = BPETokenizer()
tokenizer.train(corpus, num_merges=40)

test_sentences = [
    "The cat sat on the mat.",
    "Natural language processing",
    "tokenization pipeline",
    "unhappiness",
]

for sentence in test_sentences:
    encoded = tokenizer.encode(sentence)
    decoded = tokenizer.decode(encoded)
    raw_bytes = len(sentence.encode("utf-8"))
    ratio = len(encoded) / raw_bytes
    print(f"'{sentence}'")
    print(f"  Tokens: {len(encoded)} (from {raw_bytes} bytes) -- ratio: {ratio:.2f}")
    print(f"  Roundtrip: {'PASS' if decoded == sentence else 'FAIL'}")
```

El ratio de compresión te dice lo efectivo que es el tokenizador. Un ratio de 0.50 significa que el tokenizador comprimió el texto a la mitad de tokens que los bytes crudos. Un valor más bajo es mejor. En el corpus de entrenamiento, el ratio será bueno. En texto fuera de distribución como "unhappiness" (que no aparece en el corpus), el ratio será peor -- el tokenizador recurre a la codificación a nivel de caracteres para los patrones que no ha visto.

### Paso 4: Comparar con tiktoken

```python
import tiktoken

enc = tiktoken.get_encoding("cl100k_base")

texts = [
    "The cat sat on the mat.",
    "unhappiness",
    "Hello, world!",
    "def fibonacci(n): return n if n < 2 else fibonacci(n-1) + fibonacci(n-2)",
    "Geschwindigkeitsbegrenzung",
]

for text in texts:
    our_tokens = tokenizer.encode(text)
    tiktoken_tokens = enc.encode(text)
    tiktoken_pieces = [enc.decode([t]) for t in tiktoken_tokens]
    print(f"'{text}'")
    print(f"  Our BPE:   {len(our_tokens)} tokens")
    print(f"  tiktoken:  {len(tiktoken_tokens)} tokens -> {tiktoken_pieces}")
```

tiktoken usa exactamente el mismo algoritmo, pero entrenado con cientos de gigabytes de texto y 100,000 fusiones. El algoritmo es idéntico. La diferencia son los datos de entrenamiento y el número de fusiones. Tu tokenizador entrenado sobre un párrafo con 40 fusiones no puede competir con las 100K fusiones de tiktoken sobre un corpus masivo. Pero el mecanismo es el mismo.

### Paso 5: Análisis del vocabulario

```python
def analyze_vocabulary(tokenizer, test_texts):
    total_tokens = 0
    total_chars = 0
    token_usage = Counter()

    for text in test_texts:
        encoded = tokenizer.encode(text)
        total_tokens += len(encoded)
        total_chars += len(text)
        for t in encoded:
            token_usage[t] += 1

    print(f"Vocabulary size: {len(tokenizer.vocab)}")
    print(f"Total tokens across all texts: {total_tokens}")
    print(f"Total characters: {total_chars}")
    print(f"Avg tokens per character: {total_tokens / total_chars:.2f}")

    print(f"\nMost used tokens:")
    for token_id, count in token_usage.most_common(10):
        token_bytes = tokenizer.vocab[token_id]
        display = token_bytes.decode("utf-8", errors="replace")
        print(f"  Token {token_id:4d}: '{display}' (used {count} times)")

    unused = [t for t in tokenizer.vocab if t not in token_usage]
    print(f"\nUnused tokens: {len(unused)} out of {len(tokenizer.vocab)}")
```

Esto revela la distribución de Zipf en tu vocabulario. Pocos tokens dominan (espacios, "the", "e"). La mayoría de los tokens se usan rara vez. Los tokenizadores de producción se optimizan para esta distribución -- los patrones comunes obtienen IDs de token cortos, los patrones raros obtienen representaciones más largas.

## Úsalo

Tu BPE desde cero funciona. Ahora mira cómo son las herramientas de producción.

### tiktoken (OpenAI)

```python
import tiktoken

enc = tiktoken.get_encoding("cl100k_base")

text = "Tokenizers convert text to integers"
tokens = enc.encode(text)
print(f"Tokens: {tokens}")
print(f"Pieces: {[enc.decode([t]) for t in tokens]}")
print(f"Roundtrip: {enc.decode(tokens)}")
```

tiktoken está escrito en Rust con bindings de Python. Codifica millones de tokens por segundo. Mismo algoritmo de BPE, implementación de grado industrial.

### Hugging Face tokenizers

```python
from tokenizers import Tokenizer
from tokenizers.models import BPE
from tokenizers.trainers import BpeTrainer
from tokenizers.pre_tokenizers import ByteLevel

tokenizer = Tokenizer(BPE())
tokenizer.pre_tokenizer = ByteLevel()

trainer = BpeTrainer(vocab_size=1000, special_tokens=["<pad>", "<eos>", "<unk>"])
tokenizer.train(["corpus.txt"], trainer)

output = tokenizer.encode("The cat sat on the mat.")
print(f"Tokens: {output.tokens}")
print(f"IDs: {output.ids}")
```

La biblioteca tokenizers de Hugging Face también usa Rust internamente. Entrena BPE sobre corpora a escala de gigabytes en segundos. Esto es lo que usas cuando entrenas tu propio modelo.

### Cargar el tokenizador de Llama

```python
from transformers import AutoTokenizer

tokenizer = AutoTokenizer.from_pretrained("meta-llama/Llama-3.1-8B")

text = "Tokenizers are the unsung heroes of LLMs"
tokens = tokenizer.encode(text)
print(f"Token IDs: {tokens}")
print(f"Tokens: {tokenizer.convert_ids_to_tokens(tokens)}")
print(f"Vocab size: {tokenizer.vocab_size}")

multilingual = ["Hello world", "Hola mundo", "Bonjour le monde"]
for text in multilingual:
    ids = tokenizer.encode(text)
    print(f"'{text}' -> {len(ids)} tokens")
```

El vocabulario de 128K de Llama 3 comprime el texto no inglés significativamente mejor que el vocabulario de 50K de GPT-2. Puedes comprobarlo tú mismo -- codifica la misma oración en varios idiomas y cuenta los tokens.

## Publícalo

Esta lección produce `outputs/prompt-tokenizer-analyzer.md` -- un prompt reutilizable que analiza la eficiencia de tokenización para cualquier combinación de texto y modelo. Aliméntalo con una muestra de texto y te dirá qué tokenizador de modelo la maneja mejor.

## Ejercicios

1. Modifica el tokenizador BPE para imprimir el vocabulario en cada paso de fusión. Observa cómo "t" + "h" se convierte en "th", y luego "th" + "e" se convierte en "the". Sigue cómo las palabras comunes del inglés se ensamblan pieza por pieza.

2. Añade tokens especiales (`<pad>`, `<eos>`, `<unk>`) al tokenizador BPE. Asígnales los IDs 0, 1, 2 y desplaza todos los demás tokens en consecuencia. Implementa un paso de pre-tokenización que divida por espacios en blanco antes de ejecutar BPE.

3. Implementa el criterio de fusión de WordPiece (ratio de verosimilitud en lugar de frecuencia). Entrena tanto BPE como WordPiece sobre el mismo corpus con el mismo número de fusiones. Compara los vocabularios resultantes -- ¿cuál produce subpalabras con más significado lingüístico?

4. Construye un benchmark de eficiencia de tokenizadores multilingüe. Toma 10 oraciones en inglés, español, chino, coreano y árabe. Tokeniza cada una con tiktoken (cl100k_base) y mide el promedio de tokens por carácter. Cuantifica el "impuesto multilingüe" para cada idioma.

5. Entrena tu tokenizador BPE sobre un corpus más grande (descarga un artículo de Wikipedia). Ajusta el número de fusiones para lograr un ratio de compresión dentro del 10% del de tiktoken sobre ese mismo texto. Esto te obliga a entender la relación entre el tamaño del corpus, la cantidad de fusiones y la calidad de compresión.

## Términos clave

| Término | Lo que dice la gente | Lo que realmente significa |
|---------|----------------------|----------------------------|
| Token | "Una palabra" | Una unidad en el vocabulario del modelo -- puede ser un carácter, una subpalabra, una palabra o un fragmento de varias palabras |
| BPE | "Algo de compresión" | Byte Pair Encoding -- fusionar iterativamente el par adyacente de tokens más frecuente hasta alcanzar el tamaño de vocabulario objetivo |
| WordPiece | "El tokenizador de BERT" | Como BPE, pero las fusiones maximizan el ratio de verosimilitud count(AB)/(count(A)*count(B)) en lugar de la frecuencia bruta |
| SentencePiece | "Una biblioteca de tokenización" | Un tokenizador independiente del idioma que opera sobre Unicode crudo sin pre-tokenización, con soporte para los algoritmos BPE y Unigram |
| Tamaño del vocabulario | "Cuántas palabras conoce" | El número total de tokens únicos: GPT-2 tiene 50,257, BERT tiene 30,522, Llama 3 tiene 128,256 |
| Fertilidad | "No es un término de tokenización" | Número promedio de tokens por palabra -- mide la eficiencia del tokenizador entre idiomas (1.0 es perfecto, 3.0 significa que el modelo trabaja tres veces más) |
| BPE a nivel de bytes | "El tokenizador de GPT" | BPE que opera sobre bytes crudos (0-255) en lugar de caracteres Unicode, garantizando que no haya tokens desconocidos para ninguna entrada |
| Tabla de fusiones | "El archivo del tokenizador" | Lista ordenada de fusiones de pares aprendidas durante el entrenamiento -- esto ES el tokenizador, y el orden importa |
| Pre-tokenización | "Dividir por espacios" | Reglas aplicadas antes de la tokenización por subpalabras: división por espacios en blanco, separación de dígitos, manejo de puntuación |
| Ratio de compresión | "Cuán eficiente es el tokenizador" | Tokens producidos divididos por los bytes de entrada -- un valor más bajo significa mejor compresión e inferencia más rápida |

## Lecturas adicionales

- [Sennrich et al., 2016 -- "Neural Machine Translation of Rare Words with Subword Units"](https://arxiv.org/abs/1508.07909) -- el artículo que introdujo BPE para NLP, convirtiendo un algoritmo de compresión de 1994 en la base de la tokenización moderna
- [Kudo & Richardson, 2018 -- "SentencePiece: A simple and language independent subword tokenizer"](https://arxiv.org/abs/1808.06226) -- tokenización independiente del idioma que hizo prácticos los modelos multilingües
- [Repositorio de tiktoken de OpenAI](https://github.com/openai/tiktoken) -- implementación de BPE para producción en Rust con bindings de Python, usada por GPT-3.5/4/4o
- [Documentación de Tokenizers de Hugging Face](https://huggingface.co/docs/tokenizers) -- entrenamiento de tokenizadores de grado de producción con el rendimiento de Rust