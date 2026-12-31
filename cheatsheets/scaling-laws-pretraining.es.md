---
id: scaling-laws-pretraining
title: Scaling Laws and Pre-Training
code: SL
subtitle: Leyes de Chinchilla, sobreentrenamiento, preparación de datos y bucle de entrenamiento de un GPT pequeño.
hue: 12
sources: phases/07-transformers-deep-dive/13-scaling-laws, phases/10-llms-from-scratch/03-data-pipelines, phases/10-llms-from-scratch/04-pre-training-mini-gpt
source_hash: b09c039a81d2efa9
---

## Pipeline de datos
type: architecture
from: phases/10-llms-from-scratch/03-data-pipelines/docs/en.md

```arch
node | raw | 1,1 | Texto crudo | Common Crawl ~250 TB crudos | store
node | html | 2,1 | Quitar HTML | solo texto visible | process
node | lang | 3,1 | Detección de idioma | lid.176.bin, 0.8 de confianza | process
node | qual | 4,1 | Filtro de calidad | perplejidad o heurísticas | process
node | dedup | 4,2 | Deduplicación | MinHash + LSH | process
node | pii | 3,2 | Eliminar PII | regex y NER | process
node | pack | 2,2 | Tokenizar y empaquetar | EOS entre documentos | process
node | load | 1,2 | DataLoader | lotes barajados | queue
edge | raw | html |
edge | html | lang |
edge | lang | qual |
edge | qual | dedup |
edge | dedup | pii |
edge | pii | pack |
edge | pack | load | secuencias, máscaras
```

## Fórmulas
type: concepts
from: phases/07-transformers-deep-dive/13-scaling-laws/docs/en.md, phases/10-llms-from-scratch/03-data-pipelines/docs/en.md, phases/10-llms-from-scratch/04-pre-training-mini-gpt/docs/en.md

- **Cómputo**: $C \approx 6 \times N \times D$ FLOPs para un transformer estándar.
- **Pérdida de Hoffmann**: $L(N, D) = \frac{A}{N^\alpha} + \frac{B}{D^\beta} + E$
- **Constantes ajustadas**: $\alpha \approx 0.34$, $\beta \approx 0.28$, $E \approx 1.69$, $A \approx 406$, $B \approx 411$.
- **Óptimo en cómputo**: $N_{\text{opt}} \sim C^{0.5}$, $D_{\text{opt}} \sim C^{0.5}$, $D/N \approx 20$.
- **Jaccard**: shingles compartidos sobre todos los shingles. Elimina una copia por encima de 0.8.
- **Ratio de compresión**: caracteres por token. El inglés es de unos 3-4.
- **Pérdida inicial**: alrededor de $\ln(V)$. Un vocabulario de 256 tokens de bytes arranca en 5.55.
- **Escala de atención**: divide por $\sqrt{d_k}$. Para 64 dimensiones son 8.

## Modelos contra Chinchilla
type: comparison
from: phases/07-transformers-deep-dive/13-scaling-laws/docs/en.md, phases/10-llms-from-scratch/03-data-pipelines/docs/en.md

| Factor | GPT-3 | Chinchilla | Llama 3 8B |
|---|---|---|---|
| Parámetros | 175B | 70B | 8B |
| Tokens | ~300B | 1.4T | 15T |
| Tokens por parámetro | Unos 1.7 | Unos 20 | 1 875 |
| Veredicto | Entrenado por debajo | Óptimo en cómputo por diseño | 94× más allá de lo óptimo |
| Motivo | Leyes de Kaplan: empujar N fuerte | Minimizar pérdida por FLOP | Barato de servir a escala |

## Óptimo en cómputo contra sobreentrenado
type: comparison
from: phases/07-transformers-deep-dive/13-scaling-laws/docs/en.md, phases/07-transformers-deep-dive/13-scaling-laws/code/main.py

