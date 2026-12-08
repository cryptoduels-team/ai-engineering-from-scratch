---
id: notebooks-data-profiling
title: Notebooks, Data Files and Profiling
code: ND
subtitle: Run notebooks safely, load and split datasets, keep big files out of git, profile time and memory, catch silent AI bugs.
hue: 285
sources: phases/00-setup-and-tooling/05-jupyter-notebooks, phases/00-setup-and-tooling/09-data-management, phases/00-setup-and-tooling/12-debugging-and-profiling
source_hash: 51d70b9241509845
---

## Atajos de notebook
type: command-table
from: phases/00-setup-and-tooling/05-jupyter-notebooks/docs/en.md

| Comando | Qué hace |
|---|---|
| `pip install jupyterlab` y luego `jupyter lab` | Arranca JupyterLab |
| `Escape` / `Enter` | Command mode / edit mode |
| `Shift+Enter` | Corre la celda, va a la siguiente |
| `A` / `B` | Inserta celda arriba / abajo |
| `DD` | Borra la celda |
| `M` / `Y` | Convierte a markdown / código |
| `Shift+Tab` | Muestra la firma de la función |
| `Ctrl+Shift+H` | Muestra todos los atajos |

## Comandos mágicos
type: command-table
from: phases/00-setup-and-tooling/05-jupyter-notebooks/docs/en.md, phases/00-setup-and-tooling/05-jupyter-notebooks/outputs/prompt-notebook-helper.md

| Comando | Qué hace |
|---|---|
| `%timeit np.random.randn(10000)` | Corre varias veces y promedia. Microbenchmarks |
| `%%time` | Corre la celda una vez. Corridas de entrenamiento |
| `%matplotlib inline` | Los plots se renderizan en el notebook |
| `!pip install scikit-learn` | `!` corre cualquier comando de shell |
| `%env CUDA_VISIBLE_DEVICES` | Checa una variable de entorno |
| `%who` | Lista todas las variables en memoria |
| `!which python` | Checa el entorno del kernel |

## Solución de problemas de notebooks
type: troubleshooting
from: phases/00-setup-and-tooling/05-jupyter-notebooks/docs/en.md, phases/00-setup-and-tooling/05-jupyter-notebooks/outputs/prompt-notebook-helper.md

| Síntoma | Causa | Arreglo |
|---|---|---|
| A mí me funciona, a otros se rompe | Las celdas corren fuera de orden | Kernel > Restart & Run All antes de compartir |
| Un notebook limpio necesita una celda borrada | Estado oculto en el kernel | Reinicia el kernel regularmente |
| La RAM sigue creciendo | Las variables persisten entre celdas | `del variable_name` y `gc.collect()` |
| El kernel muere en silencio | La UI esconde el error | Lee el terminal que corre Jupyter |
| `print(df)` muestra texto | No es la última expresión | Termina la celda con `df` |
| Error de import tras pip install | El paquete está en otro Python | `!pip install package` en el notebook |
| La celda corre para siempre | Espera un `input()` o un loop | Kernel > Interrupt, o `I` dos veces |
| Los archivos de Colab desaparecieron | La sesión gratuita terminó tras 90 minutos de inactividad | `drive.mount('/content/drive')` |

## Pipeline de datos
type: architecture
from: phases/00-setup-and-tooling/09-data-management/docs/en.md

```arch
node | hub | 1,1 | Hugging Face Hub | datasets and models | store
node | lib | 2,1 | datasets library | load or stream | process
node | cache | 3,1 | Local Cache | ~/.cache/huggingface/ | store
node | fmt | 2,2 | Format Conversion | CSV, JSON, Parquet, Arrow | process
node | split | 3,2 | Data Splits | train / val / test | process
node | train | 4,2 | Your Training Pipeline | | model
edge | hub | lib | download
edge | lib | cache | first load
edge | lib | fmt |
edge | fmt | split |
edge | split | train |
```

## Carga, streamea, convierte, splitea
type: annotated-code
lang: python
from: phases/00-setup-and-tooling/09-data-management/docs/en.md, phases/00-setup-and-tooling/09-data-management/code/data_utils.py

```python
dataset = load_dataset("stanfordnlp/imdb", split="train")   # cached after first load
stream = load_dataset("wikimedia/wikipedia", "20231101.en", split="train", streaming=True)
dataset.to_parquet("imdb_train.parquet")                    # also to_csv, to_json
split = dataset.train_test_split(test_size=0.2, seed=42)
train_val = split["train"].train_test_split(test_size=0.125, seed=42)
train_ds, val_ds, test_ds = train_val["train"], train_val["test"], split["test"]
make_splits(ds, train_ratio=0.8, val_ratio=0.1, seed=42)    # data_utils helper
model_dir = snapshot_download("sentence-transformers/all-MiniLM-L6-v2")
```

## Formatos de archivo
type: defaults
from: phases/00-setup-and-tooling/09-data-management/docs/en.md

