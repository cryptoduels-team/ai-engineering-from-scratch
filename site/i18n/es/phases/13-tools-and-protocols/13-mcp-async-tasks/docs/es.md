# Extensión Tasks de MCP: trabajo duradero sobre un núcleo sin estado

> MCP sin estado no significa que cada operación deba terminar en una sola petición. La extensión oficial Tasks da al trabajo de larga duración un manejador duradero explícito. Un servidor puede devolver ese manejador desde `tools/call`, cualquier instancia puede responder a `tasks/get` y la entrada del cliente llega a través de `tasks/update` sin revivir sesiones de protocolo.

**Tipo:** Construir
**Lenguajes:** Python, TypeScript
**Prerrequisitos:** Fase 13 · 09 (transportes), Fase 13 · 11 (MRTR sin estado), Fase 13 · 12 (elicitation)
**Tiempo:** ~90 minutos

## Objetivos de aprendizaje

- Distinguir el transporte de protocolo sin estado del estado duradero de las tareas de la aplicación.
- Negociar la extensión `io.modelcontextprotocol/tasks` en las capacidades por petición y en `server/discover`.
- Devolver un `CreateTaskResult` dirigido por el servidor con `resultType: "task"` solo después de una creación duradera.
- Sondear con `tasks/get`, completar la entrada de la tarea con `tasks/update` y solicitar la cancelación cooperativa con `tasks/cancel`.
- Eliminar los supuestos antiguos de `tasks/status`, `tasks/result` y `tasks/list`.
- Suscribirse a las notificaciones opcionales de tareas mediante `subscriptions/listen` en un flujo SSE de respuesta a un POST.
- Modelar correctamente el vencimiento de las tareas, la recuperación tras un reinicio, la deduplicación de claves de entrada y los errores de ejecución.

## Por qué las tareas son una extensión

Las tareas aparecieron por primera vez como una característica experimental del núcleo en 2025-11-25. El rediseño de julio de 2026 las traslada a la extensión oficial `io.modelcontextprotocol/tasks` para que clientes y servidores puedan optar por el ciclo de vida adicional sin expandir el protocolo del núcleo para todos.

La especificación de la extensión sigue siendo una superficie en borrador, aunque es el hogar oficial actual de Tasks. Fija la versión de la extensión que admite tu SDK, ejecuta escenarios de conformidad y aísla los adaptadores de transmisión del dominio de workers y almacenamiento.

Usa una tarea cuando la operación tenga una o más de estas propiedades:

- Puede durar más que el tiempo de espera de una petición ordinaria.
- La ejecución ya pertenece a una cola de workers o a un sistema de trabajos externo.
- El cliente necesita recuperarse tras su propio reinicio.
- La operación se pausa para esperar entrada del usuario o del modelo durante la ejecución.
- La cancelación y la recuperación duradera del resultado son requisitos del producto.

No crees una tarea para una búsqueda determinista barata. Un manejador, la persistencia, el sondeo, el vencimiento y la cancelación son complejidad real.

## Núcleo sin estado, aplicación con estado

MCP 2026-07-28 elimina `initialize`, `notifications/initialized`, las sesiones de protocolo y `Mcp-Session-Id`. Eso no prohíbe productos con estado.

Un id de tarea es estado explícito de la aplicación:

- El servidor lo persiste antes de devolverlo.
- El cliente puede almacenarlo y volver a sondear después de un reinicio.
- El id puede enrutar a cualquier réplica respaldada por el mismo almacén duradero.
- La autorización se comprueba en cada método de tarea.
- El vencimiento y la eliminación se definen por campos de la tarea, no por un tiempo de vida del transporte.

Desde el punto de vista operativo, esto es diferente de un estado oculto ligado a una conexión.

Mantén separados cuatro tiempos de vida:

| Estado | Tiempo de vida | Dónde pertenece |
|---|---|---|
| Metadatos de protocolo | Una petición | `params._meta`, validados de nuevo en cada llamada |
| Trabajo de transporte | Una petición stdio o una respuesta HTTP | Coordinador en curso con un plazo acotado |
| Continuación MRTR | Una secuencia de reintentos | `requestState` con protección de integridad, más controles de repetición cuando sean necesarios |
| Tarea duradera | A través de peticiones, réplicas, reinicios y reconexiones | Almacén de aplicación compartido indexado por un `taskId` autorizado |

