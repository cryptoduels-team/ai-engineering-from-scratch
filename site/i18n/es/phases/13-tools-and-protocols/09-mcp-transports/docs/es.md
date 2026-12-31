# Transportes MCP: stdio y Streamable HTTP sin estado

> El transporte lleva los mensajes MCP. No aporta el estado de protocolo faltante. En `2026-07-28`, tanto el stdio local como el Streamable HTTP remoto llevan solicitudes autodescriptivas.

**Tipo:** Aprendizaje
**Lenguajes:** Python, TypeScript
**Prerrequisitos:** Fase 13, Lecciones 07 y 08
**Tiempo:** ~65 minutos

## Objetivos de aprendizaje

- Elegir stdio para procesos hijos locales y Streamable HTTP para servicios de red.
- Implementar el contrato moderno de Streamable HTTP con un único endpoint y solo POST.
- Reflejar y validar los encabezados de versión, método y nombre de MCP contra el cuerpo JSON-RPC.
- Entregar correctamente los flujos SSE de alcance de solicitud y los flujos `subscriptions/listen` de larga duración.
- Migrar despliegues basados en sesiones y HTTP+SSE heredados sin presentar el comportamiento heredado como moderno.

## El problema

Las revisiones anteriores de Streamable HTTP combinaban la negociación del protocolo con el comportamiento de conexión y de sesión. Un servidor podía emitir `Mcp-Session-Id`, exponer un flujo GET independiente, aceptar DELETE para terminar la sesión y reanudar SSE con `Last-Event-ID`.

MCP `2026-07-28` elimina esos mecanismos del protocolo de cable moderno. Cada solicitud puede llegar a cualquier worker en buen estado porque su versión de protocolo y las capacidades del cliente viajan en el cuerpo de la solicitud. Los encabezados HTTP reflejan campos seleccionados para el enrutamiento y las políticas, pero el servidor valida esos encabezados contra el cuerpo antes de la ejecución.

El resultado es más fácil de escalar y más fácil de razonar. También significa que un servidor que enseña el transporte de 2025 como actual está enseñando el modelo de fallos y de seguridad equivocado.

## El concepto

### stdio

La vinculación stdio está destinada a un subproceso lanzado por el cliente:

- El cliente escribe un mensaje JSON-RPC UTF-8 por línea en stdin.
- El servidor escribe un mensaje JSON-RPC UTF-8 por línea en stdout.
- El servidor escribe los diagnósticos en stderr.
- El servidor sale de inmediato al llegar al EOF de stdin.
- Cada solicitud moderna lleva la versión y las capacidades del cliente en `params._meta`.

El proceso puede vivir durante muchas llamadas, pero no es una sesión de protocolo moderna. Si sale inesperadamente, las solicitudes en curso se pierden. Reinicie el proceso, vuelva a descubrir, vuelva a listar, reabra las suscripciones y reintente las operaciones seguras con nuevos ids de solicitud.

### Streamable HTTP en 2026-07-28

Un servidor moderno expone un único endpoint MCP, como `/mcp`, que acepta POST.

Cada solicitud o notificación JSON-RPC es un HTTP POST nuevo. El cuerpo contiene un mensaje JSON-RPC. Los clientes no envían respuestas JSON-RPC al servidor.

Para una solicitud, el servidor devuelve o bien:

- `Content-Type: application/json` con una respuesta JSON-RPC; o
- `Content-Type: text/event-stream` con notificaciones relacionadas con esa solicitud, seguidas de la respuesta JSON-RPC final.

Para una notificación aceptada, el servidor devuelve `202 Accepted` sin cuerpo.

Los clientes anuncian ambos tipos de respuesta:

```http
Accept: application/json, text/event-stream
```

### Solo POST significa solo POST

El Streamable HTTP moderno no tiene flujo GET independiente ni endpoint DELETE de sesión.

- `GET /mcp` devuelve `405 Method Not Allowed`.
- `DELETE /mcp` devuelve `405 Method Not Allowed`.
- `Mcp-Session-Id` se ignora y nunca se emite ni se refleja.
- `Last-Event-ID` se ignora porque los flujos modernos no son reanudables.

Si un flujo de alcance de solicitud se interrumpe antes de su respuesta final, el cliente ha perdido esa solicitud en curso. Puede emitir una nueva solicitud con un nuevo id JSON-RPC cuando sea seguro reintentar. No debe intentar reanudar el flujo.

### Validación de Origin

Los servidores validan `Origin` en las conexiones entrantes para prevenir el DNS rebinding. Si el encabezado está presente y no está permitido explícitamente, devuelva `403 Forbidden`. Un cliente que no sea un navegador puede omitir `Origin`, algo que las reglas oficiales del transporte permiten.

Los servidores locales deben enlazarse a `127.0.0.1`, no a todas las interfaces. Los servicios de red siguen necesitando autenticación y autorización en cada solicitud. La validación de Origin no es autenticación.

Use coincidencias exactas de origin tras una configuración canónica. Las comprobaciones por prefijo como `origin.startswith("https://trusted.example")` no son seguras porque pueden aceptar sufijos controlados por el atacante.

