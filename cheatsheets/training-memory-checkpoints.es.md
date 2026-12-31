---
id: training-memory-checkpoints
title: Training Memory, Accumulation and Checkpoints
code: TM
subtitle: Corrige valores NaN, fallos de memoria, acumulación y reanudación. Recorte, AMP, recálculo y puntos de control atómicos.
hue: 20
sources: phases/10-llms-from-scratch/34-gradient-checkpointing, phases/19-capstone-projects/45-gradient-clipping-amp, phases/19-capstone-projects/46-gradient-accumulation, phases/19-capstone-projects/47-checkpoint-save-resume, phases/19-capstone-projects/80-checkpoint-sharded-resume, phases/19-capstone-projects/81-end-to-end-distributed-train
source_hash: 0ea0fe65eca26d48
---

## Síntomas de entrenamiento
type: troubleshooting
from: phases/19-capstone-projects/45-gradient-clipping-amp/docs/en.md, phases/19-capstone-projects/46-gradient-accumulation/docs/en.md, phases/19-capstone-projects/47-checkpoint-save-resume/docs/en.md, phases/10-llms-from-scratch/34-gradient-checkpointing/docs/en.md

| Síntoma | Causa | Arreglo |
|---|---|---|
| La pérdida se dispara tras un lote | Pico de norma del gradiente, sin recorte | `clip_grad_norm_` con `max_norm = 1.0` |
| Todos los pesos son NaN tras un paso | Desbordamiento FP16 da Inf, luego NaN | `torch.amp.GradScaler` se salta el paso |
| El factor de escala nunca cambia | No hay `scaler.update()` en la ruta de omisión | Llama `scaler.update()` cada paso |
| El recorte actúa sobre gradientes escalados | El recorte corre antes de destramar | Llama `scaler.unscale_(optimizer)` primero |
| Cientos de omisiones por época | El modelo se pasa del rango FP16 | Alerta con una tasa de omisión sobre 5 por ciento |
| El paso del optimizador 16 veces demasiado grande | La pérdida del micro-lote no está dividida | Divide la pérdida por `accum_steps` |
| La curva de pérdida reanudada difiere | Sin estado RNG en el punto de control | Guarda la salida de `capture_rng_state()` |
| Las activaciones no caben en memoria | La retropropagación guarda cada activación | `torch.utils.checkpoint.checkpoint(fn, input)` |

## Errores al cargar puntos de control
type: troubleshooting
from: phases/19-capstone-projects/80-checkpoint-sharded-resume/docs/en.md, phases/19-capstone-projects/80-checkpoint-sharded-resume/code/main.py, phases/19-capstone-projects/47-checkpoint-save-resume/code/main.py, phases/19-capstone-projects/47-checkpoint-save-resume/docs/en.md

| Síntoma | Causa | Arreglo |
|---|---|---|
| `world_size mismatch` | Reanudar con otro tamaño de mundo | Reanuda con el mismo tamaño de mundo |
| `sha256 mismatch on rank` | Fragmento truncado a mitad de volcado | Escribe a .tmp, fsync, luego rename |
| `shard file missing` | Faltan archivos de procesos según el manifiesto | Comprueba que exista cada fragmento |
| `unknown schema` | El esquema de la carga útil no empieza con ckpt | Ramifica migraciones por el string de esquema |
| La pérdida va a NaN 100 pasos tras reanudar | Fragmento parcial detrás de un manifiesto presente | Escritura atómica más sha256 en la carga |
| El disco se llena a mitad de ejecución | Sin rotación | `rotate_checkpoints` conserva las últimas K |

## Paso AMP seguro
type: annotated-code
lang: python
from: phases/19-capstone-projects/45-gradient-clipping-amp/code/main.py, phases/19-capstone-projects/45-gradient-clipping-amp/docs/en.md

```python
optimizer.zero_grad(set_to_none=True)  # gradientes a None
with torch.amp.autocast(device_type="cuda"):  # paso hacia delante en FP16
    loss = loss_fn(model(inputs), targets)
if not torch.isfinite(loss).all().item():  # verifica antes de retropropagar
    return skip("non_finite_loss")  # aquí no llames a scaler.update
scaler.scale(loss).backward()  # retropropagación escalada
scaler.unscale_(optimizer)  # deshaz el escalado antes del recorte
if has_non_finite_grad(model.parameters()):
    scaler.update()  # reduce el factor a la mitad
    return skip("non_finite_grad")
pre, post = clip_global_l2_norm(params, max_norm)
scaler.step(optimizer)
scaler.update()  # duplica o reduce a la mitad
```

