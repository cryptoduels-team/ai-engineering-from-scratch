---
id: research-agent-pipeline
title: Research Agent Pipeline from Scratch
code: RP
subtitle: Generate hypotheses, retrieve papers, run sandboxed experiments, judge results, and publish a cited report.
hue: 165
sources: phases/19-capstone-projects/05-autonomous-research-agent, phases/19-capstone-projects/50-hypothesis-generator, phases/19-capstone-projects/51-literature-retrieval, phases/19-capstone-projects/52-experiment-runner, phases/19-capstone-projects/53-result-evaluator, projects/research-report-agent
source_hash: e3bed71e0634229b
---

## El loop de investigación
type: architecture
from: phases/19-capstone-projects/50-hypothesis-generator/docs/en.md, phases/19-capstone-projects/51-literature-retrieval/docs/en.md, phases/19-capstone-projects/52-experiment-runner/docs/en.md, phases/19-capstone-projects/53-result-evaluator/docs/en.md, phases/19-capstone-projects/05-autonomous-research-agent/docs/en.md

```arch
node | gen | 1,1 | HypothesisGenerator | lesson 50, ranked queue | model
node | ret | 2,1 | RetrievalClient | lesson 51, BM25 + citation graph | store
node | run | 3,1 | ExperimentRunner | lesson 52, subprocess limits | process
node | eval | 4,1 | Evaluator | lesson 53, paired t test | process
node | seed | 1,2 | Seed prompt | temperature ramp | client
node | tree | 2,2 | Tree search | novelty, quality, budget | process
node | write | 3,2 | LaTeX writer | vision critique | model
node | rev | 4,2 | Reviewer ensemble | 5 judges | model
edge | seed | gen |
edge | gen | ret | queue head
edge | ret | run | not settled
edge | run | eval | ExperimentResult
edge | eval | gen | verdict
edge | tree | write | best branch
edge | write | rev | draft
```

## Ejecutarlo
type: command-table
span: 2
from: phases/19-capstone-projects/50-hypothesis-generator/code/main.py, phases/19-capstone-projects/51-literature-retrieval/code/main.py, phases/19-capstone-projects/52-experiment-runner/code/main.py, phases/19-capstone-projects/53-result-evaluator/code/main.py, phases/19-capstone-projects/05-autonomous-research-agent/code/main.py, phases/19-capstone-projects/05-autonomous-research-agent/docs/en.md, projects/research-report-agent/README.md, projects/research-report-agent/solution/run_report.py

| Comando | Qué hace |
|---|---|
| `python3 code/main.py` | Demo de las lecciones 50 a 53. Imprime JSON |
| `python main.py` | Búsqueda en árbol de la lección 05, presupuesto $30 |
| `docker run --network=none --memory=8g --cpus=2 --pids-limit=256 --read-only` | Sandbox para un experimento |
| `run_report.py "<question>" --out out/ --code <dir>` | Reporte, trazas y JSON de evidencia |
| `run_report.py --eval heldout/questions.json` | Puntúa las fixtures públicas |
| `run_report.py "<question>" --model replay --cassette <file>` | Plan a partir de respuestas grabadas |
| `run_report.py "<question>" --corpus <dir> --compare <old>/report.json` | Escribe `changes.json` |
| `project_test.py research-report-agent --stage <n> --path <dir>` | Califica una etapa y todas las anteriores |

## Llamadas del loop en código
type: task-table
span: 2
from: phases/19-capstone-projects/50-hypothesis-generator/code/main.py, phases/19-capstone-projects/51-literature-retrieval/code/main.py, phases/19-capstone-projects/52-experiment-runner/code/main.py, phases/19-capstone-projects/53-result-evaluator/code/main.py

| Tarea | Código |
|---|---|
| Configurar la rampa | `GeneratorConfig(n_passes=4, t_min=0.2, t_max=1.1)` |
| Redactar y rankear | `queue, logs = generator.run(seed_prompt)` |
| Construir un retriever | `build_client(RetrievalConfig(top_k_lexical=5, max_hops=2))` |
| Buscar papers | `result = client.search(query)` |
| Ejecutar un spec | `ExperimentRunner().run(spec)` |
| Barrer una perilla | `AblationRunner(runner).sweep(base, "k", [4, 8, 16, 32])` |
| Elegir la métrica | `MetricSpec(name="perplexity", direction=LOWER, scale=LOG)` |
| Juzgar los runs | `evaluator.evaluate(1, metric_spec, candidates, baselines)` |

