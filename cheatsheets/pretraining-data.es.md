---
id: pretraining-data
title: Pre-Training Data Pipelines
code: PP
subtitle: Clean, dedup, download, tokenize, shard and window a pretraining corpus. Python from the lessons.
hue: 28
sources: phases/10-llms-from-scratch/03-data-pipelines, phases/19-capstone-projects/31-tokenized-dataset-sliding-window, phases/19-capstone-projects/42-large-corpus-downloader, phases/19-capstone-projects/43-hdf5-tokenized-corpus
source_hash: 4e29cc278516394f
---

## Tareas
type: task-table
from: phases/10-llms-from-scratch/03-data-pipelines/code/main.py, phases/19-capstone-projects/31-tokenized-dataset-sliding-window/code/main.py, phases/19-capstone-projects/42-large-corpus-downloader/code, phases/19-capstone-projects/43-hdf5-tokenized-corpus/code

| Tarea | Código |
|---|---|
| Ejecutar el demo de una lección | `python3 code/main.py` |
| Ejecutar los tests | `python3 -m unittest discover code/tests -v` |
| Descartar duplicados casi idénticos | `deduplicate(filtered_docs, threshold=0.8)` |
| Empaquetar ids en secuencias | `pack_sequences(token_ids, seq_length, pad_id=0)` |
| Descargar un shard | `process_shard(plan, downloader, dedup, manifest)` |
| Escribir shards HDF5 | `pipeline.write_corpus(shards)` |
| Comprobar hashes de shards | `validate_corpus(entries)` |
| Leer un rango de tokens | `store.get_slice(start, stop)` |

## Corpus a batch
type: architecture
from: phases/19-capstone-projects/42-large-corpus-downloader/docs/en.md, phases/19-capstone-projects/43-hdf5-tokenized-corpus/docs/en.md

```arch
node | url | 1,1 | Shard URLs | ShardPlanner | client
node | dl | 2,1 | StreamingDownloader | Range resume | process
node | zst | 3,1 | ZstdDocIterator | one doc per line | process
node | dedup | 4,1 | Dedup | MinHasher + LSHIndex | process
node | man | 4,2 | manifest.json | shard sha256 | store
node | h5 | 3,2 | HDF5ShardWriter | one .h5 per shard | store
node | store | 2,2 | MmapTokenStore | swmr reads | store
node | win | 1,2 | SlidingWindowDataloader | input, target | gpu
edge | url | dl | GET
edge | dl | zst | bytes
edge | zst | dedup | docs
edge | dedup | man | verdicts
edge | man | h5 | JSONL shards
edge | h5 | store | shards.json
edge | store | win | get_slice
```

## Limpiar y filtrar
type: annotated-code
lang: python
from: phases/10-llms-from-scratch/03-data-pipelines/code/main.py, phases/10-llms-from-scratch/03-data-pipelines/docs/en.md

```python
def clean_text(text):
    text = re.sub(r"<[^>]+>", "", text)  # strip HTML tags
    text = re.sub(r"http\S+", "", text)  # drop URLs
    text = re.sub(r"[^\x20-\x7E\n]", "", text)  # printable ASCII only
    text = re.sub(r"\n{3,}", "\n\n", text)  # collapse blank lines
    text = re.sub(r" {2,}", " ", text)  # collapse spaces
    return text.strip()

def quality_filter(text, min_words=50, max_ratio_caps=0.3, max_ratio_special=0.1):
    ...  # False for stubs, ALL CAPS spam, symbol noise
```

## Etapas de limpieza
type: flow
from: phases/10-llms-from-scratch/03-data-pipelines/docs/en.md

1. **Quitar HTML**: conserva solo el texto visible.
2. **Detección de idioma**: fastText lid.176.bin. Por debajo de 0.8 de confianza no es inglés limpio.
3. **Filtro de calidad**: una perplejidad alta frente a un modelo de Wikipedia significa spam.
4. **Deduplicación**: MinHash más LSH. Elimina una copia por encima de 0.8 de Jaccard.
5. **Eliminación de PII**: regex para PII estructurada, modelos NER para nombres.
6. **Tokenizar y empaquetar**: añade `tokenizer.eos_id` tras cada documento.

