# El problema de integración que MCP resuelve

> Cada sistema que conectas a una aplicación de IA es un contrato. MCP hace que ese contrato tenga la misma forma en todas partes, para que un cliente pueda usar un servidor que nunca antes ha visto.

**Tipo:** Referencia
**Idiomas:** Python
**Prerequisitos:** Lección 01
**Tiempo:** ~45 minutos

## Objetivos de aprendizaje

- Explicar el problema de integración N por M y cómo un protocolo compartido lo reduce a N más M
- Indicar qué estandariza MCP entre aplicaciones de IA y sistemas externos, y qué deja fuera deliberadamente
- Nombrar los participantes de un sistema MCP y las tres primitivas de servidor, cada una en una frase
- Leer una petición de descubrimiento, una lista de herramientas y una llamada de herramienta como mensajes JSON-RPC ordinarios que llevan metadatos por petición
- Distinguir un error de protocolo de un error de ejecución de herramienta y explicar por qué la diferencia importa al modelo

## El problema

Conectar una aplicación de IA a un sistema externo solía significar escribir pegamento. Un asistente que necesitaba tus archivos, tu cola de tickets y tu base de datos necesitaba tres integraciones, y cada una inventaba su propia manera de describir lo que podía hacer, su propio formato de argumentos, su propia forma de error, y su propia idea de quién tenía permitido llamarla. Un cuarto sistema significaba una cuarta integración. Una segunda aplicación de IA significaba escribir todas de nuevo, porque nada escrito para la primera encajaba con la segunda.

Eso es un problema de N por M. Cuatro aplicaciones y seis sistemas cuestan veinticuatro integraciones, y cada una de ellas es un lugar donde el formato se desvía y los supuestos de seguridad se difuminan. La parte cara no es la primera integración. Es la vigésima, y la revisión que tiene que razonar sobre las veinte a la vez.

El Model Context Protocol convierte N por M en N más M. Cada aplicación aprende a hablar MCP una vez. Cada sistema expone un servidor MCP una vez. Cualquier cliente moderno puede usar entonces cualquier servidor moderno, porque ambos lados coinciden en un formato de mensajes, una manera de describir capacidades y una manera de llamar una herramienta y leer lo que vuelve. Cuatro aplicaciones y seis sistemas cuestan ahora diez implementaciones, y cada sistema nuevo suma una.

## El concepto

MCP es un protocolo, no un producto. Estandariza la conversación entre una aplicación de IA y los sistemas que le dan contexto y le dejan actuar: cómo un servidor se describe a sí mismo, cómo un cliente pregunta qué ofrece el servidor, cómo se invoca una herramienta, y cómo vuelven los resultados y los errores. Deliberadamente no estandariza el modelo, qué modelo usa un host, cómo el host construye su prompt, ni cómo se ve la interfaz de usuario. Eso sigue siendo decisión de la aplicación.

Los participantes son pocos. El **host** es la aplicación en la que trabaja el usuario, como un asistente de chat o un editor. Dentro del host, un **cliente** gestiona la conversación con un **servidor**, y un host ejecuta un cliente por cada servidor que usa. Un servidor expone tres tipos de **primitivas**. Las **herramientas** son acciones con nombre, descripción y tipo de schema que el modelo puede decidir invocar. Los **recursos** son datos legibles, identificados por URIs, que la aplicación elige colocar en el contexto. Los **prompts** son plantillas reutilizables que el usuario elige explícitamente. Quién está al control difiere en cada caso: las herramientas son controladas por el modelo, los recursos son guiados por la aplicación, y los prompts son controlados por el usuario.

Cada mensaje es JSON-RPC 2.0. Una petición tiene un `id`, un `method` y `params`. Una respuesta lleva un `result` o un `error` con el mismo `id`. En la revisión 2026-07-28, la con la que está alineado el examen MCPA, cada petición también lleva sus propios metadatos de protocolo en `params._meta`: la versión de protocolo bajo la clave `io.modelcontextprotocol/protocolVersion`, las capacidades del cliente bajo `io.modelcontextprotocol/clientCapabilities`, y, recomendado, el nombre y versión del cliente bajo `io.modelcontextprotocol/clientInfo`. No hay intercambio inicial ni sesión. Cada petición se sostiene por sí misma, que es por lo que cualquier réplica de un servidor puede responderla.

Cada resultado lleva un `resultType`. Por ahora verás `complete`, que significa que el resultado contiene el contenido final. Lecciones posteriores introducen `input_required`, la respuesta que da un servidor cuando necesita algo del usuario antes de poder terminar.

El descubrimiento son datos, no código. Un cliente puede llamar a `server/discover` para saber qué versiones de protocolo soporta un servidor, qué capacidades ofrece y su nombre, y puede llamar a `tools/list` para recibir el nombre, la descripción y el `inputSchema` de cada herramienta. Nada se compila dentro del cliente por adelantado. Ese es todo el argumento de interoperabilidad en una frase: un cliente escrito hoy puede manejar un servidor escrito el año que viene, porque el servidor se describe a sí mismo en el protocolo.

Los errores vienen en dos tipos, y al examen le importa la diferencia. Un **error de protocolo** es un error JSON-RPC: la petición misma era incorrecta, como una llamada que nombra una herramienta que el servidor no tiene, que es el código `-32602` (Invalid params). Un **error de ejecución de herramienta** es un resultado normal con `isError: true` y una explicación en su contenido: la herramienta se topó con un problema que el modelo puede arreglar, como un argumento faltante. El modelo ve los errores de ejecución de herramienta y puede reintentar con argumentos corregidos. De un error de protocolo aprende mucho menos.

