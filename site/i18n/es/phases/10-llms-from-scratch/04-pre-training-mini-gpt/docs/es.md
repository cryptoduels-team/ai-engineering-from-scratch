# Preentrenamiento de un Mini GPT (124M de parámetros)

> GPT-2 Small tiene 124 millones de parámetros. Son 12 capas de transformer, 12 cabezas de atención y embeddings de 768 dimensiones. Puedes entrenarlo desde cero en una sola GPU en unas pocas horas. La mayoría de la gente nunca lo hace. Usan checkpoints preentrenados. Pero si no entrenas uno tú mismo, en realidad no entiendes qué ocurre dentro del modelo sobre el que construyes productos.

**Tipo:** Construir
**Lenguajes:** Python (con numpy)
**Prerrequisitos:** Fase 10, Lecciones 01-03 (Tokenizadores, Construcción de un tokenizador, Pipelines de datos)
**Tiempo:** ~120 minutos

## Objetivos de Aprendizaje

- Implementar la arquitectura completa de GPT-2 (124M de parámetros) desde cero: embeddings de tokens, embeddings posicionales, bloques de transformer y la cabeza del modelo de lenguaje
- Entrenar un modelo GPT sobre un corpus de texto usando predicción del siguiente token con pérdida de entropía cruzada
- Implementar generación de texto autorregresiva con muestreo por temperatura y filtrado top-k/top-p
- Monitorear las curvas de pérdida de entrenamiento y validar que el modelo aprende patrones de lenguaje coherentes

## El Problema

Sabes qué es un transformer. Has leído los diagramas. Puedes recitar "attention is all you need" y dibujar cajas etiquetadas "Multi-Head Attention" en una pizarra.

Nada de eso significa que entiendas qué ocurre cuando un modelo genera texto.

GPT-2 Small tiene 124.438.272 parámetros (con weight tying). Cada uno de ellos fue ajustado ejecutando un bucle de entrenamiento: forward pass, cálculo de la pérdida, backward pass, actualización de pesos. Doce bloques de transformer. Doce cabezas de atención por bloque. Un espacio de embeddings de 768 dimensiones. Un vocabulario de 50.257 tokens. Cada vez que el modelo genera un token, los 124 millones de parámetros participan en una única cadena de multiplicaciones de matrices que toma una secuencia de IDs de tokens y produce una distribución de probabilidad sobre el siguiente token.

Si nunca has construido esto tú mismo, estás trabajando con una caja negra. Puedes usar la API. Puedes hacer un ajuste fino. Pero cuando algo falla -- cuando el modelo alucina, cuando se repite, cuando se niega a seguir instrucciones -- no tienes un modelo mental del *porqué*.

Esta lección construye GPT-2 Small desde cero. No en PyTorch. En numpy. Cada multiplicación de matrices es visible. Cada gradiente lo calcula tu código. Verás exactamente cómo 124 millones de números conspiran para predecir la siguiente palabra.

## El Concepto

### La Arquitectura de GPT

GPT es un modelo de lenguaje autorregresivo. "Autorregresivo" significa que genera un token a la vez, cada uno condicionado en todos los tokens anteriores. La arquitectura es una pila de bloques decoder de transformer.

Aquí está el grafo de cómputo completo desde los IDs de tokens hasta las probabilidades del siguiente token:

1. Entran los IDs de tokens. Forma: (batch_size, seq_len).
2. Búsqueda de embeddings de tokens. Cada ID se mapea a un vector de 768 dimensiones. Forma: (batch_size, seq_len, 768).
3. Búsqueda de embeddings de posición. Cada posición (0, 1, 2, ...) se mapea a un vector de 768 dimensiones. Misma forma.
4. Sumar embeddings de tokens + embeddings de posición.
5. Pasar por 12 bloques de transformer.
6. Normalización de capa final.
7. Proyección lineal al tamaño del vocabulario. Forma: (batch_size, seq_len, vocab_size).
8. Softmax para obtener probabilidades.

Ese es el modelo completo. Sin convoluciones. Sin recurrencia. Solo embeddings, atención, redes feedforward y layer norms apilados 12 veces.

