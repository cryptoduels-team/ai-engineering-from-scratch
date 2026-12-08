---
id: bert-gpt-t5
title: BERT, GPT and T5 Compared
code: BG
subtitle: Encoder-only, decoder-only and encoder-decoder side by side. Objectives, masks, blocks, decoding and when to pick each.
hue: 32
sources: phases/07-transformers-deep-dive/05-full-transformer, phases/07-transformers-deep-dive/06-bert-masked-language-modeling, phases/07-transformers-deep-dive/07-gpt-causal-language-modeling, phases/07-transformers-deep-dive/08-t5-bart-encoder-decoder
source_hash: 074f078a03208c41
---

## Tres familias lado a lado
type: comparison
from: phases/07-transformers-deep-dive/05-full-transformer/docs/en.md, phases/07-transformers-deep-dive/06-bert-masked-language-modeling/docs/en.md, phases/07-transformers-deep-dive/07-gpt-causal-language-modeling/docs/en.md, phases/07-transformers-deep-dive/08-t5-bart-encoder-decoder/docs/en.md

| Factor | BERT | GPT | T5 / BART |
|---|---|---|---|
| Stack | Solo encoder | Solo decoder | Encoder y decoder |
| Attention | Bidireccional, sin máscara | Máscara triangular causal | Encoder bidireccional, decoder causal |
| Cross-attention | Ninguna | Ninguna | Q del decoder, K/V del encoder |
| Objetivo | MLM sobre 15% de tokens | Next token, shift de uno | Span corruption o denoising |
| Predice | $P(x_{\text{masked}} \mid x_{\text{unmasked}})$ | $P(x_t \mid x_{<t})$ | Spans target o la secuencia limpia |
| Genera texto | No | Sí, token por token | Sí, desde el output del encoder |
| Mejor para | Clasificación, retrieval, NER | Chat, código, razonamiento | Traducción, speech to text |
| Ejemplos | BERT, DeBERTa, ModernBERT | GPT, Llama, Qwen | T5, BART, Whisper |

## Cableado del block
type: architecture
from: phases/07-transformers-deep-dive/05-full-transformer/docs/en.md, phases/07-transformers-deep-dive/08-t5-bart-encoder-decoder/docs/en.md

```arch
node | src | 1,1 | Source tokens | embed + position | client
node | enc | 2,1 | Encoder block | LN, self MHA, LN, FFN | process
node | encout | 3,1 | Encoder output | (N_src, d_model), runs once | store
node | tgt | 1,2 | Target tokens | shift by one | client
node | self | 2,2 | Masked self-attention | sublayer 1 | process
node | cross | 3,2 | Cross-attention | sublayer 2 | process
node | ffn | 4,2 | FFN | sublayer 3 | process
node | logits | 4,1 | Next-token logits | final LN + projection | model
edge | src | enc |
edge | enc | encout |
edge | tgt | self |
edge | self | cross |
edge | encout | cross | K, V
edge | cross | ffn |
edge | ffn | logits |
```

## Un forward pass encoder-decoder
type: flow
from: phases/07-transformers-deep-dive/05-full-transformer/docs/en.md, phases/07-transformers-deep-dive/05-full-transformer/code/main.py, phases/07-transformers-deep-dive/08-t5-bart-encoder-decoder/docs/en.md

1. **Embed**: los tokens se vuelven vectores. Agrega RoPE o una señal de posición sinusoidal.
2. **Encoder**: cada block corre self-attention pre-norm, y luego FFN pre-norm, cada uno con residual.
3. **Output del encoder**: el encoder corre una vez por input. Cachealo para inputs largos.
4. **Self-attention del decoder**: enmascarada, así la posición `i` solo ve posiciones hasta `i`.
5. **Cross-attention del decoder**: el único lugar donde la información del encoder entra al decoder.
6. **FFN del decoder**: luego un LN final antes de la proyección de output.
7. **Check**: una fuente de 6 tokens y un target de 5 dan output de forma `(5, vocab)`.

## Tareas en el código de las lecciones
type: task-table
from: phases/07-transformers-deep-dive/05-full-transformer/code/main.py, phases/07-transformers-deep-dive/06-bert-masked-language-modeling/code/main.py, phases/07-transformers-deep-dive/07-gpt-causal-language-modeling/code/main.py, phases/07-transformers-deep-dive/08-t5-bart-encoder-decoder/code/main.py

