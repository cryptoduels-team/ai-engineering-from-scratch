# Gestión de datos

> Los datos son el combustible. Cómo los gestionas determina la velocidad a la que avanzas.

**Tipo:** Construir
**Lenguajes:** Python
**Prerrequisitos:** Fase 0, Lección 01
**Tiempo:** ~45 minutos

## Objetivos de aprendizaje

- Cargar, procesar en streaming y almacenar en caché datasets usando la biblioteca Hugging Face `datasets`
- Convertir entre los formatos CSV, JSON, Parquet y Arrow y explicar sus contrapartidas
- Crear particiones de entrenamiento/validación/prueba reproducibles con semillas aleatorias fijas
- Gestionar archivos grandes de modelos y datasets usando `.gitignore`, Git LFS o DVC

## El problema

Todo proyecto de IA empieza con los datos. Necesitas encontrar datasets, descargarlos, convertir entre formatos, dividirlos para entrenamiento y evaluación, y versionarlos para que los experimentos sean reproducibles. Hacerlo manualmente cada vez es lento y propenso a errores. Necesitas un flujo de trabajo repetible.

## El concepto

```mermaid
graph TD
    A["Hugging Face Hub"] --> B["biblioteca datasets"]
    B --> C["Carga / streaming"]
    C --> D["Caché local<br/>~/.cache/huggingface/"]
    B --> E["Conversión de formato<br/>CSV, JSON, Parquet, Arrow"]
    E --> F["Divisiones de datos<br/>train / val / test"]
    F --> G["Tu pipeline de entrenamiento"]
```

La biblioteca `datasets` de Hugging Face es la forma estándar de cargar datos para trabajos de IA. Gestiona la descarga, el almacenamiento en caché, la conversión de formatos y el streaming sin configuración adicional.

```figure
s0-data-pipeline
```

## Constrúyelo

### Paso 1: Instalar la biblioteca datasets

```bash
pip install datasets huggingface_hub
```

### Paso 2: Cargar un dataset

```python
from datasets import load_dataset

dataset = load_dataset("stanfordnlp/imdb")
print(dataset)
print(dataset["train"][0])
```

Esto descarga el dataset de reseñas de películas IMDB. Tras la primera descarga, se carga desde el caché en `~/.cache/huggingface/datasets/`.

### Paso 3: Hacer streaming de datasets grandes

Algunos datasets son demasiado grandes para caber en disco. El streaming los carga fila por fila sin descargar todo el contenido.

```python
dataset = load_dataset("wikimedia/wikipedia", "20231101.en", split="train", streaming=True)

for i, example in enumerate(dataset):
    print(example["title"])
    if i >= 4:
        break
```

El streaming te da un `IterableDataset`. Procesas las filas a medida que llegan. El uso de memoria se mantiene constante sin importar el tamaño del dataset.

### Paso 4: Formatos de dataset

La biblioteca `datasets` usa Apache Arrow internamente. Puedes convertir a otros formatos según lo que necesite tu pipeline.

```python
dataset = load_dataset("stanfordnlp/imdb", split="train")

dataset.to_csv("imdb_train.csv")
dataset.to_json("imdb_train.json")
dataset.to_parquet("imdb_train.parquet")
```

Comparación de formatos:

| Formato | Tamaño | Velocidad de lectura | Mejor para |
|--------|------|-----------|----------|
| CSV | Grande | Lenta | Legibilidad humana, hojas de cálculo |
| JSON | Grande | Lenta | APIs, datos anidados |
| Parquet | Pequeño | Rápida | Analítica, consultas columnares |
| Arrow | Pequeño | La más rápida | Procesamiento en memoria (lo que `datasets` usa internamente) |

Para el trabajo de IA, Parquet es el mejor formato de almacenamiento. Arrow es con lo que trabajas en memoria. CSV y JSON son para el intercambio de datos.

### Paso 5: Particiones de datos

Todo proyecto de ML necesita tres particiones:

- **Train**: El modelo aprende de este conjunto (típicamente 80%)
- **Validation**: Verificas el progreso durante el entrenamiento (típicamente 10%)
- **Test**: Evaluación final una vez terminado el entrenamiento (típicamente 10%)

Algunos datasets vienen predivididos. Cuando no es así, haz la partición tú mismo:

```python
dataset = load_dataset("stanfordnlp/imdb", split="train")

split = dataset.train_test_split(test_size=0.2, seed=42)
train_val = split["train"].train_test_split(test_size=0.125, seed=42)

train_ds = train_val["train"]
val_ds = train_val["test"]
test_ds = split["test"]

print(f"Train: {len(train_ds)}, Val: {len(val_ds)}, Test: {len(test_ds)}")
```

Fija siempre una semilla para garantizar la reproducibilidad. La misma semilla produce la misma partición cada vez.

### Paso 6: Descargar y almacenar modelos en caché

Los modelos son archivos grandes. La biblioteca `huggingface_hub` se encarga de la descarga y del almacenamiento en caché.

```python
from huggingface_hub import hf_hub_download, snapshot_download

model_path = hf_hub_download(
    repo_id="sentence-transformers/all-MiniLM-L6-v2",
    filename="config.json"
)
print(f"Cached at: {model_path}")

model_dir = snapshot_download("sentence-transformers/all-MiniLM-L6-v2")
print(f"Full model at: {model_dir}")
```

Los modelos se guardan en el caché en `~/.cache/huggingface/hub/`. Una vez descargados, se cargan al instante en ejecuciones posteriores.

### Paso 7: Gestionar archivos grandes

Los pesos de los modelos y los datasets grandes no deberían incluirse en git. Hay tres opciones:

**Opción A: .gitignore (la más simple)**

```
*.bin
*.safetensors
*.pt
*.onnx
data/*.parquet
data/*.csv
models/
```

**Opción B: Git LFS (rastrear archivos grandes en git)**

```bash
git lfs install
git lfs track "*.bin"
git lfs track "*.safetensors"
git add .gitattributes
```

Git LFS guarda punteros en tu repositorio y los archivos reales en un servidor aparte. GitHub te da 1 GB gratis.

**Opción C: DVC (control de versiones de datos)**

```bash
pip install dvc
dvc init
dvc add data/training_set.parquet
git add data/training_set.parquet.dvc data/.gitignore
git commit -m "Track training data with DVC"
```

DVC crea pequeños archivos `.dvc` que apuntan a tus datos. Los datos en sí residen en S3, GCS u otro backend de almacenamiento remoto.

| Enfoque | Complejidad | Mejor para |
|----------|-----------|----------|
| .gitignore | Baja | Proyectos personales, datos descargados que puedes volver a obtener |
| Git LFS | Media | Equipos que comparten pesos de modelos vía git |
| DVC | Alta | Experimentos reproducibles, datasets grandes, equipos |

Para este curso, `.gitignore` es suficiente. Usa DVC cuando necesites reproducir experimentos exactos entre máquinas.

### Paso 8: Patrones de almacenamiento

El **almacenamiento local** funciona para datasets de menos de ~10 GB. El caché de HF lo gestiona automáticamente.

El **almacenamiento en la nube** es para cualquier cosa más grande o compartida entre máquinas:

```python
import os

local_path = os.path.expanduser("~/.cache/huggingface/datasets/")

# s3_path = "s3://my-bucket/datasets/"
# gcs_path = "gs://my-bucket/datasets/"
```

DVC se integra directamente con S3 y GCS:

```bash
dvc remote add -d myremote s3://my-bucket/dvc-store
dvc push
```

Para este curso, el almacenamiento local es suficiente. El almacenamiento en la nube se vuelve relevante cuando haces ajuste fino en instancias remotas de GPU.

## Datasets utilizados en este curso