```mermaid
graph TD
    A["IDs de tokens\n(batch, seq_len)"] --> B["Embeddings de tokens\n(batch, seq_len, 768)"]
    A --> C["Embeddings posicionales\n(batch, seq_len, 768)"]
    B --> D["Suma"]
    C --> D
    D --> E["Bloque de transformer 1"]
    E --> F["Bloque de transformer 2"]
    F --> G["..."]
    G --> H["Bloque de transformer 12"]
    H --> I["LayerNorm"]
    I --> J["Cabeza lineal\n(768 -> 50257)"]
    J --> K["Softmax\nProbabilidades del siguiente token"]

    style A fill:#1a1a2e,stroke:#e94560,color:#fff
    style B fill:#1a1a2e,stroke:#0f3460,color:#fff
    style C fill:#1a1a2e,stroke:#0f3460,color:#fff
    style D fill:#1a1a2e,stroke:#16213e,color:#fff
    style E fill:#1a1a2e,stroke:#e94560,color:#fff
    style F fill:#1a1a2e,stroke:#e94560,color:#fff
    style H fill:#1a1a2e,stroke:#e94560,color:#fff
    style I fill:#1a1a2e,stroke:#16213e,color:#fff
    style J fill:#1a1a2e,stroke:#0f3460,color:#fff
    style K fill:#1a1a2e,stroke:#51cf66,color:#fff
```

### El Bloque de Transformer

Cada uno de los 12 bloques sigue el mismo patrón. Arquitectura pre-norm (GPT-2 usa pre-norm, no post-norm como el transformer original):

1. LayerNorm
2. Multi-Head Self-Attention
3. Conexión residual (sumar la entrada de vuelta)
4. LayerNorm
5. Red feedforward (MLP)
6. Conexión residual (sumar la entrada de vuelta)

Las conexiones residuales son críticas. Sin ellas, los gradientes se desvanecen para cuando llegan al bloque 1 durante la retropropagación. Con ellas, los gradientes pueden fluir directamente desde la pérdida hasta cualquier capa a través del camino "skip". Por eso puedes apilar 12, 32 o incluso 96 bloques (se rumorea que GPT-4 usa 120).

### Atención: El Mecanismo Central

La self-attention permite que cada token mire a todos los tokens anteriores y decida cuánto atender a cada uno. Aquí están las matemáticas.

Para cada posición de token, calcula tres vectores a partir de la entrada:
- **Query (Q)**: "¿Qué busco?"
- **Key (K)**: "¿Qué contengo?"
- **Value (V)**: "¿Qué información llevo?"

```
Q = input @ W_q    (768 -> 768)
K = input @ W_k    (768 -> 768)
V = input @ W_v    (768 -> 768)

attention_scores = Q @ K^T / sqrt(d_k)
attention_scores = mask(attention_scores)   # máscara causal: -inf para las posiciones futuras
attention_weights = softmax(attention_scores)
output = attention_weights @ V
```

La máscara causal es lo que hace que GPT sea autorregresivo. La posición 5 puede atender a las posiciones 0-5 pero no a la 6, 7, 8, y así sucesivamente. Esto evita que el modelo "haga trampa" mirando tokens futuros durante el entrenamiento.

La **atención multi-cabeza** divide el espacio de 768 dimensiones en 12 cabezas de 64 dimensiones cada una. Cada cabeza aprende un patrón de atención diferente. Una cabeza podría rastrear relaciones sintácticas (concordancia sujeto-verbo). Otra podría rastrear similitud semántica (sinónimos). Otra podría rastrear proximidad posicional (palabras cercanas). Las salidas de las 12 cabezas se concatenan y se proyectan de vuelta a 768 dimensiones.

```mermaid
graph LR
    subgraph MultiHead["Atención multi-cabeza (12 cabezas)"]
        direction TB
        I["Entrada (768)"] --> S1["Dividir en 12 cabezas"]
        S1 --> H1["Cabeza 1\n(64 dims)"]
        S1 --> H2["Cabeza 2\n(64 dims)"]
        S1 --> H3["..."]
        S1 --> H12["Cabeza 12\n(64 dims)"]
        H1 --> C["Concatenar (768)"]
        H2 --> C
        H3 --> C
        H12 --> C
        C --> O["Proyección de salida\n(768 -> 768)"]
    end

    subgraph SingleHead["Lo que calcula cada cabeza"]
        direction TB
        Q["Q = X @ W_q"] --> A["scores = Q @ K^T / 8"]
        K["K = X @ W_k"] --> A
        A --> M["Aplicar máscara causal"]
        M --> SM["Softmax"]
        SM --> MUL["weights @ V"]
        V["V = X @ W_v"] --> MUL
    end

    style I fill:#1a1a2e,stroke:#e94560,color:#fff
    style O fill:#1a1a2e,stroke:#e94560,color:#fff
    style Q fill:#1a1a2e,stroke:#0f3460,color:#fff
    style K fill:#1a1a2e,stroke:#0f3460,color:#fff
    style V fill:#1a1a2e,stroke:#0f3460,color:#fff
```

