# El flujo de suscripciones: notificaciones, progreso y cancelación

> Una notificación nunca recibe respuesta, así que tiene que decir por sí sola a qué conversación pertenece: al flujo de larga vida que la abrió, o a la única petición que aún la está esperando.

**Tipo:** Referencia
**Idiomas:** Python
**Prerequisitos:** Lección 15
**Tiempo:** ~45 minutos

## Objetivos de aprendizaje

- Distinguir una notificación de una petición y explicar por qué el receptor nunca debe responder a ninguna
- Abrir un flujo `subscriptions/listen`, leer su acuse de recibo, y demultiplexar las notificaciones que lleva por subscriptionId
- Separar notificaciones de flujo (list changed, resource updated) de notificaciones con alcance de petición (progress, message) por el canal en que cada una viaja, no por adivinación
- Rastrear el token y el total de una notificación de progreso, y explicar por qué su valor de progreso debe seguir aumentando
- Cancelar una petición o una suscripción en cada transporte, y manejar la carrera entre una cancelación y un mensaje que ya venía en camino

## El problema

La mayor parte de MCP es una petición, una respuesta. Un cliente pregunta, un servidor responde, y el intercambio terminó. Esa forma no encaja con todo lo que un servidor necesita decirle a un cliente. Algunas informaciones son continuas: la lista de herramientas cambió, un recurso suscrito fue escrito, un prompt fue añadido. Una única respuesta no puede llevar "sigue contándome sobre esto", porque una respuesta cierra la petición a la que pertenece. Otra información es ambiental: una llamada que toma treinta segundos puede reportar útilmente que va un quinto del camino, pero ese reporte no es la respuesta, es comentario mientras la respuesta aún se está computando. Y a veces el cliente cambia de idea después de que una petición o una suscripción ya está corriendo, sin una sesión a la que colgar un flag de cancelación. El núcleo sin estado de la lección 04 significa que el servidor nunca tuvo un lugar privado abierto para esta conexión en primer lugar, así que la cancelación tiene que funcionar del mismo modo que todo lo demás: como un mensaje, direccionado por id, que se sostiene por sí solo.

MCP responde el caso continuo con un flujo que el cliente abre a propósito, `subscriptions/listen`, y el caso ambiental con una notificación ligada a la única petición que la produjo, `notifications/progress` y, desde la funcionalidad de logging deprecada cubierta en la lección 15, `notifications/message`. Todas estas son notificaciones JSON-RPC planas: un method y params, sin id, nunca respondidas. Lo que las separa es qué canal las lleva y cómo un receptor distingue una de otra cuando varias corren a la vez.

## El concepto

Una notificación, recuerda del envoltorio de la lección 03, es la única forma JSON-RPC sin `id`. No puede ser respuesta a nada específico y el receptor no debe enviar ninguna de vuelta. Esa sola regla ya explica por qué MCP necesita dos hogares distintos para las notificaciones. El canal de respuesta de una petición existe solo mientras esa petición está abierta, así que cualquier cosa con alcance a una sola llamada, como su progreso, naturalmente monta ahí. Nada con alcance a una sola llamada puede explicar un cambio continuo como "la lista de herramientas es distinta ahora", porque puede que no haya ninguna llamada en vuelo cuando eso ocurra. Para eso, el protocolo necesita un canal que sobreviva a cualquier petición individual: un flujo, abierto por su propia petición y mantenido vivo a propósito.

`subscriptions/listen` abre ese flujo. El cliente envía una petición ordinaria cuyo campo `params.notifications` es un filtro: `toolsListChanged`, `promptsListChanged` y `resourcesListChanged` son booleanos, y `resourceSubscriptions` es una lista de URIs a vigilar por actualizaciones. Un servidor nunca debe enviar un tipo de notificación que el cliente no pidió, y es libre de conceder menos de lo que se le pidió cuando no soporta un tipo en absoluto.

```json
{
  "jsonrpc": "2.0",
  "id": 7,
  "method": "subscriptions/listen",
  "params": {
    "_meta": {
      "io.modelcontextprotocol/protocolVersion": "2026-07-28",
      "io.modelcontextprotocol/clientCapabilities": {}
    },
    "notifications": {
      "toolsListChanged": true,
      "resourceSubscriptions": ["file:///project/config.json"]
    }
  }
}
```

El mismísimo primer mensaje que el servidor envía de vuelta en ese flujo, antes que nada más, es `notifications/subscriptions/acknowledged`. Lleva el subconjunto del filtro que el servidor realmente honra, y, en `_meta["io.modelcontextprotocol/subscriptionId"]`, el id de la petición `subscriptions/listen` que abrió el flujo, aquí `7`. Ese es todo el esquema de demultiplexado: cada mensaje posterior que pertenezca a este flujo, el acuse de recibo y toda notificación después de él, repite ese mismo id de suscripción. Un cliente con dos suscripciones abiertas en un canal stdio, o varias abiertas en flujos HTTP separados, las distingue puramente leyendo este campo, porque una conexión de transporte no es una suscripción y una suscripción no es una conexión.

