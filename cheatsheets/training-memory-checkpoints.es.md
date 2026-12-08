---
id: training-memory-checkpoints
title: Training Memory, Accumulation and Checkpoints
code: TM
subtitle: Fix NaN steps, memory limits, accumulation scale and broken resumes. Clip, AMP, recompute, atomic checkpoints.
hue: 20
sources: phases/10-llms-from-scratch/34-gradient-checkpointing, phases/19-capstone-projects/45-gradient-clipping-amp, phases/19-capstone-projects/46-gradient-accumulation, phases/19-capstone-projects/47-checkpoint-save-resume, phases/19-capstone-projects/80-checkpoint-sharded-resume, phases/19-capstone-projects/81-end-to-end-distributed-train
source_hash: 0ea0fe65eca26d48
---

## Síntomas de entrenamiento
type: troubleshooting
from: phases/19-capstone-projects/45-gradient-clipping-amp/docs/en.md, phases/19-capstone-projects/46-gradient-accumulation/docs/en.md, phases/19-capstone-projects/47-checkpoint-save-resume/docs/en.md, phases/10-llms-from-scratch/34-gradient-checkpointing/docs/en.md

| Síntoma | Causa | Arreglo |
|---|---|---|
| La loss se va vertical tras un batch | Pico de norma del gradiente, sin clip | `clip_grad_norm_` con `max_norm = 1.0` |
| Todos los pesos son NaN tras un paso | Overflow FP16 da Inf, luego NaN | `torch.amp.GradScaler` se salta el paso |
| El factor de scaling nunca cambia | No hay `scaler.update()` en la ruta de skip | Llama `scaler.update()` cada paso |
| El clip actúa sobre gradientes escalados | El clip corre antes del unscale | Llama `scaler.unscale_(optimizer)` primero |
| Cientos de skips por epoch | El modelo se pasa del rango FP16 | Alerta con una tasa de skip sobre 5 por ciento |
| El paso del optimizer 16 veces demasiado grande | La loss del micro-batch no dividida | Divide la loss por `accum_steps` |
| La curva de loss reanudada difiere | Sin RNG state en el checkpoint | Guarda el output de `capture_rng_state()` |
| Las activaciones no caben en memoria | El backprop mantiene cada activación | `torch.utils.checkpoint.checkpoint(fn, input)` |

## Fallos de carga de checkpoint
type: troubleshooting
from: phases/19-capstone-projects/80-checkpoint-sharded-resume/docs/en.md, phases/19-capstone-projects/80-checkpoint-sharded-resume/code/main.py, phases/19-capstone-projects/47-checkpoint-save-resume/code/main.py, phases/19-capstone-projects/47-checkpoint-save-resume/docs/en.md

| Síntoma | Causa | Arreglo |
|---|---|---|
| `world_size mismatch` | Reanudar con otro world size | Reanuda con el mismo world size |
| `sha256 mismatch on rank` | Shard truncado a mitad de flush | Escribe a .tmp, fsync, luego rename |
| `shard file missing` | Menos archivos de rank que shards del manifest | Enumera shards, verifica que cada uno exista |
| `unknown schema` | El schema del payload no empieza con ckpt | Ramifica migraciones por el string de schema |
| La loss va a NaN 100 pasos tras reanudar | Shard parcial detrás de un manifest presente | Escritura atómica más sha256 en la carga |
| El disco se llena a mitad del run | Sin rotación | `rotate_checkpoints` conserva las últimas K |

## Paso AMP seguro
type: annotated-code
lang: python
from: phases/19-capstone-projects/45-gradient-clipping-amp/code/main.py, phases/19-capstone-projects/45-gradient-clipping-amp/docs/en.md

```python
optimizer.zero_grad(set_to_none=True)  # grads to None
with torch.amp.autocast(device_type="cuda"):  # FP16 forward
    loss = loss_fn(model(inputs), targets)
if not torch.isfinite(loss).all().item():  # check before backward
    return skip("non_finite_loss")  # no scaler.update here
scaler.scale(loss).backward()  # scaled backward
scaler.unscale_(optimizer)  # unscale before the clip
if has_non_finite_grad(model.parameters()):
    scaler.update()  # halves the factor
    return skip("non_finite_grad")
pre, post = clip_global_l2_norm(params, max_norm)
scaler.step(optimizer)
scaler.update()  # doubles or halves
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
        with no_sync_context(model):  # DDP skips the all-reduce
            loss = loss_scaled_for_accum(model(x), y, accum_steps, loss_fn)
            loss.backward()  # grads add into param.grad
    else:
        loss = loss_scaled_for_accum(model(x), y, accum_steps, loss_fn)
        loss.backward()  # one sync per effective step
optimizer.step()  # once per effective batch
```

