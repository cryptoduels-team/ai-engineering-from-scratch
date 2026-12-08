---
id: ai-tutor-learning-tools
title: AI Tutors and Learning Tools
code: AL
subtitle: Trace mastery, ground every card in a source, plan paths and materials, and suggest words from your own corpus.
hue: 280
sources: phases/19-capstone-projects/17-personal-ai-tutor, projects/source-grounded-study-coach, projects/community-learning-path-finder, projects/vocabulary-autocomplete-pad, projects/workshop-materials-planner
source_hash: a4fbfc69c50084ba
---

## Qué construye cada proyecto
type: comparison
span: 2
from: projects/source-grounded-study-coach/README.md, projects/community-learning-path-finder/README.md, projects/vocabulary-autocomplete-pad/README.md, projects/workshop-materials-planner/README.md, projects/vocabulary-autocomplete-pad/solution/cli.ts, projects/vocabulary-autocomplete-pad/solution/main.ts

| Factor | Study coach | Path finder | Autocomplete pad | Materials planner |
|---|---|---|---|---|
| Construye | Página de práctica con fechas de repaso | Ruta de aprendizaje viable | Bloc de escritura local | Lista de empaque y faltantes |
| Runtime | Node.js 22.18 | Python 3.10+ | Node 22.18 | Python 3.10+ |
| Input | Deck JSON y eventos de intento | Recursos, goals, budget | Corpus de id y texto | Participantes, materiales, inventario |
| Output | index.html, progress.json | learning-map.html, path.json | report.html, vocabulary-model.json | packing-list.csv, shortages.json |
| Loop de repaso | Descarga el attempts JSON | `--decisions decisions.json` | Descarga vocabulary-model.json | `--decisions decisions.json` |
| Límite | Solo match exacto de respuesta | Progreso auto-reportado | Un next token, dos de contexto | Una sesión concurrente |

## Corre y califica
type: command-table
span: 2
from: projects/source-grounded-study-coach/README.md, projects/community-learning-path-finder/README.md, projects/vocabulary-autocomplete-pad/README.md, projects/workshop-materials-planner/README.md, phases/19-capstone-projects/17-personal-ai-tutor/code/main.py, phases/19-capstone-projects/17-personal-ai-tutor/code/ts/README.md

| Comando | Qué hace |
|---|---|
| `python3 scripts/project_test.py <project> --init <workspace>` | Crea un workspace. La primera etapa falla |
| `python3 scripts/project_test.py <project> --stage 1 --path <workspace> --strict` | Califica una etapa |
| `python3 scripts/project_test.py <project> --all --solution --strict` | Verifica la solución de referencia |
| `node --experimental-strip-types main.ts --deck ./fixtures/deck.json --attempts ./fixtures/attempts.json --initial-date 2026-09-01 --date 2026-09-03 --out ./study-output` | Construye la página de práctica y el schedule |
| `python3 cli.py samples/input.json --output demo-output` | Corre el path finder o el materials planner |
| `node cli.ts sample.json output` | Entrena el pad y escribe output/report.html |
| `python main.py` | Corre el estudio simulado de eficacia del tutor |
| `npm run serve` | Web app del tutor en :8090 |

## Un turn del tutor
type: flow
from: phases/19-capstone-projects/17-personal-ai-tutor/code/main.py, phases/19-capstone-projects/17-personal-ai-tutor/docs/en.md

1. **next_concept**: recorre el DAG. Elige el primer concepto bajo 0.85 cuyas prereqs estén dominadas.
2. **Difficulty**: 0.3 más 0.1 por cada prerequisite.
3. **Última acción**: un prereq scaffold resta 0.15. Un hint resta 0.08.
4. **El aprendiz responde**: correcto con sigmoid de knowledge menos difficulty.
5. **socratic_policy**: correcto y sobre 0.8 da `celebrate_and_advance`.
6. **socratic_policy**: correcto da `reinforce_and_next_question`. Incorrecto sobre 0.5 da `hint`.
7. **socratic_policy**: incorrecto en 0.5 o menos da `scaffold_from_prereq`.
8. **bkt_update**: actualiza mastery, y luego suma el learn step.

## Update de BKT
type: annotated-code
lang: python
from: phases/19-capstone-projects/17-personal-ai-tutor/code/main.py

```python
p = BKTParams()                          # p_init, p_learn, p_slip, p_guess
if correct:
    num = mastery * (1 - p.p_slip)
    denom = num + (1 - mastery) * p.p_guess
else:
    num = mastery * p.p_slip
    denom = num + (1 - mastery) * (1 - p.p_guess)
posterior = num / max(denom, 1e-6)
return posterior + (1 - posterior) * p.p_learn   # learn transition
```

## Loop del study coach
type: architecture
from: projects/source-grounded-study-coach/solution/main.ts, projects/source-grounded-study-coach/README.md

```arch
node | deck | 1,1 | deck.json | sources and cards | store
node | att | 1,2 | attempts.json | dated answers | store
node | val | 2,1 | validateDeck | offsets hold the answer | process
node | prog | 2,2 | buildProgress | box and due per card | process
node | exp | 3,1 | exportPractice | writes the outputs | process
node | page | 4,1 | index.html | reveal and record | client
node | json | 3,2 | progress.json | due cards | store
edge | deck | val |
edge | val | exp |
edge | att | prog | replay
edge | prog | exp |
edge | exp | page |
edge | exp | json |
edge | page | att | download
```

## Funciones de los proyectos
type: task-table
from: projects/source-grounded-study-coach/solution/main.ts, projects/community-learning-path-finder/API.md, projects/vocabulary-autocomplete-pad/README.md, projects/workshop-materials-planner/API.md

