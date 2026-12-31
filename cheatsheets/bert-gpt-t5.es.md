---
id: bert-gpt-t5
title: BERT, GPT and T5 Compared
code: BG
subtitle: Compara modelos con codificador, con decodificador o con ambos. Objetivos, máscaras, bloques y decodificación.
hue: 32
sources: phases/07-transformers-deep-dive/05-full-transformer, phases/07-transformers-deep-dive/06-bert-masked-language-modeling, phases/07-transformers-deep-dive/07-gpt-causal-language-modeling, phases/07-transformers-deep-dive/08-t5-bart-encoder-decoder
source_hash: 074f078a03208c41
---

## Estrategias de decodificación
type: command-table
from: phases/07-transformers-deep-dive/07-gpt-causal-language-modeling/docs/en.md, phases/07-transformers-deep-dive/07-gpt-causal-language-modeling/code/main.py, phases/07-transformers-deep-dive/08-t5-bart-encoder-decoder/docs/en.md

| Comando | Qué hace |
|---|---|
| `sample_greedy(probs)` | Argmax en cada paso. Autocompletado de código, tareas deterministas |
| `sample_temperature(logits, t, rng)` | Divide los logits por T. Una T más alta da más diversidad |
| `sample_top_k(logits, k, rng)` | Muestrea solo de los k tokens principales |
| `sample_top_p(logits, p, rng)` | El conjunto más pequeño con probabilidad acumulada al menos p |
| `sample_min_p(logits, min_p, rng)` | Conserva tokens con `p >= min_p * max_p` |
| Búsqueda por haz | Ancho 4 a 5 para traducción y resumen |
| Decodificación especulativa | Un modelo borrador propone N tokens. El modelo grande los verifica |

## Cuándo usar cada familia
type: tips
from: phases/07-transformers-deep-dive/05-full-transformer/docs/en.md, phases/07-transformers-deep-dive/06-bert-masked-language-modeling/docs/en.md, phases/07-transformers-deep-dive/07-gpt-causal-language-modeling/docs/en.md, phases/07-transformers-deep-dive/08-t5-bart-encoder-decoder/docs/en.md

- Usa BERT para clasificación, embeddings, NER, NLI y rerankers de RAG. Se ejecuta de 5 a 10× más rápido por token que los decodificadores.
- No uses BERT para generación. El codificador no puede producir tokens autorregresivamente.
- Usa GPT para generación, chat, código y razonamiento. El modelo solo-decodificador escala mucho más limpio.
- Usa min-p + temperature 0.7 como valor por defecto para modelos de pesos abiertos.
- Usa T5 o BART cuando la entrada sea una secuencia fuente clara: traducción, voz, tareas estructuradas.
- Usa búsqueda por haz con un codificador-decodificador. La distribución de salida es más estrecha que en chat.
- La summarización y la extracción funcionan tanto con codificador-decodificador como con modelos solo de decodificador.

## Bloque: 2017 contra 2026
type: comparison
from: phases/07-transformers-deep-dive/05-full-transformer/docs/en.md

| Componente | Block 2017 | Block 2026 |
|---|---|---|
| Normalización | LayerNorm, post-norm | RMSNorm, pre-norm |
| Activación del FFN | ReLU | SwiGLU |
| Expansión del FFN | 4× | 2.6× (tres matrices) |
| Posición | Absoluta sinusoidal | RoPE |
| Atención | MHA completa | GQA (o MLA) |
| Términos de sesgo | Sí | No |

## Solución de problemas
type: troubleshooting
from: phases/07-transformers-deep-dive/05-full-transformer/docs/en.md, phases/07-transformers-deep-dive/06-bert-masked-language-modeling/docs/en.md, phases/07-transformers-deep-dive/07-gpt-causal-language-modeling/docs/en.md, phases/07-transformers-deep-dive/08-t5-bart-encoder-decoder/docs/en.md

| Síntoma | Causa | Arreglo |
|---|---|---|
| El modelo falla sin `[MASK]` al hacer ajuste fino | Entrenado con 100% `[MASK]` | Usa la regla 80/10/10 |
| El modelo hace trampa mirando la respuesta | Sin máscara causal | Agrega el triángulo `-inf` antes del softmax |
| Los pesos del futuro no son exactamente cero | El softmax nunca emite un cero exacto | Pon `-inf` en los puntajes del futuro |
| Los gradientes se desvanecen en un apilamiento profundo | Sin conexiones residuales | Usa `x + sublayer(x)` |
| Las activaciones explotan tras 12 capas | Post-norm | Cambia a pre-norm |
| El span corrupto no se reconstruye | Error de uno en la contabilidad de spans | Ejecuta la comprobación de ida y vuelta |
| Decodificación lenta en entradas largas | El codificador se ejecuta de nuevo en cada paso | Almacena en caché la salida del codificador |

