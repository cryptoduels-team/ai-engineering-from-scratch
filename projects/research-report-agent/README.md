# Agente de informes de investigación

Nivel 2, Constructor. Unas 20 horas. Bibliotecas estándar de Rust, Python y TypeScript. Se ejecuta sin conexión. Requiere Python 3.10+, rustc y Node 22.18+.

Convierte una pregunta y una carpeta de documentos en un informe donde cada oración se puede comprobar. Construyes el pipeline que ejecutan las herramientas de investigación profunda: búsqueda, extracción de fragmentos, planificación, redacción con citas, verificación de afirmaciones, publicación y evaluación.

```figure
pj-rra-pipeline
```

Rust se encarga de la ordenación, Python de la evidencia y la orquestación, y TypeScript de la publicación. Ambos límites de lenguaje usan JSON inspeccionable. El modelo de repetición mantiene deterministas las pruebas; un modelo en vivo es opcional.

## Con lo que terminas

```bash
python3 projects/research-report-agent/solution/run_report.py \
  "How does a secrets proxy protect API keys from prompt injection?" --out out/ --code my-report-agent
```

- `out/report.html`: secciones con notas numeradas. Cada nota cita la oración exacta de origen y enlaza la página original.
- `out/report.json`: el contrato de evidencia versionado que consume el visor de TypeScript.
- `out/trace.json`: id de ejecución, cada paso con tiempos, conteos, uso del presupuesto y el estado terminal (`completed`, `needs_review` o `failed`).
- Una tarjeta de puntuación sobre los fixtures públicos de evaluación confirmados en el repositorio, con métricas por componente que puedes comparar y compartir.

## Etapas

| # | Etapa | Qué implementas | Nivel |
|---|---|---|---|
| 1 | Busca en el corpus | `search/main.rs`, adaptador de Python (BM25) | iniciado |
| 2 | Extrae fragmentos que puedas citar | `snippets.py` (tramos de oración, desplazamientos) | iniciado |
| 3 | Planifica la investigación | `planner.py`, `model.py` (cinta de repetición, alternativa) | núcleo |
| 4 | Escribe solo a partir de evidencia | `citations.py`, `writer.py` | núcleo |
| 5 | Verifica cada afirmación | `critic.py` (reglas de apoyo, presupuesto, estados terminales) | núcleo |
| 6 | Publica el informe | `publish.py`, `pipeline.py`, `viewer/render.ts` | núcleo |
| 7 | Puntúa los fixtures públicos | `evaluate.py` | ampliación |

## Empieza

```bash
python3 scripts/project_test.py research-report-agent --init my-report-agent
python3 scripts/project_test.py research-report-agent --stage 1 --path my-report-agent
```

Lee `stages/01-search-the-corpus/docs/en.md`, rellena los esbozos de `my-report-agent/report_agent/` y vuelve a ejecutar hasta que pase la etapa 1. Cada etapa posterior vuelve a ejecutar todas las anteriores, así que una regresión aparece de inmediato.

¿Atascado? La implementación de referencia está en `solution/`. Léela después de intentarlo, no antes.

## Mapa de carpetas

```text
project.json        metadata the site and the grader read
fixtures/corpus/    12 original concept notes with supporting official sources
fixtures/questions.json       development questions
fixtures/cassettes/planner.json  recorded model replies for stage 3
heldout/            public evaluation questions and poisoned drafts (legacy folder name)
stages/NN-*/docs/en.md        the lesson for each stage
stages/NN-*/starter/          stubs copied by --init
stages/NN-*/tests/            the tests the grader runs
solution/           reference implementation and run_report.py
```

## Úsalo con tus propios documentos

Apunta `--corpus` a cualquier carpeta de archivos Markdown que empiecen con líneas `title:`, `source_url:` y `published:`, después una línea en blanco y después el cuerpo.

## Salida de referencia verificada

El ejemplo del proxy de secretos produce 4 secciones, 10 oraciones, ninguna afirmación descartada y el estado `completed`. Sus notas muestran evidencia exacta al pasar el cursor o al enfocar con el teclado, y su traza desplegable muestra los cinco pasos del pipeline. La línea base de referencia puntúa 87,5 / 100 en las seis preguntas públicas de evaluación confirmadas en el repositorio. La demostración repite la pregunta h4 de ese archivo, así que esta es una puntuación reproducible de fixture, no evidencia de una evaluación no vista. La verificación léxica no establece la verdad del mundo real.


## Inspecciona una actualización de fuente

El corpus original de Orchard es documentación operativa ficticia. Ejecuta ambas revisiones con la misma pregunta e inspecciona `orchard-after/changes.json`.

```bash
python3 projects/research-report-agent/solution/run_report.py "How long do Orchard guest tokens last?" --code projects/research-report-agent/solution --corpus projects/research-report-agent/examples/orchard/before --out orchard-before
python3 projects/research-report-agent/solution/run_report.py "How long do Orchard guest tokens last?" --code projects/research-report-agent/solution --corpus projects/research-report-agent/examples/orchard/after --compare orchard-before/report.json --out orchard-after
```

El comportamiento predeterminado usa planificación determinista y redacción extractiva. --model replay necesita --cassette. --model live usa RRA_LLM_BASE_URL, RRA_LLM_MODEL y RRA_LLM_API_KEY opcional solo para la planificación. El comportamiento de un servicio en vivo requiere una ejecución aparte con credenciales del llamador. Las puntuaciones de los fixtures públicos no miden la generalización no vista.
