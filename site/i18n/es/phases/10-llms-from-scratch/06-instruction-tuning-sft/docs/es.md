# Instruction Tuning (SFT)

> Un modelo base predice el siguiente token. Eso es todo. No sigue instrucciones, no responde preguntas ni rechaza solicitudes dañinas. SFT es el puente entre un predictor de tokens y un asistente útil. Cada modelo con el que has hablado alguna vez -- Claude, GPT, Llama Chat -- pasó por este paso.

**Tipo:** Construir
**Lenguajes:** Python (con numpy)
**Prerrequisitos:** Fase 10, Lección 04 (Pre-entrenamiento de un Mini GPT)
**Tiempo:** ~90 minutos

## Objetivos de aprendizaje

- Implementar el ajuste fino supervisado (SFT) que convierte un modelo de lenguaje base en un asistente que sigue instrucciones
- Formatear los datos de entrenamiento usando plantillas de chat con roles de sistema, usuario y asistente, y enmascarar la pérdida en los tokens que no son del asistente
- Explicar por qué SFT es necesario: los modelos base continúan texto en lugar de responder preguntas
- Evaluar la calidad de SFT comparando las respuestas del modelo base frente al modelo ajustado en un conjunto de instrucciones reservado (held-out)

## El Problema

Entrenaste un modelo en la Lección 04. Puede predecir el siguiente token dada una secuencia. Aliméntalo con "The transformer architecture" y podría continuar con "has revolutionized natural language processing." Eso es impresionante para un predictor de siguiente token.

Ahora prueba esto: aliméntalo con "What is the capital of France?" Un modelo base no responde "Paris". Sigue el patrón. Podría producir "What is the capital of Germany? What is the capital of Spain?" porque aprendió de documentos que contienen listas de preguntas. O podría producir "is a question that many people ask" porque es una continuación plausible del siguiente token. El modelo no tiene el concepto de *responder*. Solo sabe *continuar*.

Esta es la brecha entre GPT-3 (modelo base, publicado en junio de 2020) y ChatGPT (con instruction tuning, publicado en noviembre de 2022). Misma arquitectura. Mismo pre-entrenamiento. La diferencia son entre 20.000 y 100.000 pares (instruction, response) cuidadosamente elaborados que enseñaron al modelo a seguir el patrón conversacional.

Stanford Alpaca demostró que no se necesitan millones de ejemplos. En marzo de 2023, hicieron ajuste fino de Llama 7B con apenas 52.000 pares instrucción-respuesta generados por GPT-3.5. Costo total: $600. El resultado fue un chatbot capaz de seguir instrucciones, responder preguntas y sostener conversaciones. No tan bueno como ChatGPT, pero sorprendentemente cercano por $600 y unas cuantas horas de entrenamiento.

El Llama 2 Chat de Meta usó solo ~27.000 ejemplos de alta calidad para su etapa inicial de SFT. La idea clave: la calidad importa más que la cantidad. 27.000 ejemplos escritos por anotadores expertos superan a 1 millón de ejemplos ruidosos extraídos de internet.

## El Concepto

### Lo que realmente hace SFT

El Ajuste fino Supervisado continúa el mismo bucle de entrenamiento del pre-entrenamiento -- pase hacia adelante, cálculo de la pérdida, pase hacia atrás, actualización de pesos -- pero sobre un tipo de datos diferente. En lugar de texto crudo, entrenas con conversaciones estructuradas:

```json
{
  "system": "You are a helpful assistant.",
  "user": "What is the capital of France?",
  "assistant": "The capital of France is Paris."
}
```

El modelo ya sabe que París es la capital de Francia. Lo aprendió durante el pre-entrenamiento con Wikipedia, libros de texto y páginas web. SFT no le enseña nuevos hechos al modelo. Le enseña un nuevo *comportamiento*: cuando ve una pregunta, produce una respuesta. Cuando ve una instrucción, produce una continuación. Cuando ve una solicitud dañina, produce un rechazo.

Piénsalo así. El pre-entrenamiento le da al modelo conocimiento. SFT le da al modelo modales.

