---
id: research-agent-pipeline
title: Research Agent Pipeline from Scratch
code: RP
subtitle: Formula hipótesis, busca artículos, ejecuta experimentos aislados y presenta resultados con citas.
hue: 165
sources: phases/19-capstone-projects/05-autonomous-research-agent, phases/19-capstone-projects/50-hypothesis-generator, phases/19-capstone-projects/51-literature-retrieval, phases/19-capstone-projects/52-experiment-runner, phases/19-capstone-projects/53-result-evaluator, projects/research-report-agent
source_hash: e3bed71e0634229b
---

## El bucle de investigación
type: architecture
from: phases/19-capstone-projects/50-hypothesis-generator/docs/en.md, phases/19-capstone-projects/51-literature-retrieval/docs/en.md, phases/19-capstone-projects/52-experiment-runner/docs/en.md, phases/19-capstone-projects/53-result-evaluator/docs/en.md, phases/19-capstone-projects/05-autonomous-research-agent/docs/en.md

```arch
node | gen | 1,1 | HypothesisGenerator | lección 50, cola ordenada | model
node | ret | 2,1 | RetrievalClient | lección 51, BM25 + grafo de citas | store
node | run | 3,1 | ExperimentRunner | lección 52, límites de subproceso | process
node | eval | 4,1 | Evaluador | lección 53, t test pareado | process
node | seed | 1,2 | Prompt semilla | rampa de temperatura | client
node | tree | 2,2 | Búsqueda en árbol | novedad, calidad, presupuesto | process
node | write | 3,2 | Redactor LaTeX | crítica visual | model
node | rev | 4,2 | Conjunto de revisores | 5 jueces | model
edge | seed | gen |
edge | gen | ret | cabeza de la cola
edge | ret | run | no resuelto
edge | run | eval | ExperimentResult
edge | eval | gen | verdict
edge | tree | write | mejor rama
edge | write | rev | draft
```

## Llamadas del bucle en código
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
| Juzgar las corridas | `evaluator.evaluate(1, metric_spec, candidates, baselines)` |

## Spec de un experimento en sandbox
type: annotated-code
lang: python
from: phases/19-capstone-projects/52-experiment-runner/code/main.py, phases/19-capstone-projects/52-experiment-runner/docs/en.md

