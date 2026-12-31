# El ciclo de vida de la invocación de herramientas

> Una llamada a herramienta no es un solo evento. Es una secuencia fija de puntos de control, y el punto exacto donde se detiene una llamada te dice cuál de dos canales de error aplica y qué debería hacer quien llama a continuación.

**Tipo:** Referencia
**Idiomas:** Python
**Prerequisitos:** Lección 16
**Tiempo:** ~45 minutos

## Objetivos de aprendizaje

- Recorrer una invocación de herramienta por cada punto de control: descubrir, listar, seleccionar, confirmar, llamar, validar, ejecutar y resultado
- Decir cuáles puntos de control existen solo dentro de la aplicación host y cuáles ponen realmente un mensaje en los mensajes
- Explicar por qué una herramienta desconocida es siempre un error de protocolo y por qué un argumento defectuoso es casi siempre un error de ejecución de herramienta en cambio
- Aplicar la regla de reintento tanto para un resultado `input_required` como para un flujo roto: un id JSON-RPC nuevo cada vez, nunca el que ya falló
- Razonar sobre `idempotentHint` como una pista no confiable, no como una garantía, al decidir si relanzar a ciegas es seguro
- Distinguir un tiempo de espera agotado duro que hace que el cliente abandone de un resultado `input_required` que solo pausa la llamada

## El problema

Imagina un agente que le pide a un servidor consultar una compilación, publicar una versión o buscar algo. En la historia fácil, una llamada a herramienta es un solo evento: la envías, recibes una respuesta, fin. Las llamadas reales no funcionan así. Entre el momento en que un modelo decide usar una herramienta y el momento en que quien llama tiene algo final sobre qué actuar, la petición pasa por varios puntos de control distintos, y cada uno puede terminar la historia de forma diferente. Quien llama trata todos los fallos de la misma manera y sigue tomando la decisión equivocada: reintenta una llamada que nunca tendrá éxito por muchas veces que se envíe, o abandona una que solo necesitaba un argumento corregido, o, peor, repite a ciegas una llamada con efectos secundarios cuyo primer intento podría haber pasado ya.

La solución no es ingenio por parte de quien llama. Es conocer la forma fija que sigue toda invocación de herramienta, de modo que "¿dónde se detuvo esto?" responda a "¿qué hago ahora?". Una llamada que nunca pasó de comprobar si la herramienta existe falló por una razón distinta, y necesita una respuesta distinta, que una que ejecutó el manejador de la herramienta y chocó con una regla de negocio. Esta es exactamente la distinción que el dominio Interactions and Execution del examen, el dominio individual más grande del temario publicado, prueba una y otra vez: error de protocolo o error de ejecución de herramienta, y en qué punto de control.

## El concepto

Una invocación de herramienta en la revisión 2026-07-28 atraviesa ocho puntos de control en un orden fijo: descubrir, listar, seleccionar, confirmar, llamar, validar, ejecutar y resultado. Solo algunos de ellos ponen un mensaje en los mensajes. La otra mitad vive enteramente dentro de la aplicación host, y un cliente que solo observa el tráfico JSON-RPC nunca los verá directamente, pero igualmente moldean lo que se le permite hacer al modelo.

**Descubrir y listar** son puntos de control del protocolo, y ambos son cacheables. Un cliente que llama a `server/discover` aprende las versiones soportadas por el servidor, sus capacidades y `instructions` opcionales, todo llevando `ttlMs` y `cacheScope`. LLamarlo es opcional para un cliente, aunque un servidor debe implementarlo. `tools/list` devuelve el nombre, la descripción, `inputSchema` y las anotaciones de cada herramienta, también cacheable, y no debe variar por conexión (puede variar según la autorización de la petición). Un cliente bien construido usa la lista en caché en vez de pedirla de nuevo antes de cada llamada, y por eso "list" y "call" son puntos de control separados y no uno.

