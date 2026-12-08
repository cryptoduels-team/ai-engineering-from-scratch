---
id: gpt-from-scratch-training
title: Train and Load a GPT from Scratch
code: TL
subtitle: Build the 124M GPT, train it with AdamW and cosine warmup, load GPT-2 weights, gate the pipeline.
hue: 28
sources: phases/19-capstone-projects/35-gpt-model-assembly, phases/19-capstone-projects/36-training-loop-eval, phases/19-capstone-projects/37-loading-pretrained-weights, phases/19-capstone-projects/44-cosine-lr-warmup, phases/10-llms-from-scratch/13-building-complete-llm-pipeline
source_hash: 06e61dd1d80fe8c1
---

## Corre las lecciones
type: command-table
from: phases/19-capstone-projects/35-gpt-model-assembly/docs/en.md, phases/19-capstone-projects/36-training-loop-eval/docs/en.md, phases/19-capstone-projects/37-loading-pretrained-weights/docs/en.md, phases/19-capstone-projects/44-cosine-lr-warmup/docs/en.md, phases/10-llms-from-scratch/13-building-complete-llm-pipeline/docs/en.md

| Comando | Qué hace |
|---|---|
| `python3 code/main.py` (35) | Cuenta 124M params, genera con una config diminuta |
| `python3 code/main.py` (36) | Entrena un modelo diminuto, escribe `outputs/losses.jsonl` |
| `python3 code/main.py` (37) | Escribe `outputs/gpt2-stub.safetensors`, lo carga |
| `python3 code/main.py` (44) | 20 pasos, lr y grad norm por paso, plot de texto |
| `python code/main.py plan` | Valida el manifest, estimación de costo, imprime el DAG |
| `python code/main.py run` | Ejecuta etapas, escribe `manifest.out.yaml` |
| `python code/main.py gate` | Aplica gates de eval. Imprime `SHIP` o `HOLD` |
| `build_param_groups(model, weight_decay)` | Grupos de AdamW, split del decay |

## Valores por defecto de GPTConfig (124M)
type: defaults
from: phases/19-capstone-projects/35-gpt-model-assembly/code/main.py, phases/19-capstone-projects/35-gpt-model-assembly/docs/en.md

| Ajuste | Valor por defecto | Nota |
|---|---|---|
| `vocab_size` | 50257 | Filas de la tabla de tokens |
| `context_length` | 1024 | Filas de la tabla de posiciones |
| `d_model` | 768 | Anchura del embedding |
| `num_heads` | 12 | `d_model` debe dividir por él |
| `num_layers` | 12 | Doce módulos `TransformerBlock` |
| `mlp_expansion` | 4 | El hidden del MLP es 4 veces `d_model` |
| `dropout` | 0.1 | La demo diminuta pone 0.0 |
| `weight_tying` | True | `lm_head` comparte `tok_embed` |

## Forward de GPTModel
type: architecture
from: phases/19-capstone-projects/35-gpt-model-assembly/code/main.py, phases/19-capstone-projects/35-gpt-model-assembly/docs/en.md

```arch
node | ids | 1,1 | Token ids | shape B, T | client
node | tok | 2,1 | tok_embed | 50257, 768 | store
node | pos | 2,2 | pos_embed | 1024, 768 learned | store
node | add | 3,1 | Add | embed_dropout | process
node | blk | 4,1 | 12 blocks | pre-LN TransformerBlock | model
node | ln | 4,2 | final_ln | LayerNorm | process
node | head | 3,2 | lm_head | logits B, T, 50257 | model
edge | ids | tok | ids
edge | ids | pos | 0 to T-1
edge | tok | add |
edge | pos | add |
edge | add | blk |
edge | blk | ln |
edge | ln | head |
edge | head | tok | tied weight
```

## Construye, cuenta y muestrea
type: annotated-code
lang: python
from: phases/19-capstone-projects/35-gpt-model-assembly/code/main.py

