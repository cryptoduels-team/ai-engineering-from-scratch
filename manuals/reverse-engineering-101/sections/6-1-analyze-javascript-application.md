# analyze-javascript-application y el grafo de la aplicación

> rea parsea los seis archivos de ledger-desk sin ejecutarlos y devuelve un registro derivado cuyo grafo tiene 42 nodos y 59 aristas, cada una con su propia autoridad.

Tienes una aplicación pequeña estilo Electron, seis archivos en `capture/fixtures/js-app/`. Quieres el mapa antes de leer código: qué renderer habla con qué handler del proceso principal, y qué sale de la máquina. El análisis responde eso sin Ghidra y sin ejecutar una línea de la aplicación. Al terminar esta sección puedes correr el análisis, leer el registro y su grafo, y paginar un resultado grande con `inspect-analysis-view`.

## El comando y el registro

El comando CLI es `rea analyze-javascript-application PATH`. El `rea analyze PATH` simple llega al mismo código. Elige este workflow para un directorio o un archivo `.asar` cuando no das ni `--provider` ni `--snapshot` {{cli Run a command}}.

Las entradas son `input_path`, `format` como `auto`, `asar` o `directory`, e `integrity_policy`. La entrada opcional `source_paths` nombra archivos inventariados exactos. rea analiza entonces solo esos archivos, y las relaciones de los otros archivos quedan desconocidas.

Cuatro límites de recursos son opcionales. `max_heap_mb` es 1024 MiB por defecto, y `analysis_timeout_ms` es 300,000 ms por defecto. `max_semantic_nodes` es 100,000 por defecto, y `max_semantic_nodes_per_file` es 20,000. Sobre MCP, también puedes fijar `detail` a `complete` o `summary`. El parser es `@babel/parser`. Corre con `errorRecovery` encendido, y no adjunta comentarios.

```listing
title: la cabeza del registro analyze_javascript_application
source: capture/out/15-js-app.json
lang: json
note: El kit conservó el registro sin graph ni semantic_graph, con --filter-output. Los campos del resultado siguen.
---
{
  "evidence_id": "ev_14bd1d1e…",
  "subject": {
    "name": "js-app",
    "digest": {
      "sha256": "bb9f726c…"
    },
    "local_path": "$CAPTURE/fixtures/js-app",
    "format": "directory",
    "architecture": null
  },
  "provider": {
    "id": "rea-javascript-application",
    "name": "REA JavaScript application analyzer",
    "version": "1"
  },
  "analysis_profile": null,
  "predicate_type": "rea.javascript-application-analysis",
  "operation": "analyze_javascript_application",
  "parameters": {
    "format": "auto",
    "integrity_policy": "fail"
  },
```

Este es un registro Evidence como los de la Parte 5, con tres diferencias de un dossier de Ghidra. El proveedor es rea misma, `rea-javascript-application` versión `1`. La confidence es `derived`, porque rea computó relaciones desde la sintaxis, y la authority es `shipped-artifact`, porque los seis archivos en disco son la fuente. El subject es el directorio, con el SHA-256 `bb9f726c…` de su inventario como digest. El `normalized_result` tiene once campos: `input_path`, `format`, `root_artifact_sha256`, `inventory_manifest_id`, `inventory_graph_sha256`, `integrity_contradictions`, `graph`, `summary`, `statistics`, `limitations` y `semantic_graph`. Un duodécimo campo, `source_selection`, está presente solo cuando la petición nombra `source_paths`.

```listing
title: el summary y las statistics de ledger-desk
source: capture/out/15-js-app.json
lang: json
note: Los conteos de utility-process y native-addon, todos cero, están cortados.
---
"summary": {
  "browser_windows": 1,
  "explicit_web_preferences": 3,
  "preload_entrypoints": 1,
  "context_bridge_apis": 1,
  "exposed_api_members": 3,
  "ipc": {
    "operations": 6,
    "literal_channels": 3,
    "dynamic_channel_operations": 0,
    "renderer_transmissions": 3,
    "renderer_listeners": 0,
    "main_handlers": 3,
    "paired_renderer_transmissions": 3,
    "ambiguous_renderer_transmissions": 0,
    "unpaired_literal_renderer_transmissions": 0
  },
  …
},
"statistics": {
  "relevant_files": 6,
  "nested_asar_containers": 0,
  "text_bytes_read": 2888,
  "invalid_utf8_files": 0,
  "parsed_javascript_files": 4,
  "skipped_javascript_files": 0,
  "visited_ast_nodes": 424,
  "findings": 25,
  "modules": 0,
  "parse_failures": 0
},
```