**Seleccionar y confirmar** no requieren enviar mensajes. Seleccionar es el modelo eligiendo qué herramienta invocar, basándose en las descripciones y schemas que ya están en su contexto. Confirmar es el host decidiendo si actuar de inmediato sobre esa elección o preguntarle primero a una persona, algo que la especificación enmarca como un SHOULD, no como un mensaje de protocolo: las aplicaciones deberían dejar claro qué herramientas exponen, mostrar las entradas antes de llamar, y poner las operaciones sensibles detrás de una confirmación. Anotaciones como `destructiveHint` informan esa puerta, pero son pistas, no confiables a menos que el servidor mismo sea confiable, nunca una garantía impuesta. Si la persona rechaza, el ciclo de vida simplemente termina aquí. Nunca se envía un `tools/call`, así que no hay nada que validar ni ejecutar.

**Llamar** es el momento en que una petición `tools/call` realmente sale, y como toda petición en esta revisión lleva sus propios metadatos en vez de depender de un intercambio inicial previo:

```json
{
  "jsonrpc": "2.0",
  "id": 12,
  "method": "tools/call",
  "params": {
    "name": "get_build_status",
    "arguments": {"build_id": "bld_7"},
    "_meta": {
      "io.modelcontextprotocol/protocolVersion": "2026-07-28",
      "io.modelcontextprotocol/clientCapabilities": {},
      "progressToken": "pt-9"
    }
  }
}
```

**Validar** es el primer punto de control que ejecuta el servidor cuando esa petición llega, y hace exactamente una pregunta: ¿esta herramienta es una que el servidor realmente expone? Nada de los argumentos importa todavía. Si el nombre no coincide con nada en la lista del servidor, la llamada termina aquí mismo con un error de protocolo, y es siempre `-32602`, nunca `-32601`, porque el método JSON-RPC (`tools/call` mismo) era perfectamente conocido; solo el nombre de la herramienta dentro de él no lo era:

```json
{
  "jsonrpc": "2.0",
  "id": 12,
  "error": {"code": -32602, "message": "Unknown tool: delete_all_builds"}
}
```

Una llamada que falla en validar nunca llega a ejecutar, y nunca produce un `result` en absoluto, solo un `error`. Eso vale la pena pensarlo: la taxonomía completa de errores pertenece a una lección posterior, pero la separación validar-ejecutar es la única distinción por la que casi toda pregunta del examen sobre errores de herramientas pregunta realmente.

**Ejecutar** solo comienza cuando validar ha confirmado que la herramienta existe, y cubre todo lo que sigue desde ahí: comprobar los argumentos suministrados contra el `inputSchema` de la herramienta misma, y luego ejecutar realmente el manejador. Un argumento faltante o mal formado se atrapa aquí, no en validar, y vuelve como un resultado normal y completo con `isError: true`, llevando contenido que el modelo puede leer y sobre el que puede actuar:

```json
{
  "jsonrpc": "2.0",
  "id": 12,
  "result": {
    "resultType": "complete",
    "content": [{"type": "text", "text": "Missing required argument(s): environment."}],
    "isError": true
  }
}
```

Esa es la regla más probada: una herramienta desconocida es un error de protocolo en validar, pero una violación de schema, un fallo de una API aguas arriba o una violación de una regla de negocio son todas errores de ejecución de herramienta producidos durante ejecutar, porque el modelo puede autocorregirse en el segundo tipo y no puede hacer nada útil con el primero. Hay una excepción que vale la pena conocer: si ejecutar topa con una falla genuina e inesperada del servidor en vez de un problema de entrada o de negocio, eso aún se reporta como error de protocolo, `-32603`, precisamente porque no es algo que el próximo intento de quien llama pueda arreglar. Si la petición declaró un `progressToken`, ejecutar también es donde `notifications/progress` puede transmitirse, cada uno llevando ese mismo token, un valor `progress` estrictamente creciente, y campos opcionales `total` y `message`, en el flujo de respuesta de esa petición y en ningún otro lugar.

**Resultado** es donde aterriza ejecutar: `resultType` es `"complete"` (se establezca o no `isError`) o `"input_required"`, los únicos dos valores que este ciclo de vida puede devolver. `input_required` no es un final. Lleva `inputRequests`, `requestState`, o ambos, y el cliente responde reintentando la misma llamada lógica con un id JSON-RPC completamente nuevo, `inputResponses` emparejados para coincidir, y `requestState` devuelto exactamente como se dio (el patrón de múltiples viajes de ida y vuelta de las lecciones anteriores; proteger ese estado con algo como HMAC se cubre a fondo en la lección de elicitation, y se mantiene deliberadamente simple aquí para que el ciclo de vida siga siendo el foco). Ese reintento ejecuta llamar, validar, ejecutar y resultado todo de nuevo, y por eso **reintentar** y **final** cierran el ciclo en vez de quedarse aparte de él: reintentar es solo llamar con historial, y final es el resultado que se queda, `complete`, o el punto donde quien llama se rinde.

