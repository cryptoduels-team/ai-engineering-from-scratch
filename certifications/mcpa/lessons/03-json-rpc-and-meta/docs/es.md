# La estructura de los mensajes JSON-RPC

> Un servidor que nunca ha hablado contigo antes todavía tiene que saber, solo con este mensaje, si esperas una respuesta, qué versión de protocolo hablas, y dónde terminan tus metadatos y empiezan tus argumentos.

**Tipo:** Referencia
**Idiomas:** Python
**Prerequisitos:** Lección 02
**Tiempo:** ~45 minutos

## Objetivos de aprendizaje

- Clasificar cualquier mensaje 2026-07-28 en los mensajes como petición, notificación, respuesta con resultado o respuesta con error, y enunciar la regla del id que hace que cada uno sea lo que es
- Explicar qué significa resultType, por qué complete e input_required son los dos valores centrales, y cómo debe tratar un cliente uno no reconocido o ausente
- Validar el nombre de una clave `_meta` contra el prefijo y la gramática del nombre, y distinguir un prefijo MCP reservado de uno meramente similar comprobando su segunda etiqueta, no la primera
- Nombrar las claves `_meta` reservadas que llevan cada una una petición, una notificación y un resultado, y la única excepción que la regla del prefijo hace para el contexto de trazas de OpenTelemetry
- Explicar por qué una petición a la que le falta un campo `_meta` requerido es rechazada con `-32602`, y por qué dos mensajes MCP nunca viajan juntos en un lote

## El problema

La lección 02 mostró a un cliente descubriendo dos servidores que nunca había visto y llamando una herramienta en cada uno. Debajo de ese intercambio hay una pregunta más pequeña y más afilada que el examen espera que respondas sin dudar: recibida una bolsa arbitraria de JSON que acaba de llegar por stdio o aterrizó en el cuerpo de un POST de Streamable HTTP, ¿qué tipo de mensaje es, y qué puede suponer un receptor sobre él?

JSON-RPC 2.0 le da a MCP cuatro formas entre las que elegir, y la especificación es estricta sobre cómo un receptor las distingue, porque un servidor sin estado no tiene acuerdo a nivel de conexión al que recurrir. Nunca hubo un intercambio inicial que fijara "esta conexión habla la versión X" ni "este flujo solo lleva peticiones del cliente Y". Cada mensaje tiene que llevar suficiente identidad propia para que un receptor que lo procesa de forma aislada, muy posiblemente en una réplica completamente distinta del servidor que procesó el mensaje anterior, llegue a la misma conclusión cada vez.

Esa auto-descripción ocurre en dos capas. La capa exterior es el envoltorio mismo: ¿esto es una petición que espera respuesta, una notificación que no, un resultado que terminó el trabajo, o un error que no lo hizo? Equivocarte en el campo `id` y un servidor no puede distinguir una petición de una notificación, o un cliente no puede emparejar una respuesta con la llamada que la produjo. La capa interior es `_meta`, la propiedad que una petición, una notificación o un resultado pueden usar para llevar hechos a nivel de protocolo, como qué versión de protocolo declara hablar una petición, sin que esos hechos choquen con lo que la aplicación misma ocurra en llamar `version` o `capabilities` en sus propios argumentos. Equivocarte en las reglas de nomenclatura de `_meta` y un campo específico de un servidor puede eclipsar en silencio, o ser eclipsado por, un campo del que el protocolo mismo depende.

## El concepto

**Cuatro formas, una regla cada una.** Una petición lleva `id`, `method` y `params` opcional; el id debe ser una cadena o un entero, nunca debe ser `null`, y no debe repetir un id sobre el que el remitente aún espera respuesta.

```json
{"jsonrpc": "2.0", "id": 7, "method": "tools/call", "params": {"name": "get_weather", "arguments": {"location": "Pune"}}}
```

Una notificación lleva `method` y `params` opcional, y no debe incluir un `id` en absoluto. El receptor no debe enviar ninguna respuesta, jamás, ni éxito ni fracaso.

```json
{"jsonrpc": "2.0", "method": "notifications/progress", "params": {"progressToken": 7, "progress": 1, "total": 2}}
```

