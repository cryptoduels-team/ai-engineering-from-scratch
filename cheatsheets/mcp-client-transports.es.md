---
id: mcp-client-transports
title: MCP Clients and Transports
code: MP
subtitle: Conecta sistemas MCP 2026-07-28 por stdio y Streamable HTTP. Reintenta rondas MRTR y delimita mensajes JSON-RPC.
hue: 190
sources: phases/11-llm-engineering/14-model-context-protocol, phases/13-tools-and-protocols/08-building-an-mcp-client, phases/13-tools-and-protocols/09-mcp-transports, phases/13-tools-and-protocols/11-mcp-sampling, phases/19-capstone-projects/22-jsonrpc-stdio-transport, projects/mcp-at-scale
source_hash: d897fd9af9387495
---

## Cliente multi-servidor
type: architecture
from: phases/13-tools-and-protocols/08-building-an-mcp-client/docs/en.md, phases/13-tools-and-protocols/08-building-an-mcp-client/code/main.py

```arch
node | host | 1,1 | Host | modelo e interfaz | client
node | client | 2,1 | MultiServerClient | un Peer por servidor | process
node | reg | 2,2 | registry | nombre canónico a peer | store
node | notes | 3,1 | notes | peer moderno | process
node | files | 3,2 | files | peer moderno | process
node | archive | 3,3 | archive | legacy, allow_legacy=True | process
edge | host | client | nombre canónico
edge | client | reg | búsqueda
edge | client | notes | _meta en cada petición
edge | client | files | _meta en cada petición
edge | client | archive | una sonda initialize
```

## Sonda de era stdio
type: flow
from: phases/13-tools-and-protocols/08-building-an-mcp-client/docs/en.md

1. **Cliente**: envía `server/discover` antes de cualquier otra request.
2. **Resultado**: moderno. Elige la versión compartida más alta.
3. **-32022**: moderno. Elige desde `data.supported`. Reintenta, nuevo id.
4. **-32020, -32021**: moderno. Arregla la request. Sin `initialize`.
5. **Timeout, cierre, error desconocido**: ambiguo. Falla cerrado.
6. **Peer en allowlist**: un `initialize` acotado. Verifica `protocolVersion`, `capabilities`, `serverInfo`.
7. **Caché de era**: consérvala por la vida del transporte.

## Tareas del cliente en el código
type: task-table
span: 2
from: phases/13-tools-and-protocols/08-building-an-mcp-client/code/main.py, phases/13-tools-and-protocols/08-building-an-mcp-client/docs/en.md, phases/13-tools-and-protocols/09-mcp-transports/code/main.py, phases/19-capstone-projects/22-jsonrpc-stdio-transport/code/main.py

| Tarea | Código |
|---|---|
| Registra un peer moderno | `client.add_server("notes", notes)` |
| Permite un sondeo legacy | `client.add_server("archive", archive, allow_legacy=True)` |
| Sondea cada peer en orden alfabético | `client.connect_all()` |
| Lista tools de cada peer | `client.discover_tools()` |
| Rechaza duplicados | `client.merge(policy="reject")` |
| Llama por nombre canónico | `client.call("notes/search", {})` |
| Refleja el cuerpo a cabeceras | `http_headers_for(message)` |
| Sirve líneas hasta EOF | `serve(handler, StdioTransport(stdin, stdout))` |

## Corre las lecciones
type: command-table
from: phases/11-llm-engineering/14-model-context-protocol/docs/en.md, phases/13-tools-and-protocols/08-building-an-mcp-client/docs/en.md, phases/13-tools-and-protocols/09-mcp-transports/docs/en.md, phases/13-tools-and-protocols/09-mcp-transports/code/main.py, phases/13-tools-and-protocols/11-mcp-sampling/docs/en.md, phases/19-capstone-projects/22-jsonrpc-stdio-transport/code/main.py