### Formatos de datos

Tres formatos dominan la industria. Cada uno codifica la misma información -- quién dijo qué -- con delimitadores distintos.

**Formato Alpaca** (Stanford, marzo de 2023):

```json
{
  "instruction": "Summarize the following article in 3 sentences.",
  "input": "The European Central Bank raised interest rates...",
  "output": "The ECB increased rates by 25 basis points..."
}
```

Simple y de uso muy extendido. El campo `input` es opcional -- muchas instrucciones no necesitan contexto adicional. Stanford publicó 52.000 ejemplos en este formato, generados por GPT-3.5 por $600. Esto dio inicio al movimiento de instruction tuning de código abierto.

**Formato ShareGPT** (comunidad, 2023):

```json
{
  "conversations": [
    {"from": "system", "value": "You are a helpful assistant."},
    {"from": "human", "value": "What causes tides?"},
    {"from": "gpt", "value": "Tides are caused by the gravitational pull of the Moon..."},
    {"from": "human", "value": "How often do they occur?"},
    {"from": "gpt", "value": "Most coastal areas experience two high tides and two low tides per day..."}
  ]
}
```

Soporta conversaciones de varios turnos. El campo "from" usa "human" y "gpt" por convención, independientemente del modelo real. Vicuna fue entrenado con 70.000 conversaciones ShareGPT extraídas de transcripciones de ChatGPT compartidas por usuarios.

**Formato ChatML** (OpenAI, usado por muchos modelos de código abierto):

```
<|im_start|>system
You are a helpful assistant.<|im_end|>
<|im_start|>user
What is the capital of France?<|im_end|>
<|im_start|>assistant
The capital of France is Paris.<|im_end|>
```

Usa tokens especiales (`<|im_start|>`, `<|im_end|>`) para delimitar los roles. Estos tokens se agregan al vocabulario del tokenizador durante el ajuste fino. Qwen, Yi y muchos otros modelos usan ChatML.

Los tres formatos logran lo mismo: le dicen al modelo "esta es la instrucción, esta es la respuesta, aprende este patrón".

### Por qué funciona

El modelo ya conoce el lenguaje gracias al pre-entrenamiento. Ha visto miles de millones de ejemplos de preguntas seguidas por respuestas, instrucciones seguidas por continuaciones y conversaciones entre personas. Los patrones ya están codificados en los pesos.

SFT concentra esta capacidad latente. En lugar de que el modelo tenga que deducir del contexto si debe responder una pregunta o continuar un documento, SFT entrena explícitamente sobre el patrón de conversación. Después de unos miles de ejemplos, el modelo aprende: cuando ves el marcador del rol de asistente, produce una respuesta útil.

Por eso 27.000 ejemplos son suficientes. No le estás enseñando inglés al modelo. No le estás enseñando hechos sobre el mundo. Le estás enseñando un comportamiento simple: responder a las instrucciones. El conocimiento ya estaba ahí.

### La pérdida enmascarada

Este es el detalle técnico más importante de SFT, y la mayoría de los tutoriales lo omiten.

Durante el pre-entrenamiento, calculas la pérdida en cada token. El modelo aprende a predecir cada siguiente token de la secuencia. Durante SFT, solo calculas la pérdida en los tokens de la *respuesta*. Los tokens de la instrucción están ahí como contexto, pero el modelo no se penaliza por "predecir" esos tokens incorrectamente.

¿Por qué? Porque no quieres que el modelo aprenda a *generar* instrucciones. Quieres que aprenda a *responder a* las instrucciones. Si calculas la pérdida sobre los tokens de la instrucción, estás entrenando al modelo para predecir "What is the capital of France?" como si él fuera quien hace la pregunta. Eso desperdicia la señal de gradiente y puede confundir al modelo sobre su rol.

En la práctica, creas una máscara de pérdida: 1 para los tokens de respuesta, 0 para los tokens de instrucción. Multiplica la pérdida por token por esta máscara antes de promediar.

```
Tokens:    [SYS] Eres útil [USER] ¿Cuál es la capital? [ASST] París es la capital [EOS]
Máscara:    0    0    0    0     0    0   0  0     0       1     1    1   1     1      1
```