## Acumular, sincronizar al último
type: annotated-code
lang: python
from: phases/19-capstone-projects/46-gradient-accumulation/code/main.py, phases/19-capstone-projects/46-gradient-accumulation/docs/en.md

```python
accum_steps = len(micro_batches)
zero_grads(model)
for i, (x, y) in enumerate(micro_batches):
    is_last = i == accum_steps - 1
    if no_sync_until_last and not is_last:
        with no_sync_context(model):  # DDP omite la reducción global
            loss = loss_scaled_for_accum(model(x), y, accum_steps, loss_fn)
            loss.backward()  # acumula en param.grad
    else:
        loss = loss_scaled_for_accum(model(x), y, accum_steps, loss_fn)
        loss.backward()  # una sincronización por paso efectivo
optimizer.step()  # una vez por lote efectivo
```

## Tareas en código
type: task-table
span: 2
from: phases/19-capstone-projects/45-gradient-clipping-amp/docs/en.md, phases/19-capstone-projects/45-gradient-clipping-amp/code/main.py, phases/19-capstone-projects/46-gradient-accumulation/code/main.py, phases/10-llms-from-scratch/34-gradient-checkpointing/docs/en.md, phases/19-capstone-projects/47-checkpoint-save-resume/code/main.py, phases/19-capstone-projects/80-checkpoint-sharded-resume/code/main.py

| Tarea | Código |
|---|---|
| Recortar a una norma L2 global | `clip_grad_norm_(parameters, max_norm)` |
| Registrar el factor de escala | `scaler.get_scale()` |
| Escalar la pérdida de un micro-lote | `loss_scaled_for_accum(logits, target, accum_steps, loss_fn)` |
| Recalcular un segmento en la retropropagación | `checkpoint(fn, input)` |
| Guardar el estado completo atómicamente | `save_checkpoint(model, optimizer, scheduler, state, out_path)` |
| Cargar un archivo no confiable | `torch.load(path, map_location="cpu", weights_only=True)` |
| Guardar y cargar fragmentos por proceso | `save_sharded(per_rank_state, dest_dir, step)` |
| Reanudar y verificar cada fragmento | `load_sharded(src_dir, expected_world_size)` |

## Guardado atómico por fragmentos
type: architecture
from: phases/19-capstone-projects/80-checkpoint-sharded-resume/docs/en.md, phases/19-capstone-projects/80-checkpoint-sharded-resume/code/main.py

```arch
node | s0 | 1,1 | Proceso 0 | parte de parámetros y optimizador | gpu
node | s1 | 1,2 | Proceso 1 | un archivo por proceso | gpu
node | t0 | 2,1 | rank0.bin.tmp | escritura, flush, fsync | store
node | t1 | 2,2 | rank1.bin.tmp | escritura, flush, fsync | store
node | man | 3,1 | manifest.json.tmp | world_size, step, fragmentos | store
node | ren | 3,2 | os.replace | primero partes, luego manifiesto | process
node | load | 4,1 | load_sharded | verifica sha256 por parte | process
edge | s0 | t0 |
edge | s1 | t1 |
edge | t0 | man | sha256
edge | t1 | man | sha256
edge | man | ren |
edge | ren | load | reanuda
```

## Guardar y reanudar a mitad de una época
type: flow
from: phases/19-capstone-projects/47-checkpoint-save-resume/docs/en.md, phases/19-capstone-projects/47-checkpoint-save-resume/code/main.py

1. **save_checkpoint**: empaqueta modelo, optimizador, planificador, contadores y RNG.
2. **atomic_save**: escribe un archivo temporal, luego llama a `os.replace`.
3. **load_checkpoint**: llama a `torch.load` con `weights_only=True`.
4. **restore_rng_state**: restaura los RNG de Python, NumPy y torch.
5. **Bucle de entrenamiento**: continúa desde `batch_in_epoch`. Diferencia de pérdida bajo 1e-4.

## Ejecutar las lecciones
type: command-table
from: phases/19-capstone-projects/45-gradient-clipping-amp/docs/en.md, phases/19-capstone-projects/46-gradient-accumulation/docs/en.md, phases/19-capstone-projects/46-gradient-accumulation/code/main.py, phases/19-capstone-projects/47-checkpoint-save-resume/code/main.py, phases/19-capstone-projects/80-checkpoint-sharded-resume/docs/en.md, phases/19-capstone-projects/81-end-to-end-distributed-train/docs/en.md