```python
ref_model = GPTModel(GPTConfig())  # 124M reference
count_parameters(ref_model)  # unique params, tied once
GPTModel(GPTConfig(weight_tying=False))  # adds vocab_size * d_model
self.lm_head.weight = self.tok_embed.weight  # share, never copy
generate(tiny_model, prompt, max_new_tokens=12,
         temperature=0.8, top_k=20, seed=42)  # temperature must be positive
top_k_filter(logits, top_k)  # others to -inf
window = tokens[:, -model.cfg.context_length:]  # sliding window
```

## Un paso de entrenamiento
type: flow
from: phases/19-capstone-projects/36-training-loop-eval/code/main.py, phases/19-capstone-projects/36-training-loop-eval/docs/en.md

1. **make_batches**: el target es el input corrido una posición.
2. **Schedule**: `cosine_with_warmup` fija `group["lr"]` en cada param group.
3. **calc_loss_batch**: forward, aplana a `(batch * seq, vocab)`, cross entropy.
4. **Backward**: `loss.backward()`, luego `clip_grad_norm_` en `max_norm=1.0`.
5. **AdamW**: `optimizer.step()` con `betas=(0.9, 0.95)`.
6. **Log**: append de `{"step", "train_loss", "lr"}` a `losses.jsonl`.
7. **Sondeo**: cada `eval_every` pasos corre `evaluate_model` y `generate_and_print_sample`.

## Núcleo del training loop
type: annotated-code
lang: python
from: phases/19-capstone-projects/36-training-loop-eval/code/main.py

```python
optimizer = torch.optim.AdamW(
    build_param_groups(model, cfg.weight_decay),  # decay split
    lr=cfg.max_lr, betas=(0.9, 0.95))
for step in range(cfg.num_steps):
    lr = cosine_with_warmup(step, cfg.warmup_steps, cfg.num_steps, cfg.max_lr, cfg.min_lr)
    for group in optimizer.param_groups:
        group["lr"] = lr
    inputs, targets = next(train_loader)
    optimizer.zero_grad(set_to_none=True)
    loss = calc_loss_batch(model, inputs, targets)  # flat cross entropy
    loss.backward()
    torch.nn.utils.clip_grad_norm_(model.parameters(), max_norm=cfg.grad_clip)
    optimizer.step()
```

## Números de schedule y tamaño
type: concepts
from: phases/19-capstone-projects/44-cosine-lr-warmup/docs/en.md, phases/19-capstone-projects/35-gpt-model-assembly/docs/en.md, phases/10-llms-from-scratch/13-building-complete-llm-pipeline/docs/en.md

- **Warmup**: `lr_max * step / warmup_steps` hasta `warmup_steps`.
- **Coseno**: `lr_min + 0.5 * (lr_max - lr_min) * (1 + cos(pi * progress))`.
- **Piso**: pasado `total_steps` la tasa se queda en `lr_min`.
- **Tamaño del warmup**: una fracción de los pasos totales. Típico es 1 a 3 percent.
- **Tamaño del piso**: `lr_min` al 10 percent de `lr_max` mantiene al optimizer aprendiendo.
- **Weight tying**: ahorra 50257 por 768 = 38 millones de parámetros.
- **Init residual**: escala las proyecciones de salida por `1 / sqrt(2 * num_layers)`.
- **FLOPs de pre-entrenamiento**: 6 x params x tokens.

## Nombres de GPT-2 a nombres locales
type: comparison
span: 2
from: phases/19-capstone-projects/37-loading-pretrained-weights/docs/en.md, phases/19-capstone-projects/37-loading-pretrained-weights/code/main.py

