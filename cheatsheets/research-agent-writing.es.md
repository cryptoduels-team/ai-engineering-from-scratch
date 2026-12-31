---
id: research-agent-writing
title: Paper Writer, Critic and Iteration
code: PW
subtitle: Programa experimentos con UCB, revisa un borrador con cinco criterios y genera LaTeX, BibTeX y un manifiesto.
hue: 280
sources: phases/19-capstone-projects/54-paper-writer, phases/19-capstone-projects/55-critic-loop, phases/19-capstone-projects/56-iteration-scheduler, phases/19-capstone-projects/57-end-to-end-research-demo
source_hash: 68a4188a61fb9e49
---

## Demo de investigación de principio a fin
type: architecture
from: phases/19-capstone-projects/57-end-to-end-research-demo/docs/en.md, phases/19-capstone-projects/57-end-to-end-research-demo/code/main.py, phases/19-capstone-projects/56-iteration-scheduler/docs/en.md

```arch
node | seed | 1,1 | Hipótesis semilla | alpha, beta, gamma | client
node | sched | 2,1 | IterationScheduler | selector UCB | process
node | slots | 3,1 | 3 slots paralelos | tareas asyncio | process
node | bus | 4,1 | Bus de resultados | recompensa por rama | queue
node | pick | 4,2 | pick_best_branch | mayor recompensa media | process
node | critic | 3,2 | CriticLoop | cinco puntajes por ronda | model
node | writer | 2,2 | PaperWriter | tex, bib, manifest | process
node | report | 1,2 | DemoReport | stop_reason | store
edge | seed | sched |
edge | sched | slots | despacho
edge | slots | bus | Result
edge | bus | sched | stats UCB
edge | bus | pick | paper.trigger
edge | pick | critic | MiniPaper
edge | critic | writer | mini_to_full_paper
edge | writer | report | manifest
```

## Ejecutar las lecciones
type: command-table
span: 2
from: phases/19-capstone-projects/54-paper-writer/code/main.py, phases/19-capstone-projects/55-critic-loop/code/main.py, phases/19-capstone-projects/56-iteration-scheduler/code/main.py, phases/19-capstone-projects/57-end-to-end-research-demo/code/main.py

| Comando | Qué hace |
|---|---|
| `python3 code/main.py` (54) | Escribe paper.tex, references.bib, manifest.json en un directorio temporal |
| `python3 code/main.py` (55) | Imprime el resultado del bucle del crítico y la traza por ronda |
| `python3 code/main.py` (56) | Imprime stop_reason, disparadores de paper y estadísticas de ramas |
| `python3 code/main.py` (57) | Imprime la mejor rama, el estado del crítico y las secciones del paper |

## Llamadas en código
type: task-table
span: 2
from: phases/19-capstone-projects/54-paper-writer/code/main.py, phases/19-capstone-projects/55-critic-loop/code/main.py, phases/19-capstone-projects/56-iteration-scheduler/code/main.py, phases/19-capstone-projects/57-end-to-end-research-demo/code/main.py

| Tarea | Código |
|---|---|
| Figuras desde salidas de experimento | `figs = read_experiment_manifest(experiments, out_dir)` |
| Renderizar solo LaTeX | `render_latex(paper)` |
| Rellenar prosa y escribir tres archivos | `manifest = PaperWriter(prose=prose).write(paper, out_dir)` |
| Emparejar crítico y revisor | `critic, reviser = make_deterministic_critic_pair()` |
| Iterar un borrador | `CriticLoop(critic=critic, reviser=reviser, max_rounds=6, target_score=8.0)` |
| Simulador de experimentos | `make_deterministic_runner(base_rewards, noise=0.04, delay_ms=2.0, seed=seed)` |
| Programar y esperar | `report = await sched.run(seed)` |
| Elegir y promover | `pick_best_branch(sched_report)`, luego `mini_to_full_paper(critic_result.paper, branch)` |

## Declarar el esqueleto del paper
type: annotated-code
lang: python
from: phases/19-capstone-projects/54-paper-writer/code/main.py, phases/19-capstone-projects/54-paper-writer/docs/en.md

```python
paper = Paper(
    title="<title>", authors=["Lab Bot"], abstract="<abstract>",
    sections=[
        Section(id="method", title="Method", cites=["jones2021"],
                figure_refs=[figs[0].id]),     # etiqueta sec:method
    ],
    figures=figs,                              # etiqueta fig:<id>
    bibliography=[
        BibEntry(key="jones2021", entry_type="article",
                 fields={"title": "On loops", "author": "Jones", "year": "2021"}),
    ],
)
prose = MockProseGenerator(outlines={"method": "<outline>"})
writer = PaperWriter(prose=prose)              # las puertas corren antes de escribir archivos
```

## Ejecutar el scheduler UCB
type: annotated-code
lang: python
from: phases/19-capstone-projects/56-iteration-scheduler/code/main.py

```python
seed = [Hypothesis(id="h-a-1", branch="branch-a"),
        Hypothesis(id="h-b-1", branch="branch-b")]
runner = make_deterministic_runner(
    base_rewards={"branch-a": 0.85, "branch-b": 0.55},
    seed=7, delay_ms=2.0,
)                                              # la recompensa es base + N(0, ruido)
sched = IterationScheduler(
    runner=runner, slots=3, max_experiments=20,
    paper_threshold=0.7, prune_floor=0.25, prune_after_runs=3,
    expander=deterministic_expander,           # dos seguimientos por recompensa alta
)
report = asyncio.run(sched.run(seed))          # SchedulerReport
report.to_dict()                               # stop_reason, paper_triggers
```

