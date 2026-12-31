# T5 y BART: modelos con codificador y decodificador

> Los encoders entienden. Los decoders generan. Vuelve a unirlos y obtienes un modelo construido para tareas de entrada → salida: traducir, resumir, reescribir, transcribir.

**Tipo:** Aprender
**Lenguajes:** Python, Rust
**Prerrequisitos:** Fase 7 · 05 (Full Transformer), Fase 7 · 06 (BERT), Fase 7 · 07 (GPT)
**Tiempo:** ~45 minutos

## El problema

GPT, de tipo decoder-only, y BERT, de tipo encoder-only, simplifican cada uno la arquitectura de 2017 con un objetivo distinto. Pero muchas tareas son por naturaleza de entrada-salida:

- Traducción: inglés → francés.
- Resumen: artículo de 5.000 tokens → resumen de 200 tokens.
- Reconocimiento de voz: tokens de audio → tokens de texto.
- Extracción estructurada: prosa → JSON.

Para estas tareas, encoder-decoder es el encaje más natural. El encoder produce una representación densa de la fuente. El decoder genera la salida, aplicando cross-attention sobre esa representación en cada paso. El entrenamiento es shift-by-one en el lado de la salida. La misma pérdida que GPT, solo que condicionada a la salida del encoder.

Dos artículos definieron el manual actual:

1. **T5** (Raffel et al. 2019). "Text-to-Text Transfer Transformer." Cada tarea de PLN reformulada como texto de entrada, texto de salida. Una sola arquitectura, un solo vocabulario, una sola pérdida. Preentrenado con predicción de segmentos enmascarados (corrompe segmentos en la entrada, los decodifica en la salida).
2. **BART** (Lewis et al. 2019). "Bidirectional and Auto-Regressive Transformer." Autoencoder para denoising: corrompe la entrada de varias formas (barajar, enmascarar, borrar, rotar) y pide al decoder que reconstruya el original.

En 2026 el formato encoder-decoder sigue vivo donde la estructura de la entrada importa:

- Whisper (voz → texto).
- La pila de traducción de Google.
- Algunos modelos de completado/reparación de código que tienen estructuras diferenciadas de contexto y edición.
- Flan-T5 y variantes para tareas de razonamiento estructurado.

El decoder-only se llevó el protagonismo, pero el encoder-decoder nunca desapareció.

## El concepto

![Codificador y decodificador con atención cruzada](../assets/encoder-decoder.svg)

### El bucle forward

```
source tokens ─▶ encoder ─▶ (N_src, d_model)  ──┐
                                                 │
target tokens ─▶ decoder block                   │
                 ├─▶ masked self-attention       │
                 ├─▶ cross-attention ◀───────────┘
                 └─▶ FFN
                ↓
              next-token logits
```

Lo crucial: el encoder se ejecuta una vez por entrada. El decoder se ejecuta de forma autorregresiva, pero aplica cross-attention a la *misma* salida del encoder en cada paso. Cachear la salida del encoder es una aceleración gratuita para entradas largas.

### Preentrenamiento de T5 — corrupción de segmentos

Elige segmentos aleatorios de la entrada (longitud media de 3 tokens, 15% del total). Reemplaza cada segmento por un centinela único: `<extra_id_0>`, `<extra_id_1>`, etc. El decoder emite solo los segmentos corrompidos, con su prefijo centinela:

```
origen: The quick <extra_id_0> fox jumps <extra_id_1> dog
objetivo: <extra_id_0> brown <extra_id_1> over the lazy
```

Señal más barata que predecir la secuencia completa. Competitivo con MLM (BERT) y prefix-LM (UniLM) en las ablaciones del artículo de T5.

### Preentrenamiento de BART — denoising con múltiples ruidos

BART prueba cinco funciones de ruido:

1. Enmascaramiento de tokens.
2. Eliminación de tokens.
3. Text infilling (se enmascara un segmento y el decoder inserta la longitud correcta).
4. Permutación de oraciones.
5. Rotación del documento.

Combinar text infilling + permutación de oraciones dio los mejores resultados downstream. El decoder siempre reconstruye el original. La salida de BART es la secuencia completa, no solo los segmentos corrompidos, así que el cómputo de preentrenamiento es mayor que el de T5.

### Inferencia

La misma generación autorregresiva que GPT. Aplican greedy / beam / muestreo top-p. Beam search (anchura 4–5) es el estándar en traducción y resumen, porque la distribución de salida es más estrecha que la de chat.

### Cuándo elegir cada variante en 2026

| Tarea | ¿Encoder-decoder? | Por qué |
|------|------------------|-----|
| Traducción | Sí, normalmente | Secuencia fuente clara; distribución de salida fija; beam search funciona |
| Voz a texto | Sí (Whisper) | La modalidad de entrada difiere de la salida; el encoder moldea las características del audio |
| Chat / razonamiento | No, decoder-only | No hay "entrada" persistente — la conversación es la secuencia |
| Completado de código | Normalmente no | Ganan los decoder-only con contexto largo; los modelos de código como Qwen 2.5 Coder son decoder-only |
| Resumen | Ambos funcionan | BART y PEGASUS superaron a los baselines decoder-only anteriores; los LLM decoder-only modernos los igualan |
| Extracción estructurada | Ambos | T5 es limpio porque "texto → texto" absorbe cualquier formato de salida |

La tendencia desde ~2022: decoder-only va tomando tareas que antes eran territorio de encoder-decoder porque (a) los LLM decoder-only afinados con instrucciones generalizan a cualquier cosa vía prompting, (b) una arquitectura escala más fácil que dos, (c) RLHF asume un decoder. El encoder-decoder se mantiene donde la modalidad de entrada difiere (voz, imágenes) o donde importa la calidad del beam search.

