---
id: rag-production
title: Production RAG Chatbots and Freshness
code: PC
subtitle: Filter, fuse, cache, guard and cite. Keep the index fresh and grade every ranking change.
hue: 160
sources: phases/19-capstone-projects/02-rag-over-codebase, phases/19-capstone-projects/08-production-rag-chatbot, projects/doc-qa-with-citations, projects/rag-freshness-pipeline, projects/semantic-notes-search, projects/retrieval-evaluation-lab
source_hash: ce31382d60cbd54a
---

## Un turno de chat regulado
type: architecture
from: phases/19-capstone-projects/08-production-rag-chatbot/code/main.py, phases/19-capstone-projects/08-production-rag-chatbot/docs/en.md

```arch
node | q | 1,1 | Query | role + jurisdiction | client
node | guard | 2,1 | Input guard | BLOCKED_PATTERNS | process
node | filter | 3,1 | Access filter | role or public, tag or any | process
node | fuse | 4,1 | Hybrid retrieve | dense + BM25, RRF 60 | store
node | layout | 4,2 | PromptLayout | system, policy, context | process
node | cache | 3,2 | PromptCache | cache_key hit or miss | store
node | synth | 2,2 | Synthesize | cite or say unsure | model
node | scrub | 1,2 | PII scrub | email and ssn redacted | process
edge | q | guard |
edge | guard | filter | ok
edge | filter | fuse | eligible
edge | fuse | layout | top 3
edge | layout | cache | sha256 prefix
edge | cache | synth |
edge | synth | scrub | answer
```

## Ejecutar, calificar e inspeccionar
type: command-table
span: 2
from: projects/doc-qa-with-citations/README.md, projects/rag-freshness-pipeline/README.md, projects/semantic-notes-search/README.md, projects/retrieval-evaluation-lab/README.md, phases/19-capstone-projects/02-rag-over-codebase/code/main.py, phases/19-capstone-projects/02-rag-over-codebase/code/ts/README.md

| Comando | Qué hace |
|---|---|
| `python3 scripts/project_test.py <project> --init learning-artifacts/<project>` | Crea tu workspace. Un starter nuevo falla |
| `python3 scripts/project_test.py <project> --stage 1 --path learning-artifacts/<project>` | Califica una etapa de tu código |
| `python3 scripts/project_test.py <project> --all --solution --strict` | Comprueba la solución de referencia |
| `python3 cli.py samples/docs "When does cache expire?" --output answer.json --html answer.html` | Escribe un recibo de cita como JSON y HTML |
| `cli.py query orchard-index.json tokens --now 210 --max-age 60` | Consulta el snapshot de frescura |
| `cli.py <notes> "release replicas" --aliases <aliases.json> --out matches.json` | Busca en una carpeta markdown |
| `cli.py <baseline> <candidate> <judgments> --out retrieval-diff.json` | Compara dos runs de ranking por query |
| `python main.py` | Ejecuta un scaffold de capstone sin conexión |

## Turno de chat consciente de la cache
type: annotated-code
lang: python
from: phases/19-capstone-projects/08-production-rag-chatbot/code/main.py

```python
ok, reason = llama_guard_input(query)          # regex block list first
hits = retrieve(query, role, jurisdiction, corpus, k=3)
context = [f"[{c.anchor()}] {c.text}" for c, _ in hits]
layout = PromptLayout(system=SYSTEM_PROMPT,   # very stable
    policy=f"role={role} jurisdiction={jurisdiction}",
    context=context, question=query)          # question is not cached
cache_hit = cache.check(layout.cache_key())   # sha256 of prefix, 16 hex
answer = presidio_scrub(answer)               # redacts [email] and [ssn]
cache.hit_rate()                              # hits / (hits + misses)
```

## Retrieval híbrido sobre el codebase
type: annotated-code
lang: python
from: phases/19-capstone-projects/02-rag-over-codebase/code/main.py

