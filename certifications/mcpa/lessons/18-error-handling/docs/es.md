# Dos formas en que puede fallar una solicitud

> Una petición fallida no tiene derecho a inventarse su propio vocabulario. MCP 2026-07-28 fija un pequeño conjunto de números, divide cada fallo en uno de dos canales, y pone una lista firme de números permanentemente fuera de alcance.

**Tipo:** Referencia
**Idiomas:** Python
**Prerequisitos:** Lección 17
**Tiempo:** ~45 minutos

## Objetivos de aprendizaje

- Distinguir un error de protocolo de un error de ejecución de herramienta y saber qué canal debe usar un servidor para un fallo dado
- Nombrar los tres códigos de error reservados por MCP, -32020, -32021 y -32022, y los datos que lleva cada uno
- Aplicar la política de asignación de códigos de error de 2026-07-28: el sub-rango antiguo, el sub-rango reservado, y dónde pertenece un código definido por la aplicación
- Mapear un código de error JSON-RPC al estatus HTTP que un servidor Streamable HTTP debe devolver junto a él
- Explicar por qué -32002 y -32042 nunca deben ser emitidos por una implementación 2026-07-28, y qué reemplazó a cada uno

## El problema

Un servidor que nunca ha pensado con seriedad en el fallo tiende a inventarse su propio vocabulario de errores sobre la marcha. Un argumento faltante recibe un código improvisado, un tiempo de espera agotado aguas abajo recibe otro, un problema de permisos se convierte en una cadena inventada enterrada en un campo message. Nada de eso viaja. Un cliente construido por otro equipo no tiene forma de saber qué significa realmente el número que otro servidor eligió un martes, y dos servidores que llegan a ambos al mismo número conveniente, digamos -32001, pueden querer decir dos cosas no relacionadas con él. Esto no es hipotético: antes de que existiera la política de asignación de 2026-07-28, los SDKs oficiales de MCP discrepaban incluso sobre el código para un recurso faltante. Cuatro usaban -32002, uno usaba -32602, uno usaba -32603, y uno usaba un cero genérico. Un cliente que quisiera detectar de forma confiable "recurso no encontrado" entre servidores tenía que tratar cada SDK como un caso especial.

El costo cae más fuerte sobre el participante con menos margen para adivinar: el modelo que decide qué hacer a continuación. Una llamada a herramienta que falla y vuelve como un error JSON-RPC opaco que el cliente traga antes de que llegue al contexto del modelo no le da nada al modelo para aprender. Repite la misma llamada rota, o abandona una tarea que un solo argumento corregido habría terminado. Los puntos de control del ciclo de vida de la lección 17 ya dibujaron el contorno: validación, comprobaciones de capacidades y ejecución pueden fallar cada una, y tratar todos los fallos de la misma manera tira información que quien llama podría haber usado para recuperarse. Esta lección rellena los números exactos, el canal exacto por el que viaja cada uno, y los números que están permanentemente fuera de la mesa.

## El concepto

Cada fallo MCP regresa por exactamente uno de dos canales, y elegir el correcto es, según el propio enmarcado de la especificación, la distinción más probada de todo el modelo de errores.

Un **error de protocolo** significa que la petición misma era incorrecta: el método no existe, la herramienta nombrada no es una que este servidor expone, falta un campo requerido, o el servidor tuvo una falla interna. Es un objeto de error JSON-RPC estándar, y un cliente típicamente lo maneja él mismo en vez de mostrárselo al modelo:

```json
{
  "jsonrpc": "2.0",
  "id": 6,
  "error": {
    "code": -32602,
    "message": "Unknown tool: delete_everything"
  }
}
```

Un **error de ejecución de herramienta** significa que la petición estaba bien, el servidor ejecutó la herramienta, y la herramienta encontró un problema que quien llama puede arreglar: un argumento faltante o mal formado, un fallo de una API aguas abajo, una regla de negocio que la entrada violó, un handle expirado. Es un resultado `complete` normal con `isError: true`, y es exactamente el contenido que un modelo puede leer y corregirse por sí mismo:

```json
{
  "jsonrpc": "2.0",
  "id": 4,
  "result": {
    "resultType": "complete",
    "content": [{"type": "text", "text": "resolution is required for close_ticket"}],
    "isError": true
  }
}
```

Antes de 2026-07-28, la orientación de la propia especificación sobre esta separación era ambigua: una revisión temprana describía "invalid arguments" como error de protocolo e "invalid input data" como error de ejecución de herramienta, sin trazar una línea limpia entre ellos. SEP-1303 cerró la brecha fusionando ambos bajo errores de ejecución de herramienta. Un campo requerido faltante, un tipo equivocado, un valor fuera de rango: todo eso es `isError: true`, nunca `-32602`. Una herramienta desconocida es el único caso que sigue siendo un error de protocolo, porque no hay nada que corregir en los argumentos; la herramienta misma no existe.

Los códigos JSON-RPC 2.0 estándar cargan los fallos básicos del protocolo: `-32700` parse error (el cuerpo no era JSON válido, así que `id` se reporta como `null` porque no se pudo leer ninguno), `-32600` invalid request (JSON válido, pero no un objeto JSON-RPC bien formado), `-32601` method not found (el método mismo no es uno que este servidor implementa), `-32602` invalid params (una herramienta desconocida, una petición a la que le falta el `_meta` requerido, un recurso que no existe, un argumento de prompt inválido, un cursor de paginación inválido), y `-32603` internal error (el servidor mismo falló). La diferencia entre `-32601` y `-32602` merece memorizarse por sí sola: `-32601` es sobre el *método*, `-32602` es sobre *todo lo demás que está mal con la petición*, incluido un nombre de herramienta que el servidor nunca ha oído.

JSON-RPC reserva `-32000` a `-32099` para errores de servidor definidos por la implementación, y la política de asignación de 2026-07-28 particiona ese espacio limpiamente. `-32000` a `-32019` es antiguo: códigos que las implementaciones eligieron antes de que existiera esta política. Las implementaciones nuevas no deben asignar nada ahí, y deberían evitar el sub-rango entero. `-32020` a `-32099` está reservado para la especificación misma, y solo tres códigos en él están definidos:

```json
{"code": -32020, "message": "Header mismatch: Mcp-Name header value 'foo' does not match body value 'bar'"}
```

`-32020` es `HeaderMismatch`: un encabezado HTTP discrepa del cuerpo de la petición, o falta un encabezado requerido. `-32021` es `MissingRequiredClientCapability`: el servidor necesitaba una capacidad que el `clientCapabilities` de esta petición específica no declaró, y el error lleva `data.requiredCapabilities` nombrando lo que faltaba, haciendo eco de la negociación por petición de la lección 07. `-32022` es `UnsupportedProtocolVersion`: la versión de protocolo solicitada no es una que el servidor soporta, llevando `data.supported` (una lista) y `data.requested`, la forma de negociación de versión que introdujo la lección 05. Emitir cualquier otro código en `-32020` a `-32099` que no sea uno de estos tres está tajantemente prohibido.

Dos códigos están explícitamente retirados y nunca deben aparecer en una respuesta 2026-07-28. `-32002` era el código de recurso-no-encontrado hasta 2025-11-25; SEP-2164 lo reemplazó con `-32602` una vez que la inconsistencia entre SDKs hizo impracticable la vieja recomendación. `-32042` era un código más estrecho para que se requiriera elicitation en modo URL, y existió solo en la revisión 2025-11-25; no tiene reemplazo directo porque la elicitation en modo URL ahora se negocia a través del flujo MRTR ordinario en vez de un error dedicado. Un cliente construido para ser permisivo aún puede aceptar `-32002` de un servidor más antiguo por compatibilidad hacia atrás, pero un servidor 2026-07-28 no debe producirlo.

Los códigos definidos por la aplicación que encajan ni en un código MCP definido ni en `isError` deberían situarse enteramente fuera de `-32768` a `-32000`, el rango JSON-RPC reservado entero. En la práctica este caso debería ser raro: SEP-1303 existe precisamente para que una implementación recurra a `isError` antes de recurrir a un número nuevo.