## Carga cada familia
type: annotated-code
lang: python
from: phases/07-transformers-deep-dive/06-bert-masked-language-modeling/docs/en.md, phases/07-transformers-deep-dive/07-gpt-causal-language-modeling/docs/en.md, phases/07-transformers-deep-dive/08-t5-bart-encoder-decoder/docs/en.md

```python
tok = AutoTokenizer.from_pretrained("answerdotai/ModernBERT-base")
model = AutoModel.from_pretrained("answerdotai/ModernBERT-base")
out = model(**inputs).last_hidden_state   # (1, N, 768), solo embeddings
model = AutoModelForCausalLM.from_pretrained("<model>")
out = model.generate(**inputs, max_new_tokens=64,
    temperature=0.7, top_p=0.9, do_sample=True)   # muestrea una respuesta
model = T5ForConditionalGeneration.from_pretrained("google/flan-t5-base")
inputs = tok("translate English to French: <text>", return_tensors="pt")   # nombre de la tarea en la entrada
out = model.generate(**inputs, max_new_tokens=32)
print(tok.decode(out[0], skip_special_tokens=True))
```

## Conexiones del bloque
type: architecture
from: phases/07-transformers-deep-dive/05-full-transformer/docs/en.md, phases/07-transformers-deep-dive/08-t5-bart-encoder-decoder/docs/en.md

```arch
node | src | 1,1 | Tokens de origen | embedding + posición | client
node | enc | 2,1 | Bloque del codificador | LN, autoatención multi-cabeza, LN, FFN | process
node | encout | 3,1 | Salida del codificador | (N_src, d_model), se ejecuta una vez | store
node | tgt | 1,2 | Tokens objetivo | desplazados uno | client
node | self | 2,2 | Autoatención enmascarada | subcapa 1 | process
node | cross | 3,2 | Atención cruzada | subcapa 2 | process
node | ffn | 4,2 | FFN | subcapa 3 | process
node | logits | 4,1 | Logits del siguiente token | LN final + proyección | model
edge | src | enc |
edge | enc | encout |
edge | tgt | self |
edge | self | cross |
edge | encout | cross | K, V
edge | cross | ffn |
edge | ffn | logits |
```

## Preguntas
type: qa
from: phases/07-transformers-deep-dive/05-full-transformer/docs/en.md, phases/07-transformers-deep-dive/06-bert-masked-language-modeling/docs/en.md, phases/07-transformers-deep-dive/07-gpt-causal-language-modeling/docs/en.md, phases/07-transformers-deep-dive/08-t5-bart-encoder-decoder/docs/en.md

- **¿Por qué BERT puede usar el contexto derecho?** El codificador no tiene máscara causal.
- **¿Por qué el entrenamiento de GPT es paralelo?** Una pasada da N pérdidas del siguiente token. La inferencia sigue siendo secuencial.
- **¿Cuántos parámetros tiene un bloque?** La MHA es `4 · d²`. El FFN SwiGLU es ~`3rd²`.
- **¿Por qué el preentrenamiento de T5 es más barato que el de BART?** T5 decodifica solo los spans. BART decodifica la secuencia completa.
- **¿Los modelos de embeddings son BERT?** Sí. Mismo codificador, pérdida contrastiva.

## Tareas en el código de las lecciones
type: task-table
from: phases/07-transformers-deep-dive/05-full-transformer/code/main.py, phases/07-transformers-deep-dive/06-bert-masked-language-modeling/code/main.py, phases/07-transformers-deep-dive/07-gpt-causal-language-modeling/code/main.py, phases/07-transformers-deep-dive/08-t5-bart-encoder-decoder/code/main.py

| Tarea | Código |
|---|---|
| Máscara 80/10/10 de BERT | `create_mlm_batch(tokens, vocab_size)` |
| Enmascarar palabras enteras | `whole_word_mlm(tokens, spans, vocab_size)` |
| Máscara causal de GPT | `causal_mask(n)` |
| Pérdida del siguiente token | `cross_entropy_shifted(logits, target_ids)` |
| Corrupción de spans de T5 | `corrupt_spans(tokens, mask_rate=0.15)` |
| Reconstruir el original | `round_trip(source, target)` |
| Un bloque del codificador | `encoder_block(x, p)` |
| Un bloque del decodificador | `decoder_block(x, enc_out, p)` |

## Una pasada del codificador y el decodificador
type: flow
from: phases/07-transformers-deep-dive/05-full-transformer/docs/en.md, phases/07-transformers-deep-dive/05-full-transformer/code/main.py, phases/07-transformers-deep-dive/08-t5-bart-encoder-decoder/docs/en.md

