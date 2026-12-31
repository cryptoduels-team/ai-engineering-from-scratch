---
id: rnns-seq2seq
title: RNNs, Seq2Seq and N-gram Models
code: RS
subtitle: TextCNN, LSTM, GRU, codificación y decodificación con guía del profesor, búsqueda en haz, BLEU y atención.
hue: 330
sources: phases/05-nlp-foundations-to-advanced/08-cnns-rnns-for-text, phases/05-nlp-foundations-to-advanced/09-sequence-to-sequence, phases/05-nlp-foundations-to-advanced/11-machine-translation, phases/05-nlp-foundations-to-advanced/16-text-generation-pre-transformer, phases/07-transformers-deep-dive/01-why-transformers
source_hash: 534e047c38ab5109
---

## Encoder-decoder seq2seq
type: architecture
from: phases/05-nlp-foundations-to-advanced/09-sequence-to-sequence/docs/en.md

```arch
node | src | 1,1 | Tokens de origen | IDs src | client
node | enc | 2,1 | GRU codificador | salidas, oculta | model
node | ctx | 3,1 | Vector de contexto | estado oculto final | store
node | bos | 1,2 | token bos_id | luego el último token | client
node | dec | 2,2 | GRU decodificador | un paso a la vez | model
node | out | 3,2 | Logits del vocabulario | argmax o beam | process
edge | src | enc |
edge | enc | ctx | cuello de botella
edge | ctx | dec | oculta inicial
edge | bos | dec | input_token
edge | dec | out |
edge | out | bos | realimenta
```

## Fórmulas del núcleo
type: concepts
from: phases/05-nlp-foundations-to-advanced/08-cnns-rnns-for-text/docs/en.md, phases/05-nlp-foundations-to-advanced/16-text-generation-pre-transformer/docs/en.md, phases/05-nlp-foundations-to-advanced/11-machine-translation/docs/en.md, phases/07-transformers-deep-dive/01-why-transformers/docs/en.md

- **RNN**: $h_t = f(W x_t + U h_{t-1} + b)$. W, U y b se comparten a lo largo del tiempo.
- **LSTM**: compuertas de entrada, olvido y salida más un estado de celda. Gradientes estables.
- **GRU**: dos compuertas. Precisión similar, menos parámetros.
- **TextCNN**: un filtro de ancho k es un k-gram aprendible. Max-pool global por filtro.
- **N-gram**: $P(w \mid \mathrm{ctx}) = \mathrm{count}(\mathrm{ctx}, w) / \mathrm{count}(\mathrm{ctx})$
- **Perplejidad**: $\exp(-\frac{1}{N} \sum_i \log P(w_i \mid \mathrm{ctx}_i))$. Menos es mejor.
- **Kneser-Ney**: descuento absoluto más probabilidad de continuación para el orden inferior.
- **BLEU**: precisión de n-grams para n de 1 a 4, media geométrica, penalización de brevedad. 0 a 100.

## Tareas en código
type: task-table
span: 2
from: phases/05-nlp-foundations-to-advanced/08-cnns-rnns-for-text/code/main.py, phases/05-nlp-foundations-to-advanced/09-sequence-to-sequence/docs/en.md, phases/05-nlp-foundations-to-advanced/11-machine-translation/code/main.py, phases/05-nlp-foundations-to-advanced/16-text-generation-pre-transformer/docs/en.md, phases/07-transformers-deep-dive/01-why-transformers/code/main.py

| Tarea | Código |
|---|---|
| Gradiente que queda tras N pasos | `vanishing_gradient_sim(seq_len, recurrent_weight=0.9)` |
| Decodificar sin teacher | `greedy_decode(encoder, decoder, src, bos_id, eos_id, max_len=50)` |
| BLEU de juguete | `simple_bleu(hypothesis, reference, max_n=4)` |
| F-score de caracteres | `chrf(hypothesis, reference, n=6, beta=2)` |
| Contar trigramas | `train_ngram(corpus_tokens, n=3)` |
| Modelo bigram suavizado | `kneser_ney_bigram_model(corpus_tokens, discount=0.75)` |
| Puntuar texto retenido | `perplexity(prob_fn, sentences)` |
| Profundidad serial vs paralela | `rnn_style(xs, decay=0.9)` contra `attention_style(xs)` |