| Factor | Óptimo Chinchilla | Sobreentrenado |
|---|---|---|
| Minimiza | Pérdida de entrenamiento por FLOP de entrenamiento | Coste total con inferencia |
| Tokens por parámetro | Unos 20 | 100 a 500, según el volumen de servicio |
| Coste pagado | Una vez, en entrenamiento | FLOPs extra de pretrain una vez |
| Coste de inferencia | Mayor, N es más grande | Menor, N es más pequeño |
| Comprobación en código | `compute_optimal(C)` | `chinchilla_loss(N_under, D_over)` |
| Ejemplo | Chinchilla 70B con 1.4T | Llama 3 8B con 15T |

## Ejecutar el pipeline de datos
type: annotated-code
lang: python
from: phases/10-llms-from-scratch/03-data-pipelines/code/main.py

```python
raw_docs = generate_sample_corpus()
cleaned_docs = [clean_text(doc) for doc in raw_docs]   # elimina HTML, URL y espacios
filtered_docs = [doc for doc in cleaned_docs if quality_filter(doc)]   # longitud, mayúsculas y símbolos
deduped_docs, num_removed = deduplicate(filtered_docs, threshold=0.8)   # MinHash + LSH
tokenizer = SimpleTokenizer()
tokenizer.train_bpe(all_text, num_merges=100)
token_ids = tokenize_corpus(deduped_docs, tokenizer)   # añade eos_id al final de cada documento
sequences, masks = pack_sequences(token_ids, seq_length, pad_id=0)   # seq_length 128
loader = PreTrainingDataLoader(sequences, masks, batch_size)   # batch_size 4, orden aleatorio
stats = compute_statistics(deduped_docs, token_ids, sequences, tokenizer.vocab_size())
```

## Un paso de entrenamiento
type: flow
from: phases/10-llms-from-scratch/04-pre-training-mini-gpt/docs/en.md, phases/10-llms-from-scratch/04-pre-training-mini-gpt/code/main.py

1. **Lote**: toma `seq_len + 1` tokens. Las entradas descartan el último token. Los objetivos descartan el primero.
2. **Máscara**: `np.triu(np.full((seq_len, seq_len), -1e9), k=1)` bloquea posiciones futuras.
3. **Pasada directa**: embeddings, todos los bloques, LayerNorm final. Los logits usan `token_embed.T`.
4. **Pérdida**: `cross_entropy_loss(logits, target_ids)` con un log-softmax restando el máximo.
5. **Pasada inversa**: calcula gradientes para todos los parámetros.
6. **Actualización**: `block.ffn.W1 -= lr * gW1` y lo mismo para cada tensor.
7. **Planificación**: GPT-2 hace calentamiento durante 2 000 pasos y luego decae en coseno.

## Funciones en las lecciones
type: task-table
from: phases/07-transformers-deep-dive/13-scaling-laws/code/main.py, phases/10-llms-from-scratch/03-data-pipelines/code/main.py, phases/10-llms-from-scratch/04-pre-training-mini-gpt/code/main.py, phases/10-llms-from-scratch/04-pre-training-mini-gpt/docs/en.md

| Tarea | Código |
|---|---|
| Predecir la loss | `chinchilla_loss(N, D)` |
| Hallar la N y la D óptimas | `compute_optimal(C_flops, n_grid=200)` |
| Shingles de palabra | `get_shingles(text, k=5)` |
| Asignar una firma a su cubo | `lsh_buckets(signature, bands=16)` |
| Entrenar el GPT diminuto | `train_mini_gpt(corpus, num_steps=200)` |
| Conteos de la familia GPT-2 | `parameter_breakdown()` |
| Memoria de pesos y KV | `memory_estimate()` |

## Valores por defecto
type: defaults
from: phases/10-llms-from-scratch/03-data-pipelines/code/main.py, phases/10-llms-from-scratch/04-pre-training-mini-gpt/code/main.py

