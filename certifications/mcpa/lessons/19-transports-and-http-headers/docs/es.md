# Los transportes y el contrato de encabezados HTTP

> Un transporte no cambia lo que significa un mensaje, solo cómo viaja: stdio entrega una línea JSON-RPC a un subproceso, y Streamable HTTP publica un mensaje a la vez mientras refleja algunos de sus campos en encabezados que un gateway puede leer sin tocar el cuerpo.

**Tipo:** Referencia
**Idiomas:** Python
**Prerequisitos:** Lección 18
**Tiempo:** ~45 minutos

## Objetivos de aprendizaje

- Encuadrar y parsear mensajes JSON-RPC delimitados por salto de línea de la manera que exige el transporte stdio, y explicar por qué un salto de línea incrustado rompe ese encuadre
- Describir las formas de petición y respuesta de Streamable HTTP: un POST por mensaje, un objeto JSON o un flujo SSE por petición, `202 Accepted` para una notificación aceptada, y ningún endpoint GET
- Construir y validar los encabezados HTTP requeridos, `MCP-Protocol-Version`, `Mcp-Method` y `Mcp-Name`, y reflejar un argumento de herramienta a través de `x-mcp-header` con la codificación del centinela base64
- Explicar por qué la validación de Origin y el enlace a localhost defienden contra el DNS rebinding, y qué devuelve un servidor moderno ante GET, DELETE y un Origin no permitido
- Distinguir un error de protocolo `HeaderMismatch` (`-32020`) de los códigos de estatus HTTP llanos que un transporte devuelve para resultados que nunca se convierten en un mensaje JSON-RPC

## El problema

Cada mensaje MCP ya lleva todo lo que necesita para ser entendido: un método, parámetros, y metadatos por petición en `_meta`. Nada de ese contenido depende de cómo viajan los bytes entre un cliente y un servidor. Pero algo todavía tiene que transportar esos bytes, encuadrar un mensaje separándolo del siguiente, avisarle a un cliente cuando una conexión ha muerto, y dejar que un balanceador de carga o una pasarela enrouten tráfico sin convertirse él mismo en un parser de JSON-RPC. Ese es el trabajo de un transporte, y MCP 2026-07-28 define exactamente dos estándar: stdio para un subproceso lanzado por el cliente, y Streamable HTTP para un servicio de red alcanzable por cualquier número de clientes.

Un currículo que enseña los transportes como una ocurrencia tardía deja un hueco que el examen está construido para encontrar. El núcleo sin estado de la lección 04 solo funciona de extremo a extremo si el enlace que hay debajo nunca introduce de contrabando estado propio: un id de sesión, un flujo resumible, un servidor que recuerda la última petición de una conexión. Cada regla de esta lección existe para mantener esa promesa: un transporte encuadra y entrega mensajes, y nada más.

## El concepto

### stdio: un subproceso que comparte tres streams

En el enlace stdio, el cliente lanza al servidor como un proceso hijo y los dos lados comparten sus streams estándar. El servidor lee peticiones y notificaciones JSON-RPC de `stdin` y escribe respuestas y notificaciones a `stdout`, un mensaje por línea, sin saltos de línea incrustados. `stdout` lleva solo mensajes MCP válidos; el servidor nunca escribe allí una petición JSON-RPC, porque MRTR (lección 14) reemplazó toda petición iniciada por el servidor con un resultado `input_required`. `stderr` es libre para logs de cualquier severidad, y un cliente no debe asumir que todo lo que aparezca ahí es un error.

No hay capa de encabezados en stdio. Cada pieza de metadatos que Streamable HTTP refleja en un encabezado sigue existiendo, pero solo aparece en línea dentro de `params._meta`, exactamente como en cualquier otro transporte. Para cancelar una petición en vuelo el cliente envía `notifications/cancelled` nombrando el id de la petición, ya que no hay un flujo por petición que simplemente cerrar. El apagado es cooperativo: el cliente cierra `stdin`, espera, y escala a una señal de proceso solo si el servidor no termina. Si el servidor termina inesperadamente, el cliente lo reinicia, pierde cualquier petición que estuviera en vuelo, y reenvía `subscriptions/listen` por cualquier suscripción que aún quiera, porque el protocolo es sin estado y un proceso nuevo es tan capaz como el que murió.