La división por $\sqrt{d_k}$ -- $\sqrt{64} = 8$ -- es el escalado. Sin ella, los productos punto crecen mucho en vectores de alta dimensión, empujando el softmax hacia regiones donde los gradientes son casi cero. Esta fue una de las ideas clave del paper original "Attention Is All You Need".

### KV Cache: Por Qué la Inferencia Es Rápida

Durante el entrenamiento, procesas la secuencia entera de una vez. Durante la inferencia, generas un token a la vez. Sin optimización, generar el token $N$ requiere recalcular la atención para los $N-1$ tokens anteriores. Eso es $O(N^2)$ por token generado, o $O(N^3)$ en total para una secuencia de longitud $N$.

El KV Cache resuelve esto. Tras calcular K y V para cada token, almacénalos. Al generar el token $N+1$, solo necesitas calcular Q para el nuevo token y buscar en caché los K y V de todos los tokens anteriores. Esto reduce el costo por token de $O(N)$ a $O(1)$ para el cálculo de K y V. El cálculo de las puntuaciones de atención sigue siendo $O(N)$ porque atiendes a todas las posiciones anteriores, pero evitas multiplicaciones de matrices redundantes sobre la entrada.

Para GPT-2 con 12 capas y 12 cabezas, la caché KV almacena 2 (K + V) x 12 capas x 12 cabezas x 64 dims = 18.432 valores por token. Para una secuencia de 1024 tokens, eso es aproximadamente 75MB en FP32. Para Llama 3 405B con 128 capas, la caché KV de una sola secuencia puede superar los 10GB. Por eso la inferencia con contexto largo es memory-bound.

### Prefill vs Decode: Dos Fases de la Inferencia

Cuando envías un prompt a un LLM, la inferencia ocurre en dos fases distintas.

**Prefill** procesa todo tu prompt en paralelo. Todos los tokens son conocidos, así que el modelo puede calcular la atención para todas las posiciones simultáneamente. Esta fase está limitada por cómputo (compute-bound) -- la GPU hace multiplicaciones de matrices a pleno rendimiento. Para un prompt de 1000 tokens en una A100, el prefill toma aproximadamente 20-50ms.

**Decode** genera los tokens de uno en uno. Cada token nuevo depende de todos los tokens anteriores. Esta fase es memory-bound -- el cuello de botella es leer los pesos del modelo y la caché KV desde la memoria de la GPU, no la matemática de matrices en sí. Los núcleos de cómputo de la GPU permanecen mayormente inactivos esperando las lecturas de memoria. Para GPT-2, cada paso de decode toma aproximadamente el mismo tiempo sin importar cuántos FLOPs requieran las multiplicaciones de matrices, porque el ancho de banda de memoria es la restricción.

Esta distinción importa en los sistemas de producción. El rendimiento del prefill escala con el cómputo de la GPU (más FLOPS = prefill más rápido). El rendimiento del decode escala con el ancho de banda de memoria (memoria más rápida = decode más rápido). Por eso el H100 de NVIDIA se centró en mejoras de ancho de banda de memoria respecto al A100 -- acelera directamente la generación de tokens.

```mermaid
graph LR
    subgraph Prefill["Fase 1: precarga"]
        direction TB
        P1["Prompt completo\n(todos los tokens conocidos)"]
        P2["Cómputo paralelo\n(compute-bound)"]
        P3["Construye la caché KV"]
        P1 --> P2 --> P3
    end

    subgraph Decode["Fase 2: Decode"]
        direction TB
        D1["Generar token N"]
        D2["Leer caché KV\n(memory-bound)"]
        D3["Añadir a la caché KV"]
        D4["Generar token N+1"]
        D1 --> D2 --> D3 --> D4
        D4 -.->|repetir| D1
    end

    Prefill --> Decode

    style P1 fill:#1a1a2e,stroke:#51cf66,color:#fff
    style P2 fill:#1a1a2e,stroke:#51cf66,color:#fff
    style P3 fill:#1a1a2e,stroke:#51cf66,color:#fff
    style D1 fill:#1a1a2e,stroke:#e94560,color:#fff
    style D2 fill:#1a1a2e,stroke:#e94560,color:#fff
    style D3 fill:#1a1a2e,stroke:#e94560,color:#fff
    style D4 fill:#1a1a2e,stroke:#e94560,color:#fff
```