```python
tokens = (tokenize(chunk.symbol) * 4 +        # symbol weight 4
          tokenize(chunk.summary) * 2 +       # summary weight 2
          tokenize(chunk.body))               # body weight 1
dense_hits = dense.search(query, k=10)
sparse_hits = bm25.search(query, k=10)
fused = rrf(dense_hits, sparse_hits)          # k_rrf: int = 60
top = rerank(query, fused, top_k=5)           # 0.3 symbol, 0.1 summary
citations = [c.anchor() for c, _ in top]      # repo/path:start-end
```

## Funciones del proyecto
type: task-table
from: projects/doc-qa-with-citations/API.md, projects/doc-qa-with-citations/solution, projects/rag-freshness-pipeline/solution, projects/semantic-notes-search/solution/main.py, projects/retrieval-evaluation-lab/solution/main.py

| Tarea | Código |
|---|---|
| Cargar archivos de texto con SHA-256 | `load_documents(root)` |
| Trocear con offsets | `chunk_document(doc, size=200, overlap=30)` |
| Filtrar una cita del modelo | `answer(question, chunks, model)` |
| Planear cambios del índice | `diff(previous, incoming)` |
| Confirmar un snapshot | `commit(path, documents, expected_version)` |
| Descartar evidencia expirada | `retrieve(documents, query, now, max_age=3600, k=3)` |
| Construir un índice TF-IDF | `build_index(documents, aliases=None)` |
| Comparar dos sistemas | `compare_systems(systems, judgments, k)` |

## Ingesta y consulta de frescura
type: flow
from: projects/rag-freshness-pipeline/solution, projects/rag-freshness-pipeline/README.md

1. **normalize**: texto NFC, CRLF a LF, strip, y luego SHA-256 del body.
2. **diff**: un id nuevo va a `insert`.
3. **diff**: un hash cambiado va a `update`. Solo un `updated` posterior va a `refresh`.
4. **diff**: un id que no está en el corpus completo va a `delete`.
5. **commit**: flock, compara `expected_version`, escribe un archivo temporal, fsync, `os.replace`.
6. **retrieve**: salta un documento cuando su edad es menor que 0 o mayor que `max_age`.
7. **retrieve**: el score son términos casados sobre términos de la query. Ordena por score, edad, id.

## Entradas, salidas y comprobaciones de los proyectos
type: comparison
from: projects/doc-qa-with-citations/README.md, projects/doc-qa-with-citations/solution/cli.py, projects/rag-freshness-pipeline/README.md, projects/rag-freshness-pipeline/solution/cli.py, projects/semantic-notes-search/README.md, projects/semantic-notes-search/solution/cli.py, projects/retrieval-evaluation-lab/README.md, projects/retrieval-evaluation-lab/solution/cli.py

| Factor | Doc QA | Frescura | Búsqueda de notas | Eval lab |
|---|---|---|---|---|
| Construye | Recibo de cita | Índice fresco | Búsqueda léxica TF-IDF | Diff de regresión |
| Entrada | Carpeta de .txt | JSON del corpus completo | Carpeta de .md | 3 archivos JSON |
| Salida | answer.json, answer.html | Snapshot, cambios | matches.json | retrieval-diff.json |
| Campos clave | start, end, sha256 | version, age, hash | score, matched | delta_ndcg |
| Estados | answered, abstained | insert a delete | top k matches | conteo de regresiones |
| Guard | needs_review | error de versión obsoleta | k debe ser positivo | `--fail-on-regression` |

## Valores por defecto y números
type: defaults
from: projects/doc-qa-with-citations/API.md, projects/rag-freshness-pipeline/solution/cli.py, projects/semantic-notes-search/solution/cli.py, projects/retrieval-evaluation-lab/solution/main.py, phases/19-capstone-projects/08-production-rag-chatbot/docs/en.md, phases/19-capstone-projects/02-rag-over-codebase/docs/en.md

