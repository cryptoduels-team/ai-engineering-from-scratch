# El núcleo sin estado de MCP

> Cada petición lleva todo lo que un servidor necesita para responderla; nada se arrastra desde la petición anterior, ni siquiera en la misma conexión.

**Tipo:** Referencia
**Idiomas:** Python
**Prerequisitos:** Lección 03
**Tiempo:** ~45 minutos

## Objetivos de aprendizaje

- Explicar la ausencia de estado como invariante de protocolo: cada petición es auto-descriptiva, y un servidor no debe inferir capacidades, versión ni identidad a partir de ninguna petición anterior en la misma conexión
- Explicar por qué la ausencia de estado importa operacionalmente: cualquier réplica puede responder cualquier petición, los reintentos son seguros de enrutar a cualquier parte, y los balanceadores de carga no necesitan fijar clientes a una réplica
- Distinguir una conexión o un proceso stdio de una sesión o conversación, y enunciar cómo se relacionan los resultados de lista con la identidad de conexión frente a la autorización presentada en una petición
- Diseñar estado entre peticiones con un identificador explícito, opaco y emitido por el servidor que el cliente devuelve como un argumento de herramienta ordinario, siguiendo el patrón de SEP-2567
- Identificar qué eliminó 2026-07-28 para hacer de la ausencia de estado el comportamiento por defecto, y nombrar qué reemplazó cada pieza eliminada

## El problema

Antes de 2026-07-28, abrir una conexión a un servidor MCP significaba enviar una petición `initialize`. Esa petición negociaba una versión de protocolo, intercambiaba capacidades, y registraba la identidad del cliente y del servidor, y el resultado se guardaba como estado de sesión mientras durara la conexión. Cada petición posterior en esa conexión se apoyaba en lo que el intercambio inicial había establecido. El servidor nunca tenía que repetir "qué versión estamos hablando" ni "qué puede hacer este cliente" porque ya lo sabía, siempre que lo recordara.

Esa memoria es el problema. Una sesión atada a una conexión también está atada al proceso que tenga esa conexión abierta. Pon una flota de servidores detrás de un balanceador de carga ordinario y la segunda petición de un cliente puede aterrizar en una réplica distinta de la primera, una réplica que nunca vio el intercambio inicial y no tiene idea de qué versión o capacidades se acordaron. La solución común era el enrutamiento pegajoso: fijar un cliente a un servidor concreto durante la vida de su sesión. El enrutamiento pegajoso funciona hasta que ese servidor se reinicia, despliega una versión nueva, o simplemente se satura mientras sus vecinos están ociosos, momento en el que el estado de sesión del cliente se ha perdido y tiene que reconectar y rehacer el saludo desde cero. Cada autor de servidores también tenía que escribir código para crear, rastrear y eventualmente recolectar basura ese estado de sesión por cliente, y cada autor de clientes tenía que escribir código equivalente para sobrevivir a una conexión caída. Ninguna de esta complejidad era sobre el trabajo real que hacía el servidor. Era sobrecarga que la sesión creaba y luego volvía obligatoria.

## El concepto

MCP 2026-07-28 es un protocolo sin estado: toda la información necesaria para procesar una petición está contenida en la petición misma. Un servidor procesa cada petición de forma independiente, y no debe inferir capacidades, versión de protocolo ni identidad de cliente a partir de ninguna petición que haya llegado antes, ni siquiera una enviada por la misma conexión o flujo. La lección 03 ya mostró el mecanismo de que esto depende: cada petición lleva `io.modelcontextprotocol/protocolVersion` y `io.modelcontextprotocol/clientCapabilities` en `params._meta`, así que nada sobre quién pregunta o qué soporta tiene que recordarse entre peticiones.

```json
{
  "jsonrpc": "2.0",
  "id": 12,
  "method": "tools/call",
  "params": {
    "name": "add_item",
    "arguments": {"basket_id": "bsk_3f2a9c11", "sku": "tent"},
    "_meta": {
      "io.modelcontextprotocol/protocolVersion": "2026-07-28",
      "io.modelcontextprotocol/clientCapabilities": {}
    }
  }
}
```