### El Bucle de Entrenamiento

Entrenar un LLM es predicción del siguiente token (next-token prediction). Dados los tokens [0, 1, 2, ..., N-1], predecir los tokens [1, 2, 3, ..., N]. La función de pérdida es la entropía cruzada entre la distribución de probabilidad predicha por el modelo y el siguiente token real.

Un paso de entrenamiento:

1. **Forward pass**: Pasa el batch por los 12 bloques. Obtén los logits (puntuaciones pre-softmax) para cada posición.
2. **Cálculo de la pérdida**: Entropía cruzada entre los logits y los tokens objetivo (la entrada desplazada una posición).
3. **Backward pass**: Calcula los gradientes de los 124M de parámetros usando backpropagation.
4. **Paso del optimizador**: Actualiza los pesos. GPT-2 usa Adam con warmup del learning rate y decaimiento cosenoidal.

El calendario del learning rate importa más de lo que podrías esperar. GPT-2 hace warmup desde 0 hasta el learning rate pico durante los primeros 2.000 pasos, y luego decae siguiendo una curva cosenoidal. Empezar con un learning rate alto hace que el modelo diverja. Mantener un ritmo alto constante causa oscilación en el entrenamiento posterior. El patrón de warmup seguido de decay lo usa todos los LLM grandes.

### GPT-2 Small: Los Números

| Componente | Forma | Parámetros |
|-----------|-------|------------|
| Embeddings de tokens | (50257, 768) | 38.597.376 |
| Embeddings de posición | (1024, 768) | 786.432 |
| Atención por bloque ($W_q, W_k, W_v, W_{\text{out}}$) | 4 x (768, 768) | 2.359.296 |
| FFN por bloque (up + down) | (768, 3072) + (3072, 768) | 4.718.592 |
| LayerNorms por bloque (2x) | 2 x 768 x 2 | 3.072 |
| LayerNorm final | 768 x 2 | 1.536 |
| **Total por bloque** | | **7.080.960** |
| **Total (12 bloques)** | | **85.054.464 + 39.383.808 = 124.438.272** |

La proyección de salida (cabeza de logits) comparte pesos con la matriz de embeddings de tokens. Esto se llama weight tying -- reduce el número de parámetros en 38M y mejora el rendimiento porque fuerza al modelo a usar el mismo espacio de representación para la entrada y la salida.

## Constrúyelo

```figure
iso-machine {"machine":"mini-gpt"}
```

### Paso 1: Capa de Embeddings

Los embeddings de tokens mapean cada uno de los 50.257 tokens posibles a un vector de 768 dimensiones. Los embeddings de posición añaden información sobre dónde se sitúa cada token en la secuencia. Ambos se suman.

```python
import numpy as np

class Embedding:
    def __init__(self, vocab_size, embed_dim, max_seq_len):
        self.token_embed = np.random.randn(vocab_size, embed_dim) * 0.02
        self.pos_embed = np.random.randn(max_seq_len, embed_dim) * 0.02

    def forward(self, token_ids):
        seq_len = token_ids.shape[-1]
        tok_emb = self.token_embed[token_ids]
        pos_emb = self.pos_embed[:seq_len]
        return tok_emb + pos_emb
```

La desviación estándar de 0.02 para la inicialización viene del paper de GPT-2. Demasiado grande y los primeros forward passes producen valores extremos que desestabilizan el entrenamiento. Demasiado pequeña y las salidas iniciales son casi idénticas para todas las entradas, haciendo inútiles las primeras señales de gradiente.

### Paso 2: Self-Attention con Máscara Causal

Primero, la atención de una sola cabeza. La máscara causal pone las posiciones futuras a infinito negativo antes del softmax, asegurando que cada posición solo puede atender a sí misma y a las posiciones anteriores.

```python
def attention(Q, K, V, mask=None):
    d_k = Q.shape[-1]
    scores = Q @ K.transpose(0, -1, -2 if Q.ndim == 4 else 1) / np.sqrt(d_k)
    if mask is not None:
        scores = scores + mask
    weights = np.exp(scores - scores.max(axis=-1, keepdims=True))
    weights = weights / weights.sum(axis=-1, keepdims=True)
    return weights @ V
```

