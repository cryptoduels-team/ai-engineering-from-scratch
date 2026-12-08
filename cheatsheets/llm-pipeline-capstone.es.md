---
id: llm-pipeline-capstone
title: End-to-End LLM and Fine-Tuning Pipeline
code: EE
subtitle: Plan, run and gate a hashed stage DAG. Head swap, SFT loss mask and DPO loss from the capstones, with defaults.
hue: 215
sources: phases/10-llms-from-scratch/13-building-complete-llm-pipeline, phases/19-capstone-projects/07-end-to-end-fine-tuning-pipeline, phases/19-capstone-projects/38-classifier-finetuning, phases/19-capstone-projects/39-instruction-tuning-sft, phases/19-capstone-projects/40-dpo-from-scratch
source_hash: 2d1fd91ad69bc1db
---

## Comandos
type: command-table
from: phases/10-llms-from-scratch/13-building-complete-llm-pipeline/docs/en.md, phases/10-llms-from-scratch/13-building-complete-llm-pipeline/code/main.py, phases/19-capstone-projects/07-end-to-end-fine-tuning-pipeline/docs/en.md, phases/19-capstone-projects/07-end-to-end-fine-tuning-pipeline/code/main.py, phases/19-capstone-projects/38-classifier-finetuning/code/main.py, phases/19-capstone-projects/39-instruction-tuning-sft/code/main.py, phases/19-capstone-projects/40-dpo-from-scratch/code/main.py

| Comando | Qué hace |
|---|---|
| `python code/main.py plan` | Valida el manifest, imprime DAG y gates |
| `python code/main.py run` | Corre etapas, imprime el JSON del manifest |
| `python code/main.py gate` | Aplica gates de eval. Imprime `SHIP` o `HOLD` |
| `python code/main.py` | Demo: plan, run, un gate que pasa y uno que falla |
| `./pipeline.sh config/llama3.3-8b-domainX.yaml` | Capstone 07: de datos a model card |
| `run_demo()` | Capstones 38 a 40. Sale en cero con éxito |

## DAG de doce etapas
type: architecture
span: 2
from: phases/10-llms-from-scratch/13-building-complete-llm-pipeline/docs/en.md, phases/10-llms-from-scratch/13-building-complete-llm-pipeline/code/main.py

```arch
node | tok | 1,1 | 01-02 Tokenizer | vocab, merges | store
node | data | 2,1 | 03 Dataset | sharded | store
node | base | 3,1 | 04-05 Checkpoint | pre-train, scale | gpu
node | sft | 4,1 | 06 SFT model | checkpoint + recipe | gpu
node | ppo | 4,2 | 07 Reward + PPO | policy | gpu
node | dpo | 3,2 | 08 DPO | policy | gpu
node | cai | 2,2 | 09 CAI / GRPO | refined policy | gpu
node | eval | 1,2 | 10 Eval report | scores, diffs | process
node | quant | 2,3 | 11 Quantized | weights + delta | store
node | srv | 3,3 | 12 Server spec | endpoint | process
node | gate | 1,3 | Ship gate | SHIP or HOLD | client
edge | tok | data |
edge | data | base |
edge | base | sft |
edge | sft | ppo |
edge | sft | dpo |
edge | ppo | cai |
edge | dpo | cai |
edge | cai | eval |
edge | cai | quant |
edge | quant | srv |
edge | eval | gate |
edge | srv | gate |
```

## Qué hace el orquestador
type: flow
from: phases/10-llms-from-scratch/13-building-complete-llm-pipeline/docs/en.md, phases/10-llms-from-scratch/13-building-complete-llm-pipeline/code/main.py

1. **Orquestador**: resuelve el DAG desde el manifest.
2. **Orquestador**: salta una etapa si su output ya existe con el hash correcto.
3. **Etapa**: corre. El orquestador mide wall clock y costo.
4. **Orquestador**: verifica el hash del output contra el hash de input de la siguiente etapa.
5. **CostTracker**: se detiene con `halted_over_budget` cuando el costo total pasa el presupuesto.
6. **En fallo**: escribe un manifest parcial y sale con código distinto de cero.