| Comando | Qué hace |
|---|---|
| `python3 code/main.py` | 11.14: descubre `demo-server` en `2026-07-28` |
| `python3 main.py` | 13.08 en `code/`: peers, herramientas fusionadas, llamadas |
| `python3 main.py --probe` | 13.09: corre la sonda HTTP en un puerto libre |
| `python3 main.py --serve` | 13.09: sirve `http://127.0.0.1:8017/mcp` |
| `python3 main.py` | 13.11 en `code/`: ids de petición `[1, 2, 3]` |
| `python3 code/main.py` | 19.22: demo con BytesIO, imprime `server_responses` |
| `python3 -m unittest discover tests -v` | Corre los tests desde `code/` |

## Sella cada petición moderna
type: annotated-code
lang: python
from: phases/13-tools-and-protocols/08-building-an-mcp-client/code/main.py

```python
def modern_request(request_id, method, params, version, capabilities=None):
    body_params = dict(params or {})
    body_params["_meta"] = request_meta(version, capabilities)  # nuevo en cada llamada
    return {"jsonrpc": "2.0", "id": request_id, "method": method, "params": body_params}
VERSION_KEY = "io.modelcontextprotocol/protocolVersion"          # obligatorio
CAPABILITIES_KEY = "io.modelcontextprotocol/clientCapabilities"  # obligatorio
CLIENT_INFO_KEY = "io.modelcontextprotocol/clientInfo"           # identidad del cliente
RECOGNIZED_MODERN_ERRORS = {-32020, -32021, -32022}              # nunca degradar
```

## stdio o Streamable HTTP
type: comparison
from: phases/13-tools-and-protocols/09-mcp-transports/docs/en.md, phases/11-llm-engineering/14-model-context-protocol/docs/en.md

| Factor | stdio | Streamable HTTP |
|---|---|---|
| Úsalo para | Subproceso lanzado por el cliente | Servicio de red |
| Enmarcado | Un mensaje JSON-RPC UTF-8 por línea | Un mensaje JSON-RPC por POST |
| Contexto de versión | `params._meta` | `params._meta` más cabeceras reflejadas |
| Respuesta | Una línea en stdout | JSON o SSE con scope de petición |
| Notificación | Sin línea de respuesta | `202 Accepted`, sin cuerpo |
| Diagnósticos | Solo stderr | Estado HTTP más error JSON-RPC |
| Eventos de cambio | Reabre tras reiniciar | Flujo POST `subscriptions/listen` |
| Seguridad | Sale en EOF de stdin | Valida `Origin`, enlaza a `127.0.0.1` |

## Ronda MRTR para Sampling
type: flow
from: phases/13-tools-and-protocols/11-mcp-sampling/docs/en.md, phases/13-tools-and-protocols/11-mcp-sampling/code/main.py

1. **Cliente**: llama `tools/call`. Las capabilities sostienen `sampling`.
2. **Servidor**: devuelve `input_required`, `inputRequests`, `requestState`.
3. **Cliente**: verifica la política y consulta a su modelo.
4. **Cliente**: mismo método y argumentos, nuevo id, `inputResponses`, `requestState` exacto.
5. **Servidor**: verifica HMAC, principal, digest de argumentos, expiración.
6. **Servidor**: la última ronda devuelve `resultType: "complete"`.

## Valores por defecto en el código de la lección
type: defaults
from: phases/13-tools-and-protocols/08-building-an-mcp-client/code/main.py, phases/13-tools-and-protocols/09-mcp-transports/code/main.py, phases/13-tools-and-protocols/11-mcp-sampling/code/main.py

| Ajuste | Valor por defecto | Nota |
|---|---|---|
| `discovery_timeout_ms` | 1_000 | Debe ser positivo |
| `legacy_probe_timeout_ms` | 1_000 | Se pasa al adapter del transporte |
| Política de `merge` | prefix-on-collision | O `reject` |
| `ttl_ms` del descubrimiento | 3_600_000 | `cache_scope="public"` |
| `MAX_REQUEST_BYTES` | 1_048_576 | Un cuerpo más grande da `-32700` |
| `READ_TIMEOUT_SECONDS` | 5.0 | Timeout del socket al leer el cuerpo |
| `maxTokens` | 400 | Por petición de sampling embebida |
| Expiración de `requestState` | 300 | Segundos tras la primera llamada |