## Dataset con ventana deslizante
type: annotated-code
lang: python
from: phases/19-capstone-projects/31-tokenized-dataset-sliding-window/code/main.py

```python
ds = SlidingWindowDataset(ids, context_length=16, stride=8)  # stride None means context_length
SlidingWindowDataset.count_windows(num_ids, context_length, stride)  # 1 + usable // stride
x, y = ds[0]  # window[:-1], window[1:]
loader = make_dataloader(ds, batch_size=4, base_seed=7, epoch=0)
generator.manual_seed(base_seed + epoch)  # same seed, same order
```

## Reanudar una descarga
type: flow
from: phases/19-capstone-projects/42-large-corpus-downloader/code/main.py, phases/19-capstone-projects/42-large-corpus-downloader/docs/en.md

1. **StreamingDownloader**: lee `<shard_id>.partial.json` junto a `<shard_id>.zst`.
2. **_verify_partial**: el tamaño del archivo debe igualar `verified_bytes`. El sha256 debe igualar `sha256_prefix_hex`.
3. **Discrepancia**: borra el shard y el checkpoint. Reinicia desde el byte cero.
4. **Coincidencia**: envía `Range` como `bytes={resume_from}-` y abre el shard en modo `ab`.
5. **Comprobación de la respuesta**: el status debe ser 206 con un `Content-Range` coincidente. Si no, haz un GET completo.
6. **Cada chunk**: `_write_checkpoint` con `os.replace`, y después `out.write(buf)`.

## Valores por defecto de dedup y filtro
type: defaults
from: phases/10-llms-from-scratch/03-data-pipelines/code/main.py, phases/19-capstone-projects/42-large-corpus-downloader/code/main.py

| Ajuste | Valor por defecto | Nota |
|---|---|---|
| `min_words` | 50 | Las páginas stub fallan |
| `max_ratio_caps` | 0.3 | El spam en MAYÚSCULAS falla |
| `max_ratio_special` | 0.1 | El ruido de símbolos falla |
| `threshold` | 0.8 | Jaccard para descartar una copia |
| `num_hashes` | 128 | Longitud de la firma |
| `bands` | 16 | Lección 03. La lección 42 usa `DEFAULT_BANDS = 32` |
| `DEFAULT_SHINGLE_WIDTH` | 5 | El demo usa `shingle_width=3` |
| `CHUNK_BYTES` | `1 << 16` | Tamaño de lectura de la descarga |

## Valores por defecto de almacenamiento
type: defaults
from: phases/19-capstone-projects/43-hdf5-tokenized-corpus/code/main.py, phases/19-capstone-projects/43-hdf5-tokenized-corpus/docs/en.md

| Ajuste | Valor por defecto | Nota |
|---|---|---|
| `DEFAULT_CHUNK_SIZE` | 8192 | El demo usa `chunk_size=512` |
| `DEFAULT_WINDOW_SIZE` | 64 | Lee `window_size + 1` tokens |
| `BOUNDARY_TOKEN_ID` | 0 | Separador entre documentos |
| `TOKEN_DTYPE` | `np.uint16` | Ids de byte desplazados en uno |
| `maxshape` | `(None,)` | Dataset redimensionable |
| `libver` | `"latest"` | Requerido en el writer para SWMR |

## Números y fórmulas
type: concepts
from: phases/10-llms-from-scratch/03-data-pipelines/docs/en.md, phases/19-capstone-projects/31-tokenized-dataset-sliding-window/docs/en.md, phases/19-capstone-projects/42-large-corpus-downloader/docs/en.md, phases/19-capstone-projects/42-large-corpus-downloader/code/main.py

