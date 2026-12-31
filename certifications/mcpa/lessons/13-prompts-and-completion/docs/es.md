# Plantillas de prompts y sugerencias para completar argumentos

> Un prompt es una plantilla que el servidor escribe y el usuario elige ejecutar. Nada sobre él debería sorprender a quien lo eligió.

**Tipo:** Referencia
**Idiomas:** Python
**Prerequisitos:** Lección 12
**Tiempo:** ~45 minutos

## Objetivos de aprendizaje

- Explicar por qué los prompts son controlados por el usuario, y en qué se diferencia eso de la primitiva de herramientas controlada por el modelo y la primitiva de recursos guiada por la aplicación
- Leer las peticiones y resultados de `prompts/list` y `prompts/get`, incluidos argumentos, cursores de paginación y pistas de caché
- Construir contenido `PromptMessage` a partir de texto y enlaces de recurso, y sustituir los argumentos suministrados por el llamador en una plantilla
- Devolver `-32602` para un nombre de prompt desconocido, un argumento requerido faltante, y un cursor de paginación no reconocido
- Usar `completion/complete` con referencias `ref/prompt` y `ref/resource`, `context.arguments`, y el límite de 100 valores con `hasMore`

## El problema

Un host que deja a un usuario escribir un comando con barra necesita algún sitio para guardar el texto en el que esos comandos se expanden. Podría hardcodear un puñado de plantillas en el cliente, pero entonces cada plantilla nueva necesita una versión del cliente, y ningún host coincide con el mismo conjunto que otro. Podría dejar que el modelo invente la redacción cada vez, pero entonces un prompt cuidadoso y revisado, el tipo que un equipo escribe una vez y quiere que todos reutilicen del mismo modo, deriva de manera algo distinta cada vez que corre.

MCP le da a ese texto un hogar en el servidor, detrás de una primitiva construida exactamente para esto: contenido que el usuario elige a propósito, con argumentos con nombre que el host puede convertir en un formulario. El servidor que posee el dominio (una política de revisión de código, un runbook de incidente, un anuncio de release) posee también la redacción, y todo cliente que hable MCP puede listar qué hay disponible, mostrárselo al usuario, recolectar los argumentos, y renderizar la misma plantilla del mismo modo. Escribir suele pasar por un menú o un comando con barra, pero el protocolo no manda una interfaz particular. Lo que fija es el contrato: el usuario decide cuándo corre un prompt, y su contenido son datos que el servidor sirve, no algo que un cliente empaquete por adelantado.

Un segundo problema, más pequeño, vive al lado del primero: una vez que una plantilla tiene más de un argumento, rellenarlos a mano es lento y propenso a errores. `completion/complete` lo resuelve dejando que el servidor sugiera valores mientras el usuario escribe, y dejando que sugerencias posteriores tomen en cuenta respuestas anteriores.

## El concepto

Primero el modelo de control, porque decide todo lo demás sobre esta primitiva. Las herramientas son controladas por el modelo: el modelo decide cuándo llamar una. Los recursos son guiados por la aplicación: el host decide qué contenido de recurso entra en el contexto. Los prompts son controlados por el usuario: el usuario selecciona uno explícitamente, comúnmente a través de un menú que el host renderiza como comandos con barra. El servidor sigue siendo quien escribe la redacción del prompt, sus argumentos y los mensajes que renderiza. Control significa quién decide cuándo corre, no quién escribe lo que dice.

Un servidor que soporta esta primitiva declara `prompts: {"listChanged": true}` en el objeto `capabilities` de su resultado `server/discover` y debe entonces responder a `prompts/list`. Ese resultado lleva `resultType: "complete"`, un array `prompts`, y, porque `prompts/list` es una de las seis operaciones cacheables, un `ttlMs` entero y un `cacheScope` de `"public"` o `"private"`. El listado soporta paginación: un `cursor` opaco en la petición y un `nextCursor` opaco en el resultado cuando quedan más páginas. Un cursor que el servidor nunca emitió no es un fallo suave, es `-32602` Invalid params, el mismo código que cubre un nombre de prompt inválido o faltante.

```json
{
  "jsonrpc": "2.0",
  "id": 1,
  "method": "prompts/list",
  "params": {
    "_meta": {
      "io.modelcontextprotocol/protocolVersion": "2026-07-28",
      "io.modelcontextprotocol/clientCapabilities": {}
    }
  }
}
```

Cada entrada en `prompts` nombra el prompt y lista sus `arguments`, cada uno con un `name`, una `description` y un flag `required`. Un cliente puede construir un formulario directamente desde esa lista antes de que el usuario haya escrito nada. Para resolver la plantilla, el cliente envía `prompts/get` con `name` y un mapa `arguments` de cadenas. Existen dos formas de fallo, y el examen se apoya en la diferencia con la primitiva de herramientas: aquí no hay canal `isError`, porque un prompt no ejecuta nada, solo renderiza texto. Un nombre de prompt desconocido y un argumento requerido faltante son ambos errores JSON-RPC ordinarios, `-32602`, no un resultado parcial que el modelo deba remendar. La revisión 2026-07-28 también permite a `prompts/get` responder con un `InputRequiredResult` en vez de un resultado final, la misma forma de múltiples viajes de ida y vuelta que mantiene un tools/call sin estado mientras un servidor todavía necesita una respuesta más antes de poder terminar de renderizar; ese mecanismo tiene su propia lección más adelante en esta ruta.