### Encabezados de metadatos HTTP obligatorios

Cada solicitud POST moderna incluye:

```http
MCP-Protocol-Version: 2026-07-28
Mcp-Method: tools/call
Mcp-Name: notes_search
```

Reglas de los encabezados:

- `MCP-Protocol-Version` es obligatorio y debe ser igual a `params._meta.io.modelcontextprotocol/protocolVersion`.
- `Mcp-Method` es obligatorio y debe ser igual al `method` JSON-RPC.
- `Mcp-Name` es obligatorio para `tools/call`, `resources/read` y `prompts/get`.
- `Mcp-Name` equivale a `params.name`, o `params.uri` para `resources/read`.
- Los valores de los encabezados distinguen mayúsculas de minúsculas aunque los nombres de los encabezados no lo hagan.

Los valores `Mcp-Name` no seguros o no ASCII usan el centinela Base64 UTF-8 exacto:

```text
=?base64?{Base64EncodedValue}?=
```

El servidor decodifica ese valor antes de compararlo con el cuerpo.

Los encabezados reflejados ausentes, mal formados o discrepantes devuelven HTTP `400` con el código JSON-RPC `-32020`. Si el encabezado y el cuerpo concuerdan en una versión que el servidor no admite, devuelva HTTP `400` con `-32022` y datos de error exactos como `{"supported":["2026-07-28"],"requested":"2027-01-01"}`.

Un método moderno desconocido devuelve HTTP `404` con el JSON-RPC `-32601`. El cuerpo JSON-RPC es importante porque un cliente de doble era lo usa para distinguir un error moderno de un fallo en un endpoint heredado.

### SSE de alcance de solicitud

Un servidor puede elegir SSE para una solicitud de larga duración:

```text
POST tools/call id=41
  <- notifications/progress related to id=41
  <- notifications/progress related to id=41
  <- JSON-RPC response id=41
stream closes
```

El servidor no debe enviar solicitudes JSON-RPC independientes por este flujo. Las interacciones de sampling, elicitation y roots usan resultados de Multi Round-Trip Request. Cerrar el flujo de respuesta cancela esa solicitud.

No añada ids de eventos SSE para repetición. La reanudación mediante `Last-Event-ID` no forma parte de la revisión moderna.

### Los cambios de larga duración usan subscriptions/listen

Las notificaciones de cambios usan una solicitud abierta por el cliente, no un GET independiente:

```json
{
  "jsonrpc": "2.0",
  "id": "listen-1",
  "method": "subscriptions/listen",
  "params": {
    "notifications": {
      "toolsListChanged": true,
      "resourceSubscriptions": ["notes://note-1"]
    },
    "_meta": {
      "io.modelcontextprotocol/protocolVersion": "2026-07-28",
      "io.modelcontextprotocol/clientCapabilities": {},
      "io.modelcontextprotocol/clientInfo": {
        "name": "course-client",
        "version": "1.0.0"
      }
    }
  }
}
```

La respuesta al POST es un flujo SSE de larga duración. Su primer mensaje de protocolo es `notifications/subscriptions/acknowledged`. El acuse de recibo, cada notificación de cambio y el resultado final llevan `io.modelcontextprotocol/subscriptionId` en `_meta`, igual al id de la solicitud listen. El servidor puede emitir comentarios SSE como keepalives. Cuando el flujo se cae, el cliente vuelve a emitir `subscriptions/listen` con un nuevo id de solicitud y vuelve a obtener los datos afectados.

`resources/subscribe` y `resources/unsubscribe` pertenecen a la era heredada. No los use en una conexión moderna.

### Estado de aplicación explícito

Eliminar las sesiones de protocolo no prohíbe los flujos de trabajo con estado. El servidor puede emitir un manejador de estado opaco y devolverlo como un resultado de herramienta normal. El cliente pasa ese manejador como un argumento explícito en llamadas posteriores.

Vincule los manejadores al principal autenticado, hágalos imposibles de adivinar, deles un tiempo de expiración y autorice cada uso. Esto hace que el estado sea visible en la capa de aplicación en lugar de ocultarlo en la afinidad de transporte.

El fallo causado por un estado de réplica oculto es mecánico:

1. La solicitud A llega a la réplica 1 y crea un borrador en la memoria de ese proceso.
2. La respuesta no devuelve un manejador de borrador porque la implementación asume que la conexión identifica el borrador.
3. La solicitud B es un POST nuevo y llega a la réplica 2.
4. La réplica 2 tiene metadatos de protocolo válidos pero no tiene forma de nombrar o cargar el borrador, por lo que el flujo de trabajo falla o lee el objeto local equivocado.
5. El enrutamiento fijo (sticky routing) parece corregir el síntoma hasta que un reinicio, un despliegue, una reprogramación o un failover mueven la siguiente solicitud.

El límite correcto tiene dos partes. El contexto del protocolo permanece en cada solicitud. El estado de aplicación duradero vive en un almacén compartido bajo un manejador emitido por el servidor y devuelto al cliente. La siguiente llamada proporciona ese manejador, cualquier réplica carga el mismo registro y la autorización vincula el registro al principal y al tenant autenticados. La memoria de la réplica puede cachear un registro, pero no puede ser la única copia necesaria para la corrección.