## Entrena con teacher forcing
type: annotated-code
lang: python
from: phases/05-nlp-foundations-to-advanced/09-sequence-to-sequence/docs/en.md

```python
_, hidden = encoder(src)                        # vector de contexto
input_token = torch.full((batch_size, 1), bos_id, dtype=torch.long)
loss_fn = nn.CrossEntropyLoss(ignore_index=0)   # omite el padding
for t in range(tgt_len):
    logits, hidden = decoder(input_token, hidden)
    loss += loss_fn(logits.squeeze(1), tgt[:, t])
    use_teacher = torch.rand(1).item() < teacher_forcing_ratio
    if use_teacher:
        input_token = tgt[:, t].unsqueeze(1)    # verdad de referencia en t-1
    else:
        input_token = logits.argmax(dim=-1)     # predicción propia
loss.backward()
```

## Forward de TextCNN
type: annotated-code
lang: python
from: phases/05-nlp-foundations-to-advanced/08-cnns-rnns-for-text/docs/en.md

```python
x = self.embed(token_ids).transpose(1, 2)  # [batch, embed_dim, seq_len]
for conv in self.convs:                    # uno por ancho en (2, 3, 4)
    c = F.relu(conv(x))
    p = F.max_pool1d(c, c.size(2)).squeeze(2)  # activación más fuerte
    pooled.append(p)
h = torch.cat(pooled, dim=1)               # tamaño fijo para cualquier largo
out, _ = self.lstm(x)                      # clasificador LSTM en su lugar
pooled = out.max(dim=1).values             # el max-pool gana al último estado
```

## Traduce y puntúa
type: annotated-code
lang: python
from: phases/05-nlp-foundations-to-advanced/11-machine-translation/docs/en.md

```python
model_id = "facebook/nllb-200-distilled-600M"
tok = AutoTokenizer.from_pretrained(model_id, src_lang="eng_Latn")
out = model.generate(**inputs,
    forced_bos_token_id=tok.convert_tokens_to_ids("fra_Latn"),  # objetivo
    num_beams=5, length_penalty=1.0, max_new_tokens=64)
print(tok.batch_decode(out, skip_special_tokens=True)[0])
bleu = sacrebleu.corpus_bleu(hypotheses, references)
chrf = sacrebleu.corpus_chrf(hypotheses, references)
```

## Valores por defecto y números
type: defaults
from: phases/05-nlp-foundations-to-advanced/09-sequence-to-sequence/docs/en.md, phases/05-nlp-foundations-to-advanced/08-cnns-rnns-for-text/docs/en.md, phases/05-nlp-foundations-to-advanced/11-machine-translation/docs/en.md, phases/05-nlp-foundations-to-advanced/16-text-generation-pre-transformer/docs/en.md

| Ajuste | Defecto | Nota |
|---|---|---|
| `teacher_forcing_ratio` | 0.9 | empieza en 1.0, enfría a ~0.5 |
| Ancho de beam | 3-5 | la MT usa 4-5 para contenido general |
| `discount` de KN | 0.75 | se resta de cada conteo bigram |
| Filtros de TextCNN | 64 | anchos (2, 3, 4), dropout 0.3 |
| `0.9 ^ 100` | 2.7e-5 | gradiente que queda tras 100 pasos |
| Precisión de copia a largo 40 | 23% | 98% a largo 5. El cuello de botella |
| Bandas de BLEU | 30 | 40 es bueno, 50 excepcional, menos de 1 es ruido |
| Perplejidad 4-gram KN, Brown | 140 | un LM transformer llega a 15-30 |