```python
base = ExperimentSpec(
    spec_id="demo_base", hypothesis_id=1,
    script_path=script,                       # imprime una línea json
    config={"k": 16, "steps": 4, "sleep_s": 0.0},
    seed=7,                                   # se envía como config["__seed"]
    wall_timeout_s=15.0,                      # límite duro, se mata al exceder
    memory_cap_mb=256,                        # límite blando, RSS sondeado
    metric_keys=["perplexity", "final_loss"],
)
runner = ExperimentRunner()
base_result = runner.run(base)                # terminal: ok, timeout, oom, crash
base_result.to_dict()                         # metrics, peak_rss_mb, stderr_tail
ablate(base, "k", [4, 8])                     # spec_id demo_base_k_4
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
| `run_report.py "<question>" --out out/ --code <dir>` | Informe, trazas y JSON de evidencia |
| `run_report.py --eval heldout/questions.json` | Puntúa las fixtures públicas |
| `run_report.py "<question>" --model replay --cassette <file>` | Plan a partir de respuestas grabadas |
| `run_report.py "<question>" --corpus <dir> --compare <old>/report.json` | Escribe `changes.json` |
| `project_test.py research-report-agent --stage <n> --path <dir>` | Califica una etapa y las anteriores |

## Corrida del agente de informe
type: flow
from: projects/research-report-agent/solution/report_agent/pipeline.py, projects/research-report-agent/solution/report_agent/critic.py, projects/research-report-agent/solution/report_agent/writer.py, projects/research-report-agent/solution/report_agent/planner.py, projects/research-report-agent/README.md

1. **index**: `BM25Index(documents)` ordena el corpus markdown en Rust.
2. **plan**: `plan_research` parte la pregunta en hasta 4 facetas.
3. **gather**: `gather_snippets` guarda 3 fragmentos por faceta con offsets.
4. **write**: `write_report` compone frases con marcadores `[S1]`.
5. **verify**: `review` puntúa cada frase; `apply_verdicts` descarta el resto.
6. **state**: `decide_state` da completed, needs_review o failed.
7. **publish**: `write_outputs` escribe report.html, report.json y trace.json.

## Puntajes y fórmulas
type: concepts
from: phases/19-capstone-projects/50-hypothesis-generator/docs/en.md, phases/19-capstone-projects/51-literature-retrieval/docs/en.md, phases/19-capstone-projects/53-result-evaluator/docs/en.md, phases/19-capstone-projects/05-autonomous-research-agent/code/main.py, projects/research-report-agent/solution/report_agent/evaluate.py

- **Distancia coseno**: `1 - dot(a, b)` sobre vectores unitarios.
- **rank_score**: 0.4 novedad + 0.3 especificidad + 0.3 comprobabilidad.
- **final_score**: 0.5 BM25 normalizado + 0.3 grafo + 0.2 recencia.
- **graph_score**: 1 para un hit léxico, 0.6 a un salto, 0.3 a dos saltos.
- **Puntaje de nodo**: novedad 0.4 + calidad 0.5 + peso de presupuesto 0.1.
- **Mejora**: (baseline - candidate) / abs(baseline) cuando menos es mejor.
- **t pareada**: `t_stat = mean / sqrt(variance / n)`, df es n - 1.
- **Puntaje de informe**: 100 x (0.4 precisión + 0.3 recall + 0.3 hechos).

## Valores por defecto del bucle
type: defaults
from: phases/19-capstone-projects/50-hypothesis-generator/code/main.py, phases/19-capstone-projects/51-literature-retrieval/code/main.py, phases/19-capstone-projects/52-experiment-runner/code/main.py, phases/19-capstone-projects/53-result-evaluator/code/main.py

| Ajuste | Valor por defecto | Nota |
|---|---|---|
| `n_passes` | 6 | `t_min` 0.2 a `t_max` 1.2 |
| `novelty_threshold` | 0.25 | Distancia menor es duplicado |
| BM25 `k1`, `b` | 1.5 | `b` es 0.75 |
| `top_k_lexical` | 10 | Semillas para el recorrido del grafo |
| `max_hops` | 2 | Los valores por encima de 2 se recortan |
| `wall_timeout_s` | 30.0 | `memory_cap_mb` = 512 |
| `improvement_threshold` | 0.02 | Cambio menor es ruido |
| `significance_threshold` | 0.05 | Un valor p mayor es ruido |

## Valores por defecto del agente de reporte
type: defaults
from: projects/research-report-agent/solution/report_agent/critic.py, projects/research-report-agent/solution/report_agent/evaluate.py, projects/research-report-agent/solution/report_agent/writer.py, projects/research-report-agent/solution/report_agent/planner.py, projects/research-report-agent/solution/run_report.py, projects/research-report-agent/README.md, projects/research-report-agent/stages/07-score-the-report/docs/en.md

| Ajuste | Valor por defecto | Nota |
|---|---|---|
| `--model` | rules | También replay o live |
| Presupuesto `max_steps` | 50 | `BudgetExceeded` da failed |
| Presupuesto `max_tokens` | 20000 | `estimate_tokens` es len / 4 |
| Umbral de `review` | 0.6 | Solapamiento necesario para conservar una frase |
| Umbral `citation_precision` | 0.8 | Más estricto que el crítico |
| `max_facets` | 4 | Overview, how, risks, when |
| `max_sentences` | 3 | Por sección |
| Puntuación de referencia | 87,5 | Seis preguntas públicas, sobre 100 |

## Fallos y arreglos
type: troubleshooting
from: phases/19-capstone-projects/50-hypothesis-generator/code/main.py, phases/19-capstone-projects/50-hypothesis-generator/docs/en.md, phases/19-capstone-projects/52-experiment-runner/docs/en.md, phases/19-capstone-projects/53-result-evaluator/docs/en.md, phases/19-capstone-projects/53-result-evaluator/code/main.py, phases/19-capstone-projects/05-autonomous-research-agent/code/main.py, projects/research-report-agent/solution/report_agent/critic.py, projects/research-report-agent/solution/report_agent/planner.py, projects/research-report-agent/README.md

| Síntoma | Causa | Arreglo |
|---|---|---|
| El log muestra `parse:no hypothesis block found` | La respuesta no tiene bloque etiquetado | Mantén la temperatura en 1.2 o menos |
| Una pasada registra `duplicate` | Los borradores comparten la mayoría de sustantivos | Amplía el prompt semilla y ejecuta de nuevo |
| `terminal` es `crash` con métricas | Código de salida distinto de cero | Arregla el script. Las corridas parciales cuentan como failed |
| `PairingError` | Las semillas difieren entre las listas | Reejecuta ambos brazos con las mismas semillas |
| Veredicto `noise` con una ganancia grande | Menos de 2 pares, sin valor p | Ejecuta más semillas |
| Un nodo falla `loss_diverged` | Pérdida por encima de 4.0 | Descarta esa rama. Expande las otras |
| Frase descartada: nombre o número fuera de la fuente | Nombre o número cambiado | Escribe extractivo |
| El `source` del plan es `rules-fallback` | JSON de modelo malo o fallo de cassette | Lee la nota y regraba el cassette |

## Preguntas
type: qa
from: phases/19-capstone-projects/50-hypothesis-generator/docs/en.md, phases/19-capstone-projects/51-literature-retrieval/docs/en.md, phases/19-capstone-projects/52-experiment-runner/docs/en.md, phases/19-capstone-projects/53-result-evaluator/docs/en.md, projects/research-report-agent/stages/05-verify-every-claim/docs/en.md

- **¿Por qué subir la temperatura en rampa?** Los borradores divagan; por debajo de 0.2 el modelo repite la semilla.
- **¿Por qué recorrer el grafo de citas?** Halla papers con otras palabras que las de la consulta.
- **¿Por qué solo dos saltos?** Tres saltos explota el resultado y sale del tema.
- **¿Por qué un subproceso?** Código no confiable no tumba al orquestador.
- **¿Por qué una perilla a la vez?** Los barridos factoriales completos crecen de forma exponencial.
- **¿Por qué una prueba pareada?** Cada semilla da una diferencia; el piso de ruido es su error estándar.
- **¿Es needs_review un fallo?** No. Le dice a un humano dónde mirar.