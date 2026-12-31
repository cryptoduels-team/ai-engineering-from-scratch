---
id: llm-pipeline-capstone
title: End-to-End LLM and Fine-Tuning Pipeline
code: EE
subtitle: Ejecuta y valida un grafo de etapas con hashes. Sustituye la cabeza y aplica máscaras en SFT y pérdidas DPO.
hue: 215
sources: phases/10-llms-from-scratch/13-building-complete-llm-pipeline, phases/19-capstone-projects/07-end-to-end-fine-tuning-pipeline, phases/19-capstone-projects/38-classifier-finetuning, phases/19-capstone-projects/39-instruction-tuning-sft, phases/19-capstone-projects/40-dpo-from-scratch
source_hash: 2d1fd91ad69bc1db
---

## Comandos
type: command-table
from: phases/10-llms-from-scratch/13-building-complete-llm-pipeline/docs/en.md, phases/10-llms-from-scratch/13-building-complete-llm-pipeline/code/main.py, phases/19-capstone-projects/07-end-to-end-fine-tuning-pipeline/docs/en.md, phases/19-capstone-projects/07-end-to-end-fine-tuning-pipeline/code/main.py, phases/19-capstone-projects/38-classifier-finetuning/code/main.py, phases/19-capstone-projects/39-instruction-tuning-sft/code/main.py, phases/19-capstone-projects/40-dpo-from-scratch/code/main.py

| Comando | Qué hace |
|---|---|
| `python code/main.py plan` | Valida el manifest, imprime DAG y umbrales |
| `python code/main.py run` | Corre etapas, imprime el JSON del manifest |
| `python code/main.py gate` | Aplica umbrales de evaluación. Imprime `SHIP` o `HOLD` |
| `python code/main.py` | Ejemplo con plan, ejecución y dos umbrales: uno se supera y otro no |
| `./pipeline.sh config/llama3.3-8b-domainX.yaml` | Capstone 07: de datos a model card |
| `run_demo()` | Capstones 38 a 40. Sale con cero |

## DAG de doce etapas
type: architecture
span: 2
from: phases/10-llms-from-scratch/13-building-complete-llm-pipeline/docs/en.md, phases/10-llms-from-scratch/13-building-complete-llm-pipeline/code/main.py

```arch
node | tok | 1,1 | 01-02 Tokenizador | vocab, merges | store
node | data | 2,1 | 03 Dataset | fragmentado | store
node | base | 3,1 | 04-05 Checkpoint | pre-entrenamiento, escala | gpu
node | sft | 4,1 | 06 Modelo SFT | checkpoint + receta | gpu
node | ppo | 4,2 | 07 Recompensa + PPO | política | gpu
node | dpo | 3,2 | 08 DPO | política | gpu
node | cai | 2,2 | 09 CAI / GRPO | política refinada | gpu
node | eval | 1,2 | 10 Informe de evaluación | puntuaciones, diffs | process
node | quant | 2,3 | 11 Cuantizado | pesos + delta | store
node | srv | 3,3 | 12 Especificación del servidor | endpoint | process
node | gate | 1,3 | Umbral de publicación | SHIP o HOLD | client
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

1. **Orquestador**: resuelve el DAG del manifest.
2. **Orquestador**: salta una etapa si su salida ya existe con el hash correcto.
3. **Etapa**: corre. El orquestador mide tiempo de reloj y costo.
4. **Orquestador**: verifica el hash de la salida contra el hash de entrada de la etapa siguiente.
5. **CostTracker**: se detiene con `halted_over_budget` si el costo total supera el presupuesto.
6. **En fallo**: escribe un manifest parcial y sale con código distinto de cero.

## Manifiesto y controles
type: annotated-code
lang: yaml
from: phases/10-llms-from-scratch/13-building-complete-llm-pipeline/docs/en.md

```yaml
pipeline_version: 1.2.3
seed: 42
git_commit: a1b2c3d4
stages:
  01_tokenizer:
    input_hash: sha256:...  # hash de salida de la etapa anterior
    output_hash: sha256:...  # hash de entrada de la etapa siguiente
gates:
  mmlu:      >= baseline + 0.5   # sin regresión
  humaneval: >= baseline + 1.0
  safety_refusal_rate: <= 0.05
  kl_from_reference: <= 25.0  # control del límite de KL
  cost_total_usd: <= 50000