### Streamable HTTP: un punto de acceso, un mensaje por POST

Un servidor Streamable HTTP expone un único punto de acceso MCP, por ejemplo `/mcp`, que acepta POST y nada más a nivel de protocolo. Cada petición o notificación JSON-RPC es su propio POST, y el encabezado `Accept` del cliente lista tanto `application/json` como `text/event-stream`, porque el servidor puede responder a una petición con un objeto JSON o con un flujo SSE acotado a esa única petición, llevando notificaciones de progreso o de log antes de la respuesta final. Un POST de notificación que el servidor acepta recibe de vuelta `202 Accepted` sin cuerpo; no hay respuesta JSON-RPC a una notificación porque una notificación nunca tiene una.

No hay endpoint GET, no hay sesión, y no hay resumibilidad en esta revisión. Un servidor moderno responde a GET o DELETE en el punto de acceso MCP con `405 Method Not Allowed`. Nunca acuña ni lee un encabezado de sesión, y un flujo SSE roto no es algo a lo que el cliente se reconecte con un id de reproducción; simplemente pierde esa petición y, si el reintento es seguro, la relanza con un id JSON-RPC nuevo. Cuando un servidor abre un flujo de larga duración, se espera que envíe `X-Accel-Buffering: no` para que un proxy inverso no almacene los eventos en búfer, y que emita ocasionalmente una línea de comentario SSE de mantenimiento para que los tiempos de espera por inactividad no cierren la conexión durante períodos tranquilos.

La validación de Origin existe por una razón: un servidor MCP enlazado a `127.0.0.1` sigue siendo alcanzable desde una página web maliciosa a través de DNS rebinding a menos que el servidor compruebe quién pregunta. Si el encabezado `Origin` está presente y no es uno que el servidor permita, responde `403 Forbidden`. Un cliente sin `Origin` en absoluto, como un cliente HTTP que no es un navegador, no es automáticamente sospechoso. Nada de esto es autenticación; un servidor aún necesita su propia comprobación de token de portador por encima de la validación de Origin.

### El espejo de encabezados y su contrato

Streamable HTTP refleja unos pocos campos del cuerpo en encabezados para que un gateway o balanceador de carga pueda enrutar tráfico MCP sin parsear JSON. Todo POST lleva `MCP-Protocol-Version`, que debe ser igual a `params._meta["io.modelcontextprotocol/protocolVersion"]`. Toda petición lleva `Mcp-Method`, igual al `method` JSON-RPC. Una petición `tools/call`, `resources/read` o `prompts/get` también lleva `Mcp-Name`, igual a `params.name` o, para una lectura de recurso, `params.uri`. Un servidor que encuentre cualquiera de estos discrepando del cuerpo, o faltante, rechaza la petición con HTTP `400` y un error JSON-RPC cuyo código es `-32020`, `HeaderMismatch`. Esto no es una sugerencia: distintos componentes de red pueden discrepar sobre qué valor es verdadero, una pasarela enrutando por el encabezado mientras el servidor ejecuta por el cuerpo, y esa brecha es exactamente lo que un atacante intentaría abrir.

Una herramienta puede llegar más lejos y pedirle a un cliente que refleje uno de sus propios argumentos en un encabezado, usando `x-mcp-header` en el schema de esa propiedad. Un parámetro marcado `"x-mcp-header": "Region"` se convierte en el encabezado `Mcp-Param-Region`, llevando el mismo valor que contiene `arguments.region` del cuerpo. Los valores de encabezado deben ser ASCII visible, así que un valor que no lo sea —caracteres no ASCII, caracteres de control, espacios en blanco al inicio o al final, o un valor que resulte ya parecerse al centinela— se codifica en base64 como `=?base64?{value}?=` antes de salir a través del protocolo, y un servidor decodifica ese centinela antes de compararlo contra el cuerpo. Los nombres de encabezado no distinguen mayúsculas de minúsculas; los valores de encabezado, incluidos nombres de método y de herramienta, sí. Reflejar tiene límites propios: se aplica solo a parámetros enteros, de cadena y booleanos alcanzables estáticamente desde la raíz del schema, nunca a `number`; un cliente en Streamable HTTP debe excluir de su resultado `tools/list` una herramienta cuyos valores `x-mcp-header` rompan esas restricciones en vez de llamarla; y los desarrolladores de servidores no deberían marcar parámetros sensibles como claves de API o tokens, porque los valores de encabezado son visibles para cada proxy, balanceador de carga y log del camino.