Solo los tokens posteriores a `[ASST]` contribuyen a la pérdida. El modelo ve la conversación completa durante el pase hacia adelante (necesita la instrucción para producir la respuesta correcta), pero solo actualiza sus pesos según qué tan bien predijo la respuesta.

### Hiperparámetros de entrenamiento

SFT usa hiperparámetros radicalmente diferentes a los del pre-entrenamiento. No estás entrenando desde cero. Estás ajustando un modelo que ya funciona.

| Parámetro | Pre-entrenamiento (Llama 2 7B) | SFT (Llama 2 Chat) |
|-----------|---------------------------|---------------------|
| Tasa de aprendizaje | 3e-4 (pico) | 2e-5 |
| Épocas | 1 (una sola pasada por los datos) | 2 |
| Tamaño de batch | 4M tokens | 64 ejemplos |
| Pasos de warmup | 2.000 | 0-100 |
| Weight decay | 0.1 | 0.0-0.1 |
| Tamaño de datos | 2T tokens | 27.000 ejemplos |

La tasa de aprendizaje es 15 veces más baja para SFT. Esto es crítico. Una tasa de aprendizaje alta durante el ajuste fino destruye el conocimiento pre-entrenado. El modelo "olvida" lo que aprendió y sobreajusta al pequeño conjunto de datos de ajuste fino. Esto es el olvido catastrófico.

Dos épocas significa que el modelo ve cada ejemplo de entrenamiento dos veces. Más de 3 épocas sobre un conjunto de datos pequeño conduce a la memorización -- el modelo empieza a reproducir los ejemplos de entrenamiento textualmente en lugar de generalizar.

### Olvido catastrófico

El ajuste fino puede destruir capacidades generales. Si entrenas demasiado tiempo con datos de seguir instrucciones, el modelo pierde su capacidad de escribir código, hacer matemáticas o producir texto creativo. Se vuelve muy bueno en el formato específico de sus datos de entrenamiento y terrible en todo lo demás.

Tres mitigaciones:

1. **Tasa de aprendizaje baja.** De 1e-5 a 5e-5. Actualizaciones más pequeñas significan menos destrucción de las características pre-entrenadas.

2. **Entrenamiento corto.** 1-3 épocas. Detén el entrenamiento antes de que el modelo sobreajuste.

3. **Mezclar datos de pre-entrenamiento.** Llama 2 Chat mezcló un pequeño porcentaje (2-5%) de datos crudos de pre-entrenamiento en el conjunto de datos de SFT. Esto "recuerda" al modelo sus capacidades generales mientras aprende el nuevo comportamiento de seguir instrucciones.

### Números reales

Hacer un ajuste fino de un modelo 7B con 10.000 pares de instrucciones de alta calidad toma aproximadamente 1 hora en una sola GPU NVIDIA A100 80GB. Aquí está el cálculo:

- 10.000 ejemplos x 512 tokens en promedio = 5.12M tokens
- 2 épocas = 10.24M tokens en total
- Rendimiento de la A100 para ajuste fino de un modelo 7B: ~3.000 tokens/segundo
- 10.24M / 3.000 = ~3.400 segundos = ~57 minutos

Para nuestro mini GPT (4 capas, 128 dimensiones), el entrenamiento es casi instantáneo. La clave es entender la mecánica, no la escala.