Un servidor podría responder esa petición habiendo visto a este cliente por primera vez, en un proceso que en el medio ha manejado mil peticiones no relacionadas, y la respuesta sería idéntica. Ese es todo el punto: la petición es una descripción completa e independiente de qué hacer.

Se sigue una consecuencia directa: una conexión abierta no es una conversación. Un proceso stdio o una conexión HTTP es un transporte, y un transporte no es un límite de sesión. Los clientes pueden intercalar peticiones no relacionadas que pertenecen a distintas tareas, distintos usuarios o distintas conversaciones en el mismo transporte, y un servidor no debe tratar la identidad de conexión o proceso como sustituto de la continuidad de conversación. Un único proceso stdio podría llevar una petición para un usuario seguida inmediatamente de una petición no relacionada para otro usuario, y el servidor debe manejar ambas correctamente sin suponer que pertenecen juntas solo porque llegaron por la misma tubería.

La misma regla da forma a los resultados de lista. `tools/list`, `resources/list` y `prompts/list` no deben variar dependiendo de qué conexión preguntó, y un servidor no debe mutar lo que esas listas devuelven como efecto secundario de alguna otra petición, del modo en que un servidor de era antigua podría haber hecho que `query` apareciera en `tools/list` solo después de que `connect_database` hubiera sido llamado antes en esa conexión. Las listas pueden variar por una razón real: la autorización presentada en la petición misma. Un servidor que devuelve menos herramientas a un token de menor privilegio está leyendo ese alcance de la petición actual, que es exactamente lo que la ausencia de estado pide. Lo que nunca puede hacer es leer ese alcance de la memoria de lo que declaró una petición anterior en la misma conexión.

La ausencia de estado vale la disciplina por lo que compra operacionalmente. Como ninguna petición depende de nada guardado en memoria de proceso, cualquier réplica detrás de un balanceador de carga puede responder cualquier petición, así que el enrutamiento por turnos ordinario funciona y las sesiones pegajosas se vuelven innecesarias. Una petición que falla a mitad de camino es segura de reintentar contra una réplica distinta, porque reintentar no requiere encontrar el único proceso que recuerda el estado anterior. Una réplica que se cae o se reinicia no pierde nada que importara al protocolo, porque nada que importara al protocolo estaba almacenado allí en primer lugar.

Nada de esto significa que un servidor nunca pueda recordar nada. Un carrito de compras, un contexto de navegador abierto, o un trabajo de larga duración todos necesitan sobrevivir más de una llamada de herramienta, y MCP lo maneja con identificadores explícitos emitidos por el servidor en vez de una sesión implícita. Una herramienta de creación emite un identificador opaco y lo devuelve en `structuredContent`; el modelo lleva ese identificador adelante y lo pasa de vuelta como un argumento ordinario en cada llamada posterior que lo necesite.

```json
// tools/call: create_basket
{"name": "create_basket", "arguments": {}}

// result
{
  "content": [{"type": "text", "text": "Created basket bsk_3f2a9c11"}],
  "structuredContent": {"basket_id": "bsk_3f2a9c11"},
  "resultType": "complete"
}
```

Nada sobre `basket_id` es una característica de protocolo. Es una cadena ordinaria en un resultado de herramienta y una cadena ordinaria en un argumento de herramienta, indistinguible en el hilo de mensajes de cualquier otro dato que una herramienta devuelva. La guía de diseño que hace que los identificadores funcionen bien no es impuesta por el protocolo, así que recae en el autor del servidor: mantener el identificador opaco en vez de codificar una estructura que un cliente pudiera parsear o adivinar, autorizar al llamador contra el identificador en cada llamada porque la posesión de un nombre no es lo mismo que tener permitido usarlo, y declarar la vida del identificador en la descripción de la herramienta de creación para que el modelo pueda ver la política antes de decidir crear estado. Cuando llega una llamada para un identificador que ha expirado, que nunca existió, o que pertenece a un llamador distinto, la respuesta correcta es un error de ejecución de herramienta, un resultado normal con `isError: true` que nombra el problema, no un error de protocolo JSON-RPC. Un identificador expirado o ajeno es un resultado de negocio del que el modelo puede recuperarse creando un carrito nuevo, no una petición malformada.

