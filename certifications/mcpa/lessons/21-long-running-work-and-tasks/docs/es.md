# Trabajo de larga duración y la extensión de tareas

> Bloquear una conexión hasta que terminen minutos u horas de trabajo renuncia a todo lo que el sin estado compró: ninguna réplica puede ya responder, y una conexión caída pierde el trabajo. La extensión de tareas cambia esa llamada bloqueante por un identificador duradero en cambio.

**Tipo:** Referencia
**Idiomas:** Python
**Prerequisitos:** Lección 20
**Tiempo:** ~45 minutos

## Objetivos de aprendizaje

- Explicar por qué bloquear una petición por trabajo de larga duración falla: timeouts de petición y de transporte, ningún canal para entrada a mitad de ejecución, y ninguna forma de recuperarse tras un crash
- Negociar la extensión `io.modelcontextprotocol/tasks` por petición: declararla en `clientCapabilities.extensions` y confirmarla en `server/discover`
- Leer un `CreateTaskResult` dirigido por el servidor (`resultType: "task"`) y sondear `tasks/get`, distinguiendo el `resultType` propio del RPC del `status` anidado de la tarea
- Suministrar entrada en vuelo con `tasks/update` y pedir cancelación cooperativa con `tasks/cancel`, y explicar por qué ambos devuelven solo un acuse de recibo
- Distinguir la extensión actual de la característica experimental de tareas retirada de 2025-11-25, incluido qué reemplazó a `tasks/result` y `tasks/list`
- Elegir entre una llamada simple, una petición Multi Round-Trip, una tarea y un identificador acuñado por el servidor para un trozo de trabajo dado

## El problema

Algunas llamadas a herramienta no pueden terminar dentro de una sola petición. Una tubería de CI, una importación por lotes, un reporte que necesita que una persona apruebe un paso a mitad de camino: operaciones como estas toman segundos, minutos o más, y nada de esa duración es un defecto que haya que ingeniar lejos. Mantener la conexión abierta hasta que termine el último byte de trabajo choca con tres fallos separados a la vez.

El primero son tiempos de espera agotados que no le tocan configurarse al servidor. Clientes, proxies y balanceadores de carga entre el modelo y el servidor aplican cada uno su propio límite sobre cuánto puede permanecer abierta una petición, y la mayoría de esos límites se eligieron para consultas ordinarias, no para una tubería de despliegue que corre veinte minutos. El segundo es que una petición bloqueada no deja canal alguno para que el servidor le pregunte nada al cliente. Una herramienta que descubra a mitad de camino que necesita la aprobación de una persona no tiene dónde poner esa petición: un viaje de ida y vuelta MRTR responde una pregunta sobre la misma petición mientras aún está abierta, pero no convierte una conexión abierta en una conversación de horas. El tercero es la durabilidad. Si el proceso del cliente se reinicia, o la conexión simplemente se cae, una llamada bloqueada no deja rastro alguno. El cliente no puede preguntar si el trabajo terminó, así que o espera para siempre o reenvía trabajo que quizá ya esté corriendo y quizá ya tenga efectos secundarios, como un despliegue real.

El núcleo sin estado hace esto más filoso, no más suave. La lección 04 cubrió por qué no hay sesión sobre la que caer: nada de una petición se recuerda entre llamadas, así que un servidor no puede guardar en silencio un trabajo adjunto a una conexión y reanudarlo ahí más tarde. El trabajo de larga duración necesita una respuesta explícita a la misma pregunta que el sin estado ya responde para todo lo demás: qué identifica a este trozo de trabajo a través de peticiones, reinicios y réplicas, de modo que cualquiera de ellas pueda retomarlo.

## El concepto

MCP responde esa pregunta con una extensión oficial, `io.modelcontextprotocol/tasks` (SEP-2663). Un servidor que la soporta puede responder a una petición elegible con un identificador duradero, una tarea, en vez de la respuesta final, y el cliente sondea, suministra entrada y cancela a través de tres métodos acotados a ese identificador.

La negociación es por petición, de la misma manera en que funciona toda otra capacidad en este protocolo. El cliente declara la extensión en `io.modelcontextprotocol/clientCapabilities.extensions` en la petición que está haciendo, y el servidor publicita el mismo identificador en `capabilities.extensions` desde `server/discover`. Declarar la extensión en una llamada no se transfiere a la siguiente: no hay sesión en la que recordarla, así que un cliente que quiera manejo consciente de tareas en una llamada `tasks/get` posterior debe declarar la extensión de nuevo en esa llamada también.

