---
id: gpt-from-scratch-training
title: Train and Load a GPT from Scratch
code: TL
subtitle: Entrena un GPT de 124M con AdamW, calentamiento y descenso cosenoidal. Carga los pesos de GPT-2 y verifica el modelo.
hue: 28
sources: phases/19-capstone-projects/35-gpt-model-assembly, phases/19-capstone-projects/36-training-loop-eval, phases/19-capstone-projects/37-loading-pretrained-weights, phases/19-capstone-projects/44-cosine-lr-warmup, phases/10-llms-from-scratch/13-building-complete-llm-pipeline
source_hash: 06e61dd1d80fe8c1
---

## Ejecuta las lecciones
type: command-table
from: phases/19-capstone-projects/35-gpt-model-assembly/docs/en.md, phases/19-capstone-projects/36-training-loop-eval/docs/en.md, phases/19-capstone-projects/37-loading-pretrained-weights/docs/en.md, phases/19-capstone-projects/44-cosine-lr-warmup/docs/en.md, phases/10-llms-from-scratch/13-building-complete-llm-pipeline/docs/en.md

| Comando | Qué hace |
|---|---|
| `python3 code/main.py` (35) | Cuenta 124M de parámetros y genera texto con un modelo pequeño |
| `python3 code/main.py` (36) | Entrena un modelo diminuto, escribe `outputs/losses.jsonl` |
| `python3 code/main.py` (37) | Escribe `outputs/gpt2-stub.safetensors`, lo carga |
| `python3 code/main.py` (44) | Grafica en texto la tasa y la norma del gradiente de 20 pasos |
| `python code/main.py plan` | Valida el manifiesto, estima el costo e imprime el DAG |
| `python code/main.py run` | Ejecuta etapas, escribe `manifest.out.yaml` |
| `python code/main.py gate` | Aplica umbrales de evaluación. Imprime `SHIP` o `HOLD` |
| `build_param_groups(model, weight_decay)` | Agrupa los pesos según su decaimiento |

## Valores por defecto de GPTConfig (124M)
type: defaults
from: phases/19-capstone-projects/35-gpt-model-assembly/code/main.py, phases/19-capstone-projects/35-gpt-model-assembly/docs/en.md

| Ajuste | Valor por defecto | Nota |
|---|---|---|
| `vocab_size` | 50257 | Filas de la tabla de tokens |
| `context_length` | 1024 | Filas de la tabla de posiciones |
| `d_model` | 768 | Anchura del embedding |
| `num_heads` | 12 | `d_model` debe ser múltiplo de este valor |
| `num_layers` | 12 | Doce módulos `TransformerBlock` |
| `mlp_expansion` | 4 | La capa oculta del MLP mide 4 veces `d_model` |
| `dropout` | 0.1 | El ejemplo pequeño usa 0.0 |
| `weight_tying` | True | `lm_head` comparte `tok_embed` |

## Paso hacia delante de GPTModel
type: architecture
from: phases/19-capstone-projects/35-gpt-model-assembly/code/main.py, phases/19-capstone-projects/35-gpt-model-assembly/docs/en.md

```arch
node | ids | 1,1 | ID de tokens | dimensiones B, T | client
node | tok | 2,1 | tok_embed | 50257, 768 | store
node | pos | 2,2 | pos_embed | 1024, 768 aprendido | store
node | add | 3,1 | Suma | embed_dropout | process
node | blk | 4,1 | 12 bloques | TransformerBlock pre-LN | model
node | ln | 4,2 | final_ln | LayerNorm | process
node | head | 3,2 | lm_head | logits B, T, 50257 | model
edge | ids | tok | ids
edge | ids | pos | 0 a T-1
edge | tok | add |
edge | pos | add |
edge | add | blk |
edge | blk | ln |
edge | ln | head |
edge | head | tok | pesos atados
```

## Construye, cuenta y muestrea
type: annotated-code
lang: python
from: phases/19-capstone-projects/35-gpt-model-assembly/code/main.py

```python
ref_model = GPTModel(GPTConfig())  # referencia de 124M
count_parameters(ref_model)  # cuenta una vez los pesos compartidos
GPTModel(GPTConfig(weight_tying=False))  # añade vocab_size * d_model
self.lm_head.weight = self.tok_embed.weight  # comparte, no copies
generate(tiny_model, prompt, max_new_tokens=12,
         temperature=0.8, top_k=20, seed=42)  # temperatura positiva
top_k_filter(logits, top_k)  # los demás a -inf
window = tokens[:, -model.cfg.context_length:]  # ventana deslizante
```

## Un paso de entrenamiento
type: flow
from: phases/19-capstone-projects/36-training-loop-eval/code/main.py, phases/19-capstone-projects/36-training-loop-eval/docs/en.md

1. **make_batches**: la secuencia objetivo es la entrada desplazada una posición.
2. **Tasa de aprendizaje**: `cosine_with_warmup` fija `group["lr"]` en cada grupo.
3. **calc_loss_batch**: calcula la salida, aplánala a `(batch * seq, vocab)` y aplica entropía cruzada.
4. **Retropropagación**: ejecuta `loss.backward()` y luego `clip_grad_norm_` con `max_norm=1.0`.
5. **AdamW**: `optimizer.step()` con `betas=(0.9, 0.95)`.
6. **Registro**: añade `{"step", "train_loss", "lr"}` a `losses.jsonl`.
7. **Sondeo**: cada `eval_every` pasos ejecuta `evaluate_model` y `generate_and_print_sample`.