Esto también responde una pregunta que importa para orquestadores que ejecutan varios subagentes: como los resultados de lista no pueden depender de qué conexión preguntó, una segunda conexión que pertenece al mismo principal autenticado, como un subagente levantado por un orquestador, ve exactamente el mismo resultado de `tools/list` que vio el orquestador y puede reutilizar con seguridad una copia cacheada en vez de preguntar de nuevo. Un resultado de lista con alcance de sesión jamás podría ofrecer esa garantía, porque todo el punto de una sesión era que estaba atada a una conexión particular.

Hacer de la ausencia de estado el comportamiento por defecto significó eliminar la maquinaria de la que dependía el estado. No hay intercambio inicial: la petición `initialize` y `notifications/initialized` han desaparecido, reemplazadas por el `_meta` por petición y la llamada opcional `server/discover` de la lección 03. No hay encabezado `Mcp-Session-Id`, porque no hay sesión a la que un encabezado nombre. Las capacidades ya no tienen alcance de conexión; se declaran frescas en cada petición, así que un servidor nunca tiene que preguntarse si una capacidad que recuerda de tres peticiones atrás sigue vigente.

```figure
mcpa-04-stateless-requests
```

## Laboratorio interactivo

La figura muestra dos clientes, alice y bob, enviando peticiones a través de un enrutador por turnos a dos réplicas, A y B. Ninguna réplica mantiene estado de carrito en memoria. Ambas leen y escriben el mismo almacén compartido, indexado por el identificador opaco que devolvió una herramienta de creación, así que la réplica que el enrutador elija después responde correctamente independientemente de qué réplica manejó la llamada anterior. Sigue un carrito desde su creación hasta una llamada que aterriza en la otra réplica: la respuesta no cambia, y nada del intercambio revela que dos procesos distintos estuvieron involucrados.

## Laboratorio de práctica

Abre `code/main.py`. Construye dos réplicas que comparten un `SharedStore` y un `Router` que les despacha por turnos, y luego ejecuta tres llamadores contra ese despliegue: alice, una segunda conexión para alice con el mismo principal, y bob, un principal completamente distinto.

```bash
python3 code/main.py
```

Lee los intercambios impresos contra la sección de concepto. La primera conexión de alice y su segunda conexión llaman a `tools/list` y reciben una lista de herramientas idéntica, aunque el enrutador por turnos las atendió desde dos réplicas distintas: lee el `_meta` de cada resultado para ver que `serverInfo.name` cambia entre `basket-replica-A` y `basket-replica-B` mientras el array `tools` en sí queda byte por byte igual. Observa cómo alice crea un carrito en una réplica y añade un elemento a él mediante una llamada que el router enruta precisamente a la otra réplica; el elemento se añade correctamente porque el carrito vive en el almacén compartido, no en la memoria de ninguna réplica. Luego encuentra los dos fallos deliberados. Bob intenta añadir un elemento al carrito de alice y recibe un resultado normal con `isError: true` que explica que el carrito pertenece a un principal distinto. Más tarde, después de que el reloj del escenario avance más allá de la vida del carrito, la segunda conexión de alice intenta cerrar ese mismo carrito y recibe `isError: true` otra vez, esta vez explicando que el carrito expiró. Ninguno de los dos fallos es un error JSON-RPC, porque ambos son resultados sobre los que el modelo puede actuar: crear un carrito nuevo y continuar.

## Artefacto entregado

