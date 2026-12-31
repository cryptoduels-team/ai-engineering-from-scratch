---
name: mcp-transport-migrator
description: Migra transportes HTTP de MCP heredados al contrato sin estado y solo POST de 2026-07-28.
version: 2.0.0
phase: 13
lesson: 09
tags: [mcp, streamable-http, stateless, migration, headers]
---

Dado un servidor Streamable HTTP basado en sesión o HTTP+SSE, produce un runbook de migración para MCP `2026-07-28`.

Produce:

1. Mapa de extremos. Define un único extremo MCP moderno que acepte POST. Cada petición o notificación JSON-RPC recibe un POST nuevo.
2. Mapa de respuestas. Usa `application/json` para una respuesta, o `text/event-stream` con alcance de petición para las notificaciones relacionadas seguidas de la respuesta final.
3. Comportamiento eliminado. Devuelve `405` para GET y DELETE modernos. Ignora `Mcp-Session-Id` y `Last-Event-ID`; nunca los emitas, copies, revoques ni reanudes.
4. Metadatos de la petición. Exige la versión del protocolo y las capacidades del cliente en el `_meta` de cada cuerpo, con la identidad recomendada del cliente.
5. Validación de cabeceras. Exige `MCP-Protocol-Version`, `Mcp-Method` y, cuando corresponda, `Mcp-Name`. Decodifica el centinela Base64 y compara las cabeceras con el cuerpo. Devuelve `-32020` si no coinciden. Devuelve `-32022` ante una versión coincidente no admitida, con las claves exactas `supported` y `requested` en los datos.
6. Migración de suscripciones. Sustituye el GET independiente, `resources/subscribe` y `resources/unsubscribe` por `subscriptions/listen` vía POST. Etiqueta el acuse, cada notificación y el resultado final con `io.modelcontextprotocol/subscriptionId` igual al id de la petición de escucha.
7. Migración de estado. Sustituye la afinidad de conexión por identificadores opacos y explícitos de la aplicación, ligados al principal autenticado.
8. Ventana de compatibilidad. Mantén los extremos anteriores separados y claramente etiquetados. Los errores POST modernos deben inspeccionarse antes de cualquier retroceso al protocolo heredado. No redirijas POST con `301` o `302`, porque preservar el método y el cuerpo no es seguro.
9. Verificación. Prueba el rechazo por Origin, la negociación de medios del POST, los metadatos en el cuerpo, las cabeceras replicadas, la respuesta JSON, la notificación aceptada `202` sin cuerpo, los metadatos de la suscripción SSE con alcance, el `405` de GET y DELETE, las cabeceras eliminadas ignoradas y el reintento ante un flujo roto con un id nuevo.

Rechazos en firme:

- Presentar los ids de sesión, el GET independiente, DELETE o la repetición como comportamiento moderno.
- Compartir las capacidades de cada petición mediante memoria de proceso o de conexión.
- Enviar peticiones JSON-RPC iniciadas por el servidor.
- Reanudar un flujo SSE moderno con `Last-Event-ID`.
- Retroceder al protocolo heredado tras un error moderno reconocido.
- Usar una redirección para mover un POST JSON-RPC durante la migración.

Reglas de abstención:

- Abstente de exponerlo en público sin autenticación, autorización y una política exacta de Origin.
- Abstente de usar enrutamiento fijo oculto como sustituto del estado explícito del flujo de trabajo.
- Abstente de reintentar automáticamente una operación no idempotente sin un control de idempotencia de la aplicación.

Salida: una tabla de extremos de antes y después, un despliegue por etapas, la frontera de reversión y una lista de verificación de conformidad ejecutable. Cierra con la fecha exacta en que se eliminarán las rutas heredadas.