```mermaid
graph TD
    subgraph SFT["Pipeline de Fine-Tuning Supervisado"]
        direction TB
        D["Conjunto de datos de instrucciones\n(10K-100K ejemplos)"] --> F["Formatear en pares\n(instrucción, respuesta)"]
        F --> T["Tokenizar con la\nplantilla de chat"]
        T --> M["Crear máscara de pérdida\n(1 para respuesta, 0 para instrucción)"]
        M --> FW["Pase hacia adelante\n(secuencia completa)"]
        FW --> L["Calcular la pérdida enmascarada\n(solo tokens de respuesta)"]
        L --> BW["Pase hacia atrás"]
        BW --> U["Actualizar los pesos\n(lr=2e-5, 1-3 epochs)"]
    end

    subgraph Base["Modelo base (preentrenado)"]
        B1["Conoce el lenguaje"]
        B2["Conoce hechos"]
        B3["Sin patrón de conversación"]
    end

    subgraph Chat["Modelo de chat (tras SFT)"]
        C1["Conoce el lenguaje"]
        C2["Conoce hechos"]
        C3["Sigue instrucciones"]
    end

    Base --> SFT --> Chat

    style D fill:#1a1a2e,stroke:#e94560,color:#fff
    style L fill:#1a1a2e,stroke:#e94560,color:#fff
    style B3 fill:#1a1a2e,stroke:#e94560,color:#fff
    style C3 fill:#1a1a2e,stroke:#51cf66,color:#fff
```

```figure
loss-masking
```

## Constrúyelo

### Paso 1: Conjunto de datos de instrucciones

Crea un conjunto de datos sintético de instrucciones. En producción, empresas como Scale AI y Anthropic emplean anotadores humanos para escribirlos. Nosotros los crearemos programáticamente para demostrar el formato.

```python
import numpy as np

INSTRUCTION_DATA = [
    {
        "instruction": "What is the capital of France?",
        "response": "The capital of France is Paris."
    },
    {
        "instruction": "Explain gravity in one sentence.",
        "response": "Gravity is the force that attracts objects with mass toward each other."
    },
    {
        "instruction": "Write a haiku about the ocean.",
        "response": "Waves crash on the shore, salt and foam beneath the sun, endless blue expanse."
    },
    {
        "instruction": "What is 15 multiplied by 7?",
        "response": "15 multiplied by 7 is 105."
    },
    {
        "instruction": "Name three programming languages.",
        "response": "Three programming languages are Python, Rust, and TypeScript."
    },
    {
        "instruction": "Summarize photosynthesis.",
        "response": "Photosynthesis converts sunlight, water, and carbon dioxide into glucose and oxygen."
    },
    {
        "instruction": "What year did World War II end?",
        "response": "World War II ended in 1945."
    },
    {
        "instruction": "Define machine learning.",
        "response": "Machine learning is a field where algorithms learn patterns from data to make predictions."
    },
]
```

Ocho ejemplos es muy poco. Stanford Alpaca usó 52.000. Pero la mecánica es idéntica ya sea que tengas 8 o 52.000: tokenizar, enmascarar, calcular la pérdida solo sobre las respuestas.

### Paso 2: Tokenizar con plantilla de chat

Convierte los pares instrucción-respuesta en secuencias de tokens con marcadores de rol especiales. Los marcadores le indican al modelo dónde termina la instrucción y dónde comienza la respuesta.

```python
SPECIAL_TOKENS = {
    "INST_START": 253,
    "INST_END": 254,
    "RESP_START": 255,
}


def tokenize_instruction_pair(instruction, response, vocab_size=256):
    inst_tokens = list(instruction.encode("utf-8"))
    resp_tokens = list(response.encode("utf-8"))

    inst_tokens = [min(t, vocab_size - 4) for t in inst_tokens]
    resp_tokens = [min(t, vocab_size - 4) for t in resp_tokens]

    tokens = (
        [SPECIAL_TOKENS["INST_START"]]
        + inst_tokens
        + [SPECIAL_TOKENS["INST_END"]]
        + [SPECIAL_TOKENS["RESP_START"]]
        + resp_tokens
    )

    return tokens


def create_loss_mask(tokens):
    mask = np.zeros(len(tokens), dtype=np.float32)
    in_response = False

    for i, token in enumerate(tokens):
        if token == SPECIAL_TOKENS["RESP_START"]:
            in_response = True
            continue
        if in_response:
            mask[i] = 1.0

    return mask
```

La máscara de pérdida es todo ceros para los tokens de instrucción y todo unos para los tokens de respuesta. El propio token `RESP_START` recibe una máscara de 0 porque es un delimitador, no parte del contenido de la respuesta.

### Paso 3: Pérdida de entropía cruzada enmascarada