Los transportes personalizados que corren sobre un flujo de bytes confiable reutilizan el encuadre de stdio en vez de inventarse uno nuevo, ya que stdio ya es solo JSON-RPC delimitado por saltos de línea sobre un flujo. El transporte HTTP+SSE más antiguo de 2024-11-05 está Deprecated: los servidores nuevos no deberían adoptarlo, y los existentes migran a Streamable HTTP.

```http
POST /mcp HTTP/1.1
Content-Type: application/json
MCP-Protocol-Version: 2026-07-28
Mcp-Method: tools/call
Mcp-Name: run_report
Mcp-Param-Region: us-west1

{"jsonrpc": "2.0", "id": 7, "method": "tools/call", "params": {"name": "run_report", "arguments": {"region": "us-west1", "dataset": "signups"}, "_meta": {"io.modelcontextprotocol/protocolVersion": "2026-07-28", "io.modelcontextprotocol/clientCapabilities": {}}}}
```

```json
{"jsonrpc": "2.0", "id": 7, "error": {"code": -32020, "message": "Header mismatch: Mcp-Method", "data": {"headers": ["Mcp-Method"]}}}
```

```figure
mcpa-19-transports
```

## Laboratorio interactivo

La figura pone stdio y Streamable HTTP lado a lado. A la izquierda, un cliente y un servidor intercambian líneas por `stdin`, `stdout` y un `stderr` punteado, sin capa de encabezados en absoluto: cada campo vive en `_meta`. A la derecha, un cliente publica en un punto de acceso y el servidor devuelve una respuesta con un POST; la flecha lleva un pequeño punto de control donde el servidor compara los encabezados reflejados contra el cuerpo, y una discrepancia se convierte en `400` más `-32020` en vez de llegar a la herramienta. Traza una llamada por ambos caminos y nota que el cuerpo JSON-RPC apenas cambia: solo el envoltorio que lo rodea lo hace.

## Laboratorio de práctica

Abre `code/main.py`. Construye un servidor con una herramienta `run_report` cuyo argumento `region` está marcado `x-mcp-header: Region`, y luego impulsa la misma llamada de tres maneras. `call_stdio` envía la petición directamente al servidor, como la vería un subproceso, con encuadre disponible a través de `frame_message` y `parse_frames`. `call_http` construye los encabezados reflejados con `build_http_headers`, los valida con `handle_http_request`, y solo entonces despacha al servidor, registrando tanto la petición como la respuesta envueltas como `{"http": {...}, "message": {...}}`. `call_http_with_header_mismatch` toma la misma petición, cambia solo su encabezado `Mcp-Method` a `prompts/get`, y muestra el `400` resultante más `-32020`; esa entrada va envuelta con `"violation"` para que el verificador de transcripción omita validar sus encabezados intencionalmente incorrectos y en su lugar compruebe la respuesta de error que la sigue.

```bash
python3 code/main.py
```

Los resultados que nunca se convierten en un mensaje JSON-RPC, un `405` para GET o DELETE, un `403` para un Origin no permitido, y un `202` sin cuerpo para una notificación aceptada, no están en la transcripción en absoluto, porque no hay objeto `result` ni `error` que los represente; viven en `handle_http_get_or_delete`, `validate_origin`, y `handle_http_notification`, y en los tests que ejercitan cada uno directamente.

Intenta cambiar el argumento `region` a un valor con una coma o un carácter no ASCII y vuélvelo a ejecutar; observa cómo `encode_header_value` pasa al centinela base64, y confirma que `decode_header_value` lo invierte exactamente.

## Artefacto entregado

`outputs/transport-selection-guide.md` es una referencia de una página: cuándo recurrir a stdio versus Streamable HTTP, la tabla exacta de encabezados con su campo de origen y su columna de requerido, la regla del centinela base64, y una lista de decisión de códigos de estatus para GET, DELETE, un Origin malo, una discrepancia de encabezado, y una notificación aceptada.