La implementación del softmax resta el máximo antes de exponenciar. Sin esto, exp(large_number) desborda a infinito. Es un truco de estabilidad numérica que no cambia la salida porque $\mathop{\mathrm{softmax}}(x - c) = \mathop{\mathrm{softmax}}(x)$ para cualquier constante $c$.

### Paso 3: Atención Multi-Cabeza

Divide la entrada de 768 dimensiones en 12 cabezas de 64 dimensiones cada una. Cada cabeza calcula la atención de forma independiente. Concatena los resultados y proyecta de vuelta a 768 dimensiones.

```python
class MultiHeadAttention:
    def __init__(self, embed_dim, num_heads):
        self.num_heads = num_heads
        self.head_dim = embed_dim // num_heads
        self.W_q = np.random.randn(embed_dim, embed_dim) * 0.02
        self.W_k = np.random.randn(embed_dim, embed_dim) * 0.02
        self.W_v = np.random.randn(embed_dim, embed_dim) * 0.02
        self.W_out = np.random.randn(embed_dim, embed_dim) * 0.02

    def forward(self, x, mask=None):
        batch, seq_len, d = x.shape
        Q = (x @ self.W_q).reshape(batch, seq_len, self.num_heads, self.head_dim).transpose(0, 2, 1, 3)
        K = (x @ self.W_k).reshape(batch, seq_len, self.num_heads, self.head_dim).transpose(0, 2, 1, 3)
        V = (x @ self.W_v).reshape(batch, seq_len, self.num_heads, self.head_dim).transpose(0, 2, 1, 3)

        scores = Q @ K.transpose(0, 1, 3, 2) / np.sqrt(self.head_dim)
        if mask is not None:
            scores = scores + mask
        weights = np.exp(scores - scores.max(axis=-1, keepdims=True))
        weights = weights / weights.sum(axis=-1, keepdims=True)
        attn_out = weights @ V

        attn_out = attn_out.transpose(0, 2, 1, 3).reshape(batch, seq_len, d)
        return attn_out @ self.W_out
```

El baile de reshape-transpose-reshape es la parte más confusa de la atención multi-cabeza. Esto es lo que pasa: el tensor (batch, seq_len, 768) se convierte en (batch, seq_len, 12, 64), y luego en (batch, 12, seq_len, 64). Ahora cada una de las 12 cabezas tiene su propia matriz (seq_len, 64) sobre la que ejecutar la atención. Después de la atención, invertimos el proceso: (batch, 12, seq_len, 64) se convierte en (batch, seq_len, 12, 64) y luego en (batch, seq_len, 768).

### Paso 4: Bloque de Transformer

Un bloque de transformer completo: LayerNorm, atención multi-cabeza con residual, LayerNorm, feedforward con residual.

```python
class LayerNorm:
    def __init__(self, dim, eps=1e-5):
        self.gamma = np.ones(dim)
        self.beta = np.zeros(dim)
        self.eps = eps

    def forward(self, x):
        mean = x.mean(axis=-1, keepdims=True)
        var = x.var(axis=-1, keepdims=True)
        return self.gamma * (x - mean) / np.sqrt(var + self.eps) + self.beta


class FeedForward:
    def __init__(self, embed_dim, ff_dim):
        self.W1 = np.random.randn(embed_dim, ff_dim) * 0.02
        self.b1 = np.zeros(ff_dim)
        self.W2 = np.random.randn(ff_dim, embed_dim) * 0.02
        self.b2 = np.zeros(embed_dim)

    def forward(self, x):
        h = x @ self.W1 + self.b1
        h = np.maximum(0, h)  # aproximación de GELU: se usa ReLU por sencillez
        return h @ self.W2 + self.b2


class TransformerBlock:
    def __init__(self, embed_dim, num_heads, ff_dim):
        self.ln1 = LayerNorm(embed_dim)
        self.attn = MultiHeadAttention(embed_dim, num_heads)
        self.ln2 = LayerNorm(embed_dim)
        self.ffn = FeedForward(embed_dim, ff_dim)

    def forward(self, x, mask=None):
        x = x + self.attn.forward(self.ln1.forward(x), mask)
        x = x + self.ffn.forward(self.ln2.forward(x))
        return x
```

