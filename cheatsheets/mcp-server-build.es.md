---
id: mcp-server-build
title: Building an MCP Server
code: BM
subtitle: Valida y procesa llamadas en un servidor MCP 2026-07-28 sin estado. Herramientas, recursos, prompts, caché y políticas.
hue: 172
sources: phases/13-tools-and-protocols/07-building-an-mcp-server, phases/13-tools-and-protocols/10-mcp-resources-and-prompts, phases/13-tools-and-protocols/28-mcp-tool-contracts-and-content, phases/19-capstone-projects/13-mcp-server-with-registry, projects/memory-server
source_hash: 04ba5f070c3f22cc
---

## Corre los servidores de la lección
type: task-table
from: phases/13-tools-and-protocols/07-building-an-mcp-server/docs/en.md, phases/13-tools-and-protocols/07-building-an-mcp-server/code/main.py, phases/13-tools-and-protocols/10-mcp-resources-and-prompts/docs/en.md, phases/13-tools-and-protocols/28-mcp-tool-contracts-and-content/docs/en.md, phases/19-capstone-projects/13-mcp-server-with-registry/docs/en.md

| Tarea | Código |
|---|---|
| Sirve en stdio | `python3 main.py` |
| Corre la demo finita | `python3 main.py --demo` |
| Corre el port a TypeScript | `npx tsx main.ts --demo` |
| Corre las pruebas de la lección | `python3 -m unittest discover tests -v` |
| Construye una petición con `_meta` | `make_request(2, "tools/list")` |
| Corre el modelo del capstone | `python3 code/main.py` |
| Verifica el TypeScript del capstone | `npm run typecheck` |

## El bucle de despacho
type: flow
from: phases/13-tools-and-protocols/07-building-an-mcp-server/docs/en.md, phases/13-tools-and-protocols/07-building-an-mcp-server/code/main.py

1. **serve_stdio**: Lee una línea de stdin. JSON malo da `-32700`.
2. **dispatch**: Sin `id` significa notificación. El servidor no envía respuesta.
3. **validate_request**: Verifica `params._meta` para versión y capabilities.
4. **HANDLERS**: Enruta por `method`. Un método desconocido da `-32601`.
5. **complete**: Agrega `resultType` y serverInfo al resultado del manejador.
6. **serve_stdio**: Escribe una línea JSON a stdout, vacía el búfer, olvida los metadatos.

## Valida y envuelve cada petición
type: annotated-code
lang: python
from: phases/13-tools-and-protocols/07-building-an-mcp-server/code/main.py

```python
meta = params.get("_meta")                     # -32602 si falta
requested = meta.get(VERSION_KEY)              # clave protocolVersion
if requested not in SUPPORTED_VERSIONS:
    raise RpcProblem(-32022, "Unsupported protocol version",
        {"requested": requested, "supported": SUPPORTED_VERSIONS.copy()})
if not isinstance(meta.get(CAPABILITIES_KEY), dict):
    raise RpcProblem(-32602, f"{CAPABILITIES_KEY} is required")
result = {"resultType": "complete", **payload,
    "_meta": {SERVER_INFO_KEY: SERVER_INFO.copy()}}
if ttl_ms is not None:                         # listas, lecturas, descubrimiento
    result["ttlMs"] = ttl_ms
    result["cacheScope"] = cache_scope         # por defecto "private"
```

## Registra una herramienta y su ejecutor
type: annotated-code
lang: python
from: phases/13-tools-and-protocols/07-building-an-mcp-server/code/main.py

```python
TOOL_EXECUTORS = {"notes_search": exec_notes_search}  # nombre a función
def handle_tools_list(params):
    return complete({"tools": sorted(TOOLS, key=lambda tool: tool["name"])},
                    ttl_ms=60_000, cache_scope="public")
def handle_tools_call(params):
    executor = TOOL_EXECUTORS.get(name)
    if executor is None:                      # resultado, no error RPC
        return complete({"content": [...], "isError": True})
    try:
        return complete({"content": executor(arguments), "isError": False})
    except (KeyError, TypeError, ValueError) as exc:
        return complete({"content": [...], "isError": True})
```

