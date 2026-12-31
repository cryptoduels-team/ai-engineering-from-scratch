# Herramientas: cómo invocar acciones e interpretar los resultados

> Una llamada de herramienta es una petición como cualquier otra. Lo que se gana su propia lección es todo lo que el resultado puede llevar de vuelta: texto plano, una imagen, audio, un enlace a un recurso, o un recurso entero incrustado, cada uno etiquetado con pistas sobre para quién es y qué tan fresco está.

**Tipo:** Referencia
**Idiomas:** Python
**Prerequisitos:** Lección 10
**Tiempo:** ~45 minutos

## Objetivos de aprendizaje

- Leer una página de `tools/list` por sus pistas de paginación y caché, y explicar por qué la lista de herramientas que recibe un cliente no debe depender de qué conexión la pidió
- Llamar una herramienta y leer un `CallToolResult` separado en sus tres campos: `content`, `structuredContent` e `isError`
- Identificar cada tipo de bloque de contenido que un resultado de herramienta puede llevar, texto, imagen, audio, un enlace de recurso y un recurso incrustado, y qué describen sus propias anotaciones
- Aplicar el valor predeterminado de cada anotación de herramienta cuando un servidor omite el objeto de anotaciones, y explicar por qué esos valores se inclinan a la cautela en vez de a la permisividad
- Trazar cómo un cambio en la lista de herramientas de un servidor llega a un cliente que ya abrió un flujo `subscriptions/listen`

## El problema

Un servidor puede exponer una herramienta o varias cientos. Si `tools/list` respondiera con el conjunto completo cada vez, en un bloque sin paginar, y la respuesta no llevara ninguna promesa sobre cuánto tiempo seguía buena la respuesta, cada vuelta del modelo re-traería el catálogo entero para nada o actuaría sobre una copia que ya pudiera estar obsoleta. Nada en la petición ni en la respuesta le diría a un cliente cuál elección es segura.

Llamar una herramienta plantea una versión más afilada del mismo problema. El trabajo de una herramienta puede ser decir una frase, dibujar un cuadro, o devolver los bytes reales de un archivo, y un único contrato de "devuelve una cadena" no puede describir nada de eso con honestidad. Si cada resultado fuera forzado a una sola forma, un cliente tendría que adivinar si el texto que recibió estaba destinado a que lo leyera el modelo, a que lo viera el usuario, o a que fetcheara él solo como un recurso, y no tendría manera limpia de distinguir una llamada que falló de entrada de una que simplemente devolvió algo que el modelo aún necesita leer y corregir.

La revisión 2026-07-28 responde ambos problemas con el mismo instinto: dar a los mensajes suficiente estructura para que un cliente nunca tenga que adivinar. Las pistas de paginación y caché viajan sobre la lista, el contenido vuelve tipado bloque a bloque, y el modo de fallo de una llamada es un campo que comprobar en vez de una forma que hacer ingeniería inversa.

## El concepto

Un cliente pregunta qué puede hacer un servidor con `tools/list`. La petición puede llevar un `cursor` opaco copiado de una página anterior; la primera petición lo omite. Como `tools/list` es una de las operaciones cacheables, un resultado `"complete"` siempre lleva un `ttlMs` entero y un `cacheScope` de `"public"` o `"private"`, y cuando quedan más herramientas también lleva `nextCursor`, otra cadena opaca que el cliente pasa de vuelta sin examinar.

```json
{
  "jsonrpc": "2.0",
  "id": 2,
  "result": {
    "resultType": "complete",
    "tools": [
      {"name": "get_readme_link", "description": "Point at the project README instead of inlining it.", "inputSchema": {"type": "object", "additionalProperties": false}}
    ],
    "nextCursor": "",
    "ttlMs": 300000,
    "cacheScope": "public"
  }
}
```

Ese `nextCursor` es la cadena vacía a propósito: es un valor de cursor legal, no un centinela de "nada queda". Un cliente que decida si sigue paginando con `if result.get("nextCursor")` parará una página antes, porque una cadena vacía es falsy en la mayoría de los lenguajes. La única comprobación correcta es si la clave está presente en absoluto. La paginación misma es detalle de implementación del servidor de punta a punta; un cliente que parsea, decodifica o incrementa un cursor se está apoyando en algo que la siguiente versión del servidor es libre de cambiar sin aviso. La misma disciplina aplica al contenido de la lista: tres llamadas a `tools/list` desde tres conexiones no relacionadas contra un conjunto de herramientas sin cambios deben volver idénticas, en el mismo orden. El conjunto solo puede diferir porque la autorización en la petición cambió lo que a ese llamador se le permite ver, nunca por nada que una conexión ocurra en recordar.

Invocar una herramienta es `tools/call`, con `name` y `arguments` en `params`. Lo que sea que vuelva es un `CallToolResult`: una lista `content` que nunca se omite, un valor `structuredContent` opcional, y un `isError` opcional. Dejar `isError` fuera del resultado significa que la llamada tuvo éxito; solo `true` marca un problema en el que la herramienta misma se topó mientras hacía su trabajo. Una herramienta que también define un `outputSchema` pone su respuesta estructurada en `structuredContent` y, para que los clientes que solo leen texto reciban igualmente los datos, espeja ese mismo valor serializado en un bloque de texto dentro de `content`.