Comprueba los números contra la fuente en `capture/fixtures/js-app/`. `main.js` crea un `BrowserWindow` con tres `webPreferences` explícitas, `preload`, `contextIsolation` y `nodeIntegration`. `preload.js` expone una API `contextBridge`, `ledger`, con tres miembros. Las seis operaciones IPC son los dos `invoke` y un `send` en `preload.js`, y los dos `handle` y un `on` en `main.js`. Usan tres canales literales, y cada canal está pareado.

Cuatro de los seis archivos son JavaScript, se visitaron 424 nodos AST, y ningún archivo falló al parsearse. `skipped_javascript_files` es 0, así que ningún archivo JavaScript quedó fuera por tamaño o por un límite de recursos. Cuando ese conteo está arriba de 0, el grafo está incompleto, y el conteo te dice en cuántos archivos. `modules` cuenta módulos del bundler, y esta aplicación no tiene bundle. Mientras el comando corrió, rea escribió diecinueve eventos de progreso a stderr, del inventario al hash final del registro. Los eventos también muestran la separación entre los archivos. rea lee `index.html` y `package.json` solo para metadata, y parsea los cuatro archivos JavaScript.

```listing
title: cinco de los diecinueve eventos de progreso
source: capture/out/00-commands.txt
lang: text
note: Los eventos 1, 3, 4, 5 y 19 de la primera llamada analyze-javascript-application. Los otros catorce están cortados.
---
[stderr] {"rea_progress":{"phase":"analyze_javascript_application","completed":0,"total":1,"message":"Inventorying and parsing application artifacts","sequence":1}}
…
[stderr] {"rea_progress":{"phase":"parse_javascript_sources","completed":0,"total":1,"message":"Processing 6 selected application files","sequence":3}}
[stderr] {"rea_progress":{"phase":"process_javascript_artifact_metadata","completed":0,"total":1,"message":"Processing metadata for index.html (1/6)","sequence":4}}
[stderr] {"rea_progress":{"phase":"parse_javascript_source","completed":0,"total":1,"message":"Parsing and projecting ledger.js (2/6)","sequence":5}}
…
[stderr] {"rea_progress":{"phase":"analyze_javascript_application","completed":1,"total":1,"message":"Application graph and Electron boundaries reconstructed","terminal":true,"sequence":19}}
```

## El grafo

**Application graph:** el modelo neutral del proveedor de una aplicación como nodos y aristas dirigidas, con un bloque de evidencia en cada arista. La documentación fija dos reglas. El grafo se construye solo desde la sintaxis. No lee archivos y no hace llamadas CDP, no ejecuta JavaScript, y no tiene clases de nodo para una aplicación {{jsgraph JavaScript Application Graph}}.

Las aristas usan un set fijo de relaciones dirigidas: `contains`, `loads`, `imports`, `maps_to`, `exposes`, `sends`, `invokes`, `handles`, `calls`, `persists_to`, `observed_as` y `changed_from` {{jsgraph Entities and relationships}}.

El grafo de ledger-desk en `15-js-app-graph.json` tiene 42 nodos y 59 aristas. Su propio coverage es `complete`, y no omite nada. Cada uno de los cuatro módulos fuente registra el SHA-256 de su propio archivo como `source_sha256`. Ese digest es el que `00-fixtures.txt` lista para el archivo, así que puedes emparejar un módulo con sus bytes sin el digest del directorio.