## Herramienta, recurso o prompt
type: comparison
from: phases/13-tools-and-protocols/10-mcp-resources-and-prompts/docs/en.md

| Factor | Herramienta | Recurso | Prompt |
|---|---|---|---|
| Intención | Realizar una operación | Leer contenido en una URI | Iniciar un flujo de mensajes |
| Quién elige | Modelo o aplicación | Host, aplicación o usuario | Usuario a través del UI del host |
| Resultado | Resultado estructurado de acción | Contenido de texto o binario | Mensajes de prompt |
| Métodos | `tools/list`, `tools/call` | `resources/list`, `resources/read` | `prompts/list`, `prompts/get` |
| Ejemplo | `delete_note` | `notes://note-1` | `review_note` |

## Consejos
type: tips
from: phases/13-tools-and-protocols/07-building-an-mcp-server/docs/en.md, phases/13-tools-and-protocols/10-mcp-resources-and-prompts/docs/en.md, phases/13-tools-and-protocols/28-mcp-tool-contracts-and-content/docs/en.md, phases/19-capstone-projects/13-mcp-server-with-registry/docs/en.md, projects/memory-server/solution

- Usa `cacheScope: "private"` para datos de usuario. Usa `ttlMs: 0` para secretos.
- Rechaza descriptores que reflejen `password`, `secret`, `token` o `authorization`.
- Acota cuerpos de petición. El memory server envía 413 sobre 50000 bytes.

## Sugerencias de caché en las lecciones
type: defaults
span: 1
from: phases/13-tools-and-protocols/07-building-an-mcp-server/code/main.py, phases/13-tools-and-protocols/10-mcp-resources-and-prompts/code/main.py, phases/13-tools-and-protocols/28-mcp-tool-contracts-and-content/code/main.py, phases/19-capstone-projects/13-mcp-server-with-registry/code/main.py

| Ajuste | Valor por defecto | Nota |
|---|---|---|
| ttl de `server/discover` | 3_600_000 | ms, `cacheScope` public |
| ttl de `tools/list` | 60_000 | public. El capstone usa private |
| ttl de `resources/list` | 10_000 | Lección 07, private |
| ttl de `resources/read` | 5_000 | Lección 07, private |
| ttl de `prompts/list` | 600_000 | Lección 10, public |
| `cache_scope` | private | Valor por defecto de `complete()` en la lección 07 |
| `limit` de `notes_search` | 10 | Entero de 1 a 50 |
| `MAX_TOOL_LIST_PAGES` | 100 | Tope de páginas del cliente en la lección 28 |

## Códigos de error
type: troubleshooting
from: phases/13-tools-and-protocols/07-building-an-mcp-server/docs/en.md, phases/13-tools-and-protocols/07-building-an-mcp-server/code/main.py, phases/13-tools-and-protocols/10-mcp-resources-and-prompts/docs/en.md, phases/13-tools-and-protocols/28-mcp-tool-contracts-and-content/docs/en.md

| Síntoma | Causa | Arreglo |
|---|---|---|
| `-32700` Error de análisis | La línea no es JSON | Envía un objeto JSON por línea |
| `-32600` Petición inválida | Sin `jsonrpc` 2.0 o sin método | Arregla el sobre |
| `-32602` params inválidos | Falta `params._meta` | Envía versión y capabilities cada vez |
| `-32022` | Versión no soportada | Reintenta con una versión de `supported` |
| `-32601` | El método no está en `HANDLERS` | Agrega el manejador o arregla el nombre |
| `-32602` en `resources/read` | URI desconocida o inválida | Nunca devuelvas una lectura vacía |
| HTTP `400` y `-32020` | La cabecera `Mcp-Param-*` difiere del cuerpo | Rechaza antes del despacho |
| Falla el análisis del cliente | Logs en stdout | Escribe diagnósticos a stderr |