## Spec de un experimento en sandbox
type: annotated-code
lang: python
from: phases/19-capstone-projects/52-experiment-runner/code/main.py, phases/19-capstone-projects/52-experiment-runner/docs/en.md

```python
base = ExperimentSpec(
    spec_id="demo_base", hypothesis_id=1,
    script_path=script,                       # prints one json line
    config={"k": 16, "steps": 4, "sleep_s": 0.0},
    seed=7,                                   # sent as config["__seed"]
    wall_timeout_s=15.0,                      # hard, killed on exceed
    memory_cap_mb=256,                        # soft, polled RSS
    metric_keys=["perplexity", "final_loss"],
)
runner = ExperimentRunner()
base_result = runner.run(base)                # terminal: ok, timeout, oom, crash
base_result.to_dict()                         # metrics, peak_rss_mb, stderr_tail
ablate(base, "k", [4, 8])                     # spec_id demo_base_k_4
```

## Run del agente de reporte
type: flow
from: projects/research-report-agent/solution/report_agent/pipeline.py, projects/research-report-agent/solution/report_agent/critic.py, projects/research-report-agent/solution/report_agent/writer.py, projects/research-report-agent/solution/report_agent/planner.py, projects/research-report-agent/README.md

1. **index**: `BM25Index(documents)` rankea el corpus markdown en Rust.
2. **plan**: `plan_research` parte la pregunta en hasta 4 facetas.
3. **gather**: `gather_snippets` conserva 3 snippets por faceta con offsets.
4. **write**: `write_report` compone frases con marcadores `[S1]`.
5. **verify**: `review` puntúa cada frase. `apply_verdicts` descarta el resto.
6. **state**: `decide_state` da completed, needs_review o failed.
7. **publish**: `write_outputs` escribe report.html, report.json y trace.json.

## Scores y fórmulas
type: concepts
from: phases/19-capstone-projects/50-hypothesis-generator/docs/en.md, phases/19-capstone-projects/51-literature-retrieval/docs/en.md, phases/19-capstone-projects/53-result-evaluator/docs/en.md, phases/19-capstone-projects/05-autonomous-research-agent/code/main.py, projects/research-report-agent/solution/report_agent/evaluate.py

- **Distancia coseno**: `1 - dot(a, b)` sobre vectores unitarios.
- **rank_score**: 0.4 novedad + 0.3 especificidad + 0.3 testabilidad.
- **final_score**: 0.5 BM25 normalizado + 0.3 grafo + 0.2 recencia.
- **graph_score**: 1 para un hit léxico, 0.6 a un hop, 0.3 a dos hops.
- **Score de nodo**: novedad 0.4 + calidad 0.5 + peso de presupuesto 0.1.
- **Mejora**: (baseline - candidate) / abs(baseline) cuando menos es mejor.
- **t pareada**: `t_stat = mean / sqrt(variance / n)`, df es n - 1.
- **Score de reporte**: 100 x (0.4 precisión + 0.3 recall + 0.3 hechos).

## Valores por defecto del loop
type: defaults
from: phases/19-capstone-projects/50-hypothesis-generator/code/main.py, phases/19-capstone-projects/51-literature-retrieval/code/main.py, phases/19-capstone-projects/52-experiment-runner/code/main.py, phases/19-capstone-projects/53-result-evaluator/code/main.py

| Ajuste | Valor por defecto | Nota |
|---|---|---|
| `n_passes` | 6 | `t_min` 0.2 a `t_max` 1.2 |
| `novelty_threshold` | 0.25 | Menor distancia es un duplicado |
| BM25 `k1`, `b` | 1.5 | `b` es 0.75 |
| `top_k_lexical` | 10 | Seeds para el recorrido del grafo |
| `max_hops` | 2 | Valores por encima de 2 se recortan |
| `wall_timeout_s` | 30.0 | `memory_cap_mb` es 512 |
| `improvement_threshold` | 0.02 | Un cambio menor es ruido |
| `significance_threshold` | 0.05 | Un p-value mayor es ruido |