| Dataset | Lecciones | Tamaño | Qué enseña |
|---------|---------|------|----------------|
| IMDB | Tokenización, clasificación | 84 MB | Bases de la clasificación de texto |
| WikiText | Modelado del lenguaje | 181 MB | Predicción del siguiente token |
| SQuAD | Sistemas de QA | 35 MB | Respuesta a preguntas, spans |
| Common Crawl (subconjunto) | Embeddings | Varía | Procesamiento de texto a gran escala |
| MNIST | Conceptos básicos de visión | 21 MB | Fundamentos de la clasificación de imágenes |
| COCO (subconjunto) | Multimodal | Varía | Pares imagen-texto |

No necesitas descargar todos estos datasets ahora. Cada lección especifica lo que necesita.

## Utilízalo

Ejecuta el script de utilidades para verificar que todo funciona:

```bash
python code/data_utils.py
```

Esto descarga un dataset pequeño, lo convierte, lo divide y muestra un resumen.

## Entrégalo

Esta lección produce:
- `code/data_utils.py` - utilidad reutilizable de carga y caché de datos
- `outputs/prompt-data-helper.md` - prompt para encontrar el dataset adecuado para una tarea

## Ejercicios

1. Carga el dataset `glue` con la configuración `mrpc` e inspecciona los primeros 5 ejemplos
2. Haz streaming del dataset `c4` y cuenta cuántos ejemplos puedes procesar en 10 segundos
3. Convierte un dataset a Parquet y compara el tamaño del archivo con el de CSV
4. Crea una partición train/val/test de 70/15/15 con una semilla fija y verifica los tamaños

### Pistas

**Ejercicio 1.** Llama a `load_and_inspect("glue", "mrpc")` desde `code/data_utils.py`, o a `load_dataset("glue", "mrpc")` directamente, y muestra `ds["train"][:5]`. Cada ejemplo debe tener los campos `sentence1`, `sentence2` y `label`.

**Ejercicio 2.** Carga el dataset con `streaming=True`, como hace `stream_dataset`, y lee ejemplos en un bucle que se detenga cuando `time.time()` supere la hora de inicio más 10 segundos. Imprime el conteo; ejecútalo dos veces, porque la primera ejecución incluye el arranque de la conexión.

**Ejercicio 3.** Guarda el mismo dataset con `to_csv` y `to_parquet`, como hace `convert_format`, y compara los tamaños con `ls -lh` o `os.path.getsize`. Vuelve a cargar el archivo Parquet con `load_from_parquet` y verifica que el número de filas no haya cambiado.

**Ejercicio 4.** Usa `train_test_split` dos veces con una `seed` fija: primero separa el 30 por ciento y luego divide ese 30 por ciento a la mitad. Las tres longitudes deben sumar la longitud original, y una segunda ejecución con la misma semilla debe dar la misma primera fila en cada partición.

## Términos clave

| Término | Lo que dice la gente | Lo que significa en realidad |
|------|----------------|----------------------|
| Partición de datos | "Datos de entrenamiento" | Un subconjunto con nombre (train/val/test) usado en distintas etapas del ciclo de vida de ML |
| Streaming | "Carga perezosa" | Procesar los datos fila por fila desde una fuente remota sin descargar el dataset completo |
| Parquet | "CSV comprimido" | Un formato de archivo columnar optimizado para consultas analíticas y la eficiencia de almacenamiento |
| Arrow | "Dataframe rápido" | Un formato columnar en memoria que usa internamente la biblioteca datasets para lecturas sin copia (zero-copy) |
| Git LFS | "Git para archivos grandes" | Una extensión que almacena archivos grandes fuera del repositorio git manteniendo los punteros en el control de versiones |
| DVC | "Git para datos" | Un sistema de control de versiones para datasets y modelos que se integra con el almacenamiento en la nube |
| Caché | "Ya descargado" | Una copia local de datos obtenidos previamente, guardada por defecto en ~/.cache/huggingface/ |