```json
{
  "jsonrpc": "2.0",
  "id": 4,
  "method": "tools/call",
  "params": {
    "name": "run_build_pipeline",
    "arguments": {"project": "web-storefront", "environment": "production"},
    "_meta": {
      "io.modelcontextprotocol/protocolVersion": "2026-07-28",
      "io.modelcontextprotocol/clientCapabilities": {
        "extensions": {"io.modelcontextprotocol/tasks": {}}
      }
    }
  }
}
```

La creación de tareas es dirigida por el servidor. Declarar la extensión solo significa que el cliente está listo para recibir de vuelta cualquiera de las dos formas; el servidor decide solo, por petición, si esta llamada particular se convierte en una tarea. Un cliente que declaró la extensión debe manejar un `CallToolResult` normal o un `CreateTaskResult` para la herramienta exactamente misma, unas veces y otras. Solo `tools/call` soporta la augmentación a tarea en esta revisión.

```json
{
  "jsonrpc": "2.0",
  "id": 4,
  "result": {
    "resultType": "task",
    "taskId": "tsk_786512e29e0d",
    "status": "working",
    "statusMessage": "Installing dependencies and running tests.",
    "createdAt": "2026-09-24T10:30:00Z",
    "lastUpdatedAt": "2026-09-24T10:30:00Z",
    "ttlMs": 900000,
    "pollIntervalMs": 2000
  }
}
```

Un servidor no debe enviar ese identificador hasta que un `tasks/get` sobre él ya pueda resolverse. En un almacenamiento de consistencia eventual, eso significa esperar a que la escritura se vuelva visible antes de responder; saltarse ese paso le entrega al cliente un `taskId` que inmediatamente reporta no encontrado, lo cual es peor que haber bloqueado un poco más.

El cliente sondea con `tasks/get`, enviando solo el `taskId` que se le dio. Aquí está el detalle que al examen le gusta probar: `tasks/get` mismo es una petición ordinaria que completa, así que su propio `resultType` es siempre `"complete"`. El estado del trabajo subyacente, `working`, `input_required`, `completed`, `failed` o `cancelled`, viaja en un campo `status` separado y anidado dentro de esa misma respuesta, no en `resultType`. Confundir los dos parece inofensivo hasta que un cliente deja de sondear en el instante en que ve `resultType: "complete"`, lo cual es cierto en cada sondeo sin importar si el trabajo sigue corriendo o no.

No hay `tasks/result`. Cuando una tarea alcanza `completed`, la respuesta `tasks/get` inmediatamente siguiente lleva el resultado original en línea bajo `result`, con la forma exacta que la petición habría devuelto de forma síncrona. Cuando una tarea alcanza `failed`, esa misma respuesta lleva el error JSON-RPC bajo `error`. Una llamada a herramienta que termina con `isError: true` sigue siendo `completed`, porque la llamada misma tuvo éxito a nivel de protocolo; `failed` está reservado para un error JSON-RPC durante la ejecución, nunca para un fallo ordinario a nivel de herramienta.

También no hay `tasks/list`. La versión experimental de 2025-11-25 tenía una, pero un servidor sin sesión no tiene un alcance seguro dentro del cual listar tareas: sin una sesión o una conexión a la que atar una lista, un listado ingenuo o filtraría las tareas de cada llamador a todos los demás llamadores, o requeriría inventarse un modelo de autorización que el protocolo base no define. Un producto que necesite historial de tareas expone su propia herramienta autorizada y filtrada en su lugar; la llamada de listado de propósito general se retiró en vez de lanzarse por defecto de forma insegura.

Una tarea puede pausarse a mitad de ejecución por entrada que no necesitó en el momento de su creación. Su estado pasa a `input_required`, y la misma respuesta `tasks/get` gana un mapa `inputRequests`, cada entrada con la forma de una petición MRTR: `elicitation/create`, `sampling/createMessage` o `roots/list`. El cliente responde con `tasks/update`, enviando `inputResponses` indexadas de la misma manera, y recibe de vuelta solo un acuse de recibo vacío; el estado actualizado aparece en el siguiente sondeo en vez de en esa respuesta. Esta es una continuación diferente de MRTR core aunque las formas rimen: MRTR reintenta la petición original con un id nuevo, mientras que `tasks/update` es su propio método dirigido al `taskId`, y el cliente nunca reenvía el `tools/call` original. Cada clave de `inputRequests` permanece única durante toda la vida de la tarea, así que un servidor ignora una respuesta para una clave que nunca emitió o ya satisfizo, y un cliente deduplica una clave que ya le mostró al usuario a través de sondeos repetidos.