## Ronda del critic y reglas de parada
type: flow
from: phases/19-capstone-projects/55-critic-loop/docs/en.md, phases/19-capstone-projects/55-critic-loop/code/main.py

1. **Critic**: puntúa claridad, novedad, evidencia, metodología y related_work de 0 a 10.
2. **Critic**: emite una sugerencia por cada dimensión por debajo de 8.0.
3. **Harness**: las cinco en o por encima de `target_score` paran con motivo target.
4. **Harness**: ganancia media de como máximo `plateau_epsilon` durante 2 rondas para con plateau.
5. **Reviser**: aplica cada edición, por ejemplo `expand-body` o `add-method-section`.
6. **Harness**: tras `max_rounds` el estado es stopped con motivo budget.
7. **Orden**: target gana a plateau. Plateau gana a budget.

## Fórmulas y puntajes
type: concepts
from: phases/19-capstone-projects/56-iteration-scheduler/docs/en.md, phases/19-capstone-projects/56-iteration-scheduler/code/main.py, phases/19-capstone-projects/55-critic-loop/code/main.py, phases/19-capstone-projects/57-end-to-end-research-demo/code/main.py

- **UCB1**: recompensa media + c por sqrt(ln(total_runs) / runs).
- **Rama sin probar**: `ucb_score` devuelve `float("inf")`, así que se ejecuta primero.
- **Poda**: media por debajo de `prune_floor` tras `prune_after_runs` intentos.
- **Disparador de paper**: media de rama en o por encima de `paper_threshold`, una vez por rama.
- **Claridad**: `min(10.0, 3.0 + avg_body / 50.0)`.
- **Evidencia**: `min(10.0, 2.0 + 2.0 * fig_refs + 1.5 * cites)`.
- **Novedad**: 9.0 para alta, 6.0 para media, 3.0 para baja `originality_tag`.
- **Originalidad de la demo**: alta con recompensa 0.8 o más, media con 0.6 o más.

## Valores por defecto del bucle
type: defaults
from: phases/19-capstone-projects/55-critic-loop/code/main.py, phases/19-capstone-projects/55-critic-loop/docs/en.md, phases/19-capstone-projects/56-iteration-scheduler/code/main.py, phases/19-capstone-projects/56-iteration-scheduler/docs/en.md

| Ajuste | Valor por defecto | Nota |
|---|---|---|
| `max_rounds` | 5 | Presupuesto del critic. Menos de 1 lanza ValueError |
| `target_score` | 8.0 | Cada dimensión, no la media |
| `plateau_epsilon` | 0.1 | Para `plateau_window` de 2 rondas |
| `slots` | 3 | Tareas asyncio en paralelo |
| `max_experiments` | 50 | `max_seconds` es 30.0 |
| `exploration_c` | sqrt(2) | Peso de exploración UCB |
| `paper_threshold` | 0.7 | Dispara `paper.trigger` |
| `prune_floor` | 0.2 | Tras `prune_after_runs` 3 intentos |

## Errores y arreglos
type: troubleshooting
from: phases/19-capstone-projects/54-paper-writer/code/main.py, phases/19-capstone-projects/55-critic-loop/docs/en.md, phases/19-capstone-projects/56-iteration-scheduler/code/main.py, phases/19-capstone-projects/57-end-to-end-research-demo/code/main.py, phases/19-capstone-projects/57-end-to-end-research-demo/docs/en.md

| Síntoma | Causa | Arreglo |
|---|---|---|
| `PaperValidationError`: cita una clave de bibliografía desconocida | La cita de la sección no tiene `BibEntry` | Añade la entrada a `bibliography` |
| `PaperValidationError`: referencia un id de figura desconocido | `figure_refs` nombra una figura ausente | Añade primero la figura |
| `NoTriggerError` | Ninguna rama alcanzó `paper_threshold` | Comprueba los rewards de las ramas contra el umbral |
| Cinco rondas planas, veredicto budget | Las sugerencias nunca suben el puntaje | Arregla el crítico, no el borrador |
| La rama nunca se programa de nuevo | La rama está podada | Revisa `prune_floor` y `prune_after_runs` |
| Error de clase de evento en la traza | La tarea del runner lanzó | Lee el `repr` de la excepción en la traza |

## Preguntas
type: qa
span: 2
from: phases/19-capstone-projects/54-paper-writer/docs/en.md, phases/19-capstone-projects/55-critic-loop/docs/en.md, phases/19-capstone-projects/56-iteration-scheduler/docs/en.md, phases/19-capstone-projects/57-end-to-end-research-demo/docs/en.md

- **¿Por qué primero un esqueleto?** Las puertas comprueban figuras, citas y secciones antes que cualquier prosa.
- **¿Qué lee el crítico?** `manifest.json`. No analiza LaTeX.
- **¿Por qué UCB?** Greedy nunca explora. Uniforme nunca explota.
- **¿Por qué importar y no copiar?** El demo ajusta `sys.path` y compone las lecciones anteriores.