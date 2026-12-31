---
id: personal-organizer-agents
title: Personal Organizer Agents
code: PO
subtitle: Cinco proyectos de organización personal: ejecución, entradas, salidas, archivos de revisión y comprobaciones.
hue: 152
sources: projects/bookmark-path-organizer, projects/calendar-focus-planner, projects/download-folder-sort-desk, projects/field-notes-map-builder, projects/catalog-record-linker
source_hash: 4017cd6c40080599
---

## Proyectos Node lado a lado
type: comparison
span: 2
from: projects/bookmark-path-organizer/README.md, projects/bookmark-path-organizer/solution/cli.ts, projects/calendar-focus-planner/README.md, projects/calendar-focus-planner/solution/cli.ts, projects/field-notes-map-builder/README.md, projects/field-notes-map-builder/solution/cli.ts

| Factor | Bookmark Path Organizer | Calendar Focus Planner | Field Notes Map Builder |
|---|---|---|---|
| Construye | Página de ruta de lectura | Plan de foco y propuestas ICS | GeoJSON y un mapa esquemático |
| Entrada | árbol `bookmarks`, `topics` | `sample.ics`, `tasks.json`, un día | `observations`, `radiusMeters` |
| Salidas | `bookmarks.json`, `progress.json`, `report.html` | `focus.ics`, `plan.json`, `plan.html` | `observations.geojson`, `groups.json`, `report.html` |
| Archivo de revisión | tercer argumento `progress.json` | ninguno | tercer argumento `group-review.json` |
| Nunca hace | Traer enlaces | Cambiar el calendario de una cuenta | Descargar fotos ni tiles |

## Proyectos Python lado a lado
type: comparison
from: projects/download-folder-sort-desk/README.md, projects/download-folder-sort-desk/solution/cli.py, projects/catalog-record-linker/README.md, projects/catalog-record-linker/solution/cli.py

| Constructor | Download Folder Sort Desk | Catalog Record Linker |
|---|---|---|
| Construye | Plan de archivado y grupos de duplicados | Crosswalk y catálogo fusionado |
| Entrada | `folder`, `occupied` | `left_csv`, `right_csv`, `threshold` |
| Salidas | `moves.json`, `duplicates.json`, `review.html` | `crosswalk.csv`, `merged-catalog.json`, `review.html` |
| Archivo de revisión | `--decisions decisions.json` | `--decisions decisions.json` |
| Nunca hace | Mover un archivo | Fusionar solo por similitud |

## Corre la referencia
type: command-table
span: 2
from: projects/bookmark-path-organizer/README.md, projects/calendar-focus-planner/README.md, projects/calendar-focus-planner/solution/cli.ts, projects/download-folder-sort-desk/README.md, projects/catalog-record-linker/README.md, projects/field-notes-map-builder/README.md

| Comando | Qué hace |
|---|---|
| `node cli.ts sample.json output` | Organizador de bookmarks o mapa de field notes |
| `node cli.ts <input.json> <dir> <review.json>` | Vuelve a correr con tu revisión descargada |
| `node cli.ts sample.ics tasks.json 2026-10-14 output 10` | Plan del calendario con buffer de 10 minutos |
| `python3 cli.py samples/input.json --output demo-output` | Mesa de clasificación de descargas o linker de catálogo |
| `python3 cli.py <input.json> --output <dir> --decisions decisions.json` | Aplica tus aprobaciones |
| `python3 scripts/project_test.py <project> --all --solution --strict` | Califica la referencia |

## Pasos del planificador de calendario
type: flow
from: projects/calendar-focus-planner/solution/main.ts, projects/calendar-focus-planner/solution/cli.ts, projects/calendar-focus-planner/README.md

1. **CLI**: pone la ventana de 09:00 a 17:00 UTC en el día dado.
2. **parseCalendar**: necesita `UID`, `DTSTART` y `DTEND`. Salta eventos cancelados y transparentes.
3. **availableSlots**: añade el buffer alrededor de los eventos, une solapamientos y luego lista los huecos.
4. **schedule**: ordena las tareas por prioridad y luego por id.
5. **schedule**: mete cada tarea en el primer hueco lo bastante largo.
6. **schedule**: lista una tarea que no cabe en ningún hueco como unscheduled con motivo.
7. **exportCalendar**: escribe propuestas en `focus.ics` para importación manual.

## Mesa de clasificación de descargas
type: architecture
from: projects/download-folder-sort-desk/solution/main.py, projects/download-folder-sort-desk/solution/cli.py, projects/download-folder-sort-desk/API.md

```arch
node | in | 1,1 | input.json | carpeta, ocupado | client
node | inv | 2,1 | inventory() | path, size, sha256 | process
node | cat | 3,1 | categorize() | scores, evidencia | process
node | plan | 3,2 | plan_moves() | destination, duplicate_groups | process
node | rev | 2,2 | review_plan() | huella y aprobación | process
node | out | 1,2 | moves.json | para un gestor de archivos | store
edge | in | inv | carpeta
edge | inv | cat | registros
edge | cat | plan | categoría
edge | plan | rev | plan
edge | rev | out | movimientos aprobados
```

## Reglas de puntuación
type: concepts
from: projects/bookmark-path-organizer/solution/main.ts, projects/download-folder-sort-desk/API.md, projects/catalog-record-linker/API.md, projects/field-notes-map-builder/solution/main.ts, projects/field-notes-map-builder/README.md