| Tarea | Código |
|---|---|
| Máscara 80/10/10 de BERT | `create_mlm_batch(tokens, vocab_size)` |
| Enmascarar palabras enteras | `whole_word_mlm(tokens, spans, vocab_size)` |
| Máscara causal de GPT | `causal_mask(n)` |
| Loss de next token | `cross_entropy_shifted(logits, target_ids)` |
| Span corruption de T5 | `corrupt_spans(tokens, mask_rate=0.15)` |
| Reconstruir el original | `round_trip(source, target)` |
| Un block encoder | `encoder_block(x, p)` |
| Un block decoder | `decoder_block(x, enc_out, p)` |

## Carga cada familia
type: annotated-code
lang: python
from: phases/07-transformers-deep-dive/06-bert-masked-language-modeling/docs/en.md, phases/07-transformers-deep-dive/07-gpt-causal-language-modeling/docs/en.md, phases/07-transformers-deep-dive/08-t5-bart-encoder-decoder/docs/en.md

```python
tok = AutoTokenizer.from_pretrained("answerdotai/ModernBERT-base")
model = AutoModel.from_pretrained("answerdotai/ModernBERT-base")
out = model(**inputs).last_hidden_state   # (1, N, 768), embeddings only
model = AutoModelForCausalLM.from_pretrained("<model>")
out = model.generate(**inputs, max_new_tokens=64,
    temperature=0.7, top_p=0.9, do_sample=True)   # sample a reply
model = T5ForConditionalGeneration.from_pretrained("google/flan-t5-base")
inputs = tok("translate English to French: <text>", return_tensors="pt")   # task name in the input
out = model.generate(**inputs, max_new_tokens=32)
print(tok.decode(out[0], skip_special_tokens=True))
```

## Objetivos de pretraining
type: concepts
from: phases/07-transformers-deep-dive/06-bert-masked-language-modeling/docs/en.md, phases/07-transformers-deep-dive/07-gpt-causal-language-modeling/docs/en.md, phases/07-transformers-deep-dive/08-t5-bart-encoder-decoder/docs/en.md

- **MLM**: selecciona 15% de tokens. El 80% pasa a `[MASK]`, 10% aleatorio, 10% sin cambio.
- **Labels**: el token original en las posiciones seleccionadas. -100 en todas las demás.
- **NSP**: predecir si la oración B sigue a la A. RoBERTa mostró que perjudicaba. Los encoders modernos la saltan.
- **Causal LM**: input `[t1, t2, t3]`, targets `[t2, t3, t4]`. Suma $-\log P$ sobre las posiciones.
- **Máscara causal**: $M_{ij} = 0$ si $j \le i$, si no $-\infty$. Agrégala antes del softmax.
- **Span corruption**: spans de longitud media 3, 15% del total, cada uno reemplazado por `<extra_id_0>`, `<extra_id_1>`.
- **Target de T5**: solo los spans corrompidos, cada uno tras su sentinela.
- **BART**: cinco funciones de ruido. El decoder reconstruye la secuencia original completa.

## Estrategias de decoding
type: command-table
from: phases/07-transformers-deep-dive/07-gpt-causal-language-modeling/docs/en.md, phases/07-transformers-deep-dive/07-gpt-causal-language-modeling/code/main.py, phases/07-transformers-deep-dive/08-t5-bart-encoder-decoder/docs/en.md

| Comando | Qué hace |
|---|---|
| `sample_greedy(probs)` | Argmax en cada paso. Code completion, tareas deterministas |
| `sample_temperature(logits, t, rng)` | Divide los logits por T. T más alta da más diversidad |
| `sample_top_k(logits, k, rng)` | Muestrea solo de los top k tokens |
| `sample_top_p(logits, p, rng)` | El conjunto más pequeño con probabilidad acumulada al menos p |
| `sample_min_p(logits, min_p, rng)` | Conserva tokens con `p >= min_p * max_p` |
| Beam search | Ancho 4 a 5 para traducción y summarization |
| Speculative decoding | Un modelo draft propone N tokens. El modelo grande verifica |

## Block: 2017 contra 2026
type: comparison
from: phases/07-transformers-deep-dive/05-full-transformer/docs/en.md

| Componente | Block 2017 | Block 2026 |
|---|---|---|
| Normalización | LayerNorm, post-norm | RMSNorm, pre-norm |
| Activación del FFN | ReLU | SwiGLU |
| Expansión del FFN | 4× | 2.6× (tres matrices) |
| Posición | Absoluta sinusoidal | RoPE |
| Attention | MHA completa | GQA (o MLA) |
| Términos de bias | Sí | No |