## Contratos de herramienta
type: concepts
from: phases/13-tools-and-protocols/28-mcp-tool-contracts-and-content/docs/en.md, phases/13-tools-and-protocols/28-mcp-tool-contracts-and-content/code/main.py

- **inputSchema**: JSON Schema. Sin `$schema`, el dialecto es 2020-12.
- **Sin argumentos**: `{"type": "object", "additionalProperties": false}`.
- **outputSchema**: Opcional. Una vez publicado, cada resultado lleva `structuredContent` conforme.
- **structuredContent**: Cualquier valor JSON. Envía también el JSON como bloque de texto.
- **Bloques de contenido**: `text`, `image`, `audio`, `resource_link`, `resource`.
- **x-mcp-header**: Refleja un argumento de nivel superior a `Mcp-Param-{name}`. Solo string, entero o booleano.
- **Codificación de cabecera**: Valores no-ASCII o con padding usan `=?base64?{Base64UTF8}?=`.
- **Cursores**: Opacos. Un `nextCursor` vacío es válido. Para solo en `None`.

## Proyecto memory server
type: command-table
from: projects/memory-server/README.md, projects/memory-server/API.md, projects/memory-server/project.json, projects/memory-server/solution

| Comando | Qué hace |
|---|---|
| `project_test.py --init <workspace>` | Crea tu workspace. Un starter nuevo falla |
| `project_test.py --all --path <workspace> --strict` | Califica las cuatro etapas |
| `cli.ts --data-dir <dir> --put <file>` | Añade la revisión 1 al log JSONL |
| `cli.ts --data-dir <dir> --query "<text>"` | Puntaje 0.6 léxico más 0.4 coseno |
| `cli.ts --data-dir <dir> --history <id>` | Cada revisión con su fuente |
| `--put <file> --revision 1` | Añade la revisión 2. La revisión 0 entra en conflicto |
| `cli.ts --data-dir <dir> --serve --port 8788` | REST y MCP en un store. Necesita MEMORY_TOKEN |

## Gate de política del capstone
type: architecture
from: phases/19-capstone-projects/13-mcp-server-with-registry/docs/en.md, phases/19-capstone-projects/13-mcp-server-with-registry/code/main.py

```arch
node | reg | 1,1 | API del registry | server.json | store
node | client | 2,1 | Cliente MCP | server/discover, tools/list | client
node | gw | 3,1 | policy_decide | issuer, audience, scope | process
node | ro | 4,1 | Réplicas de solo lectura | sin afinidad | process
node | appr | 2,2 | Registro de aprobación | arguments_digest | store
node | rw | 3,2 | Réplicas que cambian estado | herramientas destructivas | process
node | audit | 4,2 | Colector de auditoría | entradas redactadas | store
edge | reg | client | URL remota
edge | client | gw | tools/call
edge | gw | ro | permitir
edge | gw | rw | permitir
edge | appr | rw | aprobación
edge | ro | audit |
edge | rw | audit |
```

## Preguntas
type: qa
from: phases/13-tools-and-protocols/07-building-an-mcp-server/docs/en.md, phases/13-tools-and-protocols/10-mcp-resources-and-prompts/docs/en.md, phases/13-tools-and-protocols/28-mcp-tool-contracts-and-content/docs/en.md, phases/19-capstone-projects/13-mcp-server-with-registry/docs/en.md, projects/memory-server/project.json

- **¿Error de herramienta o error de protocolo?** Una llamada válida que falla devuelve `isError: true`. Un sobre malo devuelve un error JSON-RPC.
- **¿El descubrimiento desbloquea el servidor?** No. `tools/list` lleva los mismos metadatos de petición.
- **¿Puede el servidor pedir entrada al cliente?** Devuelve `input_required`. Nunca envía su propia petición.
- **¿Cómo sabe un cliente que un recurso cambió?** Abre `subscriptions/listen`. Luego llama `resources/read` otra vez.
- **¿Las anotaciones autorizan?** No. `readOnlyHint` y `destructiveHint` son solo sugerencias.