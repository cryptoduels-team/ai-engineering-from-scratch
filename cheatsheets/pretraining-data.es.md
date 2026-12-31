---
id: pretraining-data
title: Pre-Training Data Pipelines
code: PP
subtitle: Limpia, descarga, deduplica y tokeniza un corpus de preentrenamiento. Crea particiones y ventanas en Python.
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
| Ejecutar las pruebas | `python3 -m unittest discover code/tests -v` |
| Descartar duplicados casi idénticos | `deduplicate(filtered_docs, threshold=0.8)` |
| Empaquetar ids en secuencias | `pack_sequences(token_ids, seq_length, pad_id=0)` |
| Descargar un shard | `process_shard(plan, downloader, dedup, manifest)` |
| Escribir shards HDF5 | `pipeline.write_corpus(shards)` |
| Comprobar hashes de shards | `validate_corpus(entries)` |
| Leer un rango de tokens | `store.get_slice(start, stop)` |

## Corpus a lote
type: architecture
from: phases/19-capstone-projects/42-large-corpus-downloader/docs/en.md, phases/19-capstone-projects/43-hdf5-tokenized-corpus/docs/en.md

```arch
node | url | 1,1 | URLs de shards | ShardPlanner | client
node | dl | 2,1 | StreamingDownloader | reanudación por Range | process
node | zst | 3,1 | ZstdDocIterator | un documento por línea | process
node | dedup | 4,1 | Deduplicación | MinHasher + LSHIndex | process
node | man | 4,2 | manifest.json | sha256 del shard | store
node | h5 | 3,2 | HDF5ShardWriter | un .h5 por shard | store
node | store | 2,2 | MmapTokenStore | lecturas swmr | store
node | win | 1,2 | SlidingWindowDataloader | entrada, objetivo | gpu
edge | url | dl | GET
edge | dl | zst | bytes
edge | zst | dedup | docs
edge | dedup | man | veredictos
edge | man | h5 | shards JSONL
edge | h5 | store | shards.json
edge | store | win | get_slice
```

## Limpiar y filtrar
type: annotated-code
lang: python
from: phases/10-llms-from-scratch/03-data-pipelines/code/main.py, phases/10-llms-from-scratch/03-data-pipelines/docs/en.md

```python
def clean_text(text):
    text = re.sub(r"<[^>]+>", "", text)  # quita etiquetas HTML
    text = re.sub(r"http\S+", "", text)  # quita URLs
    text = re.sub(r"[^\x20-\x7E\n]", "", text)  # solo ASCII imprimible
    text = re.sub(r"\n{3,}", "\n\n", text)  # colapsa líneas en blanco
    text = re.sub(r" {2,}", " ", text)  # colapsa espacios
    return text.strip()

def quality_filter(text, min_words=50, max_ratio_caps=0.3, max_ratio_special=0.1):
    ...  # False para páginas stub, spam EN MAYÚSCULAS y ruido de símbolos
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
ds = SlidingWindowDataset(ids, context_length=16, stride=8)  # stride None significa context_length
SlidingWindowDataset.count_windows(num_ids, context_length, stride)  # 1 + usable // stride
x, y = ds[0]  # window[:-1], window[1:]
loader = make_dataloader(ds, batch_size=4, base_seed=7, epoch=0)
generator.manual_seed(base_seed + epoch)  # misma semilla, mismo orden
```

## Reanudar una descarga
type: flow
from: phases/19-capstone-projects/42-large-corpus-downloader/code/main.py, phases/19-capstone-projects/42-large-corpus-downloader/docs/en.md

1. **StreamingDownloader**: lee `<shard_id>.partial.json` junto a `<shard_id>.zst`.
2. **_verify_partial**: el tamaño del archivo debe igualar `verified_bytes`. El sha256 debe igualar `sha256_prefix_hex`.
3. **Discrepancia**: borra el shard y el checkpoint. Reinicia desde el byte cero.
4. **Coincidencia**: envía `Range` como `bytes={resume_from}-` y abre el shard en modo `ab`.
5. **Comprobación de la respuesta**: el estado debe ser 206 con un `Content-Range` coincidente. Si no, haz un GET completo.
6. **Cada chunk**: `_write_checkpoint` con `os.replace`, y después `out.write(buf)`.