```json
{
  "jsonrpc": "2.0",
  "id": 7,
  "method": "tasks/update",
  "params": {
    "taskId": "tsk_786512e29e0d",
    "inputResponses": {
      "approve_deploy": {"action": "accept", "content": {"approved": true}}
    },
    "_meta": {
      "io.modelcontextprotocol/protocolVersion": "2026-07-28",
      "io.modelcontextprotocol/clientCapabilities": {
        "extensions": {"io.modelcontextprotocol/tasks": {}}
      }
    }
  }
}
```

La cancelación funciona de la misma manera: `tasks/cancel` envía solo el `taskId` y recibe de vuelta un acuse de recibo vacío. Es cooperativa, no una garantía; el servidor registra la intención y puede aún terminar el trabajo, ya que detenerlo a mitad puede no ser seguro o posible. No recurras a `notifications/cancelled` aquí. Esa notificación desmonta por su cuenta una petición aún abierta en su flujo de transporte, y la petición originaria de una tarea ya devolvió en el momento en que se volvió `resultType: "task"`, así que no queda ninguna petición abierta que cancelar de esa manera. `tasks/cancel` es el único camino hacia un trabajo duradero una vez que uno existe.

Un método de tarea llamado por un cliente que nunca declaró la extensión en esa petición particular recibe `-32021`, Missing Required Client Capability, nombrando la extensión en `data.requiredCapabilities`. Un `taskId` desconocido o expirado recibe `-32602`, el mismo código que la lección 18 ya introdujo para una petición mal formada, porque `tasks/get`, `tasks/update` y `tasks/cancel` son peticiones JSON-RPC ordinarias sujetas a las mismas reglas que todo lo demás en este protocolo, metadata por petición incluida.

Elegir entre los cuatro patrones se reduce a qué necesita de verdad sobrevivir más allá de la petición actual. Una llamada simple basta cuando el trabajo es rápido y determinista. Un viaje de ida y vuelta MRTR (lección 14) basta cuando el servidor solo necesita una respuesta corta antes de poder terminar la petición que ya está respondiendo. Una tarea se gana su complejidad añadida cuando el trabajo puede sobrevivir a un tiempo de espera agotado, puede pausarse por entrada a mitad de camino, o necesita sobrevivir a un reinicio del cliente o a una cancelación deliberada. Un identificador acuñado por el servidor (el patrón de la lección 04) resuelve un problema completamente diferente: lleva estado de aplicación entre llamadas, como un carrito o una sesión abierta, hacia adelante como un argumento ordinario de herramienta. Un `taskId` resulta ser una instancia de esa misma idea, construida a propósito para sondear una sola unidad de trabajo diferido en vez de para sostener estado abierto indefinidamente.

```figure
mcpa-21-task-states
```

## Laboratorio interactivo

La figura traza cada estado que una tarea puede alcanzar y qué llamada impulsa cada movimiento. Sigue `working` hacia arriba hasta `input_required` y nota que esa arista está etiquetada por lo que decidió el servidor, no por una petición que el cliente enviara; luego sigue la arista de vuelta hacia abajo, etiquetada por la única petición que el cliente realmente envía, `tasks/update`. A la derecha, tres estados terminales se abren en abanico desde `working`: completing porque el trabajo terminó, cancelling porque el cliente lo pidió, o failing porque un error de protocolo interrumpió la ejecución. Los tres se dibujan con borde punteado para marcarlos como terminales: una vez que una tarea alcanza uno, `tasks/get` sigue devolviendo esa misma instantánea.

## Laboratorio de práctica

Abre `code/main.py`. `run_build_pipeline` es una sola herramienta con el mismo input schema y el mismo trabajo en cualquier caso: instalar, testear y, una vez aprobado, desplegar un proyecto a un entorno. Lo que difiere es solo si quien llama declaró `io.modelcontextprotocol/tasks`.

```bash
python3 code/main.py
```

Lee los intercambios impresos contra la sección del concepto de arriba. Una llamada sin la extensión termina de forma síncrona y reporta que el paso de despliegue necesita la extensión para la aprobación; una llamada con la extensión recibe `resultType: "task"` de inmediato. El laboratorio avanza la tarea explícitamente entre sondeos, de la manera en que un trabajador real se movería hacia adelante entre peticiones separadas, en vez de dormir en un hilo en segundo plano, así que cada transición de estado en la transcripción es determinista y reproducible. Sigue un `taskId` desde su primer sondeo `working` hasta `input_required`, hasta el `tasks/update` que suministra `{"approved": true}`, hasta el sondeo final `completed`, y compara el `result` anidado ahí con lo que la llamada sin extensión devolvió directamente. Luego encuentra los dos errores: un `tasks/get` contra un `taskId` que nunca fue creado vuelve `-32602`, y ese mismo `taskId` válido sondeado por un cliente que descartó la declaración de la extensión vuelve `-32021`.