En Streamable HTTP, varios de estos códigos vienen con un estatus HTTP documentado. Un header mismatch, una capacidad faltante, una versión no soportada, y una petición mal formada a la que le falta `_meta` se emparejan todos con `400 Bad Request`:

```http
POST /mcp HTTP/1.1
MCP-Protocol-Version: 2026-07-28
Mcp-Method: tools/list

```

Si el encabezado de esa petición hubiera discrepado del cuerpo, o si `_meta` hubiera faltado del cuerpo por completo, la respuesta es `400` con el error JSON-RPC correspondiente dentro. Un método desconocido recibe `404 Not Found` en cambio, ya que ese fallo es sobre el enrutamiento del punto de acceso propio, no la forma del mensaje. Más allá de la capa JSON-RPC por completo, unos pocos eventos de transporte y autorización llevan estatus HTTP sin ningún error JSON-RPC en absoluto: una notificación que el servidor acepta devuelve `202 Accepted` sin cuerpo, un `GET` o `DELETE` enviado al punto de acceso MCP moderno devuelve `405 Method Not Allowed`, un bearer token faltante o inválido devuelve `401 Unauthorized`, y un alcance OAuth insuficiente devuelve `403 Forbidden`.

Por último, una excepción estrecha a una regla que puedes tratar como absoluta de otro modo: una respuesta de error siempre devuelve el `id` de la petición, excepto cuando el id no pudo leerse en absoluto, como un cuerpo que falló al parsearse como JSON en primer lugar. Esa respuesta reporta `id: null`, porque nunca hubo un id que devolver.

```figure
mcpa-18-error-taxonomy
```

## Laboratorio interactivo

La figura pone los dos canales lado a lado. La columna izquierda lista los cinco códigos que un error de protocolo puede llevar en los escenarios de esta lección, cada uno una caja pequeña que un cliente lee y maneja por su cuenta. La columna derecha es una sola tarjeta: cada problema a nivel de herramienta, sea cual sea su causa, se convierte en la misma forma `isError: true`, que es el único canal que llega al modelo como contenido ordinario. La banda punteada en la parte inferior es la zona prohibida: el sub-rango antiguo y los dos códigos explícitamente retirados, una frontera que una implementación conforme nunca cruza en ninguna dirección.

## Laboratorio de práctica

`code/main.py` construye un pequeño servidor de helpdesk con dos herramientas y un cliente que lo impulsa a través de cada escenario que describe esta lección: un descubrimiento y una llamada a herramienta limpios, un argumento faltante, un valor de enum inválido, una llamada a una herramienta que no existe, una llamada que necesita una capacidad que la petición nunca declaró, una versión de protocolo no soportada, y una petición a la que le falta `_meta` por completo. Ejecútalo desde la raíz del repositorio:

```bash
python3 certifications/mcpa/lessons/18-error-handling/code/main.py
```

Lee primero el guardián: `is_forbidden_error_code` implementa la política de asignación como una función pura, y `safe_error` la llama antes de construir ninguna respuesta de error. Cada error que este servidor devuelve jamás pasa por `safe_error`, así que un código prohibido no puede llegar a un socket por accidente. Cerca del final de la transcripción hay dos entradas marcadas `violation`: muestran lo que un servidor no conforme habría devuelto erróneamente para un código antiguo de "tool call failed" y para el código retirado de recurso-no-encontrado, cada una envuelta para que sea inconfundiblemente un contraejemplo, nunca comportamiento de protocolo en vivo. Intenta llamar `main.safe_error(1, -32050, "made up")` tú mismo en un shell; obsérvalo lanzar `ForbiddenErrorCode` antes de que nada parecido a una respuesta llegue a construírsi. Luego intenta `main.safe_error(1, -32021, "fine")`, uno de los tres códigos reservados definidos, y obsérvalo tener éxito.

## Artefacto entregado

`outputs/error-code-decision-table.md` es una tabla de decisión de cuatro pasos: elige el canal, elige el código, confirma que no está en la lista prohibida, y luego sitúa correctamente un código definido por la aplicación si nada más encaja. También lleva el mapeo de estatus HTTP y los eventos de transporte que nunca llevan un error JSON-RPC en absoluto. Mantenla abierta mientras revisas el manejo de errores de un servidor.