Un resultado `prompts/get` exitoso lleva `messages`, cada uno con un `role` de `"user"` o `"assistant"` y un bloque de contenido. Un bloque `text` es el caso común, con los valores de argumento ya sustituidos en la redacción. Un mensaje puede llevar en cambio un `resource_link`, un `uri`, `name` y `mimeType` que apunta a un recurso sin incluir sus bytes en el mensaje, útil para una guía de estilo o un runbook que la revisión debería citar pero no duplicar. Un mensaje también puede llevar un bloque `resource` incrustado, el `uri`, `mimeType` del recurso, y `text` o un `blob` en base64, directamente en el mensaje cuando el contenido es lo bastante pequeño para enviarse en el mensaje. Los tres tipos de contenido aceptan las mismas anotaciones `audience` y `priority` que usan los recursos.

```json
{
  "jsonrpc": "2.0",
  "id": 2,
  "result": {
    "resultType": "complete",
    "description": "Code review request template",
    "messages": [
      {
        "role": "user",
        "content": {
          "type": "text",
          "text": "Review this python snippet for style and correctness. Follow flask community conventions where they apply."
        }
      },
      {
        "role": "user",
        "content": {
          "type": "resource_link",
          "uri": "file:///styleguides/python.md",
          "name": "python-style-guide.md",
          "mimeType": "text/markdown"
        }
      }
    ]
  }
}
```

Rellenar varios argumentos a mano es tedioso, así que un servidor que declara la capacidad `completions: {}` responde a `completion/complete`. La petición nombra qué se está completando mediante un `ref`: `{"type": "ref/prompt", "name": "code_review"}` para un argumento de prompt, o `{"type": "ref/resource", "uri": "file:///src/{path}"}` para la variable de una plantilla de recurso. Lleva el `argument` que se está escribiendo actualmente, `{"name": ..., "value": ...}`, y un mapa opcional `context.arguments` de nombres a valores que el usuario ya respondió antes en el mismo formulario. Un resultado de completación nunca lista más de 100 `values`; cuando el número real de coincidencias es mayor, reporta el `total` completo y fija `hasMore` en true para que el cliente sepa que la lista fue cortada, no agotada. Ni `prompts/get` ni `completion/complete` son de las seis operaciones cacheables, así que sus resultados no llevan `ttlMs` ni `cacheScope`, una trampa fácil de examen: la caché es propiedad de listas estables, no de una respuesta por argumento.

```json
{
  "jsonrpc": "2.0",
  "id": 9,
  "result": {
    "resultType": "complete",
    "completion": {
      "values": ["falcon", "fastapi"],
      "total": 2,
      "hasMore": false
    }
  }
}
```

El segundo argumento siendo estrechado por el primero es todo el punto de `context.arguments`. Sin él, un servidor solo puede adivinar desde el prefijo escrito hasta ahora, y todo candidato que coincida con las letras vale, independientemente del lenguaje que el usuario ya haya elegido. Con `context.arguments` llevando `{"language": "python"}`, un servidor que ofrece sugerencias de frameworks puede descartar las entradas de JavaScript y Java y devolver solo las que realmente aplican. Los candidatos de completación, como las anotaciones de herramientas, son sugerencias, no control de acceso. Un cliente sigue validando lo que el usuario finalmente envía contra las reglas propias del prompt.

Antes de 2026-07-28, los resultados de lista como `prompts/list` no tenían campos de caché requeridos en absoluto; un cliente de dos eras que reciba un resultado `prompts/list` sin `ttlMs` ni `cacheScope` debería tratarlo como una respuesta sin caché, de un solo uso, en vez de suponer una ventana de frescura por defecto.

```figure
mcpa-13-prompt-template
```

## Laboratorio interactivo

La columna izquierda de la figura sigue una llamada `prompts/get` de punta a punta: los placeholders `{language}` y `{framework}` de la plantilla, los argumentos suministrados para esa llamada, y el texto renderizado que vuelve. La columna derecha ejecuta `completion/complete` para el argumento `framework` dos veces con el mismo prefijo escrito, una vez sin `context.arguments` y una vez después de que el cliente le ha dicho al servidor qué lenguaje ya eligió el usuario. La lista de candidatos se encoge entre las dos llamadas porque el servidor ahora puede descartar frameworks que no pertenecen a ese lenguaje. Ninguna columna muestra una pista de caché, porque ni `prompts/get` ni `completion/complete` llevan ninguna.

## Laboratorio de práctica

Abre `code/main.py`. Es un servidor de prompts de biblioteca estándar con dos prompts, `code_review` y `bug_triage`, listados uno por página para que `prompts/list` demuestre paginación real con un cursor y un `nextCursor`. Un catálogo sintético de 144 caminos de archivos fuente respalda una completación `ref/resource` para que el límite de 100 valores y `hasMore` no estén simulados, vienen de un conteo real que excede el límite.