```figure
encoder-decoder
```

## Constrúyelo

Véase `code/main.py`. Implementamos corrupción de segmentos al estilo T5 para un corpus de juguete — la pieza más útil de esta lección, porque aparece en toda receta de preentrenamiento encoder-decoder desde entonces.

### Paso 1: corrupción de segmentos

```python
def corrupt_spans(tokens, mask_rate=0.15, mean_span=3.0, rng=None):
    """Pick spans summing to ~mask_rate of tokens. Return (corrupted_input, target)."""
    n = len(tokens)
    n_mask = max(1, int(n * mask_rate))
    n_spans = max(1, int(round(n_mask / mean_span)))
    ...
```

El formato del objetivo es la convención de T5: `<sent0> span0 <sent1> span1 ...`. La entrada corrompida intercala los tokens sin cambios con los tokens centinela en las posiciones de los segmentos.

### Paso 2: verificar la ida y vuelta

Dada la entrada corrompida y el objetivo, reconstruye la oración original. Si tu corrupción es reversible, el paso forward está bien definido. Es una comprobación de sanidad — el entrenamiento real nunca hace esto, pero la prueba es barata y detecta errores off-by-one en la contabilidad de tus segmentos.

### Paso 3: ruido de BART

Cinco funciones: `token_mask`, `token_delete`, `text_infill`, `sentence_permute`, `document_rotate`. Compón dos de ellas y muestra el resultado.

## Úsalo

Referencia de HuggingFace:

```python
from transformers import T5ForConditionalGeneration, T5Tokenizer
tok = T5Tokenizer.from_pretrained("google/flan-t5-base")
model = T5ForConditionalGeneration.from_pretrained("google/flan-t5-base")

inputs = tok("translate English to French: Attention is all you need.", return_tensors="pt")
out = model.generate(**inputs, max_new_tokens=32)
print(tok.decode(out[0], skip_special_tokens=True))
```

El truco de T5: el nombre de la tarea va dentro del texto de entrada. El mismo modelo maneja decenas de tareas porque cada tarea es texto de entrada, texto de salida. En 2026 este patrón lo han generalizado los modelos decoder-only afinados con instrucciones, pero T5 lo codificó primero.

## Publícalo

Véase `outputs/skill-seq2seq-picker.md`. La skill elige entre encoder-decoder y decoder-only para una tarea nueva según la estructura de entrada-salida, la latencia y los objetivos de calidad.

## Ejercicios

1. **Fácil.** Ejecuta `code/main.py`, aplica corrupción de segmentos a una oración de 30 tokens y verifica que concatenar los tokens de la fuente que no son centinelas con los segmentos del objetivo decodificados reproduce el original.
2. **Medio.** Implementa el ruido `text_infill` de BART: reemplaza segmentos aleatorios por un único token `<mask>`, y el decoder debe inferir la longitud correcta del segmento además de su contenido. Muestra un ejemplo.
3. **Difícil.** Afin `flan-t5-small` con un corpus diminuto de inglés → pig-Latin (200 pares). Mide BLEU en un conjunto reservado de 50 pares. Compara con afinar `Llama-3.2-1B` sobre los mismos datos con el mismo cómputo.

## Términos clave

| Término | Lo que dice la gente | Lo que significa en realidad |
|------|-----------------|-----------------------|
| Encoder-decoder | "Transformer seq2seq" | Dos pilas: encoder bidireccional para la entrada, decoder causal con cross-attention para la salida. |
| Cross-attention | "Donde la fuente habla con el objetivo" | Q del decoder × K/V del encoder. El único lugar donde la información del encoder entra en el decoder. |
| Span corruption | "El truco de preentrenamiento de T5" | Reemplazar segmentos aleatorios por tokens centinela; el decoder emite esos segmentos. |
| Denoising objective | "El juego de BART" | Aplicar una función de ruido a la entrada y entrenar al decoder para reconstruir la secuencia limpia. |
| Sentinel token | "El marcador de posición `<extra_id_N>`" | Tokens especiales que etiquetan los segmentos corrompidos en la fuente y los reetiquetan en el objetivo. |
| Flan | "T5 instruction-tuned" | T5 afinado en >1.800 tareas; hizo que el encoder-decoder fuera competitivo en seguimiento de instrucciones. |
| Beam search | "Estrategia de decodificación" | Conservar las top-k secuencias parciales en cada paso; estándar para traducción/resumen. |
| Teacher forcing | "Entrada en tiempo de entrenamiento" | Durante el entrenamiento, se alimenta al decoder con el token de salida previo real, no con el muestreado. |

## Lecturas adicionales

- [Raffel et al. (2019). Exploring the Limits of Transfer Learning with a Unified Text-to-Text Transformer](https://arxiv.org/abs/1910.10683) — T5.
- [Lewis et al. (2019). BART: Denoising Sequence-to-Sequence Pre-training for Natural Language Generation, Translation, and Comprehension](https://arxiv.org/abs/1910.13461) — BART.
- [Chung et al. (2022). Scaling Instruction-Finetuned Language Models](https://arxiv.org/abs/2210.11416) — Flan-T5.
- [Radford et al. (2022). Robust Speech Recognition via Large-Scale Weak Supervision](https://arxiv.org/abs/2212.04356) — Whisper, el encoder-decoder canónico de 2026.
- [HuggingFace `modeling_t5.py`](https://github.com/huggingface/transformers/blob/main/src/transformers/models/t5/modeling_t5.py) — implementación de referencia.