## Valores por defecto en el código
type: defaults
from: phases/07-transformers-deep-dive/05-full-transformer/code/main.py, phases/07-transformers-deep-dive/06-bert-masked-language-modeling/code/main.py, phases/07-transformers-deep-dive/07-gpt-causal-language-modeling/code/main.py, phases/07-transformers-deep-dive/08-t5-bart-encoder-decoder/code/main.py

| Ajuste | Valor por defecto | Nota |
|---|---|---|
| `mask_prob` | 0.15 | Tasa de selección de BERT |
| `IGNORE_INDEX` | -100 | Label en posiciones no seleccionadas |
| `mask_rate` | 0.15 | Porción de tokens en spans para T5 |
| `mean_span` | 3.0 | Longitud media de span de T5 |
| `mask_token` | `<mask>` | Token de máscara e infill de BART |
| eps de `layer_norm` | 1e-5 | Resta la media |
| eps de `rms_norm` | 1e-6 | Sin sustracción de media |
| `temperature` | 1.0 | `softmax`, top-k, top-p, min-p |

## Cuándo usar cada familia
type: tips
from: phases/07-transformers-deep-dive/05-full-transformer/docs/en.md, phases/07-transformers-deep-dive/06-bert-masked-language-modeling/docs/en.md, phases/07-transformers-deep-dive/07-gpt-causal-language-modeling/docs/en.md, phases/07-transformers-deep-dive/08-t5-bart-encoder-decoder/docs/en.md

- Usa BERT para clasificación, embeddings, NER, NLI y rerankers de RAG. Corre 5 a 10× más rápido por token que los decoders.
- No uses BERT para generación. El encoder no puede producir tokens autorregresivamente.
- Usa GPT para generación, chat, código y razonamiento. Solo-decoder escala más limpio.
- Usa min-p + temperature 0.7 como default para modelos de pesos abiertos.
- Usa T5 o BART cuando el input sea una secuencia fuente clara: traducción, speech, tareas estructuradas.
- Usa beam search con un encoder-decoder. La distribución de output es más estrecha que en chat.
- Summarization y extraction funcionan tanto con encoder-decoder como con decoder-only.

## Solución de problemas
type: troubleshooting
from: phases/07-transformers-deep-dive/05-full-transformer/docs/en.md, phases/07-transformers-deep-dive/06-bert-masked-language-modeling/docs/en.md, phases/07-transformers-deep-dive/07-gpt-causal-language-modeling/docs/en.md, phases/07-transformers-deep-dive/08-t5-bart-encoder-decoder/docs/en.md

| Síntoma | Causa | Arreglo |
|---|---|---|
| El modelo falla sin `[MASK]` al fine-tunear | Entrenado con 100% `[MASK]` | Usa la regla 80/10/10 |
| El modelo hace trampa mirando la respuesta | Sin máscara causal | Agrega el triángulo `-inf` antes del softmax |
| Los pesos del futuro no son exactamente cero | El softmax nunca emite un cero exacto | Pon `-inf` en los scores del futuro |
| Los gradientes se desvanecen en un stack profundo | Sin conexiones residuales | Usa `x + sublayer(x)` |
| Las activaciones explotan tras 12 capas | Post-norm | Cambia a pre-norm |
| El span corrompido no se reconstruye | Off-by-one en la contabilidad de spans | Corre el chequeo round-trip |
| Decode lento en inputs largos | El encoder corre de nuevo en cada paso | Cachea el output del encoder |

## Preguntas
type: qa
from: phases/07-transformers-deep-dive/05-full-transformer/docs/en.md, phases/07-transformers-deep-dive/06-bert-masked-language-modeling/docs/en.md, phases/07-transformers-deep-dive/07-gpt-causal-language-modeling/docs/en.md, phases/07-transformers-deep-dive/08-t5-bart-encoder-decoder/docs/en.md

- **¿Por qué BERT puede usar el contexto derecho?** El encoder no tiene máscara causal.
- **¿Por qué el training de GPT es paralelo?** Un pasada da N losses de next-token. El inference sigue siendo serial.
- **¿Cuántos params tiene un block?** La MHA es `4 · d²`. El FFN SwiGLU es ~`3rd²`.
- **¿Por qué el pretraining de T5 es más barato que el de BART?** T5 decodea solo los spans. BART decodea la secuencia completa.
- **¿Los modelos de embedding son BERT?** Sí. Mismo encoder, loss contrastiva.