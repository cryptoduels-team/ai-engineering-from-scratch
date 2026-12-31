---
id: text-workflow-desks
title: Text Workflow Desks
code: TW
subtitle: Clasifica correos, extrae tareas, reformula textos, agrupa opiniones y redacta registros de cambios para revisión.
hue: 200
sources: projects/inbox-triage-desk, projects/meeting-notes-to-actions, projects/plain-language-rewrite-desk, projects/feedback-theme-board, projects/changelog-writer-from-git
source_hash: 9a0e9b97988adf97
---

## Qué construye cada escritorio
type: concepts
from: projects/inbox-triage-desk/README.md, projects/meeting-notes-to-actions/README.md, projects/plain-language-rewrite-desk/README.md, projects/feedback-theme-board/README.md, projects/changelog-writer-from-git/README.md

- **Escritorio de triaje de inbox**: entra una carpeta .eml. Salen index.html, triage.json y borradores .eml sin enviar.
- **Notas de reunión a acciones**: entra notes.txt. Salen actions.json, actions.html y approved.csv.
- **Escritorio de reescritura a lenguaje llano**: entra un JSON de prosa. Salen Markdown aceptado y revision-decisions.json.
- **Tablero de temas de feedback**: entran feedback y temas en JSONL. Salen el tablero de evidencia y borradores de issue.
- **Generador de changelog desde Git**: entra un rango de Git. Salen release.md y un recibo release.json.
- **Runtimes**: Python 3.10 para inbox y meeting. Node 22.18 para rewrite. Go 1.22 para changelog.

## Ejecutar cada escritorio
type: command-table
span: 2
from: projects/inbox-triage-desk/README.md, projects/meeting-notes-to-actions/README.md, projects/plain-language-rewrite-desk/README.md, projects/feedback-theme-board/README.md, projects/changelog-writer-from-git/README.md

| Comando | Qué hace |
|---|---|
| `python3 scripts/project_test.py <project> --init <workspace>` | Crea un espacio de trabajo. La primera etapa falla |
| `python3 scripts/project_test.py <project> --all --solution --strict` | Comprueba la solución de referencia |
| `python3 main.py --input ./fixtures --out ./inbox-output` | Construye el escritorio de revisión de inbox |
| `python3 cli.py samples/notes.txt --today 2026-09-29 --output actions.json --html actions.html --csv approved.csv` | Propone acciones. Exporta solo filas aprobadas |
| `node cli.ts sample.json output` | Compara reescrituras. Escribe output/report.html |
| `node cli.ts sample.jsonl themes.json output` | Agrupa feedback en temas |
| `go run .` | Escribe un changelog desde una fixture de dos commits |

## Tubería del escritorio de inbox
type: architecture
from: projects/inbox-triage-desk/solution/main.py, projects/inbox-triage-desk/README.md

```arch
node | eml | 1,1 | Carpeta .eml | hasta 1 MB por archivo | store
node | parse | 2,1 | parse_message | texto plano, Message-ID | process
node | group | 3,1 | group_threads | References e In-Reply-To | process
node | tri | 4,1 | triage | reglas por frase y evidencia | process
node | draft | 4,2 | build_draft | respuesta X-Unsent | process
node | desk | 3,2 | index.html | orden por prioridad | client
node | json | 2,2 | triage.json | hilos y entradas | store
edge | eml | parse |
edge | parse | group |
edge | group | tri |
edge | tri | draft |
edge | draft | desk |
edge | desk | json |
```

## Bucle de revisión de reuniones
type: flow
from: projects/meeting-notes-to-actions/solution, projects/meeting-notes-to-actions/API.md, projects/meeting-notes-to-actions/README.md

1. **parse_notes**: lee las líneas `ACTION owner | due | task` con números de línea.
2. **proposals**: añade como propuestas las líneas `NAME will TASK by YYYY-MM-DD`.
3. **validate_action**: owner o due "?" añade `needs_owner` o `needs_date`.
4. **deduplicate**: casefold de owner, due y task. Fusiona sus líneas de origen.
5. **inbox**: da a cada acción un id de 16 hex derivado de SHA-256.
6. **Reviewer**: elige pendiente, aprobada o rechazada. Descarga decisions.json.
7. **Reejecución**: `--decisions decisions.json` exporta solo acciones aprobadas completas.

## Registro de cambios a partir de Git
type: annotated-code
lang: bash
from: projects/changelog-writer-from-git/README.md, projects/changelog-writer-from-git/solution/main.go, projects/changelog-writer-from-git/solution/integration.go

```bash
cd projects/changelog-writer-from-git/solution
go run . --repo <path> --from <rev> --to HEAD    # intervalo inmutable
go run . --input <file>                          # exportación delimitada por NUL
git log --format=%H%x00%s%x00%b%x00 FROM..TO     # formato de exportación
go run . --output release.md --receipt release.json  # archivos reutilizables
```

## Funciones del proyecto
type: task-table
from: projects/inbox-triage-desk/solution/main.py, projects/meeting-notes-to-actions/API.md, projects/plain-language-rewrite-desk/README.md, projects/feedback-theme-board/solution/main.ts, projects/changelog-writer-from-git/solution

| Tarea | Código |
|---|---|
| Clasificar un mensaje | `triage(message, rules)` |
| Escribir una respuesta sin enviar | `build_draft(message: dict, decision: dict)` |
| Publicar la lista de comprobación | `publish(actions, today)` |
| Medir un párrafo | `measures(text:string)` |
| Exportar texto aceptado | `exportRevisions(comparisons,value?)` |
| Emparejar un tramo de frase | `findEvidence(row: Feedback, phrase: string)` |
| Construir el tablero de temas | `buildBoard(rows: Feedback[], themes: Theme[])` |
| Renderizar notas de versión | `Release(label string, commits []Commit, max int)` |