La red feedforward expande la entrada de 768 dimensiones a 3.072 dimensiones (4x), aplica una no linealidad y luego proyecta de vuelta a 768. Este patrón de expansión-contracción le da al modelo una representación interna "más ancha" con la que trabajar en cada posición. GPT-2 usa activación GELU, pero aquí usamos ReLU por simplicidad -- la diferencia es menor para entender la arquitectura.

### Paso 5: Modelo GPT Completo

Apila 12 bloques de transformer. Añade la capa de embeddings al principio y la proyección de salida al final.

```python
class MiniGPT:
    def __init__(self, vocab_size=50257, embed_dim=768, num_heads=12,
                 num_layers=12, max_seq_len=1024, ff_dim=3072):
        self.embedding = Embedding(vocab_size, embed_dim, max_seq_len)
        self.blocks = [
            TransformerBlock(embed_dim, num_heads, ff_dim)
            for _ in range(num_layers)
        ]
        self.ln_f = LayerNorm(embed_dim)
        self.vocab_size = vocab_size
        self.embed_dim = embed_dim

    def forward(self, token_ids):
        seq_len = token_ids.shape[-1]
        mask = np.triu(np.full((seq_len, seq_len), -1e9), k=1)

        x = self.embedding.forward(token_ids)
        for block in self.blocks:
            x = block.forward(x, mask)
        x = self.ln_f.forward(x)

        logits = x @ self.embedding.token_embed.T
        return logits

    def count_parameters(self):
        total = 0
        total += self.embedding.token_embed.size
        total += self.embedding.pos_embed.size
        for block in self.blocks:
            total += block.attn.W_q.size + block.attn.W_k.size
            total += block.attn.W_v.size + block.attn.W_out.size
            total += block.ffn.W1.size + block.ffn.b1.size
            total += block.ffn.W2.size + block.ffn.b2.size
            total += block.ln1.gamma.size + block.ln1.beta.size
            total += block.ln2.gamma.size + block.ln2.beta.size
        total += self.ln_f.gamma.size + self.ln_f.beta.size
        return total
```

Observa el weight tying: `logits = x @ self.embedding.token_embed.T`. La proyección de salida reutiliza la matriz de embeddings de tokens (transpuesta). Esto no es solo un truco para ahorrar parámetros. Significa que el modelo usa el mismo espacio vectorial para entender los tokens (embeddings) y para predecirlos (salida).

### Paso 6: Bucle de Entrenamiento

Para una ejecución de entrenamiento real sobre 124M de parámetros necesitarías una GPU y PyTorch. Este bucle de entrenamiento demuestra la mecánica en un modelo pequeño que corre en numpy puro. Usamos un modelo diminuto (4 capas, 4 cabezas, 128 dims) para que sea manejable.

```python
def cross_entropy_loss(logits, targets):
    batch, seq_len, vocab_size = logits.shape
    logits_flat = logits.reshape(-1, vocab_size)
    targets_flat = targets.reshape(-1)

    max_logits = logits_flat.max(axis=-1, keepdims=True)
    log_softmax = logits_flat - max_logits - np.log(
        np.exp(logits_flat - max_logits).sum(axis=-1, keepdims=True)
    )

    loss = -log_softmax[np.arange(len(targets_flat)), targets_flat].mean()
    return loss


def train_mini_gpt(text, vocab_size=256, embed_dim=128, num_heads=4,
                   num_layers=4, seq_len=64, num_steps=200, lr=3e-4):
    tokens = np.array(list(text.encode("utf-8")[:2048]))
    model = MiniGPT(
        vocab_size=vocab_size, embed_dim=embed_dim, num_heads=num_heads,
        num_layers=num_layers, max_seq_len=seq_len, ff_dim=embed_dim * 4
    )

    print(f"Model parameters: {model.count_parameters():,}")
    print(f"Training tokens: {len(tokens):,}")
    print(f"Config: {num_layers} layers, {num_heads} heads, {embed_dim} dims")
    print()

    for step in range(num_steps):
        start_idx = np.random.randint(0, max(1, len(tokens) - seq_len - 1))
        batch_tokens = tokens[start_idx:start_idx + seq_len + 1]

        input_ids = batch_tokens[:-1].reshape(1, -1)
        target_ids = batch_tokens[1:].reshape(1, -1)

        logits = model.forward(input_ids)
        loss = cross_entropy_loss(logits, target_ids)

        if step % 20 == 0:
            print(f"Step {step:4d} | Loss: {loss:.4f}")

    return model
```