## Núcleo del bucle de entrenamiento
type: annotated-code
lang: python
from: phases/19-capstone-projects/36-training-loop-eval/code/main.py

```python
optimizer = torch.optim.AdamW(
    build_param_groups(model, cfg.weight_decay),  # grupos con y sin decaimiento
    lr=cfg.max_lr, betas=(0.9, 0.95))
for step in range(cfg.num_steps):
    lr = cosine_with_warmup(step, cfg.warmup_steps, cfg.num_steps, cfg.max_lr, cfg.min_lr)
    for group in optimizer.param_groups:
        group["lr"] = lr
    inputs, targets = next(train_loader)
    optimizer.zero_grad(set_to_none=True)
    loss = calc_loss_batch(model, inputs, targets)  # entropía cruzada tras aplanar
    loss.backward()
    torch.nn.utils.clip_grad_norm_(model.parameters(), max_norm=cfg.grad_clip)
    optimizer.step()
```

## Tasa de aprendizaje y tamaño del modelo
type: concepts
from: phases/19-capstone-projects/44-cosine-lr-warmup/docs/en.md, phases/19-capstone-projects/35-gpt-model-assembly/docs/en.md, phases/10-llms-from-scratch/13-building-complete-llm-pipeline/docs/en.md

- **Calentamiento**: `lr_max * step / warmup_steps` hasta `warmup_steps`.
- **Coseno**: `lr_min + 0.5 * (lr_max - lr_min) * (1 + cos(pi * progress))`.
- **Mínimo**: pasado `total_steps` la tasa se queda en `lr_min`.
- **Calentamiento**: suele durar del 1 al 3 por ciento de los pasos.
- **Tasa mínima**: con `lr_min` al 10 por ciento de `lr_max`, el modelo sigue aprendiendo.
- **Pesos compartidos**: se ahorran 50257 × 768 ≈ 38 millones de parámetros.
- **Inicialización residual**: escala las proyecciones de salida por `1 / sqrt(2 * num_layers)`.
- **FLOP de preentrenamiento**: 6 × parámetros × tokens.

## Nombres de GPT-2 a nombres locales
type: comparison
span: 2
from: phases/19-capstone-projects/37-loading-pretrained-weights/docs/en.md, phases/19-capstone-projects/37-loading-pretrained-weights/code/main.py

| Factor | Archivo GPT-2 | Modelo local |
|---|---|---|
| Embedding de tokens | `wte.weight` | `tok_embed.weight` |
| Embedding de posiciones | `wpe.weight` | `pos_embed.weight` |
| Escala de LayerNorm 1 | `h.N.ln_1.weight` | `blocks.N.ln1.scale` |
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
make_stub_safetensors(STUB_PATH, cfg, seed=42)  # datos de prueba locales
model = GPTModel(cfg)
report = load_safetensors(model, STUB_PATH, verbose=False)
report.summary()  # loaded= missing= unexpected= shape_mismatch=
report.ok()  # sin missing ni shape_mismatch
model.lm_head.weight.data_ptr() == model.tok_embed.weight.data_ptr()  # pesos compartidos
```

## Solución de problemas
type: troubleshooting
from: phases/19-capstone-projects/36-training-loop-eval/docs/en.md, phases/19-capstone-projects/37-loading-pretrained-weights/docs/en.md, phases/19-capstone-projects/44-cosine-lr-warmup/docs/en.md

| Síntoma | Causa | Arreglo |
|---|---|---|
| Pérdida casi nula, sin aprendizaje | Objetivo sin desplazar | Usa posiciones 1..T |
| La escala de LayerNorm tiende a cero | Decaimiento de la escala | Excluye la escala y el sesgo del decaimiento |
| Un lote borra horas de avance | Gradiente enorme | `clip_grad_norm_` antes de `step` |
| Mismas muestras antes y después de cargar | No coincide ningún nombre de tensor | Lee el `LoadReport` |
| `shape_mismatch` en el informe | Dimensiones inesperadas | Corrige la configuración antes de cargar |
| Tasa desfasada al final | Plan de tres tramos mal unido | Usa una función de `step` y prueba los límites |

## Controles de evaluación del pipeline
type: defaults
from: phases/10-llms-from-scratch/13-building-complete-llm-pipeline/code/main.py

| Ajuste | Valor por defecto | Nota |
|---|---|---|
| `mmlu` | 65.0 | Mínimo |
| `humaneval` | 40.0 | Mínimo |
| `truthfulqa` | 50.0 | Mínimo |
| `safety_refusal_rate` | 0.05 | Máximo |
| `kl_from_reference` | 25.0 | Máximo |
| `cost_total_usd` | 50000.0 | Máximo |
| `budget_usd` | 50000.0 | La ejecución se detiene si se supera |
| `seed` | 42 | Campo del manifiesto |

## Preguntas y respuestas
type: qa
from: phases/19-capstone-projects/37-loading-pretrained-weights/docs/en.md, phases/19-capstone-projects/36-training-loop-eval/docs/en.md, phases/19-capstone-projects/44-cosine-lr-warmup/docs/en.md

- **¿Por qué transponer al cargar?** `c_attn`, `c_proj` y `c_fc` usan el formato de conv1d. `nn.Linear` requiere la transpuesta.
- **¿Por qué imprimir una muestra durante el entrenamiento?** La pérdida es un escalar. Una muestra revela un modelo atascado en un token.
- **¿Por qué fijar los lotes de evaluación una sola vez?** Usar los mismos lotes permite comparar pérdidas entre ejecuciones.
- **¿Cómo se recupera el paso actual?** Se lee `global_step` del punto de control, no de un contador local.