Elige el mecanismo de estado según su tiempo de vida. Las variables locales a la solicitud pueden servir para una llamada. Una continuación MRTR corta puede usar `requestState` con protección de integridad. Un borrador o una tarea duradera necesita un manejador explícito más persistencia compartida, expiración, control de concurrencia e idempotencia. Ninguno de esos objetos es una sesión de protocolo MCP.

### Compatibilidad HTTP de doble era

Un cliente que admite servidores modernos y heredados intenta primero un POST moderno. Si recibe HTTP `400`, `404` o `405`, inspecciona el cuerpo:

- Un error JSON-RPC moderno reconocido demuestra que el servidor es moderno. Corrija la solicitud o reintente con una versión anunciada. No haga downgrade.
- Un cuerpo vacío o una respuesta no reconocida pueden indicar un servidor HTTP+SSE heredado. Solo entonces pruebe el endpoint GET antiguo y espere su evento heredado `endpoint`.

Un servidor puede admitir ambas eras durante la migración si enruta los metadatos modernos a la implementación moderna de solo POST y conserva endpoints heredados separados para los clientes antiguos. Nunca describa el GET heredado, el DELETE, el id de sesión ni el comportamiento de repetición como parte de `2026-07-28`.

```figure
tp-transport-handshake
```

## Úselo

`code/main.py` implementa un servidor Streamable HTTP moderno y finito con la biblioteca estándar de Python. Valida Origin y los encabezados reflejados, ignora los encabezados de sesión eliminados, devuelve JSON en las llamadas normales y demuestra un flujo SSE `subscriptions/listen` finito.

```bash
cd code
python3 main.py --probe
npx tsx main.ts --probe
python3 -m unittest discover tests -v
```

La sonda comprueba:

- se rechaza un Origin no válido;
- el descubrimiento tiene éxito sin id de sesión;
- `Mcp-Session-Id` y `Last-Event-ID` se ignoran;
- una discrepancia de encabezados devuelve `-32020`;
- una versión no admitida devuelve `-32022` con los datos exactos `supported` y `requested`;
- una notificación aceptada sin id devuelve HTTP `202` sin cuerpo;
- GET y DELETE devuelven `405`;
- `subscriptions/listen` es un flujo de respuesta POST cuyo acuse de recibo, notificaciones y resultado final llevan su id de suscripción.

## Publíquelo

Esta lección publica `outputs/skill-mcp-transport-migrator.md`. Elimina las sesiones de protocolo modernas, añade la validación encabezado-cuerpo, reemplaza el GET independiente por `subscriptions/listen` y mantiene cualquier puente heredado visiblemente separado.

## Ejercicios

1. Elimine `Mcp-Method` de un POST. Confirme HTTP `400` y el error `-32020`.
2. Envíe la versión `2027-01-01` coincidente en encabezado y cuerpo. Confirme HTTP `400`, el error `-32022` y los datos exactos `{"supported":["2026-07-28"],"requested":"2027-01-01"}`.
3. Envíe un centinela Base64 `Mcp-Name` para un URI de recurso no ASCII. Confirme que el valor decodificado se compara con `params.uri`.
4. Interrumpa el flujo listen finito antes de su respuesta final. Vuelva a emitirlo con un nuevo id JSON-RPC y vuelva a obtener las herramientas.
5. Añada un manejador de flujo de trabajo explícito a la herramienta ping. Vincúlelo a un sujeto de autorización sin usar afinidad de conexión.

## Términos clave

| Término | Significado |
|------|---------|
| stdio | JSON-RPC delimitado por saltos de línea sobre un subproceso lanzado por el cliente |
| Streamable HTTP | Un único endpoint donde cada mensaje moderno es un nuevo POST |
| SSE de alcance de solicitud | Flujo de respuesta POST que contiene notificaciones relacionadas y la respuesta final |
| `subscriptions/listen` | Solicitud POST de larga duración para notificaciones de cambio aceptadas explícitamente |
| Discrepancia de encabezados | HTTP `400` y JSON-RPC `-32020` cuando los encabezados reflejados discrepan del cuerpo |
| Validación de Origin | Defensa contra el DNS rebinding en conexiones entrantes, no autenticación |
| Manejador de estado explícito | Token de aplicación pasado como un argumento ordinario en lugar de un estado de sesión oculto |
| Puente heredado | Comportamiento de una era anterior mantenido solo por compatibilidad |

## Lecturas adicionales

- [Descripción general del transporte MCP](https://modelcontextprotocol.io/specification/2026-07-28/basic/transports)
- [Transporte stdio de MCP](https://modelcontextprotocol.io/specification/2026-07-28/basic/transports/stdio)
- [Streamable HTTP de MCP](https://modelcontextprotocol.io/specification/2026-07-28/basic/transports/streamable-http)
- [Suscripciones de MCP](https://modelcontextprotocol.io/specification/2026-07-28/basic/patterns/subscriptions)
- [Registro de cambios de MCP 2026-07-28](https://modelcontextprotocol.io/specification/2026-07-28/changelog)