Mover el registro de una tarea a la memoria del proceso no hace que MCP tenga estado; hace que la aplicación sea poco fiable. El protocolo sigue siendo sin estado, pero un `tasks/get` posterior enrutado a otra réplica no puede recuperar el registro. Persiste antes de devolver el manejador y luego haz que cada método de tarea resuelva el mismo registro compartido bajo comprobaciones de tenant y de principal.

## Negociación de capacidades

El cliente anuncia su compatibilidad en cada petición elegible:

```json
{
  "_meta": {
    "io.modelcontextprotocol/protocolVersion": "2026-07-28",
    "io.modelcontextprotocol/clientCapabilities": {
      "extensions": {
        "io.modelcontextprotocol/tasks": {}
      }
    },
    "io.modelcontextprotocol/clientInfo": {
      "name": "lesson-client",
      "version": "1.0.0"
    }
  }
}
```

El servidor devuelve el `supportedVersions` exacto, capacidades, `ttlMs` y `cacheScope` de `server/discover`, con la misma extensión bajo las capacidades. Como anuncia tools, también implementa el `tools/list` obligatorio. Ese resultado devuelve un descriptor `generate_report` determinista, un objeto `inputSchema` válido, `resultType: "complete"`, metadatos de identidad del servidor y pistas de caché públicas.

Un método de tarea de un cliente que no declaró la extensión devuelve `-32021`, Missing Required Client Capability, con `data.requiredCapabilities` establecido en `{"extensions":{"io.modelcontextprotocol/tasks":{}}}`. Una cadena de protocolo no admitida devuelve `-32022` con el `supported` exacto y los datos de `requested`; una versión ausente o que no sea una cadena devuelve `-32602`.

Un sobre sin `id` JSON-RPC es una notificación. El receptor puede procesarlo, pero no emite ningún resultado ni error JSON-RPC. Un adaptador Streamable HTTP devuelve `202 Accepted` sin cuerpo para una notificación aceptada.

Por ahora, solo `tools/call` admite la ejecución aumentada con tareas. Diseña tu abstracción interna de modo que los futuros tipos de petición no exijan reescribir el almacenamiento.

## Creación de tareas dirigida por el servidor

El antiguo flag de cliente `params._meta.task.required` ya no existe. El cliente declara compatibilidad con la extensión y después el servidor decide si una `tools/call` concreta se convierte en una tarea.

Petición:

```json
{
  "jsonrpc": "2.0",
  "id": 1,
  "method": "tools/call",
  "params": {
    "name": "generate_report",
    "arguments": {"size": "large"},
    "_meta": {
      "io.modelcontextprotocol/protocolVersion": "2026-07-28",
      "io.modelcontextprotocol/clientCapabilities": {
        "extensions": {
          "io.modelcontextprotocol/tasks": {}
        }
      }
    }
  }
}
```

Respuesta:

```json
{
  "jsonrpc": "2.0",
  "id": 1,
  "result": {
    "resultType": "task",
    "taskId": "tsk_786512e29e0d",
    "status": "working",
    "statusMessage": "Preparing report outline.",
    "createdAt": "2026-08-21T10:30:00Z",
    "lastUpdatedAt": "2026-08-21T10:30:00Z",
    "ttlMs": 900000,
    "pollIntervalMs": 1000
  }
}
```

El servidor no debe devolver este manejador hasta que una `tasks/get` para el id pueda resolverse. En un almacén de consistencia eventual, espera la visibilidad de lectura antes de responder. De lo contrario, un cliente puede recibir un id válido en apariencia y obtener de inmediato "not found".

Una respuesta de tarea es no solicitada en el sentido de que el cliente no pide el modo de tarea. No significa que no esté negociada: la petición actual todavía debe anunciar la extensión.

## La estructura de la tarea

Cada tarea contiene:

- `taskId`: identificador estable generado por el servidor;
- `status`: `working`, `input_required`, `completed`, `cancelled` o `failed`;
- `createdAt` y `lastUpdatedAt`: marcas de tiempo ISO 8601;
- `ttlMs`: duración de vencimiento desde la creación, o `null` si no hay límite anunciado;
- opcional `pollIntervalMs`: la cadencia mínima de sondeo sugerida por el servidor en este momento;
- opcional `statusMessage`: contexto orientado al usuario o al modelo.