```json
{
  "jsonrpc": "2.0",
  "method": "notifications/subscriptions/acknowledged",
  "params": {
    "_meta": {"io.modelcontextprotocol/subscriptionId": 7},
    "notifications": {"toolsListChanged": true, "resourceSubscriptions": ["file:///project/config.json"]}
  }
}
```

Después del acuse de recibo, cuatro métodos de notificación más pueden viajar por ese mismo flujo, siempre etiquetados del mismo modo: `notifications/tools/list_changed`, `notifications/prompts/list_changed`, `notifications/resources/list_changed`, y `notifications/resources/updated`, que lleva el `uri` que cambió. Nada más pertenece ahí. `notifications/progress` y `notifications/message` tienen alcance de petición: responden a la única llamada que las pidió, nunca a una suscripción, y nunca llevan un id de suscripción. El progreso lleva en cambio `progressToken`, un valor que el cliente elige y que debe ser único entre sus peticiones activas, más un número `progress` que debe estrictamente aumentar con cada notificación incluso cuando el total es desconocido, y campos opcionales `total` y `message` legible por humanos. Un servidor puede enviar progreso al ritmo que quiera, o no en absoluto, pero debe parar una vez la petición termina, y ambos lados deberían limitar la tasa en vez de inundar el canal. `notifications/message`, la notificación de logging deprecada de la lección 15, solo aparece en una petición que fijó un nivel de log en su propio `_meta`; sin esa clave el servidor no debe enviarla.

La cancelación se divide por transporte en vez de por forma de mensaje. En Streamable HTTP, cerrar el flujo de respuesta SSE de una petición es la señal de cancelación por sí sola; no se envía ni se espera ninguna notificación. En stdio, donde no hay un flujo por petición separado que cerrar, el cliente envía `notifications/cancelled` con el `requestId` que quiere detenido y un `reason` opcional. El único caso en que un servidor origina `notifications/cancelled` él mismo es para desmantelar un flujo `subscriptions/listen` que está terminando; un servidor nunca debe enviar esa notificación para ningún otro propósito, así que ver una desde un servidor es en sí misma una señal fuerte sobre qué tipo de flujo acaba de cerrarse.

Una suscripción también puede terminar con elegancia. Su petición `subscriptions/listen` es, formalmente, todavía una petición JSON-RPC abierta todo el tiempo que el flujo esté vivo. Cuando un servidor decide terminar una suscripción por iniciativa propia, como durante un apagado, debería responder esa petición original con un resultado, `resultType` complete, el mismo id de suscripción en `_meta`, antes de cerrar el flujo. Ese resultado es lo que permite a un cliente distinguir "este flujo terminó limpio" de "el transporte simplemente desapareció", que no lleva ningún mensaje de ese tipo. Como la cancelación y la entrega son dos cosas independientes ocurriendo a la vez, una notificación generada momentos antes de que una cancelación surta efecto puede aún llegar después de que el receptor ya dejó de rastrear ese id. Se espera de ambos lados tolerar esto en vez de tratarlo como un error: el remitente puede no tener nada que cancelar, y el receptor simplemente descarta un mensaje que ya no reconoce en vez de enrutarlo a ninguna parte.

Una consecuencia más de la ausencia de estado aparece aquí directamente. Si un proceso stdio se reinicia, el nuevo proceso servidor no tiene memoria de las suscripciones que el anterior tenía abiertas; el cliente debe reenviar `subscriptions/listen`, con un id fresco, para reconstruir cada flujo que aún quiere. Nada se reanuda, nada se reproduce desde antes del reinicio, porque no hay sesión en la que el servidor pudiera haberla guardado.

```figure
mcpa-16-subscription-stream
```

## Laboratorio interactivo

La figura dispone un cliente y un servidor lado a lado y sigue un escenario por la página. Dos peticiones `subscriptions/listen` abren, cada una confirmada primero con su propio id en `_meta`, y las notificaciones que siguen están etiquetadas del mismo modo, así que la suscripción de tools-and-config y la suscripción de solo resources nunca se confunden aunque compartan el mismo canal. Debajo, un `tools/call` separado ejecuta su propia petición y respuesta, con sus propios ticks de progreso en el medio; ninguna de esas tres notificaciones de progreso lleva un id de suscripción, porque pertenecen a esa llamada, no a ningún flujo. Cerca de abajo, el cliente cancela la segunda suscripción, y una actualización extraviada para ella que ya venía en vuelo llega de todos modos y se descarta en vez de entregarse. Lee la figura una vez por la forma, luego traza qué campo, id de suscripción o token de progreso, te permitiría escribir código que nunca mezcle estos canales.

## Laboratorio de práctica

Abre `code/main.py`. `SubscriptionServer` rastrea cada petición `subscriptions/listen` abierta como una `Subscription` con los tipos de notificación que realmente concedió, y expone `resource_updated`, `list_changed`, `cancel` y `close_gracefully` como las únicas maneras de producir un mensaje de flujo, cada una negándose a emitir nada una vez una suscripción está cerrada o nunca le fue concedido ese tipo. `call_long_job` responde un `tools/call` ordinario y, si la petición llevaba un `progressToken`, devuelve una corta serie de notificaciones de progreso junto al resultado final, completamente separada de cualquier suscripción. `SubscriberClient` envía `subscriptions/listen`, registra el acuse de recibo, y demultiplexa todo lo que sigue a través de `receive_stream`, que solo acepta una notificación cuyo id de suscripción el cliente todavía reconoce localmente.