## Tareas en código
type: task-table
span: 2
from: phases/19-capstone-projects/45-gradient-clipping-amp/docs/en.md, phases/19-capstone-projects/45-gradient-clipping-amp/code/main.py, phases/19-capstone-projects/46-gradient-accumulation/code/main.py, phases/10-llms-from-scratch/34-gradient-checkpointing/docs/en.md, phases/19-capstone-projects/47-checkpoint-save-resume/code/main.py, phases/19-capstone-projects/80-checkpoint-sharded-resume/code/main.py

| Tarea | Código |
|---|---|
| Clip a una norma L2 global | `clip_grad_norm_(parameters, max_norm)` |
| Logear el factor de scaling | `scaler.get_scale()` |
| Escalar la loss de un micro-batch | `loss_scaled_for_accum(logits, target, accum_steps, loss_fn)` |
| Recomputar un segmento en el backward | `checkpoint(fn, input)` |
| Guardar el estado completo atómicamente | `save_checkpoint(model, optimizer, scheduler, state, out_path)` |
| Cargar un archivo no confiable | `torch.load(path, map_location="cpu", weights_only=True)` |
| Guardar y cargar shards por rank | `save_sharded(per_rank_state, dest_dir, step)` |
| Reanudar y verificar cada shard | `load_sharded(src_dir, expected_world_size)` |

## Guardado atómico shardado
type: architecture
from: phases/19-capstone-projects/80-checkpoint-sharded-resume/docs/en.md, phases/19-capstone-projects/80-checkpoint-sharded-resume/code/main.py

```arch
node | s0 | 1,1 | rank 0 state | param and optimiser shard | gpu
node | s1 | 1,2 | rank 1 state | one file per rank | gpu
node | t0 | 2,1 | rank0.bin.tmp | write, flush, fsync | store
node | t1 | 2,2 | rank1.bin.tmp | write, flush, fsync | store
node | man | 3,1 | manifest.json.tmp | world_size, step, shards | store
node | ren | 3,2 | os.replace | shards first, manifest last | process
node | load | 4,1 | load_sharded | sha256 check per shard | process
edge | s0 | t0 |
edge | s1 | t1 |
edge | t0 | man | sha256
edge | t1 | man | sha256
edge | man | ren |
edge | ren | load | resume
```

## Guardar y reanudar a mitad de epoch
type: flow
from: phases/19-capstone-projects/47-checkpoint-save-resume/docs/en.md, phases/19-capstone-projects/47-checkpoint-save-resume/code/main.py

1. **save_checkpoint**: empaqueta modelo, optimizer, scheduler, contadores y RNG.
2. **atomic_save**: escribe un archivo temporal, luego llama a `os.replace`.
3. **load_checkpoint**: llama a `torch.load` con `weights_only=True`.
4. **restore_rng_state**: restaura los RNG de Python, NumPy y torch.
5. **Training loop**: continúa desde `batch_in_epoch`. Diferencia de loss bajo 1e-4.

## Ejecutar las lecciones
type: command-table
from: phases/19-capstone-projects/45-gradient-clipping-amp/docs/en.md, phases/19-capstone-projects/46-gradient-accumulation/docs/en.md, phases/19-capstone-projects/46-gradient-accumulation/code/main.py, phases/19-capstone-projects/47-checkpoint-save-resume/code/main.py, phases/19-capstone-projects/80-checkpoint-sharded-resume/docs/en.md, phases/19-capstone-projects/81-end-to-end-distributed-train/docs/en.md

