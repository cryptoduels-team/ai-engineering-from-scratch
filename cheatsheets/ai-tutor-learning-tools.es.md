---
id: ai-tutor-learning-tools
title: AI Tutors and Learning Tools
code: AL
subtitle: Mide el dominio del tema, vincula cada ficha con una fuente y planifica rutas y ejercicios con tu propio corpus.
hue: 280
sources: phases/19-capstone-projects/17-personal-ai-tutor, projects/source-grounded-study-coach, projects/community-learning-path-finder, projects/vocabulary-autocomplete-pad, projects/workshop-materials-planner
source_hash: a4fbfc69c50084ba
---

## Qué construye cada proyecto
type: comparison
span: 2
from: projects/source-grounded-study-coach/README.md, projects/community-learning-path-finder/README.md, projects/vocabulary-autocomplete-pad/README.md, projects/workshop-materials-planner/README.md, projects/vocabulary-autocomplete-pad/solution/cli.ts, projects/vocabulary-autocomplete-pad/solution/main.ts

| Factor | Estudio | Buscador de rutas | Bloc de autocompletado | Planificador de materiales |
|---|---|---|---|---|
| Construye | Página de práctica con fechas de repaso | Ruta de aprendizaje viable | Bloc de escritura local | Lista de empaque y faltantes |
| Entorno de ejecución | Node.js 22.18 | Python 3.10+ | Node 22.18 | Python 3.10+ |
| Entrada | Deck JSON y eventos de intento | Recursos, objetivos, presupuesto | Corpus de id y texto | Participantes, materiales, inventario |
| Salida | index.html, progress.json | learning-map.html, path.json | report.html, vocabulary-model.json | packing-list.csv, shortages.json |
| Repaso | Descarga el JSON de intentos | `--decisions decisions.json` | Descarga vocabulary-model.json | `--decisions decisions.json` |
| Límite | Coincidencia exacta | Progreso declarado | Predice un token con dos de contexto | Una sesión a la vez |

## Ejecuta y califica
type: command-table
span: 2
from: projects/source-grounded-study-coach/README.md, projects/community-learning-path-finder/README.md, projects/vocabulary-autocomplete-pad/README.md, projects/workshop-materials-planner/README.md, phases/19-capstone-projects/17-personal-ai-tutor/code/main.py, phases/19-capstone-projects/17-personal-ai-tutor/code/ts/README.md

| Comando | Qué hace |
|---|---|
| `python3 scripts/project_test.py <project> --init <workspace>` | Crea un espacio de trabajo. La primera etapa falla |
| `python3 scripts/project_test.py <project> --stage 1 --path <workspace> --strict` | Califica una etapa |
| `python3 scripts/project_test.py <project> --all --solution --strict` | Verifica la solución de referencia |
| `node --experimental-strip-types main.ts --deck ./fixtures/deck.json --attempts ./fixtures/attempts.json --initial-date 2026-09-01 --date 2026-09-03 --out ./study-output` | Construye la página de práctica y el calendario |
| `python3 cli.py samples/input.json --output demo-output` | Corre el buscador de rutas o el planificador de materiales |
| `node cli.ts sample.json output` | Entrena el modelo y escribe output/report.html |
| `python main.py` | Corre el estudio simulado de eficacia del tutor |
| `npm run serve` | Aplicación web del tutor en :8090 |

## Un turno del tutor
type: flow
from: phases/19-capstone-projects/17-personal-ai-tutor/code/main.py, phases/19-capstone-projects/17-personal-ai-tutor/docs/en.md

1. **next_concept**: recorre el DAG. Elige el primer concepto bajo 0.85 cuyos prerequisitos estén dominados.
2. **Dificultad**: 0.3 más 0.1 por cada prerequisito.
3. **Última acción**: un andamiaje de prerequisito resta 0.15. Una pista resta 0.08.
4. **El aprendiz responde**: correcto con sigmoide de conocimiento menos dificultad.
5. **socratic_policy**: correcto y sobre 0.8 da `celebrate_and_advance`.
6. **socratic_policy**: correcto da `reinforce_and_next_question`. Incorrecto sobre 0.5 da `hint`.
7. **socratic_policy**: incorrecto en 0.5 o menos da `scaffold_from_prereq`.
8. **bkt_update**: actualiza el dominio, y luego suma el paso de aprendizaje.