Una respuesta con resultado hace eco del `id` de la petición y lleva un objeto `result`. Ese objeto debe incluir un campo `resultType`.

```json
{"jsonrpc": "2.0", "id": 7, "result": {"resultType": "complete", "content": [{"type": "text", "text": "Pune: sunny, 26C"}], "isError": false}}
```

Una respuesta con error también hace eco del `id` de la petición, salvo en el único caso en que el id no se pudo leer en absoluto porque la petición misma era demasiado malformada para parsearse; lleva un objeto `error` con un `code` entero y un `message` de cadena, y puede añadir un campo `data`.

```json
{"jsonrpc": "2.0", "id": 3, "error": {"code": -32602, "message": "Missing required _meta field(s): io.modelcontextprotocol/protocolVersion"}}
```

**resultType le dice al cliente cómo leer lo que sigue.** Un valor de `"complete"` significa que el resultado contiene el contenido final y no hay nada más que hacer. Un valor de `"input_required"` significa que el resultado es un `InputRequiredResult`, la forma que usa el patrón de múltiples viajes de ida y vuelta para pedirle al cliente más antes de que la llamada original pueda terminar; esa mecánica de reintento es su propia lección más adelante en esta ruta. Las extensiones pueden registrar más valores, como `"task"` para trabajo de larga duración, pero solo cuando el cliente ha anunciado la capacidad correspondiente. Un cliente que recibe un resultType que no reconoce debe tratar el resultado como inválido en vez de adivinar su forma, y un cliente que habla con un servidor en una versión de protocolo anterior que nunca envió resultType en absoluto debe tratar el campo ausente como `"complete"`, que es la única pieza de compatibilidad hacia atrás que esta regla, por lo demás estricta, deja espacio.

**`_meta` mantiene los hechos del protocolo fuera del espacio de nombres propio de la aplicación.** Una clave `_meta` tiene dos partes: un prefijo opcional, y un nombre. Cuando está presente, el prefijo es una o más etiquetas separadas por puntos seguidas de una barra; cada etiqueta empieza con una letra, termina con una letra o un dígito, y puede usar letras, dígitos o guiones en el medio. El nombre, cuando no está vacío, empieza y termina con un carácter alfanumérico y puede usar letras, dígitos, guiones, guiones bajos y puntos en el medio. Un prefijo está reservado para uso propio de MCP siempre que su segunda etiqueta, no la primera, sea `modelcontextprotocol` o `mcp`. Esa única palabra en segunda posición es donde viven la mayoría de las trampas del examen: `io.modelcontextprotocol/protocolVersion` y `dev.mcp/anything` están ambos reservados, porque `modelcontextprotocol` y `mcp` están en la segunda posición. `com.example.mcp/scanId` no está reservado, porque su segunda etiqueta es `example`; `mcp` solo aparece en tercero. Una clave como `mcp.example/thing`, donde `mcp` es la primera etiqueta y nada reservado ocupa la segunda, tampoco está reservada por esta regla. Se anima a las implementaciones a usar notación DNS inversa para sus propios prefijos, como `com.example/` en vez de `example.com/`, precisamente para que una colisión de espacio de nombres sea una elección, no un accidente.

**Cada petición declara su propia versión y capacidades; cada resultado puede decir quién respondió.** Tres claves `_meta` bajo `io.modelcontextprotocol/` importan en cada petición: `protocolVersion` (una cadena, requerida), `clientCapabilities` (un objeto, requerido, y permitido vacío), y `clientInfo` (un `Implementation` que nombra al cliente, no estrictamente requerido pero esperado en cada petición salvo que un cliente se haya configurado deliberadamente para omitirlo). Una cuarta, `logLevel`, opta una única petición a notificaciones de log para la funcionalidad de logging deprecated; una lección posterior sobre funcionalidades de cliente deprecated la cubre completa. Una petición a la que le falta cualquiera de los dos campos requeridos es malformada, y un servidor conforme debe rechazarla con el error JSON-RPC `-32602` y, en un transporte HTTP, un status `400 Bad Request`. De vuelta a la respuesta, un servidor debería adjuntar `io.modelcontextprotocol/serverInfo` al `_meta` de un resultado para que la respuesta nombre la implementación que la produjo. Tanto `clientInfo` como `serverInfo` son auto-declarados por el lado que los envía y nunca son verificados por el protocolo; existen para mostrarlos, registrarlos y depurarlos, y un servidor o una pasarela que deje que uno de los dos influya en una decisión de autorización o enrutamiento ha confundido un campo de cortesía con una credencial.