Los campos específicos por estado aparecen solo cuando son relevantes:

- `input_required` incluye `inputRequests`.
- `completed` incluye la forma `result` de la petición original.
- `failed` incluye un objeto JSON-RPC `error`.

El cliente debería respetar `pollIntervalMs`. Un servidor puede limitar la tasa de sondeos más agresivos y puede cambiar el intervalo a lo largo del tiempo de vida de la tarea.

## Sondear con `tasks/get`

El cliente pide una instantánea actual:

```http
POST /mcp HTTP/1.1
Content-Type: application/json
MCP-Protocol-Version: 2026-07-28
Mcp-Method: tasks/get
Mcp-Name: tsk_786512e29e0d
```

```json
{
  "jsonrpc": "2.0",
  "id": 2,
  "method": "tasks/get",
  "params": {
    "taskId": "tsk_786512e29e0d",
    "_meta": {
      "io.modelcontextprotocol/protocolVersion": "2026-07-28",
      "io.modelcontextprotocol/clientCapabilities": {
        "extensions": {
          "io.modelcontextprotocol/tasks": {}
        }
      }
    }
  }
}
```

La propia `tasks/get` se completó, así que su resultado siempre tiene `resultType: "complete"`. La tarea anidada todavía puede tener `status: "working"` o `status: "input_required"`.

Esta distinción evita un error de parser común:

```text
result.resultType = complete    significa que el RPC tasks/get terminó
result.status = working        significa que el trabajo representado sigue en ejecución
```

No existe una llamada `tasks/result`. Cuando la tarea se completa, la siguiente respuesta de `tasks/get` inserta en línea la `CallToolResult` original bajo `result`:

```json
{
  "resultType": "complete",
  "taskId": "tsk_786512e29e0d",
  "status": "completed",
  "createdAt": "2026-08-21T10:30:00Z",
  "lastUpdatedAt": "2026-08-21T10:34:12Z",
  "ttlMs": 900000,
  "result": {
    "resultType": "complete",
    "content": [
      {"type": "text", "text": "Generated large report with approved outline."}
    ],
    "structuredContent": {"size": "large", "approved": true},
    "isError": false,
    "_meta": {
      "io.modelcontextprotocol/serverInfo": {
        "name": "tasks-demo",
        "version": "1.0.0"
      }
    }
  },
  "_meta": {
    "io.modelcontextprotocol/serverInfo": {
      "name": "tasks-demo",
      "version": "1.0.0"
    }
  }
}
```

La `resultType` externa indica que la RPC `tasks/get` se completó. La `result.resultType` anidada indica que la llamada a la herramienta original se completó. Ese discriminador anidado es obligatorio. La `CallToolResult` anidada también DEBERÍA llevar su propio `io.modelcontextprotocol/serverInfo`; esta lección lo incluye en lugar de almacenar una carga útil sin tipo.

No existe `tasks/list`. Los servidores sin sesión no pueden inferir de forma segura qué tareas pertenecen a una lista con ámbito de conexión. Las aplicaciones que necesitan historial deberían exponer una herramienta de dominio autorizada con filtros explícitos y reglas de propiedad.

## Entrada durante la ejecución de la tarea

La entrada de tarea y el MRTR del núcleo se parecen, pero usan continuaciones distintas.

### Entrada necesaria antes de crear la tarea

Devuelve el `resultType: "input_required"` del núcleo desde el `tools/call` original. El cliente lo completa y reintenta esa llamada original. Crea la tarea solo después de que terminen esas rondas síncronas de MRTR.

### Entrada necesaria después de crear la tarea

Establece la tarea en `input_required`. `tasks/get` expone el `inputRequests` pendiente y el cliente envía las respuestas a través de `tasks/update`. El cliente no reintenta el `tools/call` original.

Instantánea:

```json
{
  "resultType": "complete",
  "taskId": "tsk_786512e29e0d",
  "status": "input_required",
  "createdAt": "2026-08-21T10:30:00Z",
  "lastUpdatedAt": "2026-08-21T10:31:00Z",
  "ttlMs": 900000,
  "inputRequests": {
    "approve_outline": {
      "method": "elicitation/create",
      "params": {
        "mode": "form",
        "message": "Approve the generated report outline?",
        "requestedSchema": {
          "type": "object",
          "properties": {"approved": {"type": "boolean"}},
          "required": ["approved"]
        }
      }
    }
  }
}
```

Actualización:

```http
POST /mcp HTTP/1.1
Content-Type: application/json
MCP-Protocol-Version: 2026-07-28
Mcp-Method: tasks/update
Mcp-Name: tsk_786512e29e0d
```

```json
{
  "jsonrpc": "2.0",
  "id": 4,
  "method": "tasks/update",
  "params": {
    "taskId": "tsk_786512e29e0d",
    "inputResponses": {
      "approve_outline": {
        "action": "accept",
        "content": {"approved": true}
      }
    },
    "_meta": {
      "io.modelcontextprotocol/protocolVersion": "2026-07-28",
      "io.modelcontextprotocol/clientCapabilities": {
        "extensions": {
          "io.modelcontextprotocol/tasks": {}
        }
      }
    }
  }
}
```

La respuesta de éxito es un acuse de recibo vacío más `resultType: "complete"`. El cambio de estado puede ser de consistencia eventual, así que el cliente continúa sondeando o escuchando.

Cada clave `inputRequests` debe ser única durante todo el tiempo de vida de la tarea. Instantáneas `tasks/get` repetidas pueden mostrar la misma clave pendiente; los clientes deduplican la interfaz de usuario y los servidores ignoran las respuestas para claves desconocidas, sustituidas o ya completadas. Una actualización parcial puede dejar la tarea en `input_required` hasta que se respondan todas las claves requeridas.

## La cancelación es cooperativa

`tasks/cancel` señala la intención y devuelve un acuse de recibo completo y vacío. Ese acuse de recibo no garantiza que el worker se haya detenido. El trabajo puede terminar antes, ignorar la cancelación o cambiar de estado más tarde.

```http
POST /mcp HTTP/1.1
Content-Type: application/json
MCP-Protocol-Version: 2026-07-28
Mcp-Method: tasks/cancel
Mcp-Name: tsk_786512e29e0d
```

```json
{
  "jsonrpc": "2.0",
  "id": 5,
  "method": "tasks/cancel",
  "params": {
    "taskId": "tsk_786512e29e0d",
    "_meta": {
      "io.modelcontextprotocol/protocolVersion": "2026-07-28",
      "io.modelcontextprotocol/clientCapabilities": {
        "extensions": {
          "io.modelcontextprotocol/tasks": {}
        }
      }
    }
  }
}
```

Para los tres métodos de tarea, `Mcp-Name` refleja `params.taskId`. No repite el nombre del método JSON-RPC. `code/main.py` centraliza esta regla en `make_http_request`.

El worker de la lección atiende la cancelación de inmediato, lo que hace idempotentes las llamadas repetidas. Aun así, un cliente de producción debe tratar la cancelación como cooperativa, en lugar de inferir un estado final de la tarea a partir del acuse de recibo.

No uses `notifications/cancelled` para cancelar una tarea. Esa notificación pertenece a la cancelación de peticiones, no a las Tasks duraderas.

La distinción importa en la frontera de enrutamiento. La cancelación de peticiones apunta a una operación JSON-RPC en curso o a su respuesta HTTP con ámbito de petición. Si `tools/call` ya devolvió `resultType: "task"`, esa petición está completa y cerrar su transporte no puede nombrar ni detener el trabajo duradero. `tasks/cancel` es una nueva RPC autorizada. Lleva `params.taskId`, refleja ese id en `Mcp-Name`, resuelve el backend propietario de la tarea, registra la intención de cancelación cooperativa y devuelve un acuse de recibo sin afirmar que el worker se haya detenido.

Por tanto, una pasarela debe mantener los coordinadores de peticiones y las rutas de tareas en tablas distintas. La tabla de peticiones puede desaparecer cuando la respuesta termina. La ruta de la tarea debe sobrevivir hasta el estado terminal y el vencimiento de la retención. [Lección 29: Fiabilidad, cancelación y control de flujo en MCP](../../29-mcp-reliability-cancellation-and-flow-control/docs/en.md) construye las reglas de condiciones de carrera, tiempos de espera, idempotencia, contrapresión y reintentos para ambas rutas.