```json
{
  "jsonrpc": "2.0",
  "id": 5,
  "result": {
    "resultType": "complete",
    "content": [{"type": "text", "text": "{\"id\": \"TCK-9\", \"title\": \"VPN drops every hour\", \"status\": \"open\"}"}],
    "structuredContent": {"id": "TCK-9", "title": "VPN drops every hour", "status": "open"}
  }
}
```

`content` es una lista porque una llamada puede devolver más de un tipo de cosa a la vez, y cinco tipos de bloque cubren cada caso que la especificación define. Un bloque `text` lleva `text`. Un bloque `image` lleva `data` en base64 y un `mimeType`. Un bloque `audio` lleva los mismos dos campos para sonido. Un bloque `resource_link` apunta a un recurso por `uri` y `name` en vez de incluirlo en el mensaje, útil cuando el contenido es grande o el modelo puede que nunca necesite leerlo. Un bloque `resource` incrusta los contenidos del recurso mismo (`uri`, `mimeType`, y `text` o `blob`) directamente en el resultado. Cualquiera de estos bloques puede llevar sus propias `annotations`: un `audience` que nombra para quién es el bloque (`user`, `assistant`, o ambos), un `priority` entre 0 y 1, y un timestamp `lastModified`. Estas anotaciones de contenido van al lado de los otros campos del bloque, hermanas de `data` o `resource`, nunca anidadas un nivel más profundas, una colocación que merece leerse dos veces porque es fácil suponer que las anotaciones de un recurso incrustado viven dentro de su objeto `resource` cuando el schema las mantiene al lado en su lugar.

```json
{
  "type": "resource",
  "resource": {"uri": "config://release-desk/thresholds", "mimeType": "application/json", "text": "{\"maxOpenIncidents\": 5}"},
  "annotations": {"audience": ["user", "assistant"], "priority": 0.7, "lastModified": "2026-07-01T00:00:00Z"}
}
```

Un conjunto distinto de anotaciones describe la herramienta misma, no el contenido de ningún resultado: `readOnlyHint`, `destructiveHint`, `idempotentHint`, `openWorldHint`, más un `title` para mostrarlo. Ninguna es una garantía. Un cliente debe tratarlas como no confiables salvo que el servidor mismo sea confiable, y un servidor que no dice nada sobre una herramienta deja igualmente al cliente valores predeterminados a los que recurrir: `readOnlyHint` false, `destructiveHint` true (significativa solo una vez `readOnlyHint` es false), `idempotentHint` false, y `openWorldHint` true. Esos valores predeterminados se inclinan a la cautela a propósito. Una herramienta sin ninguna anotación se trata como si llamarla dos veces pudiera hacer algo distinto la segunda vez, no porque eso sea probable, sino porque nada le dijo al cliente lo contrario.

Un servidor que declara `tools: {listChanged: true}` promete decir algo cuando su conjunto de herramientas cambia, y lo dice en un flujo en vez de en la conexión en general. Un cliente lo abre con `subscriptions/listen`, nombrando `toolsListChanged` en `params.notifications`. El primer mensaje de vuelta es siempre `notifications/subscriptions/acknowledged`, haciendo eco de qué tipos solicitados aceptó el servidor honrar, etiquetado en `_meta` con `io.modelcontextprotocol/subscriptionId`, el mismo valor que el `id` propio de la petición listen. Cada `notifications/tools/list_changed` posterior en ese flujo lleva el mismo id de suscripción, así que un cliente que malabarea varios flujos abiertos sabe cuál acaba de hablar. La notificación no lleva lista propia, solo la noticia de que la anterior está obsoleta; el cliente la re-trae con un `tools/list` ordinario.

```figure
mcpa-11-tool-call
```

## Laboratorio interactivo

La figura dispone un viaje de ida y vuelta de un `tools/call`: la petición yendo en un sentido, el `CallToolResult` volviendo en el otro, y debajo de las flechas, los cinco tipos de bloque de contenido que el array `content` de ese resultado puede combinar. Debajo de eso, el campo `isError` del mismo resultado se ramifica de dos maneras: omitido o false significa que la llamada fue bien, true significa que la herramienta se topó con un problema que el modelo puede leer y sobre el que actuar. Nada en la imagen es único de un servidor en particular; la misma forma aplica si la herramienta dijo una frase, dibujó un badge, o devolvió un enlace a un archivo que nadie necesitaba leer aún.

## Laboratorio de práctica

Abre `code/main.py`. Construye un servidor `release-desk` con seis herramientas, una por cada tipo de bloque de contenido más un resumen de ticket estructurado, y las lista tres páginas de dos herramientas por página, con la página del medio terminando en un cursor de cadena vacía a propósito.

```bash
python3 code/main.py
```

