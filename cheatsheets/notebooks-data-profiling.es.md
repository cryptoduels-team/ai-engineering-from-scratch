---
id: notebooks-data-profiling
title: Notebooks, Data Files and Profiling
code: ND
subtitle: Ejecuta cuadernos, divide conjuntos de datos, saca archivos grandes de Git y mide el uso de tiempo y memoria.
hue: 285
sources: phases/00-setup-and-tooling/05-jupyter-notebooks, phases/00-setup-and-tooling/09-data-management, phases/00-setup-and-tooling/12-debugging-and-profiling
source_hash: 51d70b9241509845
---

## Atajos de Jupyter
type: command-table
from: phases/00-setup-and-tooling/05-jupyter-notebooks/docs/en.md

| Comando | Qué hace |
|---|---|
| `pip install jupyterlab` y luego `jupyter lab` | Arranca JupyterLab |
| `Escape` / `Enter` | Modo de comandos / edición |
| `Shift+Enter` | Ejecuta la celda y avanza |
| `A` / `B` | Inserta arriba / abajo |
| `DD` | Borra la celda |
| `M` / `Y` | Convierte a Markdown / código |
| `Shift+Tab` | Muestra la firma de la función |
| `Ctrl+Shift+H` | Muestra todos los atajos |

## Comandos mágicos
type: command-table
from: phases/00-setup-and-tooling/05-jupyter-notebooks/docs/en.md, phases/00-setup-and-tooling/05-jupyter-notebooks/outputs/prompt-notebook-helper.md

| Comando | Qué hace |
|---|---|
| `%timeit np.random.randn(10000)` | Repite y promedia tiempos breves |
| `%%time` | Mide una ejecución del entrenamiento |
| `%matplotlib inline` | Muestra gráficos en el cuaderno |
| `!pip install scikit-learn` | `!` ejecuta comandos del sistema |
| `%env CUDA_VISIBLE_DEVICES` | Consulta una variable de entorno |
| `%who` | Lista todas las variables en memoria |
| `!which python` | Comprueba el entorno del núcleo |

## Fallos del cuaderno
type: troubleshooting
from: phases/00-setup-and-tooling/05-jupyter-notebooks/docs/en.md, phases/00-setup-and-tooling/05-jupyter-notebooks/outputs/prompt-notebook-helper.md

| Síntoma | Causa | Arreglo |
|---|---|---|
| Solo me funciona a mí | Celdas fuera de orden | Kernel > Restart & Run All antes de compartir |
| Falta una celda borrada | Estado oculto del núcleo | Reinicia el núcleo a menudo |
| La RAM sigue creciendo | Las celdas comparten variables | `del variable_name` y `gc.collect()` |
| El núcleo se cierra sin aviso | La interfaz oculta el error | Revisa la terminal de Jupyter |
| `print(df)` muestra texto | No es la última expresión | Termina la celda con `df` |
| Falla la importación tras instalar | Otro intérprete de Python | `!pip install package` en el cuaderno |
| La celda no termina | Espera `input()` o hay un bucle | Kernel > Interrupt, o `I` dos veces |
| Los archivos de Colab desaparecieron | Fin de la sesión gratuita tras 90 min de inactividad | `drive.mount('/content/drive')` |

## Pipeline de datos
type: architecture
from: phases/00-setup-and-tooling/09-data-management/docs/en.md

```arch
node | hub | 1,1 | Hugging Face Hub | Datos y modelos | store
node | lib | 2,1 | Biblioteca datasets | Carga o lectura por flujo | process
node | cache | 3,1 | Caché local | ~/.cache/huggingface/ | store
node | fmt | 2,2 | Conversión de formato | CSV, JSON, Parquet, Arrow | process
node | split | 3,2 | Particiones | Entrenar / validar / probar | process
node | train | 4,2 | Tu pipeline de entrenamiento | | model
edge | hub | lib | descarga
edge | lib | cache | primera carga
edge | lib | fmt |
edge | fmt | split |
edge | split | train |
```

## Carga por lotes o en flujo, conversión y partición
type: annotated-code
lang: python
from: phases/00-setup-and-tooling/09-data-management/docs/en.md, phases/00-setup-and-tooling/09-data-management/code/data_utils.py

```python
dataset = load_dataset("stanfordnlp/imdb", split="train")   # en caché tras la primera carga
stream = load_dataset("wikimedia/wikipedia", "20231101.en", split="train", streaming=True)
dataset.to_parquet("imdb_train.parquet")                    # también to_csv, to_json
split = dataset.train_test_split(test_size=0.2, seed=42)
train_val = split["train"].train_test_split(test_size=0.125, seed=42)
train_ds, val_ds, test_ds = train_val["train"], train_val["test"], split["test"]
make_splits(ds, train_ratio=0.8, val_ratio=0.1, seed=42)    # función de data_utils
model_dir = snapshot_download("sentence-transformers/all-MiniLM-L6-v2")
```

## Formatos de archivo
type: defaults
from: phases/00-setup-and-tooling/09-data-management/docs/en.md