## Verifícalo

Ejecuta los tests desde el directorio de la lección:

```bash
python3 -m unittest discover code/tests
```

Comprueban las afirmaciones de esta lección: un frame stdio ida y vuelta a través de `parse_frames`, un mensaje con sangría y saltos de línea incrustados es rechazado, los encabezados reflejados para un `tools/call` coinciden exactamente con el cuerpo incluido el parámetro `x-mcp-header`, la codificación del centinela base64 coincide con los ejemplos resueltos de la propia especificación y se decodifica de vuelta al valor original, `Mcp-Name` se obtiene de `params.uri` para `resources/read` y se omite para un método sin campo de nombre, los encabezados coincidentes pasan la validación mientras que un encabezado `Mcp-Method` cambiado vuelve como `400` con `-32020`, un Origin no permitido es `403` mientras que uno permitido y uno faltante no lo son, GET y DELETE son ambos `405`, una notificación aceptada es `202`, y el ejemplo de discrepancia deliberado de la transcripción va envuelto como violación seguido inmediatamente de la respuesta de error real. El verificador de mensajes del protocolo del repositorio también valida la transcripción de la lección contra las reglas 2026-07-28:

```bash
python3 scripts/check_mcpa_wire.py certifications/mcpa/lessons/19-transports-and-http-headers
```

## Conexión con el proyecto final

El intercambio de extremo a extremo del proyecto final tiene que viajar por algún transporte, y cada encabezado que lleva tiene que satisfacer la misma regla cuerpo-es-verdad que construye esta lección: los campos reflejados existen para el enrutamiento, nunca como una segunda fuente de autoridad. Cuando el escenario del proyecto final valida una petición en el protocolo, está ejecutando la misma comparación encabezado-contra-cuerpo que implementaste aquí, y cuando argumenta por qué un flujo roto no puede simplemente reanudarse, se apoya en el mismo sin estado del que dependen tanto el reinicio stdio como el relanzamiento HTTP de esta lección.

## Términos clave

| Término | Significado |
|------|---------|
| stdio | El enlace de transporte que un cliente usa para lanzar y hablar con un servidor como un subproceso |
| Streamable HTTP | El enlace de transporte donde cada mensaje JSON-RPC es su propio POST a un punto de acceso MCP |
| Frame | Un mensaje JSON-RPC delimitado por salto de línea en stdio, que nunca contiene un salto de línea incrustado |
| `MCP-Protocol-Version` | El encabezado requerido que debe ser igual a la versión de protocolo del `_meta` de la petición |
| `Mcp-Method` | El encabezado requerido que refleja el `method` JSON-RPC de la petición |
| `Mcp-Name` | El encabezado que refleja `params.name` o `params.uri` para `tools/call`, `resources/read` y `prompts/get` |
| `x-mcp-header` | Una anotación del schema de herramienta que refleja un argumento en un encabezado `Mcp-Param-{Name}` |
| Centinela base64 | La codificación `=?base64?{value}?=` que se usa cuando un valor de encabezado no es ASCII plano de forma segura |
| `HeaderMismatch` | El error `-32020` que devuelve un servidor, con HTTP `400`, cuando un encabezado reflejado discrepa del cuerpo |
| Validación de Origin | La comprobación que rechaza un encabezado `Origin` no permitido con `403` para defenderse del DNS rebinding |

## Lecturas adicionales

- [Transports overview](https://modelcontextprotocol.io/specification/2026-07-28/basic/transports)
- [stdio transport](https://modelcontextprotocol.io/specification/2026-07-28/basic/transports/stdio)
- [Streamable HTTP transport](https://modelcontextprotocol.io/specification/2026-07-28/basic/transports/streamable-http)
- [Tool definitions: x-mcp-header](https://modelcontextprotocol.io/specification/2026-07-28/server/tools#x-mcp-header)
- `certifications/mcpa/research/mcp-2026-07-28-brief.md`, sección 9
- `phases/13-tools-and-protocols/09-mcp-transports`, que trabaja el mismo contrato de solo-POST con más profundidad