## Notificaciones opcionales

El sondeo es la línea base. Un cliente que quiera actualizaciones push envía `subscriptions/listen` con ids de tareas. Para Streamable HTTP, es un POST cuya respuesta es un flujo SSE con ámbito de petición. No hay un flujo de eventos GET independiente ni una sesión de protocolo que mantener viva.

El servidor acusa recibo de los ids aceptados con `notifications/subscriptions/acknowledged` y luego puede enviar instantáneas completas a través de `notifications/tasks`. El acuse de recibo y cada notificación de tarea llevan `io.modelcontextprotocol/subscriptionId` en `_meta`, igual al id de la petición `subscriptions/listen`. Por lo demás, cada notificación de tarea equivale a lo que `tasks/get` devolvería en ese momento.

Los clientes todavía deben declarar la extensión Tasks. Deberían reconectar y reanudar a partir de ids de tareas duraderos en lugar de depender de la repetición de eventos o de `Last-Event-ID`.

## Semántica de fallos

Usa correctamente las dos capas de error.

### Error de protocolo

Unos parámetros de método no válidos o un id de tarea desconocido devuelven un error JSON-RPC, comúnmente `-32602`. La falta de compatibilidad con la extensión devuelve `-32021` con el objeto de capacidad requerido.

### Resultado de la ejecución de la tarea

- Un resultado de herramienta normal con `isError: true` sigue siendo una tarea `completed`, porque la llamada a la herramienta produjo su resultado definido.
- Un error JSON-RPC durante la ejecución diferida marca la tarea como `failed` y almacena ese error JSON-RPC bajo `error`.
- El rechazo del usuario puede producir `cancelled`, un resultado de rechazo completado u otro desenlace seguro específico del dominio. Documenta la elección.

## Durabilidad, vencimiento y propiedad

Persiste al menos el id de la tarea, el estado, las marcas de tiempo, el ttl, el intervalo de sondeo, la propiedad de la operación original, el resultado o el error, las solicitudes de entrada pendientes y todas las claves de entrada emitidas.

La clave de almacenamiento debe incluir o resolver un tenant y un principal autoritativos. Conocer un id de tarea no debe otorgar acceso. Comprueba la propiedad en cada `tasks/get`, `tasks/update`, `tasks/cancel` y en cada suscripción.

`ttlMs` se mide desde la creación y puede cambiar. Un cliente puede tratarlo como una salvaguarda cuando una tarea ha dejado de producir actualizaciones observables. Un servidor puede fallar y después eliminar una tarea vencida. No lo describas como una promesa de retener un resultado completado durante esa cantidad de milisegundos tras la finalización.

Usa escrituras atómicas o transacciones. La lección escribe un archivo temporal y lo renombra atómicamente. Un servicio multirréplica debería usar un almacén duradero compartido y un lease de worker o un control de concurrencia equivalente.

```figure
tp-task-lifecycle
```

## Constrúyelo

`code/main.py` implementa un servicio de tareas determinista:

- `server/discover` devuelve `supportedVersions`, pistas de caché y la extensión Tasks.
- `tools/list` devuelve un descriptor `generate_report` determinista y almacenable en caché, con un esquema de entrada válido.
- `tools/call` crea y persiste la tarea antes de devolver `resultType: "task"`.
- Una nueva instancia del servicio recarga la misma tarea, lo que demuestra la recuperación tras un reinicio.
- `tasks/get` devuelve instantáneas completas de la tarea.
- El worker pasa de `working` a `input_required`.
- `tasks/update` acepta una respuesta de formulario y devuelve un acuse de recibo completo y vacío.
- El worker almacena una `CallToolResult` anidada con su propio `resultType` y la identidad del servidor, y después pasa a `completed`.
- `tasks/cancel` es idempotente en esta implementación.
- El constructor HTTP establece `Mcp-Name` en `params.taskId` para `tasks/get`, `tasks/update` y `tasks/cancel`.
- Los auxiliares de notificación usan `notifications/subscriptions/acknowledged` y `notifications/tasks`, ambos etiquetados con el id de la petición de escucha.
- Las notificaciones sin id no producen ninguna respuesta JSON-RPC.