| Ajuste | Valor por defecto | Nota |
|---|---|---|
| CSV | Lento | Grande. Legible en hojas de cálculo |
| JSON | Lento | Grande. API y datos anidados |
| Parquet | Rápido | Compacto. Ideal para datos de IA |
| Arrow | El más rápido | Compacto. En memoria, dentro de `datasets` |
| Partición de entrenamiento | 80% | Validación 10%, prueba 10% |
| Caché de datos | `~/.cache/huggingface/datasets/` | Modelos: `~/.cache/huggingface/hub/` |

## Archivos grandes fuera de Git
type: task-table
from: phases/00-setup-and-tooling/09-data-management/docs/en.md
span: 2

| Tarea | Código |
|---|---|
| Ignora pesos y datos | `*.safetensors`, `*.pt`, `data/*.parquet`, `models/` |
| Rastrea con Git LFS | `git lfs track "*.safetensors"` |
| Prepara las reglas LFS | `git add .gitattributes` |
| Inicia DVC | `dvc init` |
| Versiona datos con DVC | `dvc add data/training_set.parquet` |
| Prepara el puntero | `git add data/training_set.parquet.dvc data/.gitignore` |
| Sube datos a S3 | `dvc remote add -d myremote s3://my-bucket/dvc-store` y luego `dvc push` |

## Depuración y rendimiento
type: task-table
from: phases/00-setup-and-tooling/12-debugging-and-profiling/docs/en.md
span: 2

| Tarea | Código |
|---|---|
| Pausa si la pérdida es anómala | `if loss.item() > 100 or torch.isnan(loss): breakpoint()` |
| Inspecciona en pdb | `p outputs.shape`, `p loss.item()`, luego `c` o `q` |
| Perfila funciones | `python -m cProfile -s cumtime train.py` |
| Perfila líneas | `@profile`, luego `kernprof -l -v train.py` |
| Memoria por línea | `python -m memory_profiler your_script.py` |
| Mayores reservas de memoria | `tracemalloc.take_snapshot().statistics("lineno")` |
| Memoria GPU | `torch.cuda.memory_allocated()`, `torch.cuda.memory_reserved()` |
| Curvas de entrenamiento | `SummaryWriter("runs/experiment_1")`, luego `tensorboard --logdir=runs` |

## Cómo depurar
type: flow
from: phases/00-setup-and-tooling/12-debugging-and-profiling/docs/en.md

1. **Antes de entrenar**: usa `check_shapes` con un lote de prueba.
2. **Primeros 10 pasos**: revisa pérdida, salidas y gradientes con `debug_print`. Evita NaN.
3. **Al entrenar**: registra la pérdida, la tasa de aprendizaje y las normas de los gradientes en TensorBoard.
4. **Si falla**: coloca `breakpoint()` donde falla.
5. **Rendimiento**: mide la carga de datos, la pasada directa y la retropropagación. Revisa la memoria antes de agotarla.

## Errores silenciosos en IA
type: troubleshooting
from: phases/00-setup-and-tooling/12-debugging-and-profiling/docs/en.md, phases/00-setup-and-tooling/12-debugging-and-profiling/outputs/prompt-debug-ai-code.md

| Síntoma | Causa | Arreglo |
|---|---|---|
| NaN tras unos pasos | Tasa de aprendizaje alta | Divide entre 10 y limita el gradiente |
| NaN de inmediato | Logaritmo de un valor no positivo | `torch.log(x + 1e-8)` |
| Pérdida fija en ln(num_classes) | Sin flujo de gradiente | Quita el `.detach()` accidental |
| 99% de aciertos en prueba | Fuga de datos | `check_data_leakage(train_set, test_set)` |
| OOM | Lote excesivo | Reduce el lote a la mitad. `torch.cuda.empty_cache()` |
| OOM al retropropagar | Gradientes sin limpiar | `optimizer.zero_grad()` cada paso |
| Lento, bajo uso de GPU | Cuello de botella en carga de datos | `num_workers=4` y `pin_memory=True` |
| Tensor en otro dispositivo | Tensor CPU, modelo GPU | `check_devices(model, *tensors)` |

## Lee las curvas
type: qa
from: phases/00-setup-and-tooling/12-debugging-and-profiling/docs/en.md

- **¿No baja la pérdida?** Tasa de aprendizaje baja o fallo de arquitectura.
- **¿Oscila mucho la pérdida?** Tasa de aprendizaje alta.
- **¿Baja la pérdida al entrenar y sube al validar?** Sobreajuste.
- **¿Los histogramas de pesos colapsan a cero?** Gradientes que se desvanecen.
- **¿Se disparan los gradientes?** Limita su norma.

## Consejos
type: tips
from: phases/00-setup-and-tooling/05-jupyter-notebooks/docs/en.md, phases/00-setup-and-tooling/09-data-management/docs/en.md, phases/00-setup-and-tooling/12-debugging-and-profiling/docs/en.md

- Explora en cuadernos y entrega scripts.
- Usa `%timeit` para pruebas breves y `%%time` para entrenar.
- Fija la semilla para repetir la partición.
- Si no cabe en disco, lee los datos en flujo.
- Cargar datos suele ocupar el 60% del entrenamiento. Pon `num_workers > 0`.