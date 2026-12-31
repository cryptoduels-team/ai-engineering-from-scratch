# Protocolo de contexto de modelos (MCP)

> MCP le da a un host de IA un único protocolo para descubrir e invocar herramientas, recursos y prompts. La revisión 2026-07-28 hace que ese protocolo sea sin estado: el contexto de capacidades y de versión viaja con cada solicitud, no en un handshake ligado a la conexión.

**Tipo:** Construir
**Lenguajes:** Python, TypeScript
**Prerrequisitos:** Fase 11 · 09 (Function Calling), Fase 11 · 03 (Structured Outputs)
**Tiempo:** ~75 minutos

## Objetivos de aprendizaje

- Distinguir un host de MCP, un cliente, un servidor, un transporte y una primitiva de servidor.
- Construir una solicitud JSON-RPC con los metadatos que exige MCP 2026-07-28.
- Usar `server/discover` para inspeccionar versiones, identidad y capacidades.
- Devolver resultados tipados y conscientes de la caché desde herramientas, recursos y prompts.
- Explicar cómo el MCP moderno sin estado interopera con servidores de la era del handshake.
- Elegir límites seguros de estado, transporte y aprobación para un servidor.

## El problema

Tu aplicación necesita una consulta a una base de datos, una operación de calendario y un lector de archivos. Sin un protocolo compartido, cada host de IA necesita código de integración propio para descubrimiento, invocación, errores, transporte y autorización de esas mismas capacidades.

MCP reduce esa matriz de integración. Un servidor publica una superficie JSON-RPC estándar. Un cliente conforme puede descubrir esa superficie, presentarla a un modelo o a un usuario, invocarla e interpretar el resultado sin un adaptador específico del servidor.

Es fácil pasar por alto el límite importante. MCP estandariza la comunicación. No decide qué herramienta debe llamar el modelo, ni hace seguro el contenido no confiable, ni convierte una solicitud sin estado en estado de aplicación duradero. Esas decisiones siguen perteneciendo a tu host y a tu servidor.

## El concepto

![Aplicación anfitriona de MCP, solicitud sin estado y operaciones básicas del servidor](../assets/mcp-architecture.svg)

### Las tres primitivas de servidor

1. **Herramientas** son acciones invocables. Cada herramienta tiene un nombre, una descripción, una entrada JSON Schema y un handler.
2. **Recursos** son contenidos con nombre, direccionables por URI, que un cliente puede leer.
3. **Prompts** son plantillas reutilizables que un host puede exponer a un usuario.

El host es la aplicación de IA. Un cliente de MCP dentro de ese host se comunica con un servidor. El transporte lleva los mensajes JSON-RPC entre ambos.

### Las solicitudes sin estado reemplazan al handshake

MCP 2026-07-28 elimina `initialize` y `notifications/initialized`. También elimina las sesiones a nivel de protocolo. Cada solicitud lleva el contexto necesario para interpretarla en `params._meta`:

```json
{
  "jsonrpc": "2.0",
  "id": 1,
  "method": "tools/list",
  "params": {
    "_meta": {
      "io.modelcontextprotocol/protocolVersion": "2026-07-28",
      "io.modelcontextprotocol/clientCapabilities": {},
      "io.modelcontextprotocol/clientInfo": {
        "name": "lesson-client",
        "version": "1.0.0"
      }
    }
  }
}
```

La versión del protocolo y las capacidades del cliente son obligatorias. La identidad del cliente es recomendable. Un `_meta` ausente, un campo obligatorio ausente o un campo obligatorio con el tipo equivocado constituye una solicitud malformada y devuelve Invalid Params (`-32602`). Una cadena de versión bien formada que el servidor no admite devuelve `UnsupportedProtocolVersionError` (`-32022`). Un servidor puede procesar una solicitud válida sin recuperar un registro de una negociación previa.

Sin estado no significa que una aplicación nunca pueda mantener estado. Significa que el estado no está oculto detrás de una conexión de MCP ni de `Mcp-Session-Id`. Si un flujo de trabajo necesita continuidad, el servidor emite un handle opaco y el cliente pasa ese handle como un argumento ordinario de herramienta en las llamadas posteriores. La autorización debe seguir comprobándose en cada solicitud.

### Descubrimiento y selección de versión

Todo servidor moderno implementa `server/discover`. El resultado anuncia las versiones admitidas, las capacidades y la identidad del servidor:

```json
{
  "jsonrpc": "2.0",
  "id": 1,
  "result": {
    "resultType": "complete",
    "supportedVersions": ["2026-07-28"],
    "capabilities": {
      "tools": {},
      "resources": {},
      "prompts": {}
    },
    "ttlMs": 3600000,
    "cacheScope": "public",
    "_meta": {
      "io.modelcontextprotocol/serverInfo": {
        "name": "demo-server",
        "version": "1.0.0"
      }
    }
  }
}
```

Un cliente puede llamar directamente a otro método y manejar el error de versión, pero el descubrimiento hace explícita la presentación de capacidades y la selección de versión. Una versión no admitida devuelve `UnsupportedProtocolVersionError` con el código `-32022`. Sus datos contienen `supported`, un array de revisiones del servidor, y `requested`, la revisión rechazada.

Sobre stdio, un cliente de doble era sondea con `server/discover`. Un resultado de descubrimiento o un error moderno reconocido, como `UnsupportedProtocolVersionError`, identifica un servidor moderno. Cualquier error o timeout que no se reconozca como moderno permite hacer fallback al flujo `initialize` de 2025-11-25. El comportamiento heredado es código de compatibilidad, no el valor por defecto moderno.

### Los resultados son explícitos

Todo resultado core de 2026-07-28 tiene `resultType`:

- `complete` significa que la operación terminó.
- `input_required` significa que el servidor necesita otro round trip mediante el patrón Multi Round-Trip Requests. Los servidores core pueden devolverlo solo desde `tools/call`, `resources/read` o `prompts/get`.

Los clientes deben tratar un resultado heredado que omita `resultType` como completo.

Los servidores deben incluir `io.modelcontextprotocol/serverInfo` en `_meta` de cada resultado. Esta identidad es autorreportada y sirve para visualización, logging y depuración, no para decisiones de seguridad.

Los resultados de listado y de lectura también llevan `ttlMs` y `cacheScope`. Un orden determinista de `tools/list` más una indicación de frescura permite a los clientes guardar el descubrimiento en caché de forma segura y mejora la estabilidad de la caché de prompts. `cacheScope: public` permite el almacenamiento en caché compartido; `private` restringe la reutilización al contexto de la llamada.

### El formato de transmisión y el transporte

MCP usa JSON-RPC 2.0 sobre stdio o Streamable HTTP.

- Una solicitud tiene `jsonrpc`, `id`, `method` y `params`.
- Una respuesta tiene el `id` correspondiente y o bien `result` o bien `error`.
- Una notificación no tiene `id` y no espera respuesta.

El Streamable HTTP moderno expone un único endpoint que acepta POST. Cada mensaje JSON-RPC lleva su propio POST. Un POST de solicitud recibe un único objeto JSON o un stream de Server-Sent Events vinculado a la solicitud que termina con la respuesta final. Un POST de notificación aceptado recibe HTTP 202 sin cuerpo de respuesta; esta revisión core no define notificaciones de cliente a servidor sobre Streamable HTTP.

En 2026-07-28 no existe un stream MCP GET independiente, ni un endpoint de sesión DELETE, ni `Mcp-Session-Id`, ni un replay de `Last-Event-ID`. Las notificaciones de cambios de larga duración usan un POST `subscriptions/listen` cuya respuesta permanece abierta como un stream SSE.

### Entrada del cliente sin solicitudes iniciadas por el servidor

Las revisiones anteriores permitían a un servidor enviar solicitudes como `sampling/createMessage`, `roots/list` o `elicitation/create` sobre un stream. El protocolo actual usa Multi Round-Trip Requests en su lugar. Una llamada de herramienta, una lectura de recurso o una obtención de prompt elegible devuelve `resultType: input_required` con al menos uno de `inputRequests` o `requestState`. El cliente recopila la entrada solicitada, reintenta el método original con un nuevo ID de JSON-RPC y el `inputResponses` correspondiente, y repite exactamente el `requestState` cuando se proporcionó uno. Si no había ningún `inputRequests`, el reintento omite `inputResponses`.

Roots, Sampling y Logging siguen funcionando, pero están obsoletos, de modo que las implementaciones nuevas no deberían adoptarlos. Las solicitudes existentes de Roots o de Sampling viajan dentro de MRTR `inputRequests`, nunca como solicitudes JSON-RPC independientes de servidor a cliente. Prefiere parámetros explícitos de archivo o directorio, URIs de recursos, configuración del servidor e integración directa con el proveedor del modelo. Usa stderr para diagnósticos de stdio y OpenTelemetry para telemetría de producción.