```figure
mcpa-02-n-by-m
```

## Laboratorio interactivo

La figura muestra las mismas cuatro aplicaciones y seis sistemas dos veces. A la izquierda, cada aplicación está cableada a cada sistema, veinticuatro líneas de pegamento a medida. A la derecha, cada aplicación y cada sistema se conecta una sola vez al protocolo compartido, diez conexiones en total. Luego sigue una única petición desde un cliente hasta un servidor: la petición nombra un método, lleva su propia versión y capacidades, y recibe de vuelta un resultado cuyo `resultType` dice que está completo. Nota lo que falta del lado derecho: no hay conversación de configuración antes de la primera petición útil.

## Laboratorio de práctica

Abre `code/main.py`. Es un modelo de biblioteca estándar sin red y sin SDK, pero las formas de mensaje siguen el schema de 2026-07-28. Construye dos servidores no relacionados, un servicio de clima y un servicio de tickets, y una clase de cliente que no fue escrita para ninguno de los dos. El cliente descubre cada servidor, lista sus herramientas y las llama.

```bash
python3 code/main.py
```

Lee los intercambios impresos contra la sección de concepto. Encuentra el bloque `_meta` en cada petición y el `resultType` en cada resultado. Luego encuentra tres fallos deliberados. Una llamada a `get_forecast` sin ciudad vuelve como un resultado normal con `isError: true`. Una llamada a una herramienta que no existe vuelve como error JSON-RPC `-32602`. Una petición que declara la versión de protocolo `1999-01-01` vuelve como error `-32022`, cuyo `data` lista las versiones que sí soporta el servidor. Cambia la ciudad, añade una tercera herramienta al servidor de tickets y vuelve a ejecutar para ver que el descubrimiento la recoja sin ningún cambio en el cliente.

## Artefacto entregado

`outputs/mcp-scope-brief.md` es un resumen de una página que puedes darle a un compañero de equipo: el argumento de N más M, lo que MCP estandariza y no estandariza, los participantes y primitivas con quién controla cada una, y los dos canales de error. Úsalo cuando expliques por qué un equipo debería exponer un servidor MCP en vez de escribir otra integración a medida.

## Verifícalo

Ejecuta los tests desde el directorio de la lección:

```bash
python3 -m unittest discover code/tests
```

Comprueban las afirmaciones de esta lección: la aritmética de la integración, que un cliente descubre dos servidores no relacionados, que cada petición lleva la versión y las capacidades, que el descubrimiento devuelve pistas de caché y la identidad del servidor, que una herramienta desconocida es un error de protocolo mientras que un argumento faltante es un error de ejecución de herramienta, que una petición sin metadatos es rechazada, que una versión no soportada nombra las soportadas, y que el orden de la lista de herramientas es estable. El verificador de mensajes del protocolo del repositorio también valida la transcripción de la lección contra las reglas de 2026-07-28:

```bash
python3 scripts/check_mcpa_wire.py certifications/mcpa/lessons/02-the-integration-problem
```

## Conexión con el proyecto final

El proyecto final ensambla un intercambio completo 2026-07-28 desde el descubrimiento hasta una llamada de herramienta auditada. Todo en él descansa sobre la imagen de esta lección: un host con un cliente por servidor, servidores que se describen a sí mismos como datos, peticiones que llevan sus propios metadatos, y resultados que dicen qué tipo de resultado son. Cuando el proyecto final te pida justificar un diseño, argumentarás desde el modelo de N más M y desde la separación entre errores de protocolo y errores de ejecución de herramienta.

## Términos clave

| Término | Significado |
|---------|-------------|
| Host | La aplicación en la que trabaja el usuario; ejecuta un cliente por servidor |
| Cliente | El componente dentro del host que habla con un servidor |
| Servidor | Un programa que expone herramientas, recursos y prompts vía MCP |
| Herramienta | Una acción controlada por el modelo con nombre, descripción e `inputSchema` |
| Recurso | Datos legibles guiados por la aplicación, identificados por un URI |
| Prompt | Una plantilla controlada por el usuario que el usuario selecciona explícitamente |
| `_meta` | El bloque de metadatos por petición que lleva versión, capacidades e identidad del cliente |
| `resultType` | El campo que dice si un resultado está completo o necesita más entrada |
| Error de protocolo | Un error JSON-RPC de una petición que es incorrecta en sí misma, como una herramienta desconocida (`-32602`) |
| Error de ejecución de herramienta | Un resultado normal con `isError: true` que el modelo puede leer y corregir |

## Lecturas adicionales

- [Especificación MCP 2026-07-28](https://modelcontextprotocol.io/specification/2026-07-28), especialmente las páginas Overview y Tools
- [Visión general de la arquitectura de MCP](https://modelcontextprotocol.io/docs/2026-07-28/learn/architecture)
- [Especificación JSON-RPC 2.0](https://www.jsonrpc.org/specification)
- `certifications/mcpa/research/mcp-2026-07-28-brief.md`, secciones 2, 3, 5 y 10
- `phases/13-tools-and-protocols/06-mcp-fundamentals`, que construye a fondo el modelo de petición sin estado