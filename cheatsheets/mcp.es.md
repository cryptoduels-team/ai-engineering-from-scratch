---
id: mcp
title: Model Context Protocol (MCP)
code: MC
subtitle: Crea, consulta y ejecuta servidores MCP 2026-07-28 sin estado mediante stdio y Streamable HTTP.
hue: 160
sources: phases/13-tools-and-protocols/06-mcp-fundamentals, phases/13-tools-and-protocols/07-building-an-mcp-server, phases/13-tools-and-protocols/08-building-an-mcp-client, phases/13-tools-and-protocols/09-mcp-transports, phases/13-tools-and-protocols/12-mcp-roots-and-elicitation, phases/13-tools-and-protocols/16-mcp-security-oauth-2-1, phases/13-tools-and-protocols/29-mcp-reliability-cancellation-and-flow-control
source_hash: 971c475a75b5a0e9
---

## Tareas
type: task-table
from: phases/13-tools-and-protocols/07-building-an-mcp-server/docs/en.md, phases/13-tools-and-protocols/07-building-an-mcp-server/code/main.py, phases/13-tools-and-protocols/08-building-an-mcp-client/code/main.py, phases/13-tools-and-protocols/09-mcp-transports/docs/en.md, phases/13-tools-and-protocols/09-mcp-transports/code/main.py

| Tarea | Código |
|---|---|
| Servir sobre stdio | `python3 main.py` |
| Corre el demo de stdio | `python3 main.py --demo` |
| Servir Streamable HTTP | `python3 main.py --serve` |
| Sondear el servidor HTTP | `python3 main.py --probe` |
| Descubrir un servidor | `make_request(1, "server/discover")` |
| Listar herramientas | `make_request(2, "tools/list")` |
| Llamar a una herramienta | `make_request(5, "tools/call", {"name": "<tool>", "arguments": <args>})` |
| Añadir un peer legacy | `client.add_server("<name>", <transport>, allow_legacy=True)` |

## Define y corre una herramienta
type: annotated-code
lang: python
from: phases/13-tools-and-protocols/07-building-an-mcp-server/code/main.py

```python
TOOLS = [{
    "name": "notes_search",                    # nombre que ve el modelo
    "description": "Search note titles and bodies by keyword.",
    "inputSchema": {"type": "object",          # JSON Schema de argumentos
        "properties": {"query": {"type": "string"}},
        "required": ["query"]},
    "annotations": {"readOnlyHint": True},     # solo una sugerencia
}]
def handle_tools_call(params):
    executor = TOOL_EXECUTORS.get(params.get("name"))
    if executor is None:                       # herramienta desconocida
        return complete({"content": [...], "isError": True})
    content = executor(params.get("arguments", {}))
    return complete({"content": content, "isError": False})
```

## Un tools/call sobre HTTP
type: annotated-code
lang: text
from: phases/13-tools-and-protocols/09-mcp-transports/docs/en.md, phases/13-tools-and-protocols/06-mcp-fundamentals/docs/en.md

```text
POST /mcp                                  # un mensaje por POST
Accept: application/json, text/event-stream
MCP-Protocol-Version: 2026-07-28           # iguala la versión de _meta
Mcp-Method: tools/call                     # iguala el método JSON-RPC
Mcp-Name: notes_search                     # iguala params.name
{"jsonrpc": "2.0", "id": 7, "method": "tools/call",
 "params": {"name": "notes_search", "arguments": {"query": "MCP"},
  "_meta": {
   "io.modelcontextprotocol/protocolVersion": "2026-07-28",
   "io.modelcontextprotocol/clientCapabilities": {}}}}
```

## Arquitectura
type: architecture
from: phases/13-tools-and-protocols/08-building-an-mcp-client/docs/en.md, phases/13-tools-and-protocols/08-building-an-mcp-client/code/main.py, phases/13-tools-and-protocols/07-building-an-mcp-server/code/main.py, phases/13-tools-and-protocols/09-mcp-transports/docs/en.md, phases/13-tools-and-protocols/16-mcp-security-oauth-2-1/docs/en.md