## Manifest y gates
type: annotated-code
lang: yaml
from: phases/10-llms-from-scratch/13-building-complete-llm-pipeline/docs/en.md

```yaml
pipeline_version: 1.2.3
seed: 42
git_commit: a1b2c3d4
stages:
  01_tokenizer:
    input_hash: sha256:...  # output hash of the stage before
    output_hash: sha256:...  # input hash of the next stage
gates:
  mmlu:      >= baseline + 0.5   # no regression
  humaneval: >= baseline + 1.0
  safety_refusal_rate: <= 0.05
  kl_from_reference: <= 25.0  # KL budget gate
  cost_total_usd: <= 50000
```

## Defaults de gates en main.py
type: defaults
from: phases/10-llms-from-scratch/13-building-complete-llm-pipeline/code/main.py

| Ajuste | Valor por defecto | Nota |
|---|---|---|
| `mmlu` | 65.0 | op `>=` |
| `humaneval` | 40.0 | op `>=` |
| `truthfulqa` | 50.0 | op `>=` |
| `safety_refusal_rate` | 0.05 | op `<=` |
| `kl_from_reference` | 25.0 | op `<=` |
| `cost_total_usd` | 50000.0 | op `<=` |
| `budget_usd` | 50000.0 | El run se detiene por encima |
| `seed` | 42 | En `Manifest` |

## Los tres capstones, lado a lado
type: comparison
span: 2
from: phases/19-capstone-projects/38-classifier-finetuning, phases/19-capstone-projects/39-instruction-tuning-sft, phases/19-capstone-projects/40-dpo-from-scratch

| Factor | 38 Head swap de clasificador | 39 Instruction SFT | 40 DPO |
|---|---|---|---|
| Construye | Body + mean pool + head de 2 clases | `TinyGPT` entrenado en tokens de respuesta | Policy contra una referencia congelada |
| Datos | 800 SMS, 640 train, 160 test | 200 pares, 160 train, 40 test | 12 tríos (prompt, chosen, rejected) |
| Modelo | hidden 64, 4 heads, 2 bloques, max 32 | hidden 96, 2 bloques | hidden 64, 2 bloques |
| Train | 20 epochs solo head, 20 completo | 20 epochs, lr 5e-4 | 30 epochs, beta 0.2, lr 1e-3 |
| Métrica | Precision, recall, F1, confusión | Exact-match por categoría | Margin de chosen menos rejected |
| Chequeo | Solo head y completo reportan ambos | El exact-match sube con los epochs | El loss baja, el margin crece |

## Llamadas clave en los capstones
type: task-table
span: 2
from: phases/19-capstone-projects/38-classifier-finetuning/code/main.py, phases/19-capstone-projects/39-instruction-tuning-sft/code/main.py, phases/19-capstone-projects/40-dpo-from-scratch/code/main.py

| Tarea | Código |
|---|---|
| Congela el body para entrenamiento solo del head | `freeze_body(model)` |
| Pool de hidden states con el mask | `mean_pool(h, mask)` |
| Batea un batch y marca labels con -100 | `sft_collate(batch)` |
| Loss causal sobre tokens de respuesta | `shifted_loss(logits, labels)` |
| Pontúa una completación bajo un modelo | `sequence_log_prob(...)` |
| Loss DPO y margin de reward implícito | `dpo_loss(lp_w_pol, lp_l_pol, lp_w_ref, lp_l_ref, beta=cfg.beta)` |
| Arranca la policy desde la referencia | `policy.load_state_dict(reference.state_dict())` |

## Loss DPO
type: annotated-code
lang: python
from: phases/19-capstone-projects/40-dpo-from-scratch/code/main.py

```python
diff_w = logp_w_pol - logp_w_ref  # chosen log-ratio
diff_l = logp_l_pol - logp_l_ref  # rejected log-ratio
margin = diff_w - diff_l  # implicit reward difference
z = beta * margin
loss = -F.logsigmoid(z)  # numerically stable
for p in reference.parameters():
    p.requires_grad = False  # reference never trains
reference.eval()
```