```bash
python3 code/main.py
```

Lee los intercambios impresos contra la sección de concepto. Encuentra las dos llamadas `prompts/list` y nota cómo la segunda, usando el `nextCursor` de la primera, devuelve el prompt restante sin `nextCursor` propio, lo que significa que la lista está agotada. Encuentra la tercera llamada `prompts/list`, que envía un cursor que el servidor nunca emitió y recibe `-32602` de vuelta. Encuentra la llamada `prompts/get` para `code_review`: su resultado tiene dos mensajes, un bloque `text` con `python` y `flask` ya sustituidos, y un `resource_link` apuntando a una guía de estilo que la revisión debería citar. Luego encuentra las dos llamadas de fallo, un `prompts/get` sin ningún argumento y uno nombrando un prompt que no existe, ambos `-32602`. Por último, compara las dos completaciones de `framework`: la primera, sin `context`, devuelve tres coincidencias incluyendo una que pertenece a JavaScript; la segunda, con `context.arguments` fijado a `{"language": "python"}`, devuelve solo las dos que pertenecen a Python. Las dos últimas llamadas completan un argumento de camino `ref/resource`, primero con un prefijo vacío (100 de 144 caminos posibles, `hasMore` true) y luego con el prefijo `auth/` (18 de 18, `hasMore` false). Cambia el prefijo o añade un tercer prompt y vuelve a ejecutar para ver que la paginación y la completación respondan.

## Artefacto entregado

`outputs/prompt-and-completion-reference.md` es una referencia de una página para la superficie de prompts y completación: las formas de petición y resultado, los tipos de contenido que puede llevar un `PromptMessage`, la tabla de errores, y los tipos de referencia de completación con sus límites. Tenla junto a un servidor que estés revisando para comprobar sus errores de `prompts/get` y su límite de `completion/complete` y comportamiento de `hasMore` de un vistazo.

## Verifícalo

Ejecuta los tests desde el directorio de la lección:

```bash
python3 -m unittest discover code/tests
```

Comprueban las afirmaciones de esta lección: que `prompts/list` pagina y lleva pistas de caché, que un cursor no reconocido es rechazado, que `prompts/get` sustituye argumentos en un bloque de texto y adjunta un enlace de recurso, que un argumento requerido faltante y un nombre de prompt desconocido vuelven ambos como `-32602`, que un resultado de completación se limita a 100 valores y fija `hasMore` cuando existen más, que un prefijo más estrecho vuelve a caer por debajo del límite, que `context.arguments` encoge de forma medible el conjunto de candidatos, y que cada petición del escenario lleva sus metadatos de protocolo. El verificador de mensajes del protocolo del repositorio también valida la transcripción de la lección contra las reglas de 2026-07-28:

```bash
python3 scripts/check_mcpa_wire.py certifications/mcpa/lessons/13-prompts-and-completion
```

## Conexión con el proyecto final

El intercambio de punta a punta del proyecto final descubre un servidor, llama una herramienta y recorre el consentimiento, pero un host realista también deja al usuario recurrir a una plantilla revisada en vez de escribir texto libre, y ofrece completaciones mientras lo rellena. Cuando el proyecto final te pida justificar por qué una interacción particular usó un prompt en vez de una herramienta, responde desde el control: el usuario lo eligió a propósito, el servidor escribió su redacción, y nada sobre renderizarlo cambia el estado del modo en que lo hace una llamada de herramienta.

## Términos clave

| Término | Significado |
|---------|-------------|
| Prompt | Una plantilla de mensaje controlada por el usuario y escrita por el servidor, con argumentos con nombre |
| `prompts/list` | Petición cacheable y paginada que devuelve los prompts actualmente visibles para el llamador |
| `prompts/get` | Petición que renderiza los mensajes de un prompt con los argumentos sustituidos |
| `PromptMessage` | Un `role` más un bloque de contenido: texto, imagen, audio, enlace de recurso, o recurso incrustado |
| `resource_link` | Un bloque de contenido que apunta a un recurso por URI en vez de incluir sus bytes en el mensaje |
| `completion/complete` | Petición que devuelve sugerencias ordenadas para un argumento de una plantilla de prompt o recurso |
| `ref/prompt` | Una referencia de completación que nombra el prompt cuyo argumento se está completando |
| `ref/resource` | Una referencia de completación que nombra el URI o plantilla de recurso que se completa |
| `context.arguments` | Valores de argumento resueltos previamente que un cliente envía para estrechar completaciones posteriores |
| `hasMore` | Flag de completación que es true siempre que `total` excede el límite de 100 valores |

## Lecturas adicionales

- [Especificación MCP 2026-07-28: Prompts](https://modelcontextprotocol.io/specification/2026-07-28/server/prompts)
- [Especificación MCP 2026-07-28: Completion](https://modelcontextprotocol.io/specification/2026-07-28/server/utilities/completion)
- `certifications/mcpa/research/mcp-2026-07-28-brief.md`, sección 10
- `phases/13-tools-and-protocols/10-mcp-resources-and-prompts`, para las primitivas de recursos y prompts construidas a fondo