## Referencia y elección del modelo
type: comparison
from: projects/inbox-triage-desk/README.md, projects/meeting-notes-to-actions/API.md, projects/plain-language-rewrite-desk/README.md, projects/feedback-theme-board/README.md, projects/feedback-theme-board/solution/cli.ts

| Factor | Inbox | Meeting | Rewrite | Feedback |
|---|---|---|---|---|
| Línea base | Reglas de frases explícitas | Líneas ACTION | Sustituciones de frases | Frases de palabras |
| Opción de modelo | `--provider-url` | Ninguna | Propuestas grabadas | `--suggest` |
| Salida del modelo | model-proposals.json | Ninguna | Propuesta del autor | themes.proposed.json |
| Puerta de revisión | Cada borrador necesita revisión | Decisión explícita | El autor acepta | Revisar antes de usar |
| Nunca hace | Enviar respuestas | Publicar tareas | Probar el significado | Publicar en un tracker |

## Valores por defecto y límites
type: defaults
from: projects/changelog-writer-from-git/solution/main.go, projects/inbox-triage-desk/solution/main.py, projects/feedback-theme-board/solution/main.ts, projects/feedback-theme-board/solution/cli.ts, projects/plain-language-rewrite-desk/solution/main.ts

| Ajuste | Valor por defecto | Nota |
|---|---|---|
| Opción Label | v0.2.0 | Título de la versión |
| Opción To | HEAD | Revisión final inclusiva |
| Commits por versión | 1000 | Más da presupuesto excedido |
| `--model` de Inbox | local-model | Solo proveedor opcional |
| Tamaño de mensaje | 1 MB | Por archivo .eml |
| Entrada de feedback | 2 MB | Máximo 10000 registros |
| Entrada de tema de modelo | 50 | Registros de feedback para `--suggest` |
| Palabra larga | 8 | Más letras cuenta como larga |

## Errores y arreglos
type: troubleshooting
from: projects/inbox-triage-desk/solution/main.py, projects/inbox-triage-desk/README.md, projects/meeting-notes-to-actions/solution/cli.py, projects/meeting-notes-to-actions/API.md, projects/plain-language-rewrite-desk/solution/main.ts, projects/feedback-theme-board/solution/main.ts, projects/changelog-writer-from-git/solution, projects/changelog-writer-from-git/README.md

| Síntoma | Causa | Arreglo |
|---|---|---|
| "Conflicting duplicate Message-ID" | Dos archivos comparten un id | Conserva una copia del mensaje |
| La categoría es incierta | Reglas en conflicto o ninguna coincide | Edita las frases en `--rules` |
| Estado del cuerpo `no-plain-body` | Mensaje solo HTML | Revísalo a mano |
| "unknown or stale action ids" | Las líneas de origen cambiaron | Regenera el inbox. Revisa de nuevo |
| "cannot approve missing owner or due date" | Owner o due es "?" | Rellénalo en las notas |
| "Resolve factual issues before accepting" | Cambiaron números o términos protegidos | Arregla primero la propuesta |
| "Provide 1 to 30 themes" | La lista de temas está vacía o es larga | Mantén 1 a 30 temas |
| "changelog: budget exceeded" | El rango tiene más de 1000 commits | Acota `--from` y `--to` |

## Reglas en código
type: concepts
from: projects/inbox-triage-desk/solution/main.py, projects/plain-language-rewrite-desk/solution/main.ts, projects/feedback-theme-board/solution/main.ts, projects/changelog-writer-from-git/solution

- **Prioridad del triaje**: action 0, uncertain 1, information 2.
- **Frases de acción**: please, can you, could you, confirm.
- **Reescrituras**: "in order to" a "to", "utilize" a "use", "prior to" a "before".
- **Duplicados**: mismo origen y texto en minúsculas NFKC cuentan una vez.
- **Orden de temas**: primero los de fuentes más distintas, luego id.
- **Grupos**: Breaking changes, Features, Fixes, Other.
- **Breaking**: un footer `BREAKING CHANGE:` o `!` tras el tipo.
- **Revert**: "This reverts commit" con un id de 40 hex.

## Preguntas
type: qa
from: projects/inbox-triage-desk/README.md, projects/meeting-notes-to-actions/API.md, projects/plain-language-rewrite-desk/README.md, projects/feedback-theme-board/README.md, projects/changelog-writer-from-git/README.md

- **¿El escritorio de inbox envía correo?** No. Nunca se conecta a un buzón.
- **¿Qué queda sin asignar en las notas?** Sugerencias fuera de las dos gramáticas.
- **¿Las comprobaciones de reescritura prueban hechos?** No. Son salvaguardas léxicas. El autor revisa el significado.
- **¿Los conteos de fuente miden demanda?** No. Las etiquetas no son personas verificadas ni tamaño de mercado.
- **¿Qué hash admite el changelog?** Ids de commit SHA-1. SHA-256 necesita una extensión.

## Consejos
type: tips
from: projects/inbox-triage-desk/README.md, projects/meeting-notes-to-actions/README.md, projects/feedback-theme-board/README.md, projects/changelog-writer-from-git/README.md

- Anota el resultado esperado antes de ejecutar tu propia exportación.
- Mantén la entrada junto a la salida para que otros puedan reproducirla.
- Lee el recibo JSON y prueba una entrada nueva antes de integrar.
- Los proveedores remotos necesitan HTTPS. HTTP funciona solo en loopback.
- Lee integration.go después de las etapas centrales.