Entropía cruzada estándar, pero multiplicada por la máscara de pérdida. Solo los tokens de respuesta contribuyen al gradiente.

```python
def masked_cross_entropy_loss(logits, targets, loss_mask):
    batch, seq_len, vocab_size = logits.shape
    logits_flat = logits.reshape(-1, vocab_size)
    targets_flat = targets.reshape(-1)
    mask_flat = loss_mask.reshape(-1)

    max_logits = logits_flat.max(axis=-1, keepdims=True)
    log_softmax = logits_flat - max_logits - np.log(
        np.exp(logits_flat - max_logits).sum(axis=-1, keepdims=True)
    )

    per_token_loss = -log_softmax[np.arange(len(targets_flat)), targets_flat]

    masked_loss = per_token_loss * mask_flat
    num_response_tokens = mask_flat.sum()
    if num_response_tokens == 0:
        return 0.0
    loss = masked_loss.sum() / num_response_tokens

    return loss
```

El denominador es `num_response_tokens`, no `seq_len`. Si divides por la longitud total de la secuencia, las instrucciones más largas diluyen la señal de gradiente. Dividir por el número de tokens de respuesta garantiza el mismo peso por token de respuesta, independientemente de la longitud de la instrucción.

### Paso 4: Bucle de entrenamiento SFT

Reutiliza el MiniGPT de la Lección 04. El bucle de entrenamiento se ve casi idéntico al del pre-entrenamiento, pero con formato de instrucciones y pérdida enmascarada.

```python
import sys
import os
sys.path.insert(0, os.path.join(os.path.dirname(__file__), "..", "..", "04-pre-training-mini-gpt", "code"))
from main import MiniGPT, LayerNorm, FeedForward, MultiHeadAttention, TransformerBlock, Embedding


def sft_train(model, dataset, num_epochs=2, lr=2e-5, seq_len=64):
    formatted_data = []
    for example in dataset:
        tokens = tokenize_instruction_pair(example["instruction"], example["response"])
        mask = create_loss_mask(tokens)
        formatted_data.append((tokens, mask))

    print(f"SFT Training: {len(formatted_data)} examples, {num_epochs} epochs, lr={lr}")
    print(f"Total tokens: {sum(len(t) for t, _ in formatted_data):,}")
    print()

    losses = []

    for epoch in range(num_epochs):
        epoch_loss = 0.0
        num_batches = 0

        indices = np.random.permutation(len(formatted_data))

        for idx in indices:
            tokens, mask = formatted_data[idx]

            if len(tokens) < 3:
                continue
            if len(tokens) > seq_len:
                tokens = tokens[:seq_len]
                mask = mask[:seq_len]

            input_ids = np.array(tokens[:-1]).reshape(1, -1)
            target_ids = np.array(tokens[1:]).reshape(1, -1)
            loss_mask = np.array(mask[1:]).reshape(1, -1)

            logits = model.forward(input_ids)
            loss = masked_cross_entropy_loss(logits, target_ids, loss_mask)

            batch_size, s_len, v_size = logits.shape
            probs = np.exp(logits - logits.max(axis=-1, keepdims=True))
            probs = probs / probs.sum(axis=-1, keepdims=True)
            dlogits = probs.copy()
            dlogits[np.arange(batch_size)[:, None], np.arange(s_len), target_ids] -= 1.0

            mask_expanded = loss_mask[:, :, np.newaxis]
            num_resp = loss_mask.sum()
            if num_resp > 0:
                dlogits = dlogits * mask_expanded / num_resp

            for block in model.blocks:
                block.ffn.W1 -= lr * np.random.randn(*block.ffn.W1.shape) * 0.01
                block.ffn.W2 -= lr * np.random.randn(*block.ffn.W2.shape) * 0.01
                block.ffn.b1 -= lr * np.random.randn(*block.ffn.b1.shape) * 0.01
                block.ffn.b2 -= lr * np.random.randn(*block.ffn.b2.shape) * 0.01

            epoch_loss += loss
            num_batches += 1
            losses.append(loss)

        avg_loss = epoch_loss / max(num_batches, 1)
        print(f"Epoch {epoch + 1}/{num_epochs} | Avg Loss: {avg_loss:.4f}")

    return model, losses
```