| Factor | Archivo GPT-2 | Modelo local |
|---|---|---|
| Token embedding | `wte.weight` | `tok_embed.weight` |
| Position embedding | `wpe.weight` | `pos_embed.weight` |
| Scale de LayerNorm 1 | `h.N.ln_1.weight` | `blocks.N.ln1.scale` |
| QKV fusionado, transpuesto | `h.N.attn.c_attn.weight` | `blocks.N.attn.qkv.weight` |
| Salida de atención, transpuesta | `h.N.attn.c_proj.weight` | `blocks.N.attn.out_proj.weight` |
| MLP fc1, transpuesto | `h.N.mlp.c_fc.weight` | `blocks.N.mlp.fc1.weight` |
| MLP fc2, transpuesto | `h.N.mlp.c_proj.weight` | `blocks.N.mlp.fc2.weight` |
| LayerNorm final | `ln_f.weight`, `ln_f.bias` | `final_ln.scale`, `final_ln.shift` |

## Carga pesos safetensors
type: annotated-code
lang: python
from: phases/19-capstone-projects/37-loading-pretrained-weights/code/main.py

```python
make_stub_safetensors(STUB_PATH, cfg, seed=42)  # offline fixture
model = GPTModel(cfg)
report = load_safetensors(model, STUB_PATH, verbose=False)
report.summary()  # loaded= missing= unexpected= shape_mismatch=
report.ok()  # no missing, no shape_mismatch
model.lm_head.weight.data_ptr() == model.tok_embed.weight.data_ptr()  # tied
```

## Solución de problemas
type: troubleshooting
from: phases/19-capstone-projects/36-training-loop-eval/docs/en.md, phases/19-capstone-projects/37-loading-pretrained-weights/docs/en.md, phases/19-capstone-projects/44-cosine-lr-warmup/docs/en.md

| Síntoma | Causa | Arreglo |
|---|---|---|
| Loss cerca de cero, el modelo no aprende | Sin shift de uno | Target en posiciones 1..T |
| El scale de LayerNorm va a cero | Weight decay sobre el scale | Scale y bias en el grupo sin decay |
| Un batch malo borra horas | Gradiente enorme | `clip_grad_norm_` antes de `step` |
| Mismas muestras antes y después de cargar | El name map perdió todos los tensors | Lee el `LoadReport` |
| `shape_mismatch` en el report | Las dims difieren del config | El loader no asigna nada. Arregla el config |
| LR desfasado una posición tarde en el run | Schedule de tres partes pegado | Una función sobre `step`, testea los bordes |

## Gates de eval del pipeline
type: defaults
from: phases/10-llms-from-scratch/13-building-complete-llm-pipeline/code/main.py

| Ajuste | Valor por defecto | Nota |
|---|---|---|
| `mmlu` | 65.0 | Debe ser al menos este |
| `humaneval` | 40.0 | Debe ser al menos este |
| `truthfulqa` | 50.0 | Debe ser al menos este |
| `safety_refusal_rate` | 0.05 | Debe ser a lo más este |
| `kl_from_reference` | 25.0 | Debe ser a lo más este |
| `cost_total_usd` | 50000.0 | Debe ser a lo más este |
| `budget_usd` | 50000.0 | El run se detiene sobre el presupuesto |
| `seed` | 42 | Campo del manifest |

## Preguntas y respuestas
type: qa
from: phases/19-capstone-projects/37-loading-pretrained-weights/docs/en.md, phases/19-capstone-projects/36-training-loop-eval/docs/en.md, phases/19-capstone-projects/44-cosine-lr-warmup/docs/en.md

- **¿Por qué transponer al cargar?** `c_attn`, `c_proj` y `c_fc` usan layout conv1d. `nn.Linear` quiere la transpuesta.
- **¿Por qué imprimir una muestra durante el entrenamiento?** El loss es un escalar. Una muestra revela un modelo atascado en un token.
- **¿Por qué rebanar los eval batches una vez?** Batches idénticos hacen el eval loss comparable entre corridas.
- **¿De dónde lee el schedule el step?** Del `global_step` en el checkpoint, no de un contador local.