---
id: llm-evaluation
title: Evaluating LLMs
code: EL
subtitle: Specify tasks, score them, judge with a rubric, calibrate, rank with intervals and test long context.
hue: 80
sources: phases/10-llms-from-scratch/10-evaluation, phases/11-llm-engineering/10-evaluation, phases/05-nlp-foundations-to-advanced/27-llm-evaluation-frameworks, phases/05-nlp-foundations-to-advanced/28-long-context-evaluation, phases/19-capstone-projects/27-eval-harness-fixture-tasks, phases/19-capstone-projects/41-eval-pipeline, phases/19-capstone-projects/49-lm-eval-harness, phases/19-capstone-projects/70-task-spec-format, phases/19-capstone-projects/71-classical-metrics, phases/19-capstone-projects/72-code-exec-metric, phases/19-capstone-projects/73-perplexity-calibration, phases/19-capstone-projects/74-leaderboard-aggregation, phases/19-capstone-projects/75-end-to-end-eval-runner
source_hash: f41ffc5fe2795abd
---

## Eval runner end-to-end
type: architecture
from: phases/19-capstone-projects/75-end-to-end-eval-runner/docs/en.md, phases/19-capstone-projects/75-end-to-end-eval-runner/code/main.py, phases/19-capstone-projects/72-code-exec-metric/code/main.py

```arch
node | tasks | 1,1 | tasks.jsonl | validate_file
node | adapter | 2,1 | ModelAdapter | generate(prompt, task)
node | post | 3,1 | post_process | one rule per task
node | metric | 4,1 | score | metric_name dispatch
node | calib | 1,2 | CalibrationReport | ece, brier
node | board | 2,2 | aggregate | JSON + markdown
node | runs | 3,2 | EvalRun | one per model, task
node | exec | 4,2 | run_candidate | subprocess, 3 s
edge | tasks | adapter | render
edge | adapter | post | text
edge | post | metric |
edge | post | exec | code_exec
edge | metric | runs | score
edge | exec | runs | score
edge | adapter | calib | confidence
edge | runs | board |
edge | calib | board | report
```

## Pontúa una tarea
type: flow
from: phases/19-capstone-projects/75-end-to-end-eval-runner/docs/en.md, phases/19-capstone-projects/75-end-to-end-eval-runner/code/main.py, phases/19-capstone-projects/70-task-spec-format/docs/en.md

1. **Render**: ejemplos few-shot, luego el prompt, con una línea en blanco entre medio.
2. **Adapter**: `generate(prompt, task)` devuelve texto y confianza. El runner lo cronometra.
3. **post_process**: aplica la regla única de la tarea.
4. **Dispatch**: `score` para métricas de texto, `run_candidate` para `code_exec`.
5. **EvalRun**: un record con el score y el nombre de la métrica.
6. **Buffer de calibración**: append del par (confianza, correcto).
7. **Correcto**: score de 1 para exact_match, accuracy, code_exec. Al menos 0.5 para métricas graduadas.

## Elige y corre una métrica
type: task-table
span: 2
from: phases/19-capstone-projects/70-task-spec-format/code/main.py, phases/19-capstone-projects/71-classical-metrics/code/main.py, phases/11-llm-engineering/10-evaluation/code/eval_framework.py, phases/10-llms-from-scratch/10-evaluation/docs/en.md, phases/05-nlp-foundations-to-advanced/28-long-context-evaluation/docs/en.md

| Tarea | Código |
|---|---|
| Pontúa aritmética | `"exact_match"` con `"strip_whitespace"` |
| Pontúa opción múltiple | `"exact_match"` con `"extract_letter"` |
| Pontúa código generado | `"code_exec"` con `"extract_code_block"` |
| Pontúa un resumen | `"rouge_l"` o `"bleu_4"` |
| Intervalo sobre un pass rate | `wilson_confidence_interval(successes, total, z=1.96)` |
| Rankea por victorias pairwise | `ELOTracker(k=32, initial_rating=1500)` |
| Planta una aguja | `build_haystack(filler_text, needle, depth_ratio, total_tokens)` |
| Corre un benchmark público | `lm_eval --model hf --model_args pretrained=<model> --tasks mmlu` |

## API del harness
type: annotated-code
lang: python
from: phases/19-capstone-projects/70-task-spec-format/code/main.py, phases/19-capstone-projects/70-task-spec-format/docs/en.md, phases/19-capstone-projects/71-classical-metrics/code/main.py, phases/19-capstone-projects/72-code-exec-metric/code/main.py, phases/19-capstone-projects/73-perplexity-calibration/code/main.py, phases/19-capstone-projects/74-leaderboard-aggregation/code/main.py