Rendirse tiene su propia forma. Un servidor debería dejar que toda petición agote su tiempo de espera, con un máximo duro que aplica incluso mientras las notificaciones de progreso siguen llegando, porque el progreso prueba que el trabajo está ocurriendo, no que terminará a tiempo. La cancelación es específica del transporte: en Streamable HTTP, cerrar el flujo de la petición es la cancelación, no se necesita ningún mensaje; en stdio, el cliente envía `notifications/cancelled` nombrando el `requestId` y, opcionalmente, por qué. Ni el tiempo de espera agotado ni la cancelación producen nunca un resultType propio. No hay un valor `"cancelled"` ni `"timed_out"`; el servidor simplemente nunca llega a enviar un resultado que a quien llama aún le interese, y un cliente que ya abandonó una petición debería ignorar cualquier respuesta que llegue para ella después.

Un flujo roto es un fallo relacionado pero separado: la petición fue enviada, pero la conexión murió antes de que ninguna respuesta, ni de éxito ni de error, llegara jamás. Nada de la resumibilidad sobrevive a esta revisión (no `Last-Event-ID`, no replay de SSE), así que la única opción de quien llama es relanzar la llamada con un id nuevo. Si eso es seguro de hacer a ciegas depende de `idempotentHint`, y porque esa anotación es solo una pista, un cliente cuidadoso trata diferente una herramienta no idempotente: en vez de repetir a ciegas una llamada con efectos secundarios, los servidores bien diseñados devuelven un identificador explícito y opaco desde el primer paso (el patrón de la lección del núcleo sin estado) para que los puntos de control posteriores, incluido un relanzamiento tras un flujo roto, puedan actuar sobre ese identificador en vez de repetir en silencio una acción que quizá ya ocurrió.

```figure
mcpa-17-lifecycle
```

## Laboratorio interactivo

La figura traza los ocho puntos de control como una cadena, de arriba hacia abajo, con las dos ramas de error desprendiéndose exactamente donde ocurren: validar se ramifica a `-32602` (un error de protocolo, sin ejecutar, sin resultado), y ejecutar se ramifica a `isError` (un error de ejecución de herramienta, que sigue siendo un resultado completo). El resultado mismo se ramifica dos veces: `complete` termina la historia, e `input_required` vuelve hacia arriba hasta llamar con un id nuevo, la única arista hacia atrás de todo el diagrama. Nota que seleccionar y confirmar están en la cadena pero nunca aparecen en ninguna rama de error. No pueden fallar con un error de protocolo ni con un error de ejecución de herramienta, porque nunca producen un mensaje JSON-RPC en primer lugar; una denegación en confirmar simplemente termina la historia antes de llamar.

## Laboratorio de práctica

Ejecuta el módulo desde el directorio de la lección:

```bash
python3 code/main.py
```

Cada línea impresa es la traza de etapas de un escenario seguida de cómo terminó. Empareja cada flecha de la salida contra la figura: `happy_path` recorre la cadena completa una vez con progreso en el medio; `needs_input_then_retry` muestra el bucle de vuelta por llamar, validar, ejecutar y resultado una segunda vez; `confirmation_denied` se detiene después de confirmar sin ninguna llamada; `unknown_tool` se detiene después de validar; `invalid_arguments` llega a ejecutar y vuelve isError; `broken_stream_reissue` llama dos veces con dos ids diferentes para el mismo identificador de compilación; `timeout_then_cancel` se rinde tras un progreso que nunca alcanza la finalización y luego ignora una respuesta tardía; `internal_fault` muestra un error inesperado del servidor que emerge en ejecutar como error de protocolo en vez de isError.

Luego abre un shell en este directorio y recorre a mano un escenario:

```python
import sys; sys.path.insert(0, "code")
import main
server, client = main.LifecycleServer(), None
client = main.Client(server)
run = main.run_needs_input_then_retry(server, client)
print(run.stages)
print(run.final)
```