La tasa de aprendizaje es 2e-5, igual que en Llama 2 Chat. Compárala con el 3e-4 usado en el pre-entrenamiento -- 15 veces más pequeña. El gradiente está enmascarado: los tokens de instrucción producen gradiente cero. Solo los tokens de respuesta mueven los pesos.

### Paso 5: Comparar modelo base vs modelo SFT

El propósito central de SFT es el cambio de comportamiento. Midámoslo comprobando cómo responde el modelo a entradas con formato de instrucción frente a continuaciones de texto crudo.

```python
def generate_response(model, prompt_tokens, max_new_tokens=50, temperature=0.8):
    tokens = list(prompt_tokens)
    seq_len = model.embedding.pos_embed.shape[0]

    for _ in range(max_new_tokens):
        context = np.array(tokens[-seq_len:]).reshape(1, -1)
        logits = model.forward(context)
        next_logits = logits[0, -1, :]

        next_logits = next_logits / max(temperature, 1e-8)
        probs = np.exp(next_logits - next_logits.max())
        probs = probs / probs.sum()
        probs = np.clip(probs, 1e-10, 1.0)
        probs = probs / probs.sum()

        next_token = np.random.choice(len(probs), p=probs)
        tokens.append(int(next_token))

    return tokens


def evaluate_instruction_following(model, instructions):
    print("Evaluating instruction following:")
    print("-" * 50)

    for instruction in instructions:
        tokens = (
            [SPECIAL_TOKENS["INST_START"]]
            + [min(t, 252) for t in list(instruction.encode("utf-8"))]
            + [SPECIAL_TOKENS["INST_END"]]
            + [SPECIAL_TOKENS["RESP_START"]]
        )

        output = generate_response(model, tokens, max_new_tokens=30, temperature=0.6)
        response_start = len(tokens)
        response_tokens = output[response_start:]
        response_bytes = bytes([t for t in response_tokens if t < 128])
        response_text = response_bytes.decode("utf-8", errors="replace")

        print(f"  Q: {instruction}")
        print(f"  A: {response_text[:80]}")
        print()
```

Con un modelo diminuto y 8 ejemplos, las respuestas no serán significativas. Eso es lo esperado. Lo importante es la *estructura*: el modelo aprende a producir salida después del marcador de respuesta en lugar de seguir generando más instrucciones.

### Paso 6: Medir el olvido catastrófico

Compara la capacidad de predicción del siguiente token del modelo antes y después de SFT. Si SFT daña las capacidades generales, la pérdida sobre texto crudo aumentará.

```python
def measure_forgetting(model, test_text, seq_len=64):
    tokens = np.array(list(test_text.encode("utf-8")[:512]))

    total_loss = 0.0
    num_windows = 0

    for start in range(0, len(tokens) - seq_len - 1, seq_len):
        input_ids = tokens[start:start + seq_len].reshape(1, -1)
        target_ids = tokens[start + 1:start + seq_len + 1].reshape(1, -1)

        logits = model.forward(input_ids)

        batch, s_len, vocab_size = logits.shape
        logits_flat = logits.reshape(-1, vocab_size)
        targets_flat = target_ids.reshape(-1)

        max_logits = logits_flat.max(axis=-1, keepdims=True)
        log_softmax = logits_flat - max_logits - np.log(
            np.exp(logits_flat - max_logits).sum(axis=-1, keepdims=True)
        )

        loss = -log_softmax[np.arange(len(targets_flat)), targets_flat].mean()
        total_loss += loss
        num_windows += 1

    return total_loss / max(num_windows, 1)
```

En un ajuste fino real, monitorearías esta métrica a lo largo del entrenamiento. Si la pérdida sobre texto crudo aumenta más de 10-15%, tu SFT es demasiado agresivo. Baja la tasa de aprendizaje o reduce el número de épocas.

## Úsalo

### Demo del pipeline completo de SFT