## Solución de problemas
type: troubleshooting
from: phases/05-nlp-foundations-to-advanced/09-sequence-to-sequence/docs/en.md, phases/05-nlp-foundations-to-advanced/08-cnns-rnns-for-text/docs/en.md, phases/05-nlp-foundations-to-advanced/11-machine-translation/docs/en.md, phases/05-nlp-foundations-to-advanced/16-text-generation-pre-transformer/docs/en.md

| Síntoma | Causa | Arreglo |
|---|---|---|
| Deriva en salidas largas | Sesgo de exposición | Muestreo programado, enfría el ratio |
| Inputs largos pierden detalle | Un contexto vector fijo | Attention sobre todos los estados del encoder |
| Un RNN plano no aprende de largo alcance | Gradiente que se desvanece | Usa un LSTM o GRU |
| Salida greedy repite y hace bucles | Se compromete con cada token | Beam search, ancho 4-5 |
| Salida en el idioma equivocado | Generación off-target | Revisa `forced_bos_token_id`, corre language ID |
| Input corto da salida larga | Penalización de longitud bajo ~5 tokens | Limita el largo por el largo de la fuente |
| Salida fluida con hechos nuevos | Alucinación | Decodificación restringida, revisión humana |
| N-gram da probabilidad 0 | N-gram no visto | Suaviza con Kneser-Ney |

## Usa X cuando
type: qa
from: phases/05-nlp-foundations-to-advanced/08-cnns-rnns-for-text/docs/en.md, phases/05-nlp-foundations-to-advanced/09-sequence-to-sequence/docs/en.md, phases/05-nlp-foundations-to-advanced/16-text-generation-pre-transformer/docs/en.md, phases/07-transformers-deep-dive/01-why-transformers/docs/en.md, phases/05-nlp-foundations-to-advanced/11-machine-translation/docs/en.md

- **TextCNN:** edge y on-device. Es 10-100x más pequeño que un transformer.
- **LSTM:** texto en streaming, un token a la vez. BiLSTM-CRF para 1k-10k oraciones etiquetadas.
- **RNN seq2seq:** casi nunca. Solo traducción en streaming o generación on-device.
- **LM N-gram:** autocompletado on-device, rescoring y una línea base antes de cualquier LM neural.
- **Transformer:** todo lo demás. La profundidad serial es 1, no N. La memoria es $O(N^2)$.
- **BLEU o chrF:** reporta los dos. chrF cuenta mejor en lenguas con morfología rica.

## Abreviaturas
type: glossary
from: phases/05-nlp-foundations-to-advanced/08-cnns-rnns-for-text/docs/en.md, phases/05-nlp-foundations-to-advanced/09-sequence-to-sequence/docs/en.md, phases/05-nlp-foundations-to-advanced/11-machine-translation/docs/en.md, phases/07-transformers-deep-dive/01-why-transformers/docs/en.md

- **LSTM**: RNN con compuertas de entrada, olvido y salida y un estado de celda.
- **GRU**: RNN con dos compuertas.
- **NMT**: traducción automática neuronal. Transformer encoder-decoder entrenado con texto paralelo.
- **NLLB**: No Language Left Behind. Una familia de modelos de traducción de 200 lenguas.
- **chrF**: puntuación F a nivel de carácter.
- **SSM**: modelo de espacio de estados. Recurrencia con entrenamiento paralelo.

## Consejos
type: tips
from: phases/05-nlp-foundations-to-advanced/11-machine-translation/docs/en.md, phases/05-nlp-foundations-to-advanced/16-text-generation-pre-transformer/docs/en.md

- Usa siempre `sacrebleu`. Tu propio código BLEU da puntajes que no puedes comparar.
- Lanza al menos dos familias de métricas. COMET es el valor por defecto donde la calidad importa.
- Calibra cada métrica con 50-100 ejemplos etiquetados por humanos.
- Compara perplejidad solo con tokenización idéntica.
- Unos pocos miles de pares paralelos limpios valen más que unos pocos cientos de miles ruidosos.