| Comando | Qué hace |
|---|---|
| `python3 code/main.py` | Lección 45: 20 pasos, filas etiquetadas STEP o SKIP |
| `--num-steps 100` | Lección 46: barrido más largo para la curva |
| `--accum-grid 1,2,4,8,16` | Lección 46: pasos de acumulación a barrer |
| `--total-steps 24 --interrupt-at 10` | Lección 47: ventana de la demo de reanudación |
| `python3 code/main.py` | Lección 80: 4 fragmentos más manifiesto, recarga byte a byte |
| `python3 code/main.py` | Lección 81: 20 pasos, 4 procesos, RESUME VERIFIED |

## Valores por defecto en el código
type: defaults
from: phases/19-capstone-projects/45-gradient-clipping-amp/code/main.py, phases/10-llms-from-scratch/34-gradient-checkpointing/code/main.py, phases/19-capstone-projects/80-checkpoint-sharded-resume/code/main.py, phases/19-capstone-projects/47-checkpoint-save-resume/code/main.py, phases/19-capstone-projects/81-end-to-end-distributed-train/code/main.py

| Ajuste | Valor por defecto | Nota |
|---|---|---|
| `DEFAULT_MAX_NORM` | 1.0 | Umbral de recorte de `AmpTrainState` |
| `amp_dtype` en cpu | `torch.bfloat16` | `torch.float16` en cuda |
| `window` | 1000 | Pasos en `rolling_skip_rate` |
| `k` | 4 | Capas por segmento de punto de control |
| `attention_fraction` | 0.15 | Cuota de recálculo, modo selectivo |
| `keep_last` | 5 | Puntos de control que `rotate_checkpoints` conserva |
| `CHECKPOINT_SCHEMA` | ckpt.v1 | String de schema en la carga útil |
| `CHECKPOINT_STEP` | 10 | Paso de guardado fragmentado de la lección 81 |

## Números de memoria y coste
type: concepts
from: phases/10-llms-from-scratch/34-gradient-checkpointing/docs/en.md, phases/19-capstone-projects/46-gradient-accumulation/docs/en.md, phases/19-capstone-projects/81-end-to-end-distributed-train/docs/en.md

- **Activaciones por capa**: unos `12 * B * L * d` floats.
- **d=8192, L=8192, B=1**: ~1.6 GB por capa en BF16. 64 capas son ~103 GB.
- **Puntos de control completos**: ~33% más FLOPs. Un paso son 4 unidades, no 3.
- **Puntos de control selectivos**: recalcula solo la atención. ~5% de sobrecarga.
- **Regla sqrt(L)**: un punto de control cada sqrt(L) capas. 8 puntos de control para L=64.
- **Lote efectivo**: `micro_batch * accum_steps`, por el tamaño del mundo de data parallel.
- **Memoria del optimizador ZeRO-1**: 12P/N bytes por proceso.

## Preguntas y respuestas
type: qa
from: phases/19-capstone-projects/45-gradient-clipping-amp/docs/en.md, phases/19-capstone-projects/46-gradient-accumulation/docs/en.md, phases/19-capstone-projects/47-checkpoint-save-resume/docs/en.md, phases/19-capstone-projects/80-checkpoint-sharded-resume/docs/en.md, phases/10-llms-from-scratch/34-gradient-checkpointing/docs/en.md

- **¿Por qué el GradScaler de CPU no hace nada?** El autocast de CPU usa BF16. No necesita escalado de pérdida.
- **¿Cuándo cambia el factor?** Se duplica tras tramos limpios. Se reduce a la mitad en cada omisión.
- **¿La acumulación ahorra tiempo?** No. Duplica `accum_steps` y el tiempo de pared por paso se duplica.
- **¿Por qué `weights_only=True`?** Un archivo `.pt` es un pickle. Deserializarlo ejecuta código. Usa torch 2.6 o nuevo.
- **¿Por qué un archivo por proceso?** Permite escribir en paralelo. En el ejemplo, 4 horas con un proceso se reducen a 4 minutos con 64.

## Consejos
type: tips
from: phases/19-capstone-projects/45-gradient-clipping-amp/docs/en.md, phases/19-capstone-projects/47-checkpoint-save-resume/docs/en.md, phases/19-capstone-projects/81-end-to-end-distributed-train/docs/en.md

- Iguala el dispositivo del autocast con el del optimizador.
- Levanta `ValueError`, no assert. `python -O` elimina los asserts.
- Ante un salto de pérdida por encima de 2x, vuelve al punto de control anterior.