El worker avanza explícitamente en lugar de dormir en un hilo en segundo plano. Eso hace que cada transición de estado sea determinista y mantiene el ejemplo de protocolo aparte de la mecánica de colas.

## Úsalo

Desde la raíz del repositorio:

```bash
cd phases/13-tools-and-protocols/13-mcp-async-tasks/code
python3 main.py
npx tsx main.ts
python3 -m unittest discover tests -v
```

Secuencia de resultados esperada:

```text
id=0 resultType=complete status=ack
id=1 resultType=task status=working
id=2 resultType=complete status=working
id=3 resultType=complete status=input_required
id=4 resultType=complete status=ack
id=5 resultType=complete status=completed
```

También verifica que `tasks/status`, `tasks/result` y `tasks/list` devuelven method-not-found en el servicio moderno.
Verifica que `tools/list` es determinista y que cada método HTTP de tarea actual refleja su id de tarea mediante `Mcp-Name`.

## Publícalo

`outputs/skill-task-store-designer.md` produce ahora un diseño consciente de las extensiones: negociación de capacidades, creación con persistencia antes de la devolución, métodos actuales, flujo de actualización de entrada, propiedad, vencimiento, cancelación, suscripción y migración desde los métodos experimentales eliminados.

## Ejercicios

1. Añade una segunda clave de entrada pendiente. Envía un `tasks/update` parcial y demuestra que la tarea permanece en `input_required` hasta que ambas claves estén respondidas.
2. Añade la propiedad por tenant al almacén y rechaza un id de tarea válido presentado por un principal autenticado equivocado.
3. Añade un lease de worker con vencimiento. Demuestra que dos instancias del servicio no pueden completar la misma tarea de forma concurrente.
4. Implementa un adaptador SSE de respuesta a POST para `subscriptions/listen`. No añadas GET, `Last-Event-ID` ni una cabecera de sesión.
5. Añade una limpieza por vencimiento. Distingue una tarea vencida de un id de tarea malformado sin revelar la existencia entre tenants.

## Términos clave

| Término | Significado en la extensión actual |
|------|----------------------------------|
| Extensión Tasks | Capacidad opcional `io.modelcontextprotocol/tasks` para trabajo asíncrono duradero |
| `CreateTaskResult` | Respuesta `resultType: "task"` dirigida por el servidor a una petición elegible |
| `tasks/get` | Sondear una instantánea completa y actual de la tarea, incluido el resultado terminal o la entrada pendiente |
| `tasks/update` | Enviar respuestas al `inputRequests` pendiente de una tarea |
| `tasks/cancel` | Acusar recibo de la intención de cancelación cooperativa |
| `input_required` | Estado de tarea que indica que la entrada del cliente está pendiente |
| `pollIntervalMs` | Retardo mínimo sugerido por el servidor antes de otro sondeo |
| `ttlMs` | Duración de vencimiento medida desde la creación de la tarea |
| Persistencia antes de devolver | Regla de que el id de la tarea debe poder resolverse antes de enviar su manejador |
| `notifications/tasks` | Instantánea completa opcional de la tarea entregada en una respuesta SSE suscrita |

## Compatibilidad con el legado

La superficie experimental de 2025-11-25 usaba la ampliación de tareas solicitada por el cliente, `tasks/status`, `tasks/result` y el opcional `tasks/list`. Conserva esos nombres solo dentro de un adaptador de legado con la versión fijada. Un cliente actual usa la capacidad de la extensión, acepta manejadores dirigidos por el servidor, sondea `tasks/get`, proporciona la entrada con `tasks/update` y lee el resultado final de la instantánea de la tarea.

## Lecturas adicionales

- [Extensión Tasks oficial de MCP](https://tasks.extensions.modelcontextprotocol.io/specification/draft/tasks)
- [MCP 2026-07-28 Multi Round-Trip Requests](https://modelcontextprotocol.io/specification/2026-07-28/basic/patterns/mrtr)
- [MCP 2026-07-28 Streamable HTTP](https://modelcontextprotocol.io/specification/2026-07-28/basic/transports/streamable-http)