```

## Valores por defecto de umbrales en main.py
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
| `budget_usd` | 50000.0 | La ejecución se detiene si se supera |
| `seed` | 42 | En `Manifest` |

## Los tres capstones, lado a lado
type: comparison
span: 2
from: phases/19-capstone-projects/38-classifier-finetuning, phases/19-capstone-projects/39-instruction-tuning-sft, phases/19-capstone-projects/40-dpo-from-scratch

| Factor | 38 Intercambio de cabeza del clasificador | 39 SFT de instrucciones | 40 DPO |
|---|---|---|---|
| Construye | Body + mean pool + cabeza de 2 clases | `TinyGPT` entrenado en tokens de respuesta | Política contra referencia congelada |
| Datos | 800 SMS, 640 train, 160 test | 200 pares, 160 train, 40 test | 12 tríos (prompt, chosen, rejected) |
| Modelo | hidden 64, 4 cabezas, 2 bloques, max 32 | hidden 96, 2 bloques | hidden 64, 2 bloques |
| Entrenamiento | 20 epochs solo cabeza, 20 completo | 20 epochs, lr 5e-4 | 30 epochs, beta 0.2, lr 1e-3 |
| Métrica | Precisión, recall, F1, confusión | Exact-match por categoría | Margen de chosen menos rejected |
| Comprobación | Solo cabeza y completo reportan ambos | El exact-match sube con las épocas | La pérdida baja, el margen crece |

## Llamadas clave en los capstones
type: task-table
span: 2
from: phases/19-capstone-projects/38-classifier-finetuning/code/main.py, phases/19-capstone-projects/39-instruction-tuning-sft/code/main.py, phases/19-capstone-projects/40-dpo-from-scratch/code/main.py

| Tarea | Código |
|---|---|
| Congela el body para entrenar solo la cabeza | `freeze_body(model)` |
| Pool de hidden states con la máscara | `mean_pool(h, mask)` |
| Arma un lote y marca etiquetas con -100 | `sft_collate(batch)` |
| Pérdida causal sobre tokens de respuesta | `shifted_loss(logits, labels)` |
| Puntúa una completación bajo un modelo | `sequence_log_prob(...)` |
| Pérdida DPO y margen de recompensa implícito | `dpo_loss(lp_w_pol, lp_l_pol, lp_w_ref, lp_l_ref, beta=cfg.beta)` |
| Arranca la política desde la referencia | `policy.load_state_dict(reference.state_dict())` |

## Pérdida DPO
type: annotated-code
lang: python
from: phases/19-capstone-projects/40-dpo-from-scratch/code/main.py

```python
diff_w = logp_w_pol - logp_w_ref  # logaritmo del cociente de la elegida
diff_l = logp_l_pol - logp_l_ref  # logaritmo del cociente de la rechazada
margin = diff_w - diff_l  # diferencia de recompensa implícita
z = beta * margin
loss = -F.logsigmoid(z)  # estable numéricamente
for p in reference.parameters():
    p.requires_grad = False  # la referencia no se entrena
reference.eval()
```

## Líneas de registro del capstone 07
type: command-table
from: phases/19-capstone-projects/07-end-to-end-fine-tuning-pipeline/docs/en.md

| Comando | Qué hace |
|---|---|
| `280k accepted (seed=7)` | Filas conservadas de la etapa de datos |
| `val loss 1.42 -> 1.03` | SFT, 3 epochs en 8xH100 |
| `1 epoch, beta=0.08, 4xH100` | Corrida de DPO |
| `GPTQ-INT4 4.6 GB, AWQ-INT4 4.8 GB` | Tamaños de cuantización |
| `EAGLE-3 acceptance 0.74` | Comprobación de decodificación especulativa |
| `p99 126ms @ bs=8` | Latencia de cola en lote 8 |
| `MMLU-Pro +3.2, MT-Bench-v2 +0.41` | Ganancia de evaluación sobre la base |

## Solución de problemas
type: troubleshooting
from: phases/10-llms-from-scratch/13-building-complete-llm-pipeline/docs/en.md, phases/10-llms-from-scratch/13-building-complete-llm-pipeline/code/main.py, phases/19-capstone-projects/39-instruction-tuning-sft/docs/en.md, phases/19-capstone-projects/38-classifier-finetuning/docs/en.md, phases/19-capstone-projects/40-dpo-from-scratch/docs/en.md, phases/19-capstone-projects/07-end-to-end-fine-tuning-pipeline/docs/en.md

| Síntoma | Causa | Arreglo |
|---|---|---|
| `HOLD: missing metric <metric>` | El informe de evaluación no tiene valor | Agrega la métrica a la etapa de evaluación |
| `input hash missing for stage` | El artefacto anterior no está en el almacén | Re-corre la etapa anterior |
| `halted_over_budget` | Costo total sobre `budget_usd` | Arregla la estimación de costo en el plan |
| El modelo DPO pasó por la ruta SFT | Artefactos sin tipo | Artefactos tipados y firmas de etapa |
| El modelo predice la instrucción | Falta una máscara de pérdida | Usa `-100` en instrucciones, relleno y límites |
| El ajuste fino completo sobreajusta con 800 ejemplos | Pocos datos alteran el modelo base | Entrena solo la cabeza |
| La exactitud de MMLU-Pro salta | Contaminación en los datos de entrenamiento | Comprobación MinHash, rechaza cualquier solapamiento |
| DPO prefiere completaciones cortas | Sesgo de longitud | Divide log-prob por la longitud de la completación |

## Rollback y consejos
type: tips
from: phases/10-llms-from-scratch/13-building-complete-llm-pipeline/docs/en.md, phases/19-capstone-projects/40-dpo-from-scratch/docs/en.md

- Corre `plan` primero siempre: es gratis; `run` es caro.
- Barato de re-correr: tokenizador, evaluación, cuantización, servidor de inferencia.
- Medio: SFT, DPO, CAI. Conserva el modelo base.
- El preentrenamiento es costoso. Usa el último punto de control válido.
- Un fallo en la etapa 06 invalida 06 a 12; en la 11, solo 11 y 12.
- Dirige artefactos por hash; un nombre como `latest.pt` es una trampa.
- FLOPs de pre-entrenamiento: 6 x params x tokens.

## Preguntas y respuestas
type: qa
from: phases/10-llms-from-scratch/13-building-complete-llm-pipeline/docs/en.md, phases/19-capstone-projects/40-dpo-from-scratch/docs/en.md, phases/19-capstone-projects/39-instruction-tuning-sft/docs/en.md

- **¿Qué dos umbrales atrapan más desastres?** Uno de regresión y otro de presupuesto KL.
- **¿Reproducible o determinista?** Reproducible; los floats difieren en 1e-5.
- **¿Por qué log Z(x) desaparece de DPO?** Es igual para chosen y rejected.
- **¿Por qué greedy para exact-match?** La temperatura vuelve estocástica la métrica.