1. **Incrustación**: los tokens se vuelven vectores. Agrega RoPE o una señal de posición sinusoidal.
2. **Codificador**: cada bloque ejecuta autoatención pre-norm y luego FFN pre-norm, cada uno con conexión residual.
3. **Salida del codificador**: el codificador se ejecuta una vez por entrada. Almacénala en caché para entradas largas.
4. **Autoatención del decodificador**: enmascarada, así la posición `i` solo ve posiciones hasta `i`.
5. **Atención cruzada del decodificador**: el único lugar donde la información del codificador entra al decodificador.
6. **FFN del decodificador**: luego un LN final antes de la proyección de salida.
7. **Comprobación**: una fuente de 6 tokens y un objetivo de 5 dan una salida de forma `(5, vocab)`.

## Tres familias lado a lado
type: comparison
from: phases/07-transformers-deep-dive/05-full-transformer/docs/en.md, phases/07-transformers-deep-dive/06-bert-masked-language-modeling/docs/en.md, phases/07-transformers-deep-dive/07-gpt-causal-language-modeling/docs/en.md, phases/07-transformers-deep-dive/08-t5-bart-encoder-decoder/docs/en.md

| Factor | BERT | GPT | T5 / BART |
|---|---|---|---|
| Apilamiento | Solo codificador | Solo decodificador | Codificador y decodificador |
| Atención | Bidireccional, sin máscara | Máscara triangular causal | Codificador bidireccional, decodificador causal |
| Atención cruzada | Ninguna | Ninguna | Q del decodificador, K/V del codificador |
| Objetivo | MLM sobre 15% de tokens | Siguiente token, desplazamiento de uno | Corrupción de spans o eliminación de ruido |
| Predice | $P(x_{\text{masked}} \mid x_{\text{unmasked}})$ | $P(x_t \mid x_{<t})$ | Spans objetivo o la secuencia limpia |
| Genera texto | No | Sí, token por token | Sí, desde la salida del codificador |
| Mejor para | Clasificación, recuperación, NER | Chat, código, razonamiento | Traducción, voz a texto |
| Ejemplos | BERT, DeBERTa, ModernBERT | GPT, Llama, Qwen | T5, BART, Whisper |

## Objetivos de preentrenamiento
type: concepts
from: phases/07-transformers-deep-dive/06-bert-masked-language-modeling/docs/en.md, phases/07-transformers-deep-dive/07-gpt-causal-language-modeling/docs/en.md, phases/07-transformers-deep-dive/08-t5-bart-encoder-decoder/docs/en.md

- **MLM**: selecciona 15% de tokens. El 80% pasa a `[MASK]`, 10% aleatorio, 10% sin cambio.
- **Etiquetas**: el token original en las posiciones seleccionadas. -100 en todas las demás.
- **NSP**: predecir si la oración B sigue a la A. RoBERTa mostró que perjudicaba. Los codificadores modernos la saltan.
- **LM causal**: entrada `[t1, t2, t3]`, objetivos `[t2, t3, t4]`. Suma $-\log P$ sobre las posiciones.
- **Máscara causal**: $M_{ij} = 0$ si $j \le i$, si no $-\infty$. Agrégala antes del softmax.
- **Corrupción de spans**: spans de longitud media 3, 15% del total, cada uno reemplazado por `<extra_id_0>`, `<extra_id_1>`.
- **Objetivo de T5**: solo los spans corruptos, cada uno tras su sentinela.
- **BART**: cinco funciones de ruido. El decodificador reconstruye la secuencia original completa.

## Valores por defecto en el código
type: defaults
from: phases/07-transformers-deep-dive/05-full-transformer/code/main.py, phases/07-transformers-deep-dive/06-bert-masked-language-modeling/code/main.py, phases/07-transformers-deep-dive/07-gpt-causal-language-modeling/code/main.py, phases/07-transformers-deep-dive/08-t5-bart-encoder-decoder/code/main.py

| Ajuste | Valor por defecto | Nota |
|---|---|---|
| `mask_prob` | 0.15 | Tasa de selección de BERT |
| `IGNORE_INDEX` | -100 | Etiqueta en posiciones no seleccionadas |
| `mask_rate` | 0.15 | Porción de tokens en spans para T5 |
| `mean_span` | 3.0 | Longitud media de span de T5 |
| `mask_token` | `<mask>` | Token de máscara e infill de BART |
| eps de `layer_norm` | 1e-5 | Resta la media |
| eps de `rms_norm` | 1e-6 | Sin sustracción de media |
| `temperature` | 1.0 | `softmax`, top-k, top-p, min-p |