**Una lista corta de otras claves está reservada directamente.** `progressToken`, llevada sin prefijo alguno, opta una petición a notificaciones de progreso. `io.modelcontextprotocol/subscriptionId` aparece en cada notificación entregada vía un stream `subscriptions/listen` para que el cliente pueda decir qué suscripción la produjo, una mecánica que una lección posterior sobre notificaciones y suscripciones desarrolla por completo. Las claves `traceparent`, `tracestate` y `baggage` son la única excepción deliberada a la regla del prefijo: la convención propia de trace context de OpenTelemetry espera esos nombres desnudos exactos, así que MCP los reserva sin prefijo de espacio de nombres en vez de romper la interoperabilidad con las herramientas de trazado existentes, una elección documentada en SEP-414.

**Ningún mensaje viaja jamás acompañado.** El agrupamiento de peticiones de JSON-RPC fue eliminado de MCP en la revisión 2025-06-18 y no ha vuelto. En Streamable HTTP, un cuerpo de POST lleva exactamente una petición o una notificación; en stdio, una línea delimitada por un salto de línea lleva exactamente un mensaje. Si un cliente tiene tres peticiones listas, envía tres cuerpos de POST, no un array de tres.

```figure
mcpa-03-envelope
```

## Laboratorio interactivo

La fila superior de la figura alinea las cuatro formas lado a lado con el campo por el que cada una vive o muere: el id no null de una petición, la ausencia completa de uno en una notificación, el resultType de un resultado, el code y message de un error. La mitad inferior acerca dos veces una única clave `_meta`, partiendo cada una en la barra diagonal en sus etiquetas y su nombre. `io.modelcontextprotocol/protocolVersion` resalta su segunda etiqueta, `modelcontextprotocol`, para mostrar por qué está reservada. `com.example.mcp/scanId` también resalta su segunda etiqueta, pero esa etiqueta es `example`, así que nada está reservado aunque `mcp` sí aparece más adelante en la cadena. Lee las dos filas resaltadas lado a lado y la trampa se explica sola: la posición, no la presencia, decide si un prefijo pertenece a MCP.

## Laboratorio de práctica

Abre `code/main.py`. No tiene llamadas de red ni SDK, solo las formas de mensaje que esta lección enseña. `classify_message` mira un dict crudo y devuelve `"request"`, `"notification"`, `"result"`, `"error"` o `"invalid"`, usando exactamente la regla del id descrita arriba: un `method` sin `id` es una notificación, un `method` con un id bien formado es una petición, y un `method` con un id `null` no es ninguna de las dos, así que vuelve como invalid. `meta_key_status` toma una cadena de clave y devuelve `"reserved"`, `"free"` o `"invalid"`, aplicando la gramática del prefijo y la regla de la segunda etiqueta para decidir.

```bash
python3 code/main.py
```

Lee la lista de clasificación impresa contra la sección de concepto primero, luego mira cómo `run_scenario` representa un intercambio corto: una petición `tools/call` bien formada respondida con un resultado completo, una notificación `notifications/progress` que no recibe respuesta, y tres errores deliberados que el verificador de mensajes del protocolo trata como violaciones en vez de tráfico real, cada uno etiquetado con la razón de su error. Uno es una notificación que lleva un id que nunca debería tener. Uno es una petición cuyo id es `null`. Uno es una petición a la que le falta `_meta` por completo; esa va seguida del verdadero error `-32602` que un servidor conforme devuelve, producido por la misma función `handle_request` que usó la llamada bien formada. Cambia el campo que falta a `clientCapabilities` en vez de `protocolVersion` y vuelve a ejecutar para ver que el mensaje de error nombre la otra clave.