## Verifícalo

Ejecuta los tests desde el directorio de la lección:

```bash
python3 -m unittest discover code/tests
```

Comprueban las afirmaciones de esta lección: una herramienta desconocida es `-32602`, un método desconocido es `-32601`, y un nombre de herramienta inventado en un servidor que responde se asigna a HTTP 404, un argumento faltante o inválido es `isError: true` en vez de un error de protocolo, una petición a la que le falta `_meta` es `-32602` mapeado a HTTP 400, una versión no soportada lleva `data.supported` y `data.requested`, una capacidad faltante lleva `data.requiredCapabilities`, una capacidad declarada deja pasar la llamada, el guardián rechaza `-32001`, `-32002`, `-32042`, y un código reservado sin definir cualquiera, mientras permite los tres definidos y los códigos enteramente fuera del rango reservado, un fallo de parseo reporta un id nulo, y la transcripción completa nunca lleva un código prohibido fuera de un envoltorio `violation`. El verificador de mensajes del protocolo del repositorio valida la misma transcripción contra las reglas 2026-07-28 directamente:

```bash
python3 scripts/check_mcpa_wire.py certifications/mcpa/lessons/18-error-handling
```

## Conexión con el proyecto final

El intercambio de extremo a extremo del proyecto final se apoya en esta lección cada vez que algo se tuerce dentro de él: una llamada a herramienta inválida según el schema debe volver como `isError` para que el modelo pueda autocorregirse antes de que la ejecución continúe, un `requestState` MRTR manipulado debe rechazarse sin inventarse un código nuevo para la ocasión, y un token emitido para la audiencia equivocada debe rechazarse de la manera que describe la lección 23, no plegarse en algún error de protocolo improvisado. Cuando el proyecto final te pide justificar una respuesta de fallo, la respuesta siempre es uno de dos canales y un código de la tabla de esta lección, nunca un número que te inventaste para la ocasión.

## Términos clave

| Término | Significado |
|------|---------|
| Error de protocolo | Un objeto de error JSON-RPC para una petición que era incorrecta de por sí: método desconocido, herramienta desconocida, envoltorio mal formado, fallo del servidor |
| Error de ejecución de herramienta | Un resultado `complete` normal con `isError: true`, contenido que el modelo puede leer y corregirse por sí mismo |
| Política de asignación | La regla de 2026-07-28 que divide `-32000` a `-32099` en un sub-rango antiguo y un sub-rango reservado para la especificación |
| `HeaderMismatch` | `-32020`, devuelto cuando un encabezado HTTP discrepa del cuerpo de la petición o falta un encabezado requerido |
| `MissingRequiredClientCapabilityError` | `-32021`, devuelto con `data.requiredCapabilities` cuando una petición necesita una capacidad que su propio `clientCapabilities` no declaró |
| `UnsupportedProtocolVersionError` | `-32022`, devuelto con `data.supported` y `data.requested` cuando una petición nombra una versión que el servidor no implementa |
| Código retirado | Un código que definió una revisión pasada y que 2026-07-28 prohíbe emitir, como `-32002` o `-32042` |
| `safe_error` | El guardián de esta lección: se niega a construir un código prohibido antes de que se construya ninguna respuesta |

## Lecturas adicionales

- [Base protocol: Error Codes](https://modelcontextprotocol.io/specification/2026-07-28/basic/index#error-codes)
- [Tools: Error Handling](https://modelcontextprotocol.io/specification/2026-07-28/server/tools#error-handling)
- [Streamable HTTP: Server Validation and header requirements](https://modelcontextprotocol.io/specification/2026-07-28/basic/transports/streamable-http#server-validation)
- [SEP-1303: Input Validation Errors as Tool Execution Errors](https://modelcontextprotocol.io/seps/1303-input-validation-errors-as-tool-execution-errors)
- [SEP-2164: Standardize Resource Not Found Error Code](https://modelcontextprotocol.io/seps/2164-resource-not-found-error)
- `certifications/mcpa/research/mcp-2026-07-28-brief.md`, sección 5