## Valores por defecto de deduplicación y filtro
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
| `DEFAULT_SHINGLE_WIDTH` | 5 | La demo usa `shingle_width=3` |
| `CHUNK_BYTES` | `1 << 16` | Tamaño de lectura de la descarga |

## Valores por defecto de almacenamiento
type: defaults
from: phases/19-capstone-projects/43-hdf5-tokenized-corpus/code/main.py, phases/19-capstone-projects/43-hdf5-tokenized-corpus/docs/en.md

| Ajuste | Valor por defecto | Nota |
|---|---|---|
| `DEFAULT_CHUNK_SIZE` | 8192 | La demo usa `chunk_size=512` |
| `DEFAULT_WINDOW_SIZE` | 64 | Lee `window_size + 1` tokens |
| `BOUNDARY_TOKEN_ID` | 0 | Separador entre documentos |
| `TOKEN_DTYPE` | `np.uint16` | IDs de byte desplazados en uno |
| `maxshape` | `(None,)` | Dataset redimensionable |
| `libver` | `"latest"` | Requerido en el escritor para SWMR |

## Números y fórmulas
type: concepts
from: phases/10-llms-from-scratch/03-data-pipelines/docs/en.md, phases/19-capstone-projects/31-tokenized-dataset-sliding-window/docs/en.md, phases/19-capstone-projects/42-large-corpus-downloader/docs/en.md, phases/19-capstone-projects/42-large-corpus-downloader/code/main.py

- **Número de ventanas**: `max(0, 1 + (N - (T + 1)) // S)` para N ids, contexto T, stride S.
- **Stride**: `T // 2` duplica el conjunto de datos. `1` lo multiplica por un factor de `T`.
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
| El servidor ignora `Range` | El estado no es 206 | Ciérralo y haz un GET completo |
| Sufijo duplicado tras un corte de luz | Bytes escritos antes del checkpoint | Escribe primero el checkpoint y luego los bytes |
| El modelo aprende a predecir cero | El lector lee padding de ceros | Trunca en `token_count` |
| "file is locked" | Falta `libver="latest"` o SWMR tardío | Crea los datasets y luego fija `swmr_mode` |
| El rendimiento se reduce a la mitad | El chunk no cuadra con la ventana | Usa un chunk múltiplo de `window_size` |
| Las ejecuciones divergen sin razón | Sin semilla de shuffle | Pasa `base_seed` por época |
| `ValueError` de `LSHIndex` | `bands` no divide a `num_hashes` | Elige bands que dividan 128 |

## Preguntas y respuestas
type: qa
from: phases/10-llms-from-scratch/03-data-pipelines/docs/en.md, phases/19-capstone-projects/31-tokenized-dataset-sliding-window/docs/en.md, phases/19-capstone-projects/42-large-corpus-downloader/docs/en.md, phases/19-capstone-projects/43-hdf5-tokenized-corpus/docs/en.md

- **¿Por qué empaquetar en vez de rellenar?** El padding desperdicia cómputo en tokens que no enseñan nada.
- **¿Por qué una máscara diagonal por bloques?** Los tokens del documento A no deben atender a los tokens del documento B.
- **¿Qué hace el slicer con una cola corta?** Descarta la última ventana.
- **¿Por qué deduplicar antes de tokenizar?** Tokenizar es costoso. No lo pagues dos veces.
- **¿Por qué lápidas (tombstones) para los duplicados?** El manifiesto conserva el enlace al conservado.
- **¿Por qué un HDF5 por shard de origen?** Un crash pierde como máximo un shard.

## Consejos
type: tips
from: phases/19-capstone-projects/42-large-corpus-downloader/docs/en.md, phases/19-capstone-projects/43-hdf5-tokenized-corpus/docs/en.md, phases/19-capstone-projects/31-tokenized-dataset-sliding-window/docs/en.md

- Los entrenadores leen `shards.json`, no el listado del directorio.
- Verifica el sha256 del manifiesto en `manifest.lock` antes de confiar en las filas de shards.
- Llama a `dataset.flush()` tras cada resize en modo SWMR.
- Acumula tokens hasta el tamaño de chunk y luego haz resize. Nunca escribas un documento a la vez.
- La mayoría de ejecuciones usan un stride igual a la longitud de contexto.