```python
tasks, errors = validate_file("tasks.jsonl")     # do not run if errors
s = score("f1", prediction, targets)             # best F1 over the targets
s = score_code_exec(prediction, assertions)      # passed / total, 3 s limit
p = pass_at_k(n=10, c=3, k=5)                    # unbiased estimator
report = CalibrationReport.from_predictions(confidences, correct)
report.ece, report.brier, report.populated_bins  # bins=10 by default
ppl = perplexity(neg_log_probs, token_counts)    # exp(total nll / tokens)
rows = aggregate(runs, b=500, alpha=0.05)        # mean, bootstrap CI, win rate
print(render_markdown(rows))                     # table for a PR comment
```

## Reglas de post-proceso
type: command-table
from: phases/19-capstone-projects/70-task-spec-format/docs/en.md, phases/19-capstone-projects/70-task-spec-format/code/main.py

| Comando | Qué hace |
|---|---|
| `none` | Devuelve el string sin cambios |
| `strip_whitespace` | Recorta espacios iniciales y finales |
| `lower` | Pone el string en minúsculas |
| `extract_letter` | Primer carácter en `[A-E]`. Para MCQ |
| `extract_code_block` | Body del primer bloque fenced. Para código |
| `extract_first_line` | Primera línea no vacía. Para clases de resumen |

## Fórmulas clave
type: concepts
from: phases/10-llms-from-scratch/10-evaluation/docs/en.md, phases/19-capstone-projects/71-classical-metrics/docs/en.md, phases/19-capstone-projects/72-code-exec-metric/docs/en.md, phases/19-capstone-projects/73-perplexity-calibration/docs/en.md

- **Perplejidad**: $\mathrm{PPL} = \exp\left(-\frac{1}{N} \sum_i \log P(\text{token}_i \mid \text{context})\right)$
- **F1 por token**: $\frac{2 P R}{P + R}$. P y R son overlap de tokens sobre predicción y target.
- **BLEU-4**: brevity penalty por la media geométrica de $p_1$ a $p_4$.
- **Brevity penalty**: 1 si $c \ge r$, si no $\exp(1 - r / c)$.
- **ROUGE-L**: LCS sobre la longitud de referencia y sobre la del candidato, luego F1.
- **pass@k**: $1 - \binom{n - c}{k} / \binom{n}{k}$ para $c$ passes en $n$ muestras.
- **ECE**: confianza menos accuracy por bin, ponderado por el tamaño del bin, sumado.
- **Brier**: $\mathrm{mean}((p_i - y_i)^2)$. Penaliza la dispersión que ECE se pierde.

## Tamaño de muestra y confianza
type: command-table
from: phases/11-llm-engineering/10-evaluation/docs/en.md

| Casos de test al 90% | Anchura del CI 95% |
|---|---|
| 50 | 19 puntos. No detecta una regresión del 5% |
| 100 | 12 puntos. Apenas |
| 200 | 9 puntos. Sí |
| 500 | 5 puntos. Con confianza |
| 1000 | 3 puntos. Con precisión |

## Valores por defecto en el código
type: defaults
from: phases/19-capstone-projects/72-code-exec-metric/code/main.py, phases/19-capstone-projects/70-task-spec-format/code/main.py, phases/19-capstone-projects/73-perplexity-calibration/code/main.py, phases/19-capstone-projects/73-perplexity-calibration/docs/en.md, phases/19-capstone-projects/74-leaderboard-aggregation/code/main.py, phases/19-capstone-projects/75-end-to-end-eval-runner/code/main.py, phases/10-llms-from-scratch/10-evaluation/docs/en.md

| Ajuste | Valor por defecto | Nota |
|---|---|---|
| `DEFAULT_TIMEOUT_S` | 3.0 | Por tarea. `MAX_TIMEOUT_S` es 30.0 |
| `OUTPUT_CAP_BYTES` | 256 * 1024 | Luego el resultado es "output overflow" |
| `FEW_SHOT_MAX` | 8 | Ejemplos few-shot por tarea |
| `bins` de ECE | 10 | 15 es la convención de comparación |
| `b` del bootstrap | 500 | Los helpers de bajo nivel usan 1000 |
| `alpha` | 0.05 | Intervalo percentil 95% |
| `max_workers` | 8 | Thread pool en `run_eval` |
| `k` de ELO | 32 | Rating inicial 1500 |