## Códigos de status y error
type: troubleshooting
from: phases/13-tools-and-protocols/09-mcp-transports/docs/en.md, phases/13-tools-and-protocols/09-mcp-transports/code/main.py, phases/11-llm-engineering/14-model-context-protocol/docs/en.md, phases/13-tools-and-protocols/11-mcp-sampling/docs/en.md, phases/19-capstone-projects/22-jsonrpc-stdio-transport/docs/en.md

| Síntoma | Causa | Arreglo |
|---|---|---|
| HTTP 400, `-32020` | Cabecera faltante o distinta del cuerpo | Construye cabeceras desde el cuerpo final |
| HTTP 400, `-32022` | Versión no soportada | Reintenta con un valor de `supported` |
| `-32021` | Al cliente le falta una capability requerida | Lee `data.requiredCapabilities` |
| `-32602` | `_meta` faltante o `requestState` inválido | Envía `_meta` y repite el estado |
| HTTP 403 | `Origin` no está en la lista permitida | Usa coincidencia exacta de origen |
| HTTP 404, `-32601` | Método moderno desconocido | No lo trates como prueba de legacy |
| HTTP 405 | GET o DELETE en `/mcp` | Usa POST y `subscriptions/listen` |
| `-32700`, id null | Una línea stdio es JSON roto | El bucle continúa con la siguiente línea |

## Preguntas
type: qa
from: phases/13-tools-and-protocols/08-building-an-mcp-client/docs/en.md, phases/13-tools-and-protocols/09-mcp-transports/docs/en.md, phases/13-tools-and-protocols/11-mcp-sampling/docs/en.md

- **¿Es -32601 prueba de un servidor legacy?** No. Solo permite que un peer en lista permitida obtenga una sonda.
- **¿Puede reanudarse un flujo?** No. `Last-Event-ID` se ignora. Envía una petición nueva con nuevo id.
- **¿Dónde va el estado del workflow?** En un handle acuñado por el servidor que el cliente pasa como argumento.
- **¿Puede el servidor llamar al cliente?** No. Devuelve `input_required` y el cliente reintenta.
- **¿Las preferencias de modelo suman uno?** No. Son sugerencias independientes.

## Proyecto: MCP Tool Discovery Workbench
type: command-table
span: 2
from: projects/mcp-at-scale/README.md, projects/mcp-at-scale/API.md, projects/mcp-at-scale/project.json, projects/mcp-at-scale/solution

| Comando | Qué hace |
|---|---|
| `python3 scripts/project_test.py mcp-at-scale --all --path <dir> --strict` | Ejecuta el evaluador. Antes, `--init <dir>` |
| `python3 cli.py samples/inventory.json --query "pods count" --max-chars 500` | Mejores esquemas dentro del presupuesto |
| `python3 cli.py /absolute/inventory.json --serve` | Servidor stdio con `catalog_search` |
| Comprobaciones | Antes de initialize: -32002. Páginas de 32 herramientas. 250 nombres en 8 páginas |

## Consejos
type: tips
from: phases/13-tools-and-protocols/08-building-an-mcp-client/docs/en.md, phases/13-tools-and-protocols/09-mcp-transports/docs/en.md, phases/13-tools-and-protocols/11-mcp-sampling/docs/en.md

- Inspecciona la request final serializada.
- Envía un `Mcp-Name` no-ASCII como `=?base64?{Base64EncodedValue}?=`.
- Acota las rondas MRTR. Valida cada respuesta de sampling.
- Ante pérdida del flujo, reemite `subscriptions/listen` y vuelve a consultar.
- Bajo stdio, escribe diagnósticos a stderr.