| Ajuste | Valor por defecto | Nota |
|---|---|---|
| CSV | Lento | Grande. Legibilidad humana, spreadsheets |
| JSON | Lento | Grande. APIs, datos anidados |
| Parquet | Rápido | Chico. Mejor formato de storage para trabajo AI |
| Arrow | El más rápido | Chico. En memoria, dentro de `datasets` |
| Split de train | 80% | Validation 10%, test 10% |
| Cache de dataset | `~/.cache/huggingface/datasets/` | La cache de modelo es `~/.cache/huggingface/hub/` |

## Mantén los archivos grandes fuera de git
type: task-table
from: phases/00-setup-and-tooling/09-data-management/docs/en.md
span: 2

| Tarea | Código |
|---|---|
| Ignora pesos y datos | `*.safetensors`, `*.pt`, `data/*.parquet`, `models/` |
| Trackea con Git LFS | `git lfs track "*.safetensors"` |
| Commit de las reglas LFS | `git add .gitattributes` |
| Arranca DVC | `dvc init` |
| Trackea datos con DVC | `dvc add data/training_set.parquet` |
| Commit del puntero | `git add data/training_set.parquet.dvc data/.gitignore` |
| Pushea datos a S3 | `dvc remote add -d myremote s3://my-bucket/dvc-store` y luego `dvc push` |

## Herramientas de debug y profiling
type: task-table
from: phases/00-setup-and-tooling/12-debugging-and-profiling/docs/en.md
span: 2

| Tarea | Código |
|---|---|
| Para solo ante un loss malo | `if loss.item() > 100 or torch.isnan(loss): breakpoint()` |
| Inspecciona en pdb | `p outputs.shape`, `p loss.item()`, luego `c` o `q` |
| Perfila funciones | `python -m cProfile -s cumtime train.py` |
| Perfila líneas | `@profile`, luego `kernprof -l -v train.py` |
| Memoria por línea | `python -m memory_profiler your_script.py` |
| Top allocations | `tracemalloc.take_snapshot().statistics("lineno")` |
| Memoria GPU | `torch.cuda.memory_allocated()`, `torch.cuda.memory_reserved()` |
| Curvas de entrenamiento | `SummaryWriter("runs/experiment_1")`, luego `tensorboard --logdir=runs` |

## Workflow de depuración
type: flow
from: phases/00-setup-and-tooling/12-debugging-and-profiling/docs/en.md

1. **Antes de entrenar**: corre `check_shapes` con un batch de muestra.
2. **Primeros 10 pasos**: `debug_print` loss, outputs y gradientes. Sin NaN.
3. **Durante el entrenamiento**: loggea loss, learning rate y normas de gradiente a TensorBoard.
4. **Cuando se rompe**: suelta un `breakpoint()` en el punto de fallo.
5. **Para velocidad**: cronometra carga de datos, forward y backward. Perfila memoria cerca del OOM.

## Bugs silenciosos de AI
type: troubleshooting
from: phases/00-setup-and-tooling/12-debugging-and-profiling/docs/en.md, phases/00-setup-and-tooling/12-debugging-and-profiling/outputs/prompt-debug-ai-code.md

| Síntoma | Causa | Arreglo |
|---|---|---|
| NaN tras unos pasos | Learning rate demasiado alto | Reduce 10x. Agrega gradient clipping |
| NaN de inmediato | Log de cero o negativo | `torch.log(x + 1e-8)` |
| Loss pegado en ln(num_classes) | Sin flujo de gradiente | Quita el `.detach()` accidental |
| 99% test accuracy | Fuga de datos | `check_data_leakage(train_set, test_set)` |
| OOM | Batch demasiado grande | Reduce el batch a la mitad. `torch.cuda.empty_cache()` |
| OOM durante el backward | Gradientes sin limpiar | `optimizer.zero_grad()` cada paso |
| Lento, bajo uso de GPU | Cuello de botella en carga de datos | `num_workers=4` y `pin_memory=True` |
| Tensor en el device equivocado | Tensor CPU, modelo GPU | `check_devices(model, *tensors)` |

## Lee las curvas
type: qa
from: phases/00-setup-and-tooling/12-debugging-and-profiling/docs/en.md

- **¿El loss no baja?** Learning rate demasiado bajo, o un problema de arquitectura.
- **¿El loss oscila salvajemente?** Learning rate demasiado alto.
- **¿Train loss baja, val loss sube?** Overfitting.
- **¿Los histogramas de pesos colapsan a cero?** Gradientes que se desvanecen.
- **¿Los histogramas de gradientes explotan?** Agrega gradient clipping.

## Consejos
type: tips
from: phases/00-setup-and-tooling/05-jupyter-notebooks/docs/en.md, phases/00-setup-and-tooling/09-data-management/docs/en.md, phases/00-setup-and-tooling/12-debugging-and-profiling/docs/en.md

- Explora en notebooks, envía en scripts.
- Usa `%timeit` para microbenchmarks y `%%time` para corridas de entrenamiento.
- Fija siempre un seed. El mismo seed da el mismo split.
- Usa streaming cuando un dataset no quepa en disco.
- La carga de datos a menudo toma 60% del tiempo de entrenamiento. Pon `num_workers > 0`.