| Comando | Qué hace |
|---|---|
| `python3 code/main.py` | Lección 45: 20 pasos, filas etiquetadas STEP o SKIP |
| `--num-steps 100` | Lección 46: barrido más largo para la curva |
| `--accum-grid 1,2,4,8,16` | Lección 46: pasos de acumulación a barrer |
| `--total-steps 24 --interrupt-at 10` | Lección 47: ventana del demo de resume |
| `python3 code/main.py` | Lección 80: 4 shards más manifest, recarga byte-a-byte |
| `python3 code/main.py` | Lección 81: 20 pasos, 4 ranks, RESUME VERIFIED |

## Valores por defecto en el código
type: defaults
from: phases/19-capstone-projects/45-gradient-clipping-amp/code/main.py, phases/10-llms-from-scratch/34-gradient-checkpointing/code/main.py, phases/19-capstone-projects/80-checkpoint-sharded-resume/code/main.py, phases/19-capstone-projects/47-checkpoint-save-resume/code/main.py, phases/19-capstone-projects/81-end-to-end-distributed-train/code/main.py

| Ajuste | Valor por defecto | Nota |
|---|---|---|
| `DEFAULT_MAX_NORM` | 1.0 | Umbral de clip de `AmpTrainState` |
| `amp_dtype` en cpu | `torch.bfloat16` | `torch.float16` en cuda |
| `window` | 1000 | Pasos en `rolling_skip_rate` |
| `k` | 4 | Capas por segmento de checkpoint |
| `attention_fraction` | 0.15 | Cuota de recomputación, modo selectivo |
| `keep_last` | 5 | Checkpoints que `rotate_checkpoints` conserva |
| `CHECKPOINT_SCHEMA` | ckpt.v1 | String de schema en el payload |
| `CHECKPOINT_STEP` | 10 | Paso de guardado shardado de la lección 81 |

## Números de memoria y coste
type: concepts
from: phases/10-llms-from-scratch/34-gradient-checkpointing/docs/en.md, phases/19-capstone-projects/46-gradient-accumulation/docs/en.md, phases/19-capstone-projects/81-end-to-end-distributed-train/docs/en.md

- **Activaciones por capa**: unos `12 * B * L * d` floats.
- **d=8192, L=8192, B=1**: ~1.6 GB por capa en BF16. 64 capas son ~103 GB.
- **Checkpointing completo**: ~33% más FLOPs. Un paso son 4 unidades, no 3.
- **Checkpointing selectivo**: recomputa solo atención. ~5% de overhead.
- **Regla sqrt(L)**: un checkpoint cada sqrt(L) capas. 8 checkpoints para L=64.
- **Batch efectivo**: `micro_batch * accum_steps`, por el world size de data parallel.
- **Memoria del optimizer ZeRO-1**: 12P/N bytes por rank.

## Preguntas y respuestas
type: qa
from: phases/19-capstone-projects/45-gradient-clipping-amp/docs/en.md, phases/19-capstone-projects/46-gradient-accumulation/docs/en.md, phases/19-capstone-projects/47-checkpoint-save-resume/docs/en.md, phases/19-capstone-projects/80-checkpoint-sharded-resume/docs/en.md, phases/10-llms-from-scratch/34-gradient-checkpointing/docs/en.md

- **¿Por qué el GradScaler de CPU no hace nada?** El autocast de CPU usa BF16. No necesita loss scaling.
- **¿Cuándo cambia el factor?** Se duplica tras tramos limpios. Se reduce a la mitad en cada skip.
- **¿La acumulación ahorra tiempo?** No. Duplica `accum_steps` y el wall time por paso se duplica.
- **¿Por qué `weights_only=True`?** Un archivo `.pt` es un pickle. El unpickling ejecuta código. Usa torch 2.6 o nuevo.
- **¿Por qué un archivo por rank?** El ancho de banda de escritura escala. 4 horas en un rank son 4 minutos en 64.

## Consejos
type: tips
from: phases/19-capstone-projects/45-gradient-clipping-amp/docs/en.md, phases/19-capstone-projects/47-checkpoint-save-resume/docs/en.md, phases/19-capstone-projects/81-end-to-end-distributed-train/docs/en.md

- Casa el dispositivo del autocast con el del optimizer.
- Levanta `ValueError`, no assert. `python -O` elimina los asserts.
- Ante un salto de loss por encima de 2x, haz rollback al checkpoint anterior.