| Clase de nodo | Conteo | En ledger-desk |
|---|---|---|
| `javascript-module` | 11 | los cuatro archivos como módulos, más `electron`, `node:path` y `./ledger` como se requieren |
| `javascript-expression` | 9 | tres pasos (exposición, cierre, llamada terminal) para cada uno de los tres miembros del bridge `ledger.percentChange`, `ledger.gradeLabel` y `ledger.log` |
| `javascript-asset` | 4 | `main.js`, `preload.js`, `renderer.js`, `ledger.js` por digest de contenido |
| `artifact` | 3 | el directorio raíz, `package.json`, `index.html` |
| `ipc-channel` | 3 | `ledger:percent-change`, `ledger:grade-label`, `ledger:log` |
| `ipc-handler` | 3 | los dos `ipcMain.handle` y el único `ipcMain.on` en `main.js` |
| `electron-renderer` | 2 | `index.html`, visto desde `loadFile` y desde la referencia HTML |
| `package`, `electron-main`, `browser-window`, `electron-preload`, `context-bridge-api`, `endpoint`, `storage` | 1 cada uno | `ledger-desk`, `main.js`, `BrowserWindow@8:17-16:4`, `preload.js`, `ledger`, `/api/ledger/latest`, `ledger:latest` |

| Relación | Conteo | Evidencia en las aristas |
|---|---|---|
| `contains` | 19 | 7 observadas desde bytes del artifact, 8 observadas desde el AST, 4 inferidas |
| `imports` | 11 | inferidas |
| `maps_to` | 8 | inferidas |
| `loads` | 5 | inferidas |
| `calls` | 4 | inferidas: un `fetch` al endpoint, y una arista de paso en cada una de las tres rutas de llamada del bridge |
| `invokes` | 4 | inferidas |
| `handles` | 3 | inferidas |
| `sends`, `exposes` | 2 cada una | inferidas |
| `persists_to` | 1 | inferida, `localStorage.setItem` |

Cada arista dice cómo se obtuvo. Un hecho del AST tiene authority `ast-static-analysis`, state `observed`, confidence `exact`, y un rango fuente. Una relación tiene authority `static-relationship-inference`, state `inferred`, y confidence `high` por defecto. La documentación dice la regla para las aristas de Electron: `loads`, `exposes`, `invokes`, `handles` e `imports` quedan como inferencias estáticas {{jsgraph Entities and relationships}}. Siempre lleva la limitation `Static syntax does not prove that this relationship executes at runtime.`

```listing
title: una arista invokes, de preload.js al handler en main.js
source: capture/out/15-js-app-graph.json
lang: json
note: La referencia del artifact, el extractor, el coverage y las limitations de la arista están cortados.
---
{
  "source_node_id": "jag_node_c239425e…",
  "target_node_id": "jag_node_36721459…",
  "relation": "invokes",
  "properties": {
    "channel": "ledger:grade-label",
    "pairing_basis": "unique-exact-literal-channel",
    "handler_path": "main.js",
    "handler_operation": "handle"
  },
  "evidence": {
    "authority": "static-relationship-inference",
    "state": "inferred",
    "confidence": "high",
    …
    "location": {
      "available": true,
      "value": {
        "kind": "source-range",
        "source": "preload.js",
        "start": {
          "line": 7,
          "column": 25
        },
        "end": {
          "line": 7,
          "column": 72
        }
      }
    },
    …
```