| Ajuste | Valor por defecto | Nota |
|---|---|---|
| `size` de chunk en Doc QA | 200 | `overlap` es 30 |
| `--max-age` | 3600 | La evidencia más vieja se salta |
| `--k` | 3 | CLIs de frescura, notas y eval |
| Límite de tamaño de nota | 100 KB | Las notas mayores lanzan un error |
| Grades de relevancia | 0..3 | Solo enteros |
| Pool de rerank | top-20 | Los top-5 van a synth |
| Objetivo de acierto de cache | 60-80% | Prefijos estables primero |
| Alerta de drift | 5% | Caída semanal de calidad de retrieval |

## Solución de problemas
type: troubleshooting
from: projects/doc-qa-with-citations/solution, projects/doc-qa-with-citations/README.md, projects/rag-freshness-pipeline/solution, projects/rag-freshness-pipeline/README.md, projects/semantic-notes-search/solution/cli.py, phases/19-capstone-projects/08-production-rag-chatbot/docs/en.md, phases/19-capstone-projects/02-rag-over-codebase/docs/en.md

| Síntoma | Causa | Arreglo |
|---|---|---|
| "unsupported model answer" | La cita no está en el chunk citado | Devuelve un span exacto y su chunk id |
| `state` es needs_review | La cita no tiene término de la query | Juzga la relevancia a mano |
| `state` es abstained | El retrieval no encontró chunks | Esperado para una query fuera de tema |
| "stale index version" | Otro writer confirmó primero | Lee el snapshot y pasa su versión |
| "duplicate document id" | Dos documentos entrantes comparten id | Haz los ids únicos |
| Sigue citando una política editada | El índice va detrás de la fuente | Vuelve a ingerir el corpus completo |
| "symlink notes are not supported" | La nota es un enlace | Usa un archivo regular en la carpeta |
| El código generado envenena los hits | Boilerplate en el corpus | márcalo "generated" y baja su peso |

## Métricas de ranking en código
type: concepts
from: projects/retrieval-evaluation-lab/solution/main.py, projects/semantic-notes-search/solution/main.py, projects/doc-qa-with-citations/solution/retrieval.py

- **Precision@k**: hits relevantes en el top k, dividido por k.
- **Recall@k**: hits relevantes divididos por todos los docs con grade mayor que 0.
- **RR**: 1 sobre el rank del primer doc relevante, si no 0.
- **nDCG**: DCG con gain `2 ** grade - 1` sobre el DCG ideal.
- **Sin juzgar**: docs en el top k sin etiqueta. Reciben gain cero.
- **IDF de notas**: `math.log((1 + len(terms)) / (1 + count)) + 1`.
- **Score de Doc QA**: suma de `(1 + math.log(bag[t]))` por un término IDF.

## Preguntas
type: qa
from: phases/19-capstone-projects/08-production-rag-chatbot/docs/en.md, phases/19-capstone-projects/02-rag-over-codebase/docs/en.md, projects/doc-qa-with-citations/README.md, projects/rag-freshness-pipeline/README.md

- **¿Por qué filtrar por rol primero?** La política de acceso debe sostenerse antes que cualquier score.
- **¿Por qué poner la pregunta al final?** El prompt de sistema y el contexto forman el prefijo en cache.
- **¿Qué toca un re-índice?** Solo los chunks cuyo texto cambió. Los edges cambian cuando cambian los imports.
- **¿Una cita válida prueba una respuesta?** No. Puede seguir siendo irrelevante o desactualizada.
- **¿Un refresh es una reescritura?** No. Mismo contenido con hora posterior solo actualiza la hora.

## Consejos
type: tips
from: phases/19-capstone-projects/08-production-rag-chatbot/docs/en.md, phases/19-capstone-projects/02-rag-over-codebase/docs/en.md

- Etiqueta 100 preguntas cross-repo con respuestas gold file:line.
- Mantén un golden set de 200 Q/A y 50 prompts adversarios.
- Rechaza cualquier afirmación sin un ancla `(repo/path:start-end)`.
- Re-indexa un push de 50 archivos en menos de 60 segundos.