```figure
mcp-nxm-collapse
```

## Constrúyelo

### Paso 1: registrar una superficie de servidor

El registro sigue siendo simple aunque el contrato de la solicitud cambió:

```python
server = MCPServer("demo-server")

@server.tool(
    "add",
    "Add two integers.",
    {
        "type": "object",
        "properties": {
            "a": {"type": "integer"},
            "b": {"type": "integer"}
        },
        "required": ["a", "b"]
    }
)
def add(a: int, b: int) -> dict:
    return {"sum": a + b}
```

La implementación incluida en `code/main.py` también registra un recurso y un prompt. Utiliza deliberadamente la biblioteca estándar para que puedas ver cada envoltura en lugar de delegar el protocolo a un SDK.

### Paso 2: adjuntar metadatos a cada solicitud

```python
def request(method, params=None):
    body_params = dict(params or {})
    body_params["_meta"] = {
        "io.modelcontextprotocol/protocolVersion": "2026-07-28",
        "io.modelcontextprotocol/clientCapabilities": {},
        "io.modelcontextprotocol/clientInfo": {
            "name": "demo-client",
            "version": "1.0.0"
        }
    }
    return {
        "jsonrpc": "2.0",
        "id": 1,
        "method": method,
        "params": body_params
    }
```

No almacenes estos metadatos en caché solo en un objeto de conexión. El servidor los valida en cada solicitud.

### Paso 3: opcionalmente, descubrir antes de listar

Llama a `server/discover`, elige una versión admitida y luego llama a `tools/list`. Un `tools/list` directo también es válido si ya conoces la versión y puedes manejar `-32022`.

La demo devuelve las listas de herramientas en orden por nombre y adjunta `ttlMs`, `cacheScope`, `resultType` y la identidad del servidor. Una llamada de herramienta devuelve un resultado completo y no cacheable, porque su salida puede depender del estado actual.

### Paso 4: mapear la misma solicitud a HTTP

Un POST remoto `tools/call` incluye encabezados que reflejan el cuerpo JSON-RPC:

```http
POST /mcp HTTP/1.1
Content-Type: application/json
Accept: application/json, text/event-stream
MCP-Protocol-Version: 2026-07-28
Mcp-Method: tools/call
Mcp-Name: add
```

El encabezado `MCP-Protocol-Version` debe coincidir con la versión de `_meta`. `Mcp-Method` es obligatorio en toda solicitud JSON-RPC y debe coincidir con `method`. `Mcp-Name` solo es obligatorio para `tools/call`, `resources/read` y `prompts/get`, donde debe coincidir con el nombre de la herramienta, el URI del recurso o el nombre del prompt. Un encabezado obligatorio ausente o un valor que no coincide devuelve HTTP 400 con el código `HeaderMismatch` `-32020`.

### Paso 5: imponer la seguridad fuera del estado del protocolo

- Valida la autorización y la audiencia en cada solicitud HTTP.
- Vincula los servidores locales a localhost y valida `Origin` en Streamable HTTP.
- Marca las herramientas que realizan mutaciones con `destructiveHint: true` y exige la aprobación del host.
- Pasa de forma explícita el alcance de directorios y archivos en lugar de depender del obsoleto Roots.
- Trata los recursos y la salida de las herramientas como datos no confiables.
- Mantén stdout reservado para JSON-RPC bajo stdio; escribe los diagnósticos en stderr.

## Úsalo

Ejecuta la lección desde su directorio:

```bash
python3 code/main.py
npx tsx code/main.ts
cd code
python3 -m unittest discover tests -v
```

La primera línea debería informar el descubrimiento de `demo-server` en el protocolo `2026-07-28`. Luego inspecciona `MCPClient.request`: reconstruye `_meta` en cada llamada. Quita los metadatos de una solicitud y observa que el servidor la rechaza.

## Lánzalo

`outputs/skill-mcp-server-designer.md` convierte un dominio en un diseño de MCP sin estado. Su criterio de aceptación exige un resultado de descubrimiento, una política de metadatos por solicitud, listas deterministas conscientes de la caché, handles de estado explícitos, encabezados de transporte, autorización y reglas de aprobación.

## Continúa el análisis profundo de MCP

Esta lección te da el modelo del protocolo. La Phase 13 convierte cuatro límites de producción en lecciones independientes de construcción y verificación:

1. [Contratos de herramientas y contenido de MCP](../../../13-tools-and-protocols/28-mcp-tool-contracts-and-content/docs/en.md) cubre esquemas de entrada cerrados, contenido estructurado, metadatos de enrutamiento, paginación opaca, autorización de completado y la diferencia entre errores de protocolo y errores del dominio de la herramienta.
2. [Fiabilidad, cancelación y control de flujo de MCP](../../../13-tools-and-protocols/29-mcp-reliability-cancellation-and-flow-control/docs/en.md) cubre la cancelación de solicitudes, la cancelación de tareas duraderas, las fechas límite, la idempotencia, la contrapresión, el buffering en el proxy y el comportamiento de reconexión.
3. [Cadena de suministro, admisión, deriva y rollback del Registry de MCP](../../../13-tools-and-protocols/30-mcp-registry-supply-chain-and-drift/docs/en.md) cubre la prueba de namespace, la procedencia de los artefactos, los pins inmutables, la deriva en vivo, el estado del Registry, la evidencia de admisión y el rollback.
4. [Ingeniería de conformidad de MCP](../../../13-tools-and-protocols/31-mcp-conformance-versioning-and-operations/docs/en.md) cubre las transcripciones de referencia y negativas del formato de transmisión, las eras estrictas de versión, los diferenciales de SDK, la evidencia de proxy, la redacción de datos, las health gates y el rollback de las publicaciones.

Síguelas en orden cuando el servidor vaya a cruzar un límite de equipo o de confianza. En conjunto, llevan de “el método funciona” a “el contrato sigue siendo seguro y diagnosticable a lo largo del despliegue.”

## Ejercicios

1. Agrega una herramienta `subtract` y confirma que `tools/list` sigue en orden alfabético.
2. Elimina la clave de versión del protocolo y verifica Invalid Params (`-32602`). Luego envía la versión `2025-11-25`, bien formada pero no admitida, verifica `-32022`, confirma que `requested` repite esa revisión y elige entre `supported`.
3. Agrega un `draftId` emitido por el servidor a una operación de creación y luego exígelo como argumento de la actualización. Explica por qué eso es estado de aplicación y no una sesión de protocolo.
4. Devuelve `input_required` desde una herramienta que necesita la confirmación del usuario. Reintenta la llamada original con un ID nuevo, una entrada `inputResponses` y el `requestState` exacto, en lugar de inventar una solicitud JSON-RPC de servidor a cliente.
5. Haz un boceto de un cliente stdio de doble era. Trata un resultado o un error moderno reconocido como moderno, y permite el fallback a `initialize` solo ante un error o timeout no reconocido.

## Términos clave

| Término | Lo que dice la gente | Lo que realmente significa |
|------|-----------------|------------------------|
| MCP | "Protocolo de herramientas para LLMs" | Protocolo JSON-RPC para descubrimiento de servidores, herramientas, recursos, prompts y extensiones |
| Host | "La app de IA" | Posee el modelo y la UI y monta uno o más clientes de MCP |
| Cliente | "El conector" | Habla MCP con un servidor en nombre de un host |
| MCP sin estado | "Sin sesión" | Cada solicitud lleva versión y capacidades; ningún estado del protocolo se asocia a una conexión |
| `server/discover` | "Sonda de capacidades" | Método obligatorio del servidor que anuncia versiones, capacidades e identidad |
| `resultType` | "Estado del resultado" | Marca un resultado como `complete` o `input_required` |
| Handle de estado | "Id de flujo de trabajo" | Identificador de aplicación emitido por el servidor y pasado como un argumento ordinario |
| Streamable HTTP | "Transporte remoto" | Un único endpoint POST con respuestas JSON o SSE del ámbito de la solicitud |
| MRTR | "Preguntar y reintentar" | Solicitud de entrada incrustada en un resultado, seguida de un reintento de la operación original |

## Lecturas adicionales

- [Cambios clave de MCP 2026-07-28](https://modelcontextprotocol.io/specification/2026-07-28/changelog)
- [Descubrimiento de servidores MCP](https://modelcontextprotocol.io/specification/2026-07-28/server/discover)
- [MCP Streamable HTTP](https://modelcontextprotocol.io/specification/2026-07-28/basic/transports/streamable-http)
- [MCP Multi Round-Trip Requests](https://modelcontextprotocol.io/specification/2026-07-28/basic/patterns/mrtr)
- [Características obsoletas de MCP](https://modelcontextprotocol.io/specification/2026-07-28/deprecated)