## Solución de problemas
type: troubleshooting
from: phases/19-capstone-projects/73-perplexity-calibration/docs/en.md, phases/19-capstone-projects/41-eval-pipeline/docs/en.md, phases/05-nlp-foundations-to-advanced/27-llm-evaluation-frameworks/docs/en.md, phases/05-nlp-foundations-to-advanced/28-long-context-evaluation/docs/en.md, phases/19-capstone-projects/74-leaderboard-aggregation/docs/en.md

| Síntoma | Causa | Arreglo |
|---|---|---|
| Perplejidad bajo 1 | El adapter devuelve log p, no -log p | Negarlo. La función lo rechaza |
| Perplejidad demasiado buena | El padding cuenta en el denominador | Cuenta solo tokens no-pad |
| Scores del judge desaparecen | Un JSON malo da NaN, la media lo descarta | Catchéalo como fallo explícito |
| El judge califica alto a su propio modelo | La auto-evaluación agrega 10-20% | Juzga con una familia de modelo distinta |
| El judge pairwise elige el primero | Sesgo de posición | Randomiza el orden y corre ambos |
| Media 0.85, los usuarios se quejan | La media esconde 5% de fallos catastróficos | Inspecciona el cuantil inferior |
| Pasa NIAH, falla con docs reales | Los tests NIAH solo prueban retrieval | Agrega RULER o un test multi-hop |
| Una tarea domina la media | Score en [0, 100] | Devuelve fracciones en [0, 1] |

## Abreviaturas
type: glossary
from: phases/05-nlp-foundations-to-advanced/27-llm-evaluation-frameworks/docs/en.md, phases/19-capstone-projects/73-perplexity-calibration/docs/en.md, phases/10-llms-from-scratch/10-evaluation/docs/en.md, phases/05-nlp-foundations-to-advanced/28-long-context-evaluation/docs/en.md

- **EM**: Exact Match. 1 o 0 por tarea tras normalización.
- **ECE**: Expected Calibration Error. Gap entre confianza y accuracy.
- **MMLU**: Massive Multitask Language Understanding. 15,908 preguntas, 57 materias.
- **HumanEval**: 164 problemas de completación de funciones Python.
- **SWE-bench**: 2,294 issues de GitHub de 12 repos Python.
- **NIAH**: Needle in a Haystack. Planta un hecho en filler, pregúntalo.
- **MRCR**: Multi-Round Coreference Resolution. 8, 24 o 100 agujas.
- **RAGAS**: Retrieval-Augmented Generation ASsessment. Cuatro métricas RAG.

## Preguntas
type: qa
from: phases/11-llm-engineering/10-evaluation/docs/en.md, phases/19-capstone-projects/27-eval-harness-fixture-tasks/docs/en.md, phases/19-capstone-projects/74-leaderboard-aggregation/docs/en.md, phases/05-nlp-foundations-to-advanced/27-llm-evaluation-frameworks/docs/en.md, phases/05-nlp-foundations-to-advanced/28-long-context-evaluation/docs/en.md

- **¿Cuántos casos de test?** Al menos 200 para una decisión de deploy. 500 o más para sistemas cercanos.
- **¿Por qué reportar también pass@1?** pass@k esconde un modelo que acierta una vez en veinte intentos.
- **¿Cuándo es real una diferencia?** Cuando el intervalo bootstrap de la diferencia pareada excluye cero.
- **¿Cuándo puedo confiar en un judge?** Spearman rho de 0.7 o más contra labels humanos.
- **¿Cuánto es el contexto real?** El efectivo para razonar suele ser 25-50% de la ventana anunciada.

## Consejos
type: tips
from: phases/11-llm-engineering/10-evaluation/docs/en.md, phases/05-nlp-foundations-to-advanced/27-llm-evaluation-frameworks/docs/en.md, phases/19-capstone-projects/49-lm-eval-harness/docs/en.md, phases/05-nlp-foundations-to-advanced/28-long-context-evaluation/docs/en.md

- Ancla cada score de rubric a comportamiento observable. La varianza del judge baja 30-40%.
- Congela el modelo judge y su versión.
- Fija archivos de tareas por hash en el leaderboard.
- Compara diffs de predicciones, no solo scores. Usa `--include-per-example`.
- Mantén los casos de eval aparte de los ejemplos de prompt y entrenamiento.
- Testea profundidades de aguja 0, 0.25, 0.5, 0.75 y 1.0.