| Tarea | Código |
|---|---|
| Calificar una respuesta tipada | `gradeAnswer(deck, cardId, response)` |
| Listar cards vencidas | `dueCards(progress, date)` |
| Ordenar prerequisites | `path_for(index, target, completed=None)` |
| Rankear rutas bajo un budget | `rank_paths(index, goals, budget, completed=None)` |
| Sugerir la siguiente palabra | `suggest(model: Model, prefix: string, history?: string[], limit?: number)` |
| Cargar un modelo guardado | `importModel(value: unknown)` |
| Escalar materiales | `scale(model, participants=None)` |
| Encontrar faltantes | `shortages(model, participants=None)` |

## Reglas en código
type: concepts
from: projects/source-grounded-study-coach/solution/main.ts, projects/community-learning-path-finder/API.md, projects/vocabulary-autocomplete-pad/solution/main.ts, projects/workshop-materials-planner/API.md

- **Match de respuesta**: NFKC, minúsculas, trim, quita puntuación final. Luego match exacto.
- **Box**: correcto suma 1 hasta 5. Incorrecto resetea a 0.
- **Intervalo**: `2 ** (state.box - 1)` días cuando correcto. 1 día cuando incorrecto.
- **Rank de ruta**: más goals cubiertos, luego menos minutos, luego IDs.
- **Score de sugerencia**: `order * 1000000 + count`. Gana un historial más largo.
- **Consumibles**: `quantity*participants`.
- **Equipo compartido**: `quantity*ceil(participants/share)`.
- **Stock desconocido**: inventario no convertible deja el faltante como desconocido.

## Valores por defecto y números
type: defaults
from: phases/19-capstone-projects/17-personal-ai-tutor/code/main.py, projects/community-learning-path-finder/API.md, projects/vocabulary-autocomplete-pad/solution/main.ts, projects/workshop-materials-planner/solution/cli.py

| Ajuste | Valor por defecto | Nota |
|---|---|---|
| `p_init` | 0.2 | Conocimiento previo |
| `p_learn` | 0.12 | Tasa de learn por práctica |
| `p_slip`, `p_guess` | 0.10 | Guess es 0.15 |
| `master_threshold` | 0.85 | Los conceptos dominados se saltan |
| Tamaño del catálogo | 18 | Máximo del planner exacto |
| Límite de `suggest` | 5 | Rango permitido 0..50 |
| `compare` del planner | [8, 12] | Conteos de participantes a comparar |
| `n_turns` del estudio | 60 | 10 aprendices en cada brazo |

## Errores y arreglos
type: troubleshooting
from: projects/source-grounded-study-coach/solution/main.ts, projects/community-learning-path-finder/solution/main.py, projects/vocabulary-autocomplete-pad/solution/main.ts, projects/workshop-materials-planner/solution/main.py

| Síntoma | Causa | Arreglo |
|---|---|---|
| "Canonical answer must occur in the evidence quote" | Los offsets no contienen la respuesta | Corrige `start` y `end` en unidades UTF-16 |
| "Conflicting duplicate attempt ID" | Mismo id, otro contenido | Dale un id nuevo a cada intento |
| "Proposal lacks verbatim answer evidence" | La cita del modelo no está en la fuente | Recházala. Mantén el deck sin cambios |
| "prerequisite cycle" | Los recursos se necesitan entre sí | Quita una arista de prerequisite |
| "stale progress" | El input cambió tras el export | Re-corre, y luego edita las nuevas decisiones |
| "complete prerequisites first" | El progreso se salta un paso | Marca los prerequisites como hechos primero |
| "inconsistent conversion cycle" | Dos rutas de unidad discrepan | Corrige los factores de conversión |
| "Unsupported model schema" | `schemaVersion` no es 1 | Carga un modelo con schema version 1 |

## Abreviaciones
type: glossary
from: phases/19-capstone-projects/17-personal-ai-tutor/docs/en.md, phases/19-capstone-projects/17-personal-ai-tutor/code/ts/README.md

- **BKT**: Bayesian knowledge tracing. Probabilidad de dominio por concepto.
- **FSRS**: Free Spaced Repetition Scheduler. Mejor que SM-2.
- **DAG**: graph de conceptos con aristas de prerequisito.
- **COPPA**: ley de EE. UU. que restringe datos de menores de 13 años.
- **OER**: contenido abierto adjunto a cada nodo del currículo.

## Preguntas
type: qa
from: phases/19-capstone-projects/17-personal-ai-tutor/docs/en.md, projects/source-grounded-study-coach/README.md, projects/workshop-materials-planner/API.md

- **¿Qué hace el tutor si le piden la respuesta?** Hace una pregunta guía.
- **¿Qué prueba que el tutor funciona?** Un delta pre/post con 10 aprendices durante dos semanas.
- **¿El study coach califica ensayos?** No. Usa preguntas autorizadas y matches exactos.
- **¿Una model card entra al deck?** No. Va a card-proposal.json para review.
- **¿El planner adivina el volumen de pegamento?** No. Nunca infiere densidad ni tamaño de paquete.

## Consejos
type: tips
from: phases/19-capstone-projects/17-personal-ai-tutor/docs/en.md, projects/source-grounded-study-coach/README.md, projects/community-learning-path-finder/README.md

- Construye un graph curricular de 50-150 nodos de concepto.
- Compara contra un baseline no adaptativo sobre el mismo contenido.
- Auto-borra la memoria tras 1 año. Acótala por learner ID.
- Pasa la fecha de repaso de la página a `--date`.
- Conserva un segundo set de ejemplos para evaluación.
- Recargar la página de práctica antes de descargar descarta los intentos nuevos.