## Artefacto entregado

`outputs/message-shapes-reference.md` es una referencia de una página para las cuatro formas de mensaje, los valores de resultType, la gramática de `_meta` con el test de la segunda etiqueta paso a paso, y la tabla completa de claves reservadas, cada fila citando el brief. Mantenla abierta mientras lees tráfico MCP crudo; responde "¿es válida esta forma?" y "¿es esta clave mía para usarla?" más rápido que hojear la especificación.

## Verifícalo

Ejecuta los tests desde el directorio de la lección:

```bash
python3 -m unittest discover code/tests
```

Comprueban las afirmaciones de esta lección: las cuatro formas se clasifican correctamente, un id de petición null y una notificación con id son ambos rechazados, un resultado sin resultType es marcado, `io.modelcontextprotocol/protocolVersion` y `dev.mcp/anything` vuelven como reserved mientras que `com.example.mcp/anything` vuelve como free, las cuatro claves reservadas desnudas son reconocidas, un nombre de clave malformado es inválido, una petición a la que le falta `protocolVersion` o le falta `clientCapabilities` vuelve cada una como `-32602`, una petición bien formada completa con normalidad, y cada resultado sin envolver en la transcripción lleva un resultType. El verificador de mensajes del protocolo del repositorio valida la misma transcripción contra el conjunto completo de reglas de 2026-07-28, incluida cómo se envuelven las tres violaciones deliberadas:

```bash
python3 scripts/check_mcpa_wire.py certifications/mcpa/lessons/03-json-rpc-and-meta
```

## Conexión con el proyecto final

La lección 04 construye la ausencia de estado directamente sobre el envoltorio que esta lección define: un servidor solo puede tratar cada petición como autocontenida porque cada petición ya lleva su propia versión y capacidades en `_meta`, sin nada que sobre para inferir de la conexión. La taxonomía de errores de la lección 18 asume que ya sabes que `-32602` es el código que produce un `_meta` malformado y que el campo `data` de una respuesta con error es opcional. El intercambio de punta a punta del proyecto final abre con una petición construida exactamente igual que la del laboratorio de práctica de esta lección, `_meta` y todo, y nada posterior de la ruta funciona si ese primer envoltorio está mal.

## Términos clave

| Término | Significado |
|---------|-------------|
| Petición | Un mensaje con `id`, `method` y `params` opcional; espera exactamente una respuesta |
| Notificación | Un mensaje con `method` y `params` opcional, nunca un `id`; no recibe respuesta |
| Respuesta con resultado | Una respuesta que hace eco del id de la petición y lleva un objeto `result` con resultType |
| Respuesta con error | Una respuesta que lleva un objeto `error` con un `code` entero y un `message` de cadena |
| resultType | El campo que nombra qué tipo de resultado es este: complete, input_required, o un valor de extensión |
| `_meta` | La propiedad que lleva metadatos a nivel de protocolo, con clave de un prefijo opcional de puntos más un nombre |
| Prefijo reservado | Un prefijo `_meta` cuya segunda etiqueta separada por puntos es `modelcontextprotocol` o `mcp` |
| protocolVersion | El campo `_meta` requerido que nombra la versión de protocolo que habla una petición |
| clientCapabilities | El campo `_meta` requerido que nombra las capacidades relevantes para una petición |
| Campo auto-declarado | clientInfo y serverInfo: identidad provista por el remitente, nunca verificada, nunca una señal de seguridad |

## Lecturas adicionales

- [Especificación MCP 2026-07-28, Base Protocol](https://modelcontextprotocol.io/specification/2026-07-28/basic), especialmente Messages y el campo general `_meta`
- [SEP-414, OpenTelemetry trace context en `_meta`](https://modelcontextprotocol.io/seps/414-request-meta)
- [Schema TypeScript, fuente de verdad de cada forma de mensaje](https://github.com/modelcontextprotocol/modelcontextprotocol/blob/main/schema/2026-07-28/schema.ts)
- `certifications/mcpa/research/mcp-2026-07-28-brief.md`, secciones 2 y 3