La línea 7 de `preload.js`, columnas 25 a 72, es `ipcRenderer.invoke("ledger:grade-label", score)`. La arista pareea esta llamada con el `ipcMain.handle` en `main.js`, porque el canal es un literal exacto que aparece una vez en cada lado. Es `inferred`, no `observed`, porque nada corrió. El mismo pareo sería `ambiguous` si dos handlers usaran el canal, y los nombres de canal dinámicos no reciben ninguna arista de pareo. [La figura](#fig-6-1) dibuja el grafo con los nombres de archivo y de canal de la captura.

```figure
id: fig-6-1
kind: tree
title: el grafo de la aplicación de ledger-desk
claim: El grafo linkea el punto de entrada del package a tres handlers IPC y un endpoint de red, y cada arista nombra si fue observada o inferida.
caption: Lee desde arriba a la izquierda. Las olive son el código propio de la aplicación, la grey el endpoint de red, y la teal el storage del browser. Los nombres de relación se sientan sobre las flechas. Los nueve nodos `javascript-expression` de paso de las tres rutas de llamada del bridge no están dibujados. De capture/out/15-js-app-graph.json.
```

## Vistas sobre un registro grande

Seis archivos dan un registro de cerca de 200 KB. La documentación advierte que para una aplicación real el Evidence completo puede alcanzar cientos de megabytes {{cli Run a command}}.

`inspect-analysis-view` lee una vista de un registro que ya existe, sin correr el análisis otra vez. Su entrada es un `source` y un `view`. El source es el registro completo inline, o una referencia a un registro que retiene la sesión MCP. La view es un summary, una página de una colección, o un módulo. La captura pidió el summary y los primeros 32 ítems de la colección `modules`.

Cada vista es un registro Evidence propio, del proveedor `rea-analysis-view`. El id del padre está en `parameters.parent_evidence_id` y en `evidence_links`, así que la cadena de la vista al análisis es explícita.

```listing
title: el bloque de coverage del summary view
source: capture/out/15-js-app-view-summary.json
lang: json
note: Las doce familias semánticas, todas partial, están cortadas.
---
"coverage": {
  "application": {
    "status": "complete",
    "truncated": false,
    "omitted_count": 0,
    "limits": []
  },
  …
  "application_unknowns": 0,
  "semantic_unknowns": 118
},
"limitation_count": 7
```

El grafo de la aplicación está completo. El grafo semántico, el segundo grafo del registro, no lo está. Su coverage status es `unknown`, cada una de sus doce familias es `partial`, y quedan 118 unknowns semánticos. La vista lista ese hecho entre sus `unknowns` como `semantic_graph.coverage.status is unknown`. Esta es la regla de [los unknowns residuales](#s-residual-unknowns-and-coverage) en una segunda forma. Un grafo que dice que es partial es más útil que un grafo que no dice nada.

```listing
title: la página de modules, ítems y coverage
source: capture/out/15-js-app-view-modules.json
lang: json
note: Trece de los quince ítems están cortados.
---
"items": [
  {
    "node_id": "jag_node_0fc7e361…",
    "kind": "javascript-asset",
    "path": "main.js"
  },
  {
    "node_id": "jag_node_19e7e901…",
    "kind": "javascript-module",
    "path": "main.js"
  },
  …
"coverage": {
  "status": "page",
  "examined": 15,
  "total": 15,
  "next_offset": null,
  "exhausted": true
},
```

Una página dice cuánto de la colección cubre: 15 de 15 ítems aquí, sin next offset. Para un registro con miles de módulos leerías `next_offset` y preguntarías otra vez. Un último detalle ata esta sección al [registro Evidence](#s-the-evidence-record). Ambos registros de vista llevan el path de la aplicación dentro de `normalized_result` y `locations`. El `$CAPTURE` enmascarado de la captura por tanto cambia sus ids, y tu propia corrida mostrará ids diferentes para las mismas vistas.

```takeaways
- Corre `rea analyze-javascript-application PATH --format json` y guarda el registro completo en un archivo.
- Lee `summary.ipc` y las aristas `invokes` y `handles` antes de abrir un archivo fuente.
- Trata cada arista `inferred` como una hipótesis hasta que una corrida o una prueba la confirme.
- Pagina un registro grande con `inspect-analysis-view` en lugar de leerlo entero.
```

Sources: src/cli/electronCommands.ts, src/domain/javascript/javascriptApplicationAnalysis.ts, src/domain/javascript/javascriptAnalysisResourceControls.ts, src/domain/javascript/javascriptSourceParser.ts, src/contracts/javascript/electronToolContracts.ts, src/contracts/analysisViewToolContracts.ts, src/application/javascript/JavaScriptArtifactGraphEvidence.ts, src/domain/javascript/javascriptSourceSelection.ts at rea-agents-6.7.0 (27dc42d); rea docs/cli.md, docs/javascript-application-graph.md, docs/javascript-artifact-reconstruction.md (Select sources before analysis, What is reconstructed), docs/mcp-contracts.md; capture/README.md; capture/fixtures/js-app/main.js, preload.js, renderer.js, ledger.js, index.html, package.json; capture/out/00-commands.txt, 15-js-app.json, 15-js-app-graph.json, 15-js-app-view-summary.json, 15-js-app-view-modules.json