```bash
python3 code/main.py
```

Lee la transcripción impresa contra la sección de concepto. Encuentra los dos acknowledgments y confirma que cada id de suscripción es igual al id de la petición `subscriptions/listen` que lo produjo. Encuentra las tres notificaciones de progreso para la llamada `run_build` y confirma que ninguna lleva `_meta` en absoluto. Encuentra la cancelación cerca del final y la entrada envuelta justo después, una notificación `resources/updated` para la suscripción que acaba de ser cancelada, marcada como violación deliberada porque el cliente debe descartarla en vez de entregarla. Luego intenta abrir una tercera suscripción para `promptsListChanged`, llama `list_changed` para ella, y obsérvala volver `None`, porque este servidor nunca declaró una capacidad de prompts que concederle.

## Artefacto entregado

`outputs/notification-routing-table.md` es una referencia de una página que asigna cada método de notificación en esta lección a su canal, sus campos requeridos, y la regla que la gobierna: cuáles cuatro métodos solo aparecen nunca en un flujo listen, cuáles dos tienen alcance de petición y por qué, y qué debería hacer un cliente en cada transporte cuando quiere cancelar algo. Tenla junto a la tabla de códigos de error de una lección posterior como las dos referencias a las que recurres cuando las notificaciones de una transcripción necesitan decodificarse bajo presión de tiempo.

## Verifícalo

Ejecuta los tests desde el directorio de la lección:

```bash
python3 -m unittest discover code/tests
```

Comprueban las afirmaciones de esta lección: que el acuse de recibo es el primer mensaje en un flujo y lleva el id de la petición listen como su id de suscripción, que el acuse de recibo solo ecoa los tipos de notificación que el servidor realmente concede, que un tipo no pedido o no concedido nunca se envía, que los valores de progreso aumentan estrictamente y nunca llevan un id de suscripción mientras que las notificaciones genuinas de flujo siempre lo llevan, que cancelar una suscripción detiene al servidor de producir nada más para ella, que un mensaje que ya venía en vuelo cuando aterriza una cancelación se descarta en vez de entregarse, que un resultado de cierre elegante lleva el id de suscripción y que cerrar dos veces es un no-op, y que dos suscripciones concurrentes se demultiplexan correctamente por id. El verificador de mensajes del protocolo del repositorio también valida la transcripción de la lección contra las reglas de 2026-07-28:

```bash
python3 scripts/check_mcpa_wire.py certifications/mcpa/lessons/16-notifications-and-subscriptions
```

## Conexión con el proyecto final

El paso de larga duración del proyecto final necesita exactamente este vocabulario: una llamada que lleva progreso y que no es una suscripción, distinguida de la extensión de tasks en una lección posterior por la ausencia de un `taskId`, y un flujo listen cuyas notificaciones debe enrutar por id de suscripción en vez de por conjetura. Cuando el escenario del proyecto final cancela algo en vuelo, es la separación por transporte de esta lección, un flujo SSE cerrándose en HTTP versus una notificación `notifications/cancelled` en stdio, la que decide qué mensaje, si acaso alguno, aparece en los mensajes.

## Términos clave

| Término | Significado |
|---------|-------------|
| Notificación | Un mensaje JSON-RPC sin id que nunca se responde |
| `subscriptions/listen` | La petición que abre un flujo de notificaciones de larga vida |
| Id de suscripción | El id propio de la petición listen, ecoado en cada mensaje que ese flujo lleva |
| Notificación de flujo | `list_changed` o `resources/updated`, entregadas solo en un flujo listen |
| Notificación con alcance de petición | `progress` o `message`, entregadas solo en el canal de respuesta de la petición que describen |
| `progressToken` | Un valor elegido por el cliente, único entre sus peticiones activas, que liga las actualizaciones de progreso a una llamada |
| Cierre elegante | Un resultado `complete` en la petición listen original que señala un fin limpio, a diferencia de una caída abrupta del transporte |
| `notifications/cancelled` | El mensaje de cancelación de stdio; el único propósito para el que un servidor puede usarlo es desmantelar un flujo listen |

## Lecturas adicionales

- [Patrones de mensajes MCP](https://modelcontextprotocol.io/specification/2026-07-28/basic/patterns), la visión general de peticiones, MRTR y subscribe-and-notify
- [Suscripciones](https://modelcontextprotocol.io/specification/2026-07-28/basic/patterns/subscriptions)
- [Progreso](https://modelcontextprotocol.io/specification/2026-07-28/basic/patterns/progress)
- [Cancelación](https://modelcontextprotocol.io/specification/2026-07-28/basic/patterns/cancellation)
- `certifications/mcpa/research/mcp-2026-07-28-brief.md`, sección 8
- `phases/13-tools-and-protocols/29-mcp-reliability-cancellation-and-flow-control`, que profundiza en timeouts y control de flujo alrededor de estos mismos mensajes