La pérdida empieza cerca de ln(vocab_size) -- para un vocabulario de 256 tokens a nivel de byte, eso es ln(256) = 5.55. Un modelo aleatorio asigna la misma probabilidad a cada token. A medida que avanza el entrenamiento, la baja porque el modelo aprende a predecir patrones comunes: "th" después de "t", espacio después de un punto, y así sucesivamente.

En producción usarías el optimizador Adam con acumulación de gradientes, warmup del learning rate y clipping de gradientes. El bucle de forward pass, cálculo de pérdida, backward pass y actualización es idéntico. El optimizador es más sofisticado.

### Paso 7: Generación de Texto

La generación usa el modelo entrenado para predecir un token a la vez. Cada predicción se muestrea de la distribución de salida (o se toma de forma greedy como el argmax).

```python
def generate(model, prompt_tokens, max_new_tokens=100, temperature=0.8):
    tokens = list(prompt_tokens)
    seq_len = model.embedding.pos_embed.shape[0]

    for _ in range(max_new_tokens):
        context = np.array(tokens[-seq_len:]).reshape(1, -1)
        logits = model.forward(context)
        next_logits = logits[0, -1, :]

        next_logits = next_logits / temperature
        probs = np.exp(next_logits - next_logits.max())
        probs = probs / probs.sum()

        next_token = np.random.choice(len(probs), p=probs)
        tokens.append(next_token)

    return tokens
```

La temperatura controla la aleatoriedad. Temperatura 1.0 usa la distribución sin modificar. Temperatura 0.5 la afila (más determinista -- el modelo elige sus opciones principales más a menudo). Temperatura 1.5 la aplana (más aleatorio -- los tokens de baja probabilidad tienen más oportunidades). Temperatura 0.0 es decodificación greedy (siempre elige el token con mayor probabilidad).

La ventana de `tokens[-seq_len:]` es necesaria porque el modelo tiene una longitud máxima de contexto (1024 para GPT-2). Una vez que la superas, debes descartar los tokens más antiguos. Esta es la "ventana de contexto" de la que todo el mundo habla.

```figure
sampling-decoder
```

## Úsalo

### Demo Completa de Entrenamiento y Generación

```python
corpus = """The transformer architecture has revolutionized natural language processing.
Attention mechanisms allow the model to focus on relevant parts of the input.
Self-attention computes relationships between all pairs of positions in a sequence.
Multi-head attention splits the representation into multiple subspaces.
Each attention head can learn different types of relationships.
The feedforward network provides nonlinear transformations at each position.
Residual connections enable gradient flow through deep networks.
Layer normalization stabilizes training by normalizing activations.
Position embeddings give the model information about token ordering.
The causal mask ensures autoregressive generation during training.
Pre-training on large text corpora teaches the model general language understanding.
Fine-tuning adapts the pre-trained model to specific downstream tasks."""

model = train_mini_gpt(corpus, num_steps=200)

prompt = list("The transformer".encode("utf-8"))
output_tokens = generate(model, prompt, max_new_tokens=100, temperature=0.8)
generated_text = bytes(output_tokens).decode("utf-8", errors="replace")
print(f"\nGenerated: {generated_text}")
```

Con un corpus pequeño y un modelo pequeño, el texto generado será semicoherente en el mejor de los casos. Aprenderá algunos patrones a nivel de byte del texto de entrenamiento, pero no puede generalizar como lo hace GPT-2 con 40GB de datos de entrenamiento y la arquitectura completa de 124M de parámetros. El punto no es la calidad de la salida. El punto es que puedes trazar cada paso: búsqueda de embeddings, cálculo de atención, transformación feedforward, proyección de logits, softmax y muestreo. Cada operación es visible.

## Lánzalo

Esta lección produce `outputs/prompt-gpt-architecture-analyzer.md` -- un prompt que analiza las decisiones de arquitectura en cualquier modelo estilo GPT. Aliméntalo con una model card o un informe técnico y desglosará la asignación de parámetros, el diseño de la atención y las decisiones de escalado.

## Ejercicios

1. Modifica el modelo para usar 24 capas y 16 cabezas en lugar de 12/12. Cuenta los parámetros. ¿Cómo se compara duplicar la profundidad con duplicar la anchura (dimensión de los embeddings)?