| Ajuste | Valor por defecto | Nota |
|---|---|---|
| `min_words` | 50 | Descarta páginas stub |
| `max_ratio_caps` | 0.3 | Descarta spam en MAYÚSCULAS |
| `max_ratio_special` | 0.1 | Descarta ruido de símbolos |
| `num_hashes` | 128 | Longitud de la firma MinHash |
| `bands` | 16 | Más bandas mejoran la exhaustividad |
| `threshold` | 0.8 | Corte de Jaccard para un duplicado |
| `vocab_size` | 50257 | `MiniGPT` con 768 dims, 12 cabezas, 12 capas |
| `max_seq_len` | 1024 | Ventana de contexto de GPT-2 |

## Solución de problemas
type: troubleshooting
from: phases/10-llms-from-scratch/03-data-pipelines/docs/en.md, phases/10-llms-from-scratch/04-pre-training-mini-gpt/docs/en.md

| Síntoma | Causa | Arreglo |
|---|---|---|
| El modelo repite pasajes literalmente | Duplicados en los datos | Dedup MinHash, ~38% de los datos web |
| La salida trae etiquetas HTML | Texto web crudo | Quita HTML antes de entrenar |
| Los docs se filtran entre sí | Docs empaquetados comparten atención | Usa una máscara diagonal por bloques |
| Utilización de secuencias por debajo del 90% | Desperdicio de relleno | Empaqueta documentos con EOS entre ellos |
| Puntuación de inglés por debajo de 0.8 de confianza | No es inglés limpio | Descarta el documento |
| El modelo diverge temprano | Tasa de aprendizaje alta al inicio | Calentamiento de la tasa de aprendizaje |
| `exp` desborda a infinito | Logits grandes | Resta el máximo antes del exp |
| Los gradientes se desvanecen cerca del bloque 1 | Sin ruta residual | Añade `x + sublayer(x)` |

## Números de GPT-2 Small
type: concepts
from: phases/10-llms-from-scratch/04-pre-training-mini-gpt/docs/en.md

- **Total**: 124 438 272 parámetros con weight tying (pesos atados).
- **Embeddings de token**: (50257, 768) son 38 597 376.
- **Por bloque**: 7 080 960. Atención 2 359 296 y FFN 4 718 592.
- **Cabezas**: 12 cabezas de 64 dims. La FFN va de 768 a 3 072.
- **Weight tying**: la cabeza reutiliza el embedding de token. Ahorra 38M.
- **Caché KV**: 18 432 valores por token. Unos 75 MB con 1024 tokens en FP32.
- **Inicialización**: los pesos usan desviación estándar 0.02.

## Usar las leyes de escala para decidir
type: tips
from: phases/07-transformers-deep-dive/13-scaling-laws/docs/en.md, phases/10-llms-from-scratch/03-data-pipelines/docs/en.md

- Por debajo de 20 tokens por parámetro del modelo base, espera que un ajuste fino se sature.
- Cuando la inferencia se lleva la mayor parte del presupuesto, elige un modelo más pequeño entrenado más tiempo.
- Más allá de 1000× lo óptimo de Chinchilla, los cambios de log-loss son ruido.
- Planifica el presupuesto según la curva de pérdida. Los saltos en la puntuación pueden deberse al evaluador.
- Mejores datos, Muon y MoE desplazan las constantes, no la forma.
- Espera un techo de datos: ~5 a 10 billones de tokens de inglés de alta calidad.
- Mezcla de Llama 3: 50% web, 25% código, 13% libros y papers, 8% matemáticas, 4% multilingüe.

## Preguntas
type: qa
from: phases/07-transformers-deep-dive/13-scaling-laws/docs/en.md, phases/10-llms-from-scratch/03-data-pipelines/docs/en.md, phases/10-llms-from-scratch/04-pre-training-mini-gpt/docs/en.md

- **¿Qué es $E$?** La pérdida irreducible. La entropía de los datos mismos.
- **¿Por qué sobreentrenar?** Pagas el coste de entrenamiento una vez y el de inferencia para siempre.
- **¿Por qué no rellenar cada documento?** El relleno desperdicia cómputo. Empaqueta documentos y enmascara.
- **¿Por qué la decodificación es lenta?** Está ligada a memoria. El prellenado está ligado a cómputo.