Cambia los argumentos requeridos de `publish_release` en `main.py`, o siembra una compilación con más ticks de los que el presupuesto de sondeo de `run_timeout_then_cancel` permite, y vuélvelo a ejecutar para ver cómo cambia la forma de la traza de etapas.

## Artefacto entregado

`outputs/tool-lifecycle-state-chart.md` es un state chart de una página: cada punto de control, si es visible en los mensajes o solo del host, en qué canal de error puede terminar, y la regla de reintento exacta para cada forma en que una llamada puede pausarse o romperse. Mantenlo junto a una implementación de cliente o servidor como referencia de "qué debería pasar aquí".

## Verifícalo

Ejecuta los tests desde el directorio de la lección:

```bash
python3 -m unittest discover code/tests
```

Comprueban las afirmaciones de esta lección: las etapas del camino feliz ocurren en el orden documentado, un resultado `input_required` va seguido de un reintento que completa con un id nuevo, una denegación de confirmación se detiene antes de llamar, una herramienta desconocida falla en validar con `-32602`, una violación de schema aterriza como isError en ejecutar, un flujo roto se relanza con un id fresco contra el mismo identificador, un tiempo de espera agotado duro cancela la petición y una respuesta tardía posterior se ignora, una falla inesperada del servidor en ejecutar sigue siendo un error de protocolo en vez de isError, `tools/list` se mantiene en un orden determinista, y toda petición y todo resultado llevan los campos que esta revisión requiere. El verificador de mensajes del protocolo del repositorio valida la transcripción de la lección contra las mismas reglas:

```bash
python3 scripts/check_mcpa_wire.py certifications/mcpa/lessons/17-tool-invocation-lifecycle
```

## Conexión con el proyecto final

El intercambio de extremo a extremo del proyecto final es este ciclo de vida ejecutado de verdad: un descubrir y listar al inicio, una llamada que necesita argumentos validados por schema, una pausa `input_required` respondida con un id fresco, progreso y una posible cancelación, y un resultado final al que la pista de auditoría puede señalar. Cuando el proyecto final te pide justificar por qué un diseño reintentó, se rindió, o reportó un error de la manera en que lo hizo, la respuesta siempre es "¿en qué punto de control estaba esto?", la misma pregunta que esta lección vuelve automática.

## Términos clave

| Término | Significado |
|------|---------|
| Punto de control | Uno de los ocho puntos fijos, de descubrir hasta resultado, por los que atraviesa una invocación de herramienta |
| Validar | El punto de control que solo pregunta si la herramienta nombrada existe; fallarlo es siempre un error de protocolo |
| Ejecutar | El punto de control que comprueba los argumentos y ejecuta el manejador; fallarlo es casi siempre un error de ejecución de herramienta |
| Error de protocolo | Un `error` JSON-RPC, nunca contenido accionable contra lo cual el modelo pueda reintentar |
| Error de ejecución de herramienta | Un resultado completo con `isError: true`, contenido accionable que el modelo puede leer y corregir |
| Reintento | Una continuación MRTR: un id JSON-RPC nuevo, `inputResponses` coincidentes, `requestState` devuelto exactamente |
| Relanzamiento | Reenviar una llamada tras un flujo roto con un id nuevo, ya que nada en este transporte es resumible |
| `idempotentHint` | Una pista no confiable sobre si repetir una llamada es seguro, no una garantía impuesta |

## Lecturas adicionales

- [Tools](https://modelcontextprotocol.io/specification/2026-07-28/server/tools), especialmente Error Handling y Stateful Tools
- [Multi Round-Trip Requests](https://modelcontextprotocol.io/specification/2026-07-28/basic/patterns/mrtr)
- [Cancellation](https://modelcontextprotocol.io/specification/2026-07-28/basic/patterns/cancellation) y [Progress](https://modelcontextprotocol.io/specification/2026-07-28/basic/patterns/progress)
- `certifications/mcpa/research/mcp-2026-07-28-brief.md`, secciones 5, 7 y 8
- `phases/13-tools-and-protocols/29-mcp-reliability-cancellation-and-flow-control`, que cubre a fondo timeouts, cancelación y control de flujo