- **Puntaje de topic de bookmark**: una palabra clave en un título suma 3. Una palabra clave en las notas suma 1.
- **Duplicados de bookmark**: la misma URL tras quitar el fragmento. Los query strings siguen contando.
- **Categoría de archivo**: una extensión conocida suma 3. Las palabras workshop y handout suman 1 a documentos.
- **Colisiones de archivo**: un destino ocupado recibe `-2`, `-3` antes del sufijo, sin distinción de mayúsculas.
- **Puntaje de par de catálogo**: Jaccard de títulos por 0.8 más Jaccard de creadores por 0.2.
- **Observaciones cercanas**: `distanceMeters()` usa una tierra esférica de radio 6371008.8 m.
- **Grupos del mapa**: pares dentro del radio se unen en un componente conexo.

## Valores por defecto y límites
type: defaults
from: projects/calendar-focus-planner/solution/cli.ts, projects/calendar-focus-planner/solution/main.ts, projects/catalog-record-linker/API.md, projects/bookmark-path-organizer/solution/main.ts, projects/field-notes-map-builder/solution/main.ts, projects/download-folder-sort-desk/solution/main.py

| Ajuste | Defecto | Nota |
|---|---|---|
| Buffer de calendario en minutos | 10 | rango permitido 0 a 120 |
| Carpeta de salida del calendario | `focus-output` | cuarto argumento de CLI |
| Máximo de tareas | 100 | minutos 5 a 480, prioridad 1 a 5 |
| `threshold` | 0.25 | finito, de 0 a 1 |
| Anidación de carpetas | 32 | árboles de bookmarks más profundos fallan |
| Radio | 0..1000000 | metros |
| `approved` | `False` | cada movimiento planificado arranca sin aprobar |
| `schema_version` | 1 | en `moves.json` y `merged-catalog.json` |

## Mensajes de error y arreglos
type: troubleshooting
from: projects/calendar-focus-planner/solution/main.ts, projects/calendar-focus-planner/README.md, projects/download-folder-sort-desk/solution/main.py, projects/download-folder-sort-desk/solution/cli.py, projects/bookmark-path-organizer/solution/main.ts, projects/catalog-record-linker/solution/main.py, projects/field-notes-map-builder/solution/main.ts

| Síntoma | Causa | Arreglo |
|---|---|---|
| `Expand recurrence and timezone values to UTC before importing` | `RRULE` o `TZID` en el ICS | Expande los eventos primero en el exporter |
| `Event needs UID, DTSTART and DTEND` | Fin implícito o `DURATION` | Escribe un `DTEND` explícito |
| `stale approval: source content or destination plan changed` | Archivos o plan cambiaron tras la revisión | Usa el nuevo `decisions.json` |
| `output must be outside the input folder` | Salida dentro de la carpeta escaneada | Elige otra ruta de salida |
| `Progress order must contain every current id exactly once` | Los bookmarks cambiaron tras la descarga | Corre sin el tercer argumento |
| `one-to-one match violated` | Un registro aceptado dos veces | Acepta cada registro en un solo par |

## Escribe un archivo de revisión
type: task-table
from: projects/field-notes-map-builder/solution/main.ts, projects/bookmark-path-organizer/solution/main.ts, projects/download-folder-sort-desk/README.md, projects/catalog-record-linker/API.md

| Tarea | Código |
|---|---|
| Separar un grupo del mapa | `"decisions": {"<id>": "keep-separate"}` |
| Mantener un grupo del mapa | `"decisions": {"<id>": "keep-group"}` |
| Guardar el orden de lectura | `"order": [...], "completed": [...]` |
| Aprobar movimientos de archivo | `"approved": ["<path>"]` |
| Aceptar un par de catálogo | `"match": true, "values": {}` |
| Versionar una revisión Node | `"schemaVersion": 1` |

## Ejemplos trabajados
type: qa
from: projects/calendar-focus-planner/solution/sample.ics, projects/calendar-focus-planner/solution/tasks.json, projects/calendar-focus-planner/solution/main.ts, projects/bookmark-path-organizer/solution/sample.json, projects/download-folder-sort-desk/README.md, projects/download-folder-sort-desk/solution/samples/input.json, projects/catalog-record-linker/README.md

- **¿Por qué la muestra está ocupada de 09:20 a 11:10?** Dos eventos se solapan y el buffer de 10 minutos los ensancha.
- **¿Qué tarea no cabe?** `deep` necesita 120 minutos. Ningún hueco es tan largo.
- **¿Por qué agrupan `map-1` y `map-2`?** Ambas URLs dan el mismo documento tras normalizar.
- **¿A dónde va `handout.txt`?** `documents/handout.txt` está ocupado, así que recibe `-2`.
- **¿Se fusionan `left:map-1` y `right:r-7`?** Solo tras aceptar el par. Ningún registro se descarta.

## Consejos
type: tips
from: projects/calendar-focus-planner/README.md, projects/download-folder-sort-desk/README.md, projects/catalog-record-linker/README.md, projects/field-notes-map-builder/README.md, projects/bookmark-path-organizer/README.md

- Un `DTEND;VALUE=DATE` de todo el día es exclusivo. El 14 de octubre termina en `20261015`.
- Un gestor de archivos debe recomprobar la identidad justo antes de un movimiento. El plan no es una transacción.
- `ready` significa que las fusiones aceptadas no tienen conflictos abiertos. No significa que se leyera cada par.
- GeoJSON usa orden longitud y luego latitud.
- El importador de bookmarks lee el árbol JSON de carpetas, no el HTML del navegador.
- Prueba al menos una entrada nueva tuya antes de integrar una herramienta.