## Artefacto entregado

`outputs/long-running-work-patterns.md` es una referencia de decisión: cuándo recurrir a una llamada simple, a un viaje de ida y vuelta MRTR, a una tarea o a un identificador acuñado por el servidor; la lista de comprobación de negociación de capacidades; los campos de `CreateTaskResult`; las reglas de sondeo y de estado, incluida la distinción entre `tasks/get` y el `status` anidado; y una tabla de qué reemplazó a los métodos experimentales de 2025-11-25. Mantenlo junto a las descripciones de herramientas de un servidor cuando una herramienta pueda no devolver antes de que se agote la paciencia de quien la llama, o el tiempo de espera de su transporte.

## Verifícalo

Ejecuta los tests desde el directorio de la lección:

```bash
python3 -m unittest discover code/tests
```

Comprueban las afirmaciones de esta lección: una llamada sin la extensión aún devuelve un resultado normal, una llamada con ella devuelve un identificador de tarea, el sondeo muestra que el estado realmente progresa de `working` a `input_required`, la instantánea `input_required` expone una entrada `inputRequests` bien formada, `tasks/update` reanuda la tarea, una instantánea `completed` lleva la forma del resultado original en línea, `tasks/cancel` mueve una tarea en working a `cancelled`, un `taskId` desconocido es un error de protocolo, y el mismo método de tarea sin la capacidad declarada es `-32021` en cambio. El verificador de mensajes del protocolo del repositorio también valida la transcripción de la lección contra las reglas 2026-07-28:

```bash
python3 scripts/check_mcpa_wire.py certifications/mcpa/lessons/21-long-running-work-and-tasks
```

## Conexión con el proyecto final

La llamada a herramienta auditada del proyecto final puede correr lo suficiente, o necesitar suficiente aprobación en vuelo, como para justificar convertirse en una tarea en vez de una llamada simple. Cuando lo hace, las mismas cuatro preguntas de esta lección aplican directamente: ¿declaró el cliente la extensión en esta petición, la publicitó el servidor, el identificador es duradero antes de ser devuelto, y cada sondeo distingue el `resultType` propio del envoltorio del `status` anidado del trabajo?

## Términos clave

| Término | Significado |
|------|---------|
| `io.modelcontextprotocol/tasks` | El identificador oficial de extensión para trabajo asíncrono duradero dirigido por el servidor |
| `CreateTaskResult` | La respuesta `resultType: "task"` que un servidor puede devolver en vez de un resultado normal |
| `tasks/get` | Sondea una instantánea completa y actual de una tarea por `taskId` |
| `tasks/update` | Suministra `inputResponses` para los `inputRequests` pendientes de una tarea |
| `tasks/cancel` | Señala la intención de cancelación cooperativa para una tarea |
| `input_required` | El estado de tarea que significa que el servidor necesita entrada del cliente antes de poder continuar |
| `pollIntervalMs` | El retraso mínimo sugerido actual por el servidor entre sondeos |
| `ttlMs` | La duración de expiración de la tarea medida desde su creación |
| Durable antes de devolver | La regla de que un `taskId` debe poder ya resolverse antes de entregarse al cliente |
| Cancelación cooperativa | `tasks/cancel` registra la intención; el servidor no está obligado a detener el trabajo |

## Lecturas adicionales

- [Tasks, MCP extensions](https://modelcontextprotocol.io/extensions/tasks/overview)
- [SEP-2663: Tasks Extension](https://modelcontextprotocol.io/seps/2663-tasks-extension)
- [SEP-1686: Tasks (2025-11-25 experimental, historical record)](https://modelcontextprotocol.io/seps/1686-tasks)
- [Stateful Tools, MCP specification 2026-07-28](https://modelcontextprotocol.io/specification/2026-07-28/server/tools#stateful-tools)
- `certifications/mcpa/research/mcp-2026-07-28-brief.md`, secciones 4 y 14
- `phases/13-tools-and-protocols/13-mcp-async-tasks`, que construye un trabajador respaldado por tareas con recuperación tras reinicio y un almacenamiento duradero compartido