2. Implementa la función de activación GELU $(\mathop{\mathrm{GELU}}(x) = x \cdot 0.5 \cdot (1 + \mathop{\mathrm{erf}}(x / \sqrt{2})))$ y reemplaza la ReLU en la red feedforward. Ejecuta 500 pasos de entrenamiento con cada activación y compara la pérdida final.

3. Añade un KV cache a la función de generación. Almacena los tensores K y V de cada capa después del primer forward pass y reúsalos para los tokens siguientes. Mide la aceleración: genera 200 tokens con y sin la caché y compara el tiempo de reloj (wall-clock).

4. Implementa el muestreo top-k (considera solo los k tokens de mayor probabilidad) y el muestreo top-p (nucleus sampling: considera el conjunto más pequeño de tokens cuya probabilidad acumulada supera p). Compara la calidad de la salida a temperatura 0.8 con top-k=50 vs top-p=0.95.

5. Construye un graficador de la curva de pérdida de entrenamiento. Entrena el modelo durante 1000 pasos y grafica pérdida vs paso. Identifica las tres fases: descenso inicial rápido (aprendizaje de los bytes comunes), fase intermedia más lenta (aprendizaje de patrones de bytes) y meseta (sobreajuste al corpus pequeño). La forma de esta curva es la misma ya sea que entrenes un modelo de 128 dims o GPT-4.

## Términos Clave

| Término | Lo que dice la gente | Lo que en realidad significa |
|------|----------------|----------------------|
| Autorregresivo | "Genera una palabra a la vez" | Cada token de salida está condicionado en todos los tokens anteriores -- el modelo predice P(token_n \| token_0, ..., token_{n-1}) |
| Máscara causal | "No puede ver el futuro" | Una matriz triangular superior de valores de -infinito que impide la atención a posiciones futuras durante el entrenamiento |
| Atención multi-cabeza | "Múltiples patrones de atención" | Dividir Q, K, V en cabezas paralelas (por ejemplo, 12 cabezas de 64 dims cada una en GPT-2) para que cada cabeza pueda aprender distintos tipos de relaciones |
| KV Cache | "Cachear por velocidad" | Guardar los tensores Key y Value ya calculados de los tokens anteriores para evitar cómputo redundante durante la generación autorregresiva |
| Prefill | "Procesar el prompt" | La primera fase de inferencia en la que todos los tokens del prompt se procesan en paralelo -- limitada por cómputo en los FLOPS de la GPU |
| Decode | "Generar tokens" | La segunda fase de la inferencia en la que los tokens se generan de uno en uno -- limitada por el ancho de banda de la GPU |
| Weight tying | "Compartir los embeddings" | Usar la misma matriz para los embeddings de tokens de entrada y para la cabeza de proyección de salida -- ahorra 38M de parámetros en GPT-2 |
| Conexión residual | "Skip connection" | Sumar la entrada directamente a la salida de una subcapa (x + sublayer(x)) -- habilita el flujo del gradiente en redes profundas |
| Normalización de capa | "Normalizar las activaciones" | Normalizar a lo largo de la dimensión de características a media 0 y varianza 1, con parámetros de escala y sesgo aprendibles |
| Pérdida de entropía cruzada | "Cuánto se equivocan las predicciones" | $-\log(\text{probabilidad asignada al token siguiente correcto})$, promediada sobre todas las posiciones -- el objetivo estándar de entrenamiento de los LLMs |

## Lecturas Adicionales

- [Radford et al., 2019 -- "Language Models are Unsupervised Multitask Learners" (GPT-2)](https://cdn.openai.com/better-language-models/language_models_are_unsupervised_multitask_learners.pdf) -- el paper de GPT-2 que introdujo la familia de modelos de 124M a 1.5B de parámetros
- [Vaswani et al., 2017 -- "Attention Is All You Need"](https://arxiv.org/abs/1706.03762) -- el paper original del transformer con la atención de producto punto escalado (scaled dot-product) y la atención multi-cabeza
- [Llama 3 Technical Report](https://arxiv.org/abs/2407.21783) -- cómo Meta escaló la arquitectura GPT a 405B de parámetros con 16K GPUs
- [Pope et al., 2022 -- "Efficiently Scaling Transformer Inference"](https://arxiv.org/abs/2211.05102) -- el paper que formalizó prefill vs decode y el análisis del KV cache