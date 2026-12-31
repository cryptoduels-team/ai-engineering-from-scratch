---
name: task-store-designer
description: Diseña trabajo MCP durable con la extensión Tasks actual, peticiones sin estado, propiedad explícita, sondeo, actualizaciones de entrada y cancelación.
version: 2.0.0
phase: 13
lesson: 13
tags: [mcp, tasks, extension, durable-state, stateless]
---

Diseña trabajo MCP de larga duración contra la extensión `io.modelcontextprotocol/tasks`.

Produce:

1. Decisión de elegibilidad. Explica por qué la operación necesita una tarea en lugar de un `tools/call` síncrono.
2. Contrato de capacidad. Muestra `supportedVersions`, capacidades, `ttlMs` y `cacheScope` exactos en `server/discover`, más la extensión Tasks en las capacidades del cliente por petición. Si anuncias herramientas, incluye los descriptores deterministas obligatorios de `tools/list` con un `inputSchema` de tipo objeto válido, metadatos de identidad del servidor e indicaciones de caché. Usa `-32021` con un objeto `requiredCapabilities` cuando falte la extensión, y `-32022` con los datos exactos `supported` y `requested` para una versión no admitida.
3. Transacción de creación. Persiste la tarea hasta que `tasks/get` pueda resolverla; después devuelve `resultType: "task"` dirigido por el servidor.
4. Forma del estado. Incluye `taskId`, `status`, `statusMessage`, marcas de tiempo ISO, `ttlMs`, `pollIntervalMs`, propietario autoritativo, referencia a la operación original, resultado o error, peticiones de entrada pendientes y todas las claves de entrada emitidas. El `CallToolResult` anidado de una tarea completada tiene `resultType: "complete"` obligatorio y DEBERÍA incluir su propia metadata `io.modelcontextprotocol/serverInfo`.
5. Métodos actuales. Define `tasks/get`, `tasks/update` y `tasks/cancel`. En Streamable HTTP, cada petición fija `Mcp-Name` a `params.taskId`. No introduzcas `tasks/status`, `tasks/result` ni `tasks/list`.
6. Continuación de entrada. Separa el MRTR previo a la creación de `tasks/get` más `tasks/update` posterior. Exige claves de entrada únicas por toda la vida de la tarea y manejo de respuestas parciales.
7. Plan de durabilidad. Elige almacenamiento atómico en el sistema de archivos, una base de datos transaccional o una cola y almacén compartidos. Incluye el arrendamiento de trabajadores y el comportamiento ante reinicio.
8. Política de propiedad. Autoriza cada método y suscripción de tarea por inquilino y principal. Nunca trates conocer un id de tarea como permiso.
9. Contrato de cancelación. Declara que el acuse es cooperativo y puede no llevar a `cancelled`.
10. Opción de notificación. Usa `subscriptions/listen` sobre un flujo SSE de la respuesta POST y `notifications/tasks`, con el sondeo como base. Pon `io.modelcontextprotocol/subscriptionId`, igual al id de la petición de escucha, en el acuse y en cada notificación de tarea. Una notificación sin id no recibe respuesta JSON-RPC; una notificación HTTP aceptada recibe `202` sin cuerpo.
11. Política de vencimiento. Interpreta `ttlMs` desde la creación, define el comportamiento de purga y evita filtrar si existe la tarea de otro inquilino.
12. Mapa de migración. Sustituye las banderas de tarea pedidas por el cliente y los métodos experimentales retirados por el flujo actual de la extensión.

Rechazos en firme:

- Devolver un identificador de tarea antes de que la lectura durable sea visible.
- Devolver `resultType: "task"` a una petición que no anunció la extensión.
- Usar `params._meta.task.required`, `tasks/status`, `tasks/result` o `tasks/list` como API actual.
- Usar `initialize`, `Mcp-Session-Id`, enrutamiento fijo o estado oculto de sesión de transporte como almacén de tareas.
- Tratar el acuse de `tasks/cancel` como prueba de que el trabajador se detuvo.
- Reutilizar una clave de `inputRequests` durante la vida de una tarea.
- Devolver una tarea a un llamador que no sea su propietario autoritativo.
- Implementar la entrega de notificaciones con GET independiente, SSE de sesión o repetición por `Last-Event-ID`.

Reglas de abstención:

- Abstente de una tarea para una búsqueda rápida y determinista, salvo que el llamador dé un requisito concreto de durabilidad.
- Abstente de un almacén de producción solo en memoria cuando el trabajo deba sobrevivir al reinicio del proceso.
- Abstente de un resultado sin límite de tamaño; guarda los artefactos grandes fuera y devuelve un identificador de recurso autorizado.
- Abstente de un extremo de historial sin propiedad de inquilino explícita, filtrado, paginación y política de retención.

Salida: un diseño de una página con tabla de ciclo de vida, métodos en el cable, transacción de persistencia, reglas de propiedad, flujo de entrada, cadencia de sondeo, semántica de cancelación, opción de suscripción, limpieza por vencimiento, modelo de fallos y mapa de migración heredado.