## Líneas de log del capstone 07
type: command-table
from: phases/19-capstone-projects/07-end-to-end-fine-tuning-pipeline/docs/en.md

| Comando | Qué hace |
|---|---|
| `280k accepted (seed=7)` | Filas conservadas de la etapa de datos |
| `val loss 1.42 -> 1.03` | SFT, 3 epochs en 8xH100 |
| `1 epoch, beta=0.08, 4xH100` | Corrida de DPO |
| `GPTQ-INT4 4.6 GB, AWQ-INT4 4.8 GB` | Tamaños de cuantización |
| `EAGLE-3 acceptance 0.74` | Check de speculative decoding |
| `p99 126ms @ bs=8` | Latencia de cola en batch 8 |
| `MMLU-Pro +3.2, MT-Bench-v2 +0.41` | Ganancia de eval sobre el base |

## Solución de problemas
type: troubleshooting
from: phases/10-llms-from-scratch/13-building-complete-llm-pipeline/docs/en.md, phases/10-llms-from-scratch/13-building-complete-llm-pipeline/code/main.py, phases/19-capstone-projects/39-instruction-tuning-sft/docs/en.md, phases/19-capstone-projects/38-classifier-finetuning/docs/en.md, phases/19-capstone-projects/40-dpo-from-scratch/docs/en.md, phases/19-capstone-projects/07-end-to-end-fine-tuning-pipeline/docs/en.md

| Síntoma | Causa | Arreglo |
|---|---|---|
| `HOLD: missing metric <metric>` | El report de eval no tiene valor | Agrega la métrica a la etapa de eval |
| `input hash missing for stage` | El artifact upstream no está en el store | Re-corre la etapa upstream |
| `halted_over_budget` | Costo total sobre `budget_usd` | Arregla la estimación de costo en el plan |
| El modelo DPO pasó por la ruta SFT | Artifacts sin tipo | Artifacts tipados y firmas de etapa |
| El modelo aprende a predecir la instrucción | Sin loss mask | `-100` en instrucción, pad, frontera |
| El fine-tuning completo hace overfit con 800 ejemplos | Datos chicos lavan el body | Entrena solo el head |
| La accuracy de MMLU-Pro salta | Contaminación en los datos de entrenamiento | Check MinHash, rechaza cualquier overlap |
| DPO prefiere completaciones cortas | Sesgo de longitud | Divide log-prob por la longitud de la completación |

## Rollback y consejos
type: tips
from: phases/10-llms-from-scratch/13-building-complete-llm-pipeline/docs/en.md, phases/19-capstone-projects/40-dpo-from-scratch/docs/en.md

- Corre `plan` primero siempre. Es gratis. `run` es caro.
- Barato de re-correr: tokenizer, eval, cuantización, servidor de inferencia.
- Medio: SFT, DPO, CAI. Conserva el modelo base.
- Caro: pre-entrenamiento. Usa el último checkpoint bueno.
- Un fallo en la etapa 06 invalida 06 a 12. En la 11, solo 11 y 12.
- Dirige artifacts por hash. Un filename como `latest.pt` es una trampa.
- FLOPs de pre-entrenamiento: 6 x params x tokens.

## Preguntas y respuestas
type: qa
from: phases/10-llms-from-scratch/13-building-complete-llm-pipeline/docs/en.md, phases/19-capstone-projects/40-dpo-from-scratch/docs/en.md, phases/19-capstone-projects/39-instruction-tuning-sft/docs/en.md

- **¿Qué dos gates atrapan la mayoría de desastres?** Un gate de regresión y un gate de presupuesto KL.
- **¿Reproducible o determinista?** Reproducible. Los floats difieren al nivel 1e-5.
- **¿Por qué log Z(x) desaparece de DPO?** Es el mismo para chosen y rejected.
- **¿Por qué greedy para exact-match?** La temperatura hace estocástica la métrica.