`outputs/stateless-design-checklist.md` es una lista de comprobación de una página que puedes aplicar a un diseño de servidor antes de entregarlo: la invariante misma, la diferencia entre lo que puede variar por conexión y lo que puede variar por autorización, cinco pasos para diseñar una herramienta con estado basada en identificadores, una lista de comprobación previa al envío, y las tres piezas que 2026-07-28 eliminó para hacer de la ausencia de estado el comportamiento por defecto.

## Verifícalo

Ejecuta los tests desde el directorio de la lección:

```bash
python3 -m unittest discover code/tests
```

Comprueban las afirmaciones de esta lección: que dos réplicas que comparten un almacén responden un `tools/list` idéntico, que un identificador emitido en una réplica funciona cuando se usa contra la otra, que un identificador usado por un principal distinto vuelve como error de ejecución de herramienta, que un identificador usado después de expirar vuelve como error de ejecución de herramienta, que dos conexiones que pertenecen al mismo principal ven un resultado de lista cacheable idéntico, que una petición a la que le faltan sus campos `_meta` de protocolo es rechazada con `-32602`, que las peticiones intercaladas de dos principales nunca filtran los elementos de uno a la cesta del otro, y que cada petición en la transcripción del escenario lleva su versión de protocolo y capacidades. El verificador de mensajes del protocolo del repositorio también valida la transcripción de la lección contra las reglas de 2026-07-28:

```bash
python3 scripts/check_mcpa_wire.py certifications/mcpa/lessons/04-the-stateless-core
```

## Conexión con el proyecto final

El intercambio de punta a punta del proyecto final tiene que funcionar sin importar qué réplica responda qué petición, y tanto su tarea de larga duración como su flujo de consentimiento necesitan sobrevivir más de un viaje de ida y vuelta. Ambos descansan sobre esta lección: el estado que posee un servidor tiene que estar o bien ausente por completo de la capa de protocolo, o bien referenciado por un identificador explícito que el cliente enhebra a través de sus propias peticiones. Cuando el proyecto final te pida justificar por qué un diseño es seguro de escalar horizontalmente, señalarás de vuelta al núcleo sin estado y al patrón de identificadores que permite que el estado exista sin una sesión que lo sostenga.

## Términos clave

| Término | Significado |
|---------|-------------|
| Ausencia de estado | La invariante de protocolo de que cada petición es auto-descriptiva e independiente de peticiones anteriores |
| Conexión | Un canal a nivel de transporte (un proceso stdio o una conexión HTTP) que no es una sesión ni conversación |
| Réplica | Una de varios procesos de servidor intercambiables que pueden responder cualquier petición porque ninguno guarda estado privado |
| Identificador emitido por el servidor | Un identificador opaco que devuelve una herramienta de creación, pasado de vuelta como argumento ordinario para referenciar estado entre llamadas |
| Almacén compartido | Almacenamiento durable que cada réplica lee y escribe, para que el estado no viva dentro de ningún proceso en particular |
| Error de ejecución de herramienta | Un resultado normal con `isError: true`, el canal correcto para un identificador expirado, desconocido o ajeno |
| `Mcp-Session-Id` | El encabezado antiguo que nombraba una sesión a nivel de protocolo; eliminado en 2026-07-28 |

## Lecturas adicionales

- [Statelessness, especificación MCP 2026-07-28](https://modelcontextprotocol.io/specification/2026-07-28/basic#statelessness)
- [Stateful Tools, especificación MCP 2026-07-28](https://modelcontextprotocol.io/specification/2026-07-28/server/tools#stateful-tools)
- [SEP-2575: Make MCP Stateless](https://modelcontextprotocol.io/seps/2575-stateless-mcp)
- [SEP-2567: Sessionless MCP via Explicit State Handles](https://modelcontextprotocol.io/seps/2567-sessionless-mcp)
- `certifications/mcpa/research/mcp-2026-07-28-brief.md`, sección 4
- `phases/13-tools-and-protocols/06-mcp-fundamentals`, que construye a fondo el modelo JSON-RPC por petición que esta lección asume