Lee las páginas impresas contra la sección de concepto: las dos primeras páginas terminan cada una en un `nextCursor` que el cliente nunca interpreta, y solo la tercera página termina sin ninguna clave `nextCursor`, la única señal de que la paginación realmente terminó. Luego encuentra `render_for_audience` cerca del principio del archivo y obsérvalo mantener la imagen del badge fuera de un render para `"assistant"` mientras la mantiene para `"user"`, usando la lista exacta `annotations.audience` que `render_badge` adjuntó a su propio bloque. Por último mira el intercambio `subscriptions/listen` cerca del final de la transcripción: un acuse de recibo, luego un `notifications/tools/list_changed` en el momento en que una séptima herramienta, `triage_incident`, se registra a mitad del flujo, y luego un recorrido `tools/list` fresco que ahora necesita una cuarta página para alcanzarla. Añade una octava herramienta tuya a `build_tool_server`, vuelve a ejecutar, y confirma que tanto el corte de páginas como los valores predeterminados de `effective_tool_annotations` se ajustan sin tocar una sola línea de código de cliente.

## Artefacto entregado

`outputs/tool-result-anatomy.md` es una referencia de una página para el trozo de este examen de esta lección: los campos de paginación y caché de `tools/list`, la forma de `CallToolResult`, una tabla de los cinco tipos de bloque de contenido con sus campos requeridos, los valores predeterminados de anotaciones de herramientas, y la versión de una línea del flujo listChanged. Tenla al lado de las definiciones de herramientas de un servidor real las primeras veces que revises una; cada fila remonta a un campo que el código de esta lección realmente fija.

## Verifícalo

Ejecuta los tests desde el directorio de la lección:

```bash
python3 -m unittest discover code/tests
```

Comprueban las afirmaciones de esta lección: que cada tipo de bloque de contenido vuelve bien formado, que un `resource_link` siempre lleva un `uri` y un `name`, que un recurso incrustado mantiene sus `annotations` junto al objeto `resource` en vez de dentro de él, que filtrar contenido por audience realmente excluye bloques destinados a alguien más, que `isError` sigue ausente en un éxito normal, que `tools/list` pagina correctamente a través de un cursor de cadena vacía sin parar antes, que un cursor no reconocido es rechazado, que una petición a la que le faltan sus metadatos es rechazada, que la lista de herramientas es idéntica desde dos conexiones independientes, que las anotaciones de herramienta omitidas resuelven a los valores predeterminados documentados, y que un flujo `subscriptions/listen` manda un acuse de recibo antes de reportar cualquier cambio. El verificador de mensajes del protocolo del repositorio también valida la transcripción de esta lección contra las reglas de 2026-07-28:

```bash
python3 scripts/check_mcpa_wire.py certifications/mcpa/lessons/11-the-tools-primitive
```

## Conexión con el proyecto final

El único intercambio largo del proyecto final llama una herramienta, valida sus argumentos contra un schema, y lee un resultado `isError` de vuelta en un reintento corregido. Ambas jugadas son el `CallToolResult` de esta lección, leído de la misma manera sea que la llamada esté sola o dentro de un script más largo: `content` es lo que ve el modelo, `structuredContent` es en lo que un programa puede confiar sin re-parsear texto, e `isError` es la diferencia entre una petición que estaba mal y una herramienta que se topó con un problema que vale la pena explicar.

## Términos clave

| Término | Significado |
|---------|-------------|
| Herramienta | Una acción controlada por el modelo y tipada por schema que un servidor expone por nombre |
| `tools/list` | La petición paginada y cacheable que enumera las herramientas de un servidor |
| `tools/call` | La petición que invoca una herramienta por nombre con argumentos |
| `CallToolResult` | La forma del resultado de una llamada de herramienta: `content`, `structuredContent` opcional, `isError` opcional |
| Bloque de contenido | Un ítem de la lista `content` de un resultado de herramienta: texto, imagen, audio, un enlace de recurso, o un recurso incrustado |
| `resource_link` | Un bloque de contenido que apunta a un recurso por URI en vez de incluirlo en el mensaje |
| Anotaciones de contenido | `audience`, `priority` y `lastModified` en un bloque de contenido, describiendo quién debería verlo y qué tan fresco está |
| Anotaciones de herramienta | `readOnlyHint`, `destructiveHint`, `idempotentHint`, `openWorldHint`: pistas no confiables sobre el comportamiento de una herramienta |
| `nextCursor` | El token opaco que lleva un resultado paginado cuando quedan más herramientas; su presencia, no su verdad, decide |
| `subscriptions/listen` | La petición que abre un flujo que un servidor usa para anunciar `notifications/tools/list_changed` |

## Lecturas adicionales

- [Especificación MCP 2026-07-28, Tools](https://modelcontextprotocol.io/specification/2026-07-28/server/tools)
- [Especificación MCP 2026-07-28, Subscriptions](https://modelcontextprotocol.io/specification/2026-07-28/basic/patterns/subscriptions)
- [Especificación MCP 2026-07-28, Schema Reference](https://modelcontextprotocol.io/specification/2026-07-28/schema)
- `certifications/mcpa/research/mcp-2026-07-28-brief.md`, sección 10
- `phases/13-tools-and-protocols/07-building-an-mcp-server` y `phases/13-tools-and-protocols/28-mcp-tool-contracts-and-content`, que construyen contratos de herramientas y manejo de contenido a fondo