## Actualización de BKT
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
return posterior + (1 - posterior) * p.p_learn   # transición de aprendizaje
```

## Bucle del tutor de estudio
type: architecture
from: projects/source-grounded-study-coach/solution/main.ts, projects/source-grounded-study-coach/README.md

```arch
node | deck | 1,1 | deck.json | fuentes y tarjetas | store
node | att | 1,2 | attempts.json | respuestas con fecha | store
node | val | 2,1 | validateDeck | los offsets guardan la respuesta | process
node | prog | 2,2 | buildProgress | caja y vencimiento por tarjeta | process
node | exp | 3,1 | exportPractice | escribe las salidas | process
node | page | 4,1 | index.html | revela y registra | client
node | json | 3,2 | progress.json | tarjetas por vencer | store
edge | deck | val |
edge | val | exp |
edge | att | prog | repetir
edge | prog | exp |
edge | exp | page |
edge | exp | json |
edge | page | att | descargar
```

## Funciones de los proyectos
type: task-table
from: projects/source-grounded-study-coach/solution/main.ts, projects/community-learning-path-finder/API.md, projects/vocabulary-autocomplete-pad/README.md, projects/workshop-materials-planner/API.md

| Tarea | Código |
|---|---|
| Calificar una respuesta escrita | `gradeAnswer(deck, cardId, response)` |
| Listar tarjetas vencidas | `dueCards(progress, date)` |
| Ordenar prerequisitos | `path_for(index, target, completed=None)` |
| Rankear rutas bajo un presupuesto | `rank_paths(index, goals, budget, completed=None)` |
| Sugerir la siguiente palabra | `suggest(model: Model, prefix: string, history?: string[], limit?: number)` |
| Cargar un modelo guardado | `importModel(value: unknown)` |
| Escalar materiales | `scale(model, participants=None)` |
| Encontrar faltantes | `shortages(model, participants=None)` |

## Reglas en código
type: concepts
from: projects/source-grounded-study-coach/solution/main.ts, projects/community-learning-path-finder/API.md, projects/vocabulary-autocomplete-pad/solution/main.ts, projects/workshop-materials-planner/API.md

- **Coincidencia de respuesta**: NFKC, minúsculas, recorte de espacios, quita puntuación final. Luego coincidencia exacta.
- **Caja**: correcto suma 1 hasta 5. Incorrecto reinicia a 0.
- **Intervalo**: `2 ** (state.box - 1)` días cuando correcto. 1 día cuando incorrecto.
- **Orden de las rutas**: primero más objetivos cubiertos, luego menos minutos y por último los ID.
- **Puntuación de sugerencia**: `order * 1000000 + count`. Gana un historial más largo.
- **Consumibles**: `quantity*participants`.
- **Equipo compartido**: `quantity*ceil(participants/share)`.
- **Stock desconocido**: inventario no convertible deja el faltante como desconocido.

## Valores por defecto y números
type: defaults
from: phases/19-capstone-projects/17-personal-ai-tutor/code/main.py, projects/community-learning-path-finder/API.md, projects/vocabulary-autocomplete-pad/solution/main.ts, projects/workshop-materials-planner/solution/cli.py

| Ajuste | Valor por defecto | Nota |
|---|---|---|
| `p_init` | 0.2 | Conocimiento previo |
| `p_learn` | 0.12 | Tasa de aprendizaje por práctica |
| `p_slip`, `p_guess` | 0.10 | Guess es 0.15 |
| `master_threshold` | 0.85 | Los conceptos dominados se saltan |
| Tamaño del catálogo | 18 | Máximo del planificador exacto |
| Límite de `suggest` | 5 | Rango permitido 0..50 |
| `compare` del planificador | [8, 12] | Conteos de participantes a comparar |
| `n_turns` del estudio | 60 | 10 aprendices en cada brazo |

## Errores y arreglos
type: troubleshooting
from: projects/source-grounded-study-coach/solution/main.ts, projects/community-learning-path-finder/solution/main.py, projects/vocabulary-autocomplete-pad/solution/main.ts, projects/workshop-materials-planner/solution/main.py

| Síntoma | Causa | Arreglo |
|---|---|---|
| "Canonical answer must occur in the evidence quote" | La respuesta queda fuera del intervalo | Corrige `start` y `end` en unidades UTF-16 |
| "Conflicting duplicate attempt ID" | Mismo id, otro contenido | Dale un id nuevo a cada intento |
| "Proposal lacks verbatim answer evidence" | La cita del modelo no está en la fuente | Recházala. Mantén el deck sin cambios |
| "prerequisite cycle" | Los recursos se necesitan entre sí | Quita una arista de prerequisito |
| "stale progress" | La entrada cambió tras exportarla | Vuelve a ejecutar y edita las nuevas decisiones |
| "complete prerequisites first" | El progreso se salta un paso | Marca los prerequisitos como hechos primero |
| "inconsistent conversion cycle" | Dos rutas de unidad discrepan | Corrige los factores de conversión |
| "Unsupported model schema" | `schemaVersion` no es 1 | Carga un modelo con versión de esquema 1 |

## Abreviaciones
type: glossary
from: phases/19-capstone-projects/17-personal-ai-tutor/docs/en.md, phases/19-capstone-projects/17-personal-ai-tutor/code/ts/README.md

- **BKT**: seguimiento bayesiano del conocimiento. Probabilidad de dominio por concepto.
- **FSRS**: planificador de repetición espaciada libre. Mejor que SM-2.
- **DAG**: grafo de conceptos con aristas de prerequisito.
- **COPPA**: ley de EE. UU. que restringe datos de menores de 13 años.
- **OER**: contenido abierto adjunto a cada nodo del currículo.

## Preguntas
type: qa
from: phases/19-capstone-projects/17-personal-ai-tutor/docs/en.md, projects/source-grounded-study-coach/README.md, projects/workshop-materials-planner/API.md

- **¿Qué hace el tutor si le piden la respuesta?** Hace una pregunta guía.
- **¿Qué prueba que el tutor funciona?** Un delta pre/post con 10 aprendices durante dos semanas.
- **¿El study coach califica ensayos?** No. Usa preguntas autorizadas y coincidencias exactas.
- **¿Se añade al mazo la ficha propuesta por el modelo?** No. Se guarda en card-proposal.json para revisión.
- **¿El planificador adivina el volumen de pegamento?** No. Nunca infiere densidad ni tamaño de paquete.

## Consejos
type: tips
from: phases/19-capstone-projects/17-personal-ai-tutor/docs/en.md, projects/source-grounded-study-coach/README.md, projects/community-learning-path-finder/README.md

- Construye un grafo curricular de 50-150 nodos de concepto.
- Compara contra una línea base no adaptativa sobre el mismo contenido.
- Auto-borra la memoria tras 1 año. Acótala por learner ID.
- Pasa la fecha de repaso de la página a `--date`.
- Conserva un segundo set de ejemplos para evaluación.
- Recargar la página de práctica antes de descargar descarta los intentos nuevos.