- **Número de ventanas**: `max(0, 1 + (N - (T + 1)) // S)` para N ids, contexto T, stride S.
- **Stride**: `T // 2` duplica el dataset. `1` lo multiplica por un factor de `T`.
- **Colisión LSH**: `1 - (1 - s^r)^b` con `k = b * r`.
- **Umbral LSH**: cerca de `(1/b)^(1/r)`. Para b=32, r=4 es cerca de s = 0.42.
- **Compresión**: el inglés tiene unos 3-4 caracteres por token.
- **Utilización de secuencias**: por debajo del 90% significa que el empaquetado desperdicia cómputo.
- **Rendimiento del dedup**: el equipo de Llama eliminó aproximadamente el 38% de los datos web.
- **Chinchilla**: escala parámetros y tokens aproximadamente por igual.

## Solución de problemas
type: troubleshooting
from: phases/19-capstone-projects/42-large-corpus-downloader/docs/en.md, phases/19-capstone-projects/42-large-corpus-downloader/code/main.py, phases/19-capstone-projects/43-hdf5-tokenized-corpus/docs/en.md, phases/19-capstone-projects/31-tokenized-dataset-sliding-window/docs/en.md, phases/10-llms-from-scratch/03-data-pipelines/docs/en.md

| Síntoma | Causa | Arreglo |
|---|---|---|
| El shard reanudado contiene basura | El offset y el archivo difieren | Comprueba primero el prefijo sha256 |
| El servidor ignora `Range` | El status no es 206 | Ciérralo y haz un GET completo |
| Sufijo duplicado tras un corte de luz | Bytes escritos antes del checkpoint | Checkpoint primero, luego escribe |
| El modelo aprende a predecir cero | El reader lee padding de ceros | Trunca en `token_count` |
| "file is locked" | Falta `libver="latest"` o SWMR tardío | Crea los datasets y luego fija `swmr_mode` |
| El throughput se reduce a la mitad | El chunk no cuadra con la ventana | Usa un chunk múltiplo de `window_size` |
| Ejecuciones divergen sin razón | Sin seed de shuffle | Pasa `base_seed` por epoch |
| `ValueError` de `LSHIndex` | `bands` no divide a `num_hashes` | Elige bands que dividan 128 |

## Preguntas y respuestas
type: qa
from: phases/10-llms-from-scratch/03-data-pipelines/docs/en.md, phases/19-capstone-projects/31-tokenized-dataset-sliding-window/docs/en.md, phases/19-capstone-projects/42-large-corpus-downloader/docs/en.md, phases/19-capstone-projects/43-hdf5-tokenized-corpus/docs/en.md

- **¿Por qué empaquetar en vez de rellenar?** El padding desperdicia cómputo en tokens que no enseñan nada.
- **¿Por qué una máscara diagonal por bloques?** Los tokens del doc A no deben atender a los tokens del doc B.
- **¿Qué hace el slicer con una cola corta?** Descarta la última ventana.
- **¿Por qué deduplicar antes de tokenizar?** Tokenizar es costoso. No lo pagues dos veces.
- **¿Por qué lápidas (tombstones) para los duplicados?** El manifest conserva el enlace al conservado.
- **¿Por qué un HDF5 por shard de origen?** Un crash pierde como máximo un shard.

## Consejos
type: tips
from: phases/19-capstone-projects/42-large-corpus-downloader/docs/en.md, phases/19-capstone-projects/43-hdf5-tokenized-corpus/docs/en.md, phases/19-capstone-projects/31-tokenized-dataset-sliding-window/docs/en.md

- Los trainers leen `shards.json`, no el listado del directorio.
- Verifica el sha256 del manifest en `manifest.lock` antes de confiar en las filas de shards.
- Llama a `dataset.flush()` tras cada resize en modo SWMR.
- Acumula tokens hasta el tamaño de chunk y luego haz resize. Nunca escribas un documento a la vez.
- La mayoría de ejecuciones usan un stride igual a la longitud de contexto.