## Valores por defecto del agente de reporte
type: defaults
from: projects/research-report-agent/solution/report_agent/critic.py, projects/research-report-agent/solution/report_agent/evaluate.py, projects/research-report-agent/solution/report_agent/writer.py, projects/research-report-agent/solution/report_agent/planner.py, projects/research-report-agent/solution/run_report.py, projects/research-report-agent/README.md

| Ajuste | Valor por defecto | Nota |
|---|---|---|
| `--model` | rules | También replay o live |
| Presupuesto `max_steps` | 50 | `BudgetExceeded` da failed |
| Presupuesto `max_tokens` | 20000 | `estimate_tokens` es len / 4 |
| Umbral de `review` | 0.6 | Solapamiento necesario para conservar una frase |
| Umbral de `citation_precision` | 0.8 | Más estricto que el critic |
| `max_facets` | 4 | Overview, how, risks, when |
| `max_sentences` | 3 | Por sección |
| Score de referencia | 87.5 | Seis preguntas públicas, sobre 100 |

## Fallos y arreglos
type: troubleshooting
from: phases/19-capstone-projects/50-hypothesis-generator/code/main.py, phases/19-capstone-projects/50-hypothesis-generator/docs/en.md, phases/19-capstone-projects/52-experiment-runner/docs/en.md, phases/19-capstone-projects/53-result-evaluator/docs/en.md, phases/19-capstone-projects/53-result-evaluator/code/main.py, phases/19-capstone-projects/05-autonomous-research-agent/code/main.py, projects/research-report-agent/solution/report_agent/critic.py, projects/research-report-agent/solution/report_agent/planner.py, projects/research-report-agent/README.md

| Síntoma | Causa | Arreglo |
|---|---|---|
| El log muestra `parse:no hypothesis block found` | La respuesta no tiene bloque etiquetado | Mantén la temperatura en 1.2 o menos |
| Cada pasada registra `duplicate` | Los borradores comparten la mayoría de sustantivos | Amplía el prompt semilla y ejecuta de nuevo |
| `terminal` es `crash` con métricas | Exit code distinto de cero | Arregla el script. Los runs parciales cuentan como failed |
| `PairingError` | Las seeds difieren entre las listas | Reejecuta ambos brazos con las mismas seeds |
| Veredicto `noise` con una ganancia grande | Menos de 2 pares, sin p-value | Ejecuta más seeds |
| Un nodo falla `loss_diverged` | Pérdida por encima de 4.0 | Descarta esa rama. Expande las otras |
| Frase descartada: nombres o números que no están en la fuente | Nombre intercambiado o número cambiado | Sigue escribiendo de forma extractiva |
| El `source` del plan es `rules-fallback` | JSON de modelo malo o miss de cassette | Lee la nota del plan. Vuelve a grabar el cassette |

## Preguntas
type: qa
from: phases/19-capstone-projects/50-hypothesis-generator/docs/en.md, phases/19-capstone-projects/51-literature-retrieval/docs/en.md, phases/19-capstone-projects/52-experiment-runner/docs/en.md, phases/19-capstone-projects/53-result-evaluator/docs/en.md, projects/research-report-agent/stages/05-verify-every-claim/docs/en.md

- **¿Por qué subir la temperatura en rampa?** Los borradores posteriores divagan. Por debajo de 0.2 el modelo repite la semilla.
- **¿Por qué recorrer el grafo de citas?** Encuentra papers que usan otras palabras que la query.
- **¿Por qué solo dos hops?** Tres hops explota el resultado y se sale del tema.
- **¿Por qué un subprocess?** El código no confiable no debe tumbar al orquestador.
- **¿Por qué una perilla a la vez?** Los barridos factoriales completos crecen exponencialmente.
- **¿Por qué un test pareado?** Cada seed da una diferencia. El piso de ruido es su error estándar.
- **¿Es needs_review un fallo?** No. Le dice a un humano exactamente dónde mirar.