```arch
node | host | 1,1 | Host del agente | fusiona catálogos de herramientas
node | client | 2,1 | MultiServerClient | un Peer por servidor
node | stdio | 3,1 | stdio | una línea JSON cada uno
node | server | 4,1 | Servidor MCP | dispatch, HANDLERS
node | authz | 2,2 | Servidor de autorización | emite tokens
node | http | 3,2 | Streamable HTTP | POST /mcp
node | prims | 4,2 | Primitivas | herramientas, recursos, prompts
edge | host | client | ruta
edge | client | stdio | subproceso
edge | client | authz | token
edge | client | http | POST
edge | stdio | server | stdin
edge | http | server | /mcp
edge | server | prims | manejador
```

## Descubre, lista, llama
type: flow
from: phases/13-tools-and-protocols/06-mcp-fundamentals/docs/en.md, phases/13-tools-and-protocols/07-building-an-mcp-server/code/main.py, phases/13-tools-and-protocols/07-building-an-mcp-server/docs/en.md

1. **Cliente**: envía `server/discover` con la versión y capacidades en `params._meta`.
2. **Servidor**: devuelve `supportedVersions` y `capabilities`. No arranca ninguna sesión.
3. **Cliente**: envía `tools/list`. Recibe una lista ordenada con `ttlMs` y `cacheScope`.
4. **Cliente**: envía `tools/call` con `name`, `arguments` y un `id` nuevo.
5. **Servidor**: `validate_request()` comprueba `params._meta`. Una versión mala da `-32022`.
6. **Servidor**: `dispatch()` enruta por `method` a `handle_tools_call()`.
7. **Servidor**: devuelve un resultado `resultType` complete con `content` e `isError`.

## Métodos
type: command-table
from: phases/13-tools-and-protocols/06-mcp-fundamentals/docs/en.md, phases/13-tools-and-protocols/09-mcp-transports/docs/en.md, phases/13-tools-and-protocols/29-mcp-reliability-cancellation-and-flow-control/docs/en.md

| Comando | Qué hace |
|---|---|
| `server/discover` | Versiones, capacidades, instrucciones, identidad del servidor |
| `tools/list` | Lista herramientas. Cacheable |
| `tools/call` | Corre una herramienta. Devuelve bloques de contenido |
| `resources/list` | Lista datos direccionados por URI. Cacheable |
| `resources/read` | Lee un recurso por URI |
| `prompts/list`, `prompts/get` | Lista y renderiza plantillas de prompt |
| `subscriptions/listen` | Flujo POST de larga duración para eventos de cambio |
| `notifications/cancelled` | Cancela una petición sobre stdio. Sin respuesta |

## Conceptos clave
type: concepts
from: phases/13-tools-and-protocols/06-mcp-fundamentals/docs/en.md, phases/13-tools-and-protocols/07-building-an-mcp-server/docs/en.md, phases/13-tools-and-protocols/09-mcp-transports/docs/en.md

- **Núcleo sin estado**: cada petición lleva los metadatos para interpretarla.
- **Metadatos de petición**: versión y capacidades son obligatorios. `clientInfo` es recomendable.
- **Resultado complete**: todo éxito tiene `resultType` en complete.
- **Resultado cacheable**: listas, lecturas y descubrimiento llevan `ttlMs` y `cacheScope`.
- **Anotaciones de herramienta**: `readOnlyHint`, `destructiveHint` son sugerencias. El servidor aplica.
- **stdio**: subproceso lanzado por el cliente. JSON en stdout, logs en stderr.
- **Streamable HTTP**: un endpoint `/mcp`. Cada mensaje es un POST nuevo.
- **Era legacy**: hasta `2025-11-25`, `initialize` y luego `notifications/initialized`.

## Valores por defecto
type: defaults
from: phases/13-tools-and-protocols/07-building-an-mcp-server/code/main.py, phases/13-tools-and-protocols/08-building-an-mcp-client/code/main.py, phases/13-tools-and-protocols/09-mcp-transports/code/main.py

| Ajuste | Defecto | Nota |
|---|---|---|
| `PROTOCOL_VERSION` | 2026-07-28 | revisión moderna de las lecciones |
| ttl de `server/discover` | 3_600_000 | ms, `cacheScope` public |
| ttl de `tools/list` | 60_000 | ms, `cacheScope` public |
| ttl de `resources/read` | 5_000 | ms, `cacheScope` private |
| `cache_scope` | private | valor por defecto de `complete()` |
| Puerto HTTP | 8017 | `--serve` enlaza 127.0.0.1 |
| `MAX_REQUEST_BYTES` | 1_048_576 | techo del cuerpo HTTP |
| `legacy_probe_timeout_ms` | 1_000 | plazo para una sonda de `initialize` |

## Solución de problemas
type: troubleshooting
from: phases/13-tools-and-protocols/06-mcp-fundamentals/docs/en.md, phases/13-tools-and-protocols/07-building-an-mcp-server/docs/en.md, phases/13-tools-and-protocols/08-building-an-mcp-client/docs/en.md, phases/13-tools-and-protocols/09-mcp-transports/docs/en.md, phases/13-tools-and-protocols/16-mcp-security-oauth-2-1/docs/en.md

| Síntoma | Causa | Arreglo |
|---|---|---|
| `-32022` | Versión no soportada | Elige desde `data.supported`. Reintenta, id nuevo |
| `-32602` | Faltan metadatos en la petición | Marca `_meta` en cada petición |
| HTTP 400 `-32020` | La cabecera no coincide con el cuerpo | Refleja versión, método y nombre exactos |
| HTTP 403 en POST | `Origin` no permitido | Añade el origen exacto a la lista permitida |
| HTTP 405 | GET o DELETE sobre `/mcp` | POST, y `subscriptions/listen` para eventos |
| Cliente stdio no puede analizar la respuesta | Logs en stdout | Escribe los diagnósticos a stderr |
| HTTP 401 | Token inválido, caducado o de audiencia equivocada | Consigue un token para este recurso |
| 403 `insufficient_scope` | La herramienta necesita más scope | Amplía con el scope del reto |

## Glosario
type: glossary
from: phases/13-tools-and-protocols/06-mcp-fundamentals/docs/en.md, phases/13-tools-and-protocols/09-mcp-transports/docs/en.md, phases/13-tools-and-protocols/12-mcp-roots-and-elicitation/docs/en.md, phases/13-tools-and-protocols/16-mcp-security-oauth-2-1/docs/en.md

- **JSON-RPC 2.0**: sobre cada petición, respuesta y notificación de MCP.
- **SSE**: respuesta `text/event-stream`. Notificaciones y luego la respuesta final.
- **MRTR**: Multi Round-Trip Request. `input_required` y luego un reintento fresco.
- **PKCE**: verifier y challenge S256. Protege un code interceptado.
- **CIMD**: documento de metadatos HTTPS cuya URL es el client id.
- **DCR**: Dynamic Client Registration, deprecada, solo para compatibilidad.
- **RFC 9728**: metadatos de recurso protegido. Nombra a los servidores de autorización.

## Preguntas y respuestas
type: qa
from: phases/13-tools-and-protocols/07-building-an-mcp-server/docs/en.md, phases/13-tools-and-protocols/08-building-an-mcp-client/docs/en.md, phases/13-tools-and-protocols/16-mcp-security-oauth-2-1/docs/en.md, phases/13-tools-and-protocols/29-mcp-reliability-cancellation-and-flow-control/docs/en.md, phases/13-tools-and-protocols/06-mcp-fundamentals/docs/en.md

- **¿Error de herramienta o error de protocolo?** `isError: true` para una llamada válida que falla. Error JSON-RPC para una petición mala.
- **¿Puede un servidor llamar al cliente?** No. Devuelve `input_required`. El cliente reintenta con un id nuevo.
- **¿Cómo cancelo?** stdio: envía `notifications/cancelled`. HTTP: cierra el flujo de la respuesta.
- **¿Necesita stdio OAuth?** No. La autorización aplica a los transportes HTTP.
- **¿Cuándo envío `initialize`?** Solo a un peer legacy en lista permitida. Nunca por defecto.

## Consejos
type: tips
from: phases/13-tools-and-protocols/06-mcp-fundamentals/docs/en.md, phases/13-tools-and-protocols/08-building-an-mcp-client/docs/en.md, phases/13-tools-and-protocols/09-mcp-transports/docs/en.md, phases/13-tools-and-protocols/16-mcp-security-oauth-2-1/docs/en.md

- Ordena los ítems de las listas. Un orden estable da claves de caché y contexto del modelo estables.
- Enlaza los servidores locales a `127.0.0.1`. Las comprobaciones de origen no son autenticación.
- Iguala los orígenes exactos. Las comprobaciones por prefijo aceptan sufijos del atacante.
- Envía el bearer token en `Authorization`. Nunca en la URL.
- Devuelve un handle de estado explícito. El enrutado pegajoso se rompe en el failover.
- Ante una colisión de nombres de herramienta, antepón un prefijo o rechaza. Nunca sobreescribas.