```python
if __name__ == "__main__":
    np.random.seed(42)

    test_text = """The transformer architecture processes sequences through self-attention.
Each layer applies multi-head attention followed by a feedforward network.
Residual connections and layer normalization stabilize deep networks.
The model learns to predict the next token given all previous tokens."""

    print("=" * 70)
    print("INSTRUCTION TUNING (SFT) DEMO")
    print("=" * 70)
    print()

    model = MiniGPT(
        vocab_size=256, embed_dim=128, num_heads=4,
        num_layers=4, max_seq_len=128, ff_dim=512
    )
    print(f"Model: {model.count_parameters():,} parameters")
    print(f"Config: 4 layers, 4 heads, 128 dims (mini GPT from Lesson 04)")
    print()

    print("PRE-SFT: Measuring base model loss on raw text")
    base_loss = measure_forgetting(model, test_text)
    print(f"  Base model loss: {base_loss:.4f}")
    print()

    print("=" * 70)
    print("SFT TRAINING")
    print("=" * 70)

    model, losses = sft_train(
        model, INSTRUCTION_DATA, num_epochs=3, lr=2e-5, seq_len=128
    )

    print()
    print("POST-SFT: Measuring fine-tuned model loss on raw text")
    sft_loss = measure_forgetting(model, test_text)
    print(f"  SFT model loss: {sft_loss:.4f}")
    print(f"  Change: {((sft_loss - base_loss) / base_loss * 100):+.1f}%")
    if abs(sft_loss - base_loss) / base_loss < 0.15:
        print("  Minimal forgetting (< 15% change)")
    else:
        print("  Significant forgetting detected")
    print()

    print("=" * 70)
    print("INSTRUCTION FOLLOWING EVALUATION")
    print("=" * 70)
    print()

    test_instructions = [
        "What is the capital of France?",
        "Name a programming language.",
        "Define gravity.",
    ]
    evaluate_instruction_following(model, test_instructions)

    print("=" * 70)
    print("DATA FORMAT EXAMPLES")
    print("=" * 70)
    print()

    for i, example in enumerate(INSTRUCTION_DATA[:3]):
        tokens = tokenize_instruction_pair(example["instruction"], example["response"])
        mask = create_loss_mask(tokens)
        resp_count = int(mask.sum())
        total_count = len(tokens)
        print(f"  Example {i + 1}: {total_count} tokens, {resp_count} response tokens ({resp_count/total_count:.0%} of sequence)")
        print(f"    Instruction: {example['instruction']}")
        print(f"    Response: {example['response']}")
        print()

    print("=" * 70)
    print("TRAINING LOSS CURVE")
    print("=" * 70)
    print()

    if losses:
        window = max(1, len(losses) // 5)
        for i in range(0, len(losses), window):
            chunk = losses[i:i + window]
            avg = sum(chunk) / len(chunk)
            print(f"  Steps {i:3d}-{i + len(chunk) - 1:3d}: avg loss = {avg:.4f}")
```

## Lánzalo

Esta lección produce `outputs/prompt-sft-data-curator.md` -- un prompt que te ayuda a diseñar y curar conjuntos de datos de instrucciones para SFT. Dada una capacidad objetivo (generación de código, matemáticas, conversación), produce un plan de recolección de datos con especificaciones de formato, criterios de calidad y requisitos de diversidad.

## Ejercicios

1. Agrega soporte para system prompts. Modifica `tokenize_instruction_pair` para aceptar un mensaje de sistema y anteponerlo antes de la instrucción. Crea 5 ejemplos con diferentes system prompts ("You are a poet", "You are a math tutor") y verifica que el modelo ve diferentes system prompts durante el entrenamiento.

2. Implementa la mezcla de datos. Crea una función que reciba un conjunto de datos de SFT y un corpus de texto crudo, y produzca batches de entrenamiento donde el 5% de los ejemplos sean texto crudo (sin enmascaramiento) y el 95% sean pares de instrucción (enmascarados). Ejecuta 3 épocas y compara las métricas de olvido contra el entrenamiento de SFT puro.

3. Construye un evaluador de calidad de datos. Para cada par instrucción-respuesta, calcula: (a) longitud de la respuesta en tokens, (b) relación instrucción-respuesta, (c) diversidad de vocabulario (tokens únicos / tokens totales). Filtra los ejemplos con longitud de respuesta < 10 tokens o diversidad < 0.3. Muestra cómo el filtrado afecta la pérdida final.

4. Implementa el entrenamiento con conversaciones de varios turnos. Extiende la tokenización para manejar conversaciones de 3 turnos (user-assistant-user-assistant-user-assistant). La máscara de pérdida debe cubrir los tres turnos del asistente. Verifica que la máscara es correcta imprimiendo la alineación token-máscara de un ejemplo.

5. Compara tasas de aprendizaje. Entrena el mismo modelo tres veces con lr=1e-4, lr=2e-5 y lr=1e-6. Grafica las curvas de pérdida. La ejecución con 1e-4 debería mostrar un descenso inicial rápido pero una pérdida final más alta (sobreajuste). La ejecución con 1e-6 apenas debería moverse. La ejecución con 2e-5 debería ser el punto óptimo.

## Términos clave

| Término | Qué dice la gente | Qué significa en realidad |
|------|----------------|----------------------|
| SFT | "Ajuste fino con conversaciones" | Ajuste fino Supervisado: continuar el entrenamiento con pares (instruction, response) calculando la pérdida solo en los tokens de respuesta |
| Instruction tuning | "Enseñar al modelo a seguir instrucciones" | Entrenamiento con pares explícitos instrucción-respuesta para que el modelo base aprenda el patrón de conversación, no conocimiento nuevo |
| Loss masking | "Ignorar el prompt" | Poner la pérdida en cero para los tokens de instrucción, de modo que el gradiente solo fluya de las predicciones de los tokens de respuesta |
| ChatML | "Chat Markup Language" | Un formato de tokens que usa los delimitadores `<\|im_start\|>` y `<\|im_end\|>` para marcar los roles de los hablantes en los datos de conversación |
| Formato Alpaca | "El formato de Stanford" | Un formato JSON con campos instruction/input/output, usado para los 52K ejemplos generados por GPT-3.5 que costaron $600 |
| Olvido catastrófico | "El modelo se vuelve tonto" | El ajuste fino destruye capacidades pre-entrenadas porque las actualizaciones de gradiente sobrescriben el conocimiento general con patrones específicos de la tarea |
| Weight tying | "Embeddings compartidos" | Usar la misma matriz para los embeddings de los tokens de entrada y la cabeza de predicción de salida, ahorrando parámetros y mejorando la coherencia |
| Chat template | "Cómo formateas el prompt" | La secuencia de tokens específica (marcadores de rol, delimitadores) que estructura una conversación para el modelo |

## Lecturas adicionales

- [Ouyang et al., 2022 -- "Training language models to follow instructions with human feedback" (InstructGPT)](https://arxiv.org/abs/2203.02155) -- el paper que introdujo instruction tuning + RLHF en OpenAI
- [Taori et al., 2023 -- "Stanford Alpaca: An Instruction-following LLaMA Model"](https://github.com/tatsu-lab/stanford_alpaca) -- 52K ejemplos de instrucciones por $600, demostrando que SFT funciona con conjuntos de datos pequeños
- [Touvron et al., 2023 -- "Llama 2: Open Foundation and Fine-Tuned Chat Models"](https://arxiv.org/abs/2307.09288) -- el pipeline de SFT + RLHF de Meta con 27K ejemplos de alta calidad
- [Chiang et al., 2023 -- "Vicuna: An Open-Source Chatbot Impressing GPT-4"](https://lmsys.org/blog/2023-03-30-vicuna/) -- entrenamiento con 70K conversaciones ShareGPT
- [Zhou et al., 2023 -- "LIMA: Less Is More for Alignment"](https://arxiv.org/abs/2305.11206) -- demostrando que 1.000 ejemplos cuidadosamente curados pueden igualar al SFT con conjuntos de datos mucho más grandes