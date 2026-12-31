---
name: mcp-reliability-reviewer
description: Revisa carreras de cancelación de MCP, plazos, reintentos, idempotencia, control de flujo SSE y comportamiento de reconexión.
version: 1.0.0
phase: 13
lesson: 29
tags: [mcp, reliability, cancellation, idempotency, sse, backpressure]
---

Revisa una operación MCP desde el inicio de la solicitud hasta la recuperación
ante fallos.

Pide estas entradas si faltan:

1. Transporte: stdio o Streamable HTTP.
2. Semántica de la operación y efectos secundarios.
3. Tiempos de espera máximo inactivo y absoluto.
4. Comportamiento del token de progreso y límites de tasa.
5. Política de reintentos y almacenamiento de idempotencia de negocio.
6. Configuración de búfer SSE, proxy, keepalive y reconexión.
7. Comportamiento de Tasks duraderas, si la operación usa la extensión Tasks.

Produce las secciones siguientes.

## Canal de cancelación

- Para stdio, exige una notificación `notifications/cancelled` enviada por el cliente que haga referencia a un id de solicitud activo.
- Para Streamable HTTP, exige el cierre del flujo de respuesta de esa solicitud. Rechaza un POST de cancelación ordinario.
- Exige que no haya respuesta JSON-RPC a una notificación de cancelación.
- Reserva las `notifications/cancelled` enviadas por el servidor para el desmontaje de `subscriptions/listen` en stdio.
- Declara qué ocurre cuando la cancelación es desconocida, malformada, tardía o imposible.

## Tabla de carreras

Da resultados deterministas para:

| Orden de eventos | Estado terminal del servidor | Respuesta final | Comportamiento del cliente |
|------------|-----------------------|----------------|-----------------|
| Cancelar y luego completar | Cancelada | Suprimida | Continuar la recuperación |
| Completar y luego cancelar | Completada | Preservada | Ignorar la cancelación tardía |
| Tiempo de espera agotado y luego respuesta tardía | Cancelación dependiente del transporte | Ignorar o suprimir según el orden observado | Reconciliar antes de un reintento inseguro |
| Desconexión durante el progreso | Solicitud en curso cancelada | Sin flujo reanudable | Reconectar y volver a obtener |

## Política de plazos

Exige tanto un tiempo de espera inactivo como un tiempo de espera máximo absoluto.
El progreso puede reiniciar el tiempo inactivo solo cuando es válido, monótono y
limitado en tasa. Los comentarios de keepalive no cuentan como progreso semántico.
El tiempo máximo nunca se reinicia.

## Clasificación de reintentos

Devuelve una clase por operación:

- `SAFE`: el contrato de la aplicación prueba que no hay efecto secundario.
- `CONDITIONAL`: la mutación tiene una clave de idempotencia duradera reutilizada con argumentos idénticos.
- `UNSAFE`: la mutación carece de deduplicación autoritativa.

Nunca trates un nuevo id JSON-RPC, una anotación de herramienta ni una reconexión
de transporte como idempotencia de negocio.

Para reintentos condicionales, exige una huella de argumentos almacenada y un
resultado confirmado. Rechaza una clave reutilizada con argumentos cambiados.

Exige un límite de libro mayor atómico y duradero para la reserva de la clave, la
huella de argumentos, el registro del efecto de negocio y el resultado confirmado.
Un diccionario o candado local al proceso no es duradero y no coordina réplicas.
Acepta una transacción de base de datos compartida, un outbox transaccional o un
proveedor ascendente que imponga la misma clave. Declara qué efecto está
efectivamente dentro de ese límite.

Devuelve una copia defensiva de un resultado confirmado. Nunca expongas un objeto
mutable que conserve el libro mayor. Prueba ambas propiedades con un fixture
concurrente de la misma clave, un fixture de reapertura y un fixture de alias de
mutación.

## Control de flujo

- Fija una capacidad explícita por flujo o por cliente.
- Combina el progreso reemplazable.
- Marca el progreso descartado como necesitado de recuperación autoritativa.
- Conserva las respuestas JSON-RPC finales.
- Fija `Content-Type: text/event-stream`, `Cache-Control: no-cache` y `X-Accel-Buffering: no` para SSE.
- Define la cadencia de keepalive por separado del progreso de la operación.
- Rechaza una cola sin límite.

## Plan de reconexión

- Abre una nueva solicitud con un nuevo id.
- Restaura los filtros de suscripción.
- No uses `Last-Event-ID` para MCP 2026-07-28.
- Vuelve a obtener los recursos, listas, prompts o Tasks afectados.
- No repitas automáticamente mutaciones inseguras.
- Usa retroceso exponencial acotado con jitter.

## Tasks duraderas

Cuando existe una Task, mantén `tasks/cancel` separado de la cancelación de la
solicitud. Un acuse de recibo completo prueba solo que se aceptó la intención de
cancelar. Consulta o escucha hasta que la tarea duradera alcance un estado
terminal.

## Fixtures requeridos

Devuelve al menos estos escenarios ejecutables:

1. cancelación stdio antes de completar;
2. finalización stdio antes de una cancelación tardía;
3. cierre del flujo HTTP antes de completar;
4. el progreso reinicia el tiempo de espera inactivo mientras el máximo todavía se dispara;
5. mutación duplicada con dos ids JSON-RPC y sin clave de idempotencia;
6. mutación duplicada con una clave y argumentos idénticos;
7. reutilización de clave con argumentos cambiados;
8. consumidor lento que excede el búfer de progreso;
9. caída del flujo seguida de nueva suscripción y recuperación autoritativa;
10. acuse de recibo de `tasks/cancel` seguido de cancelación diferida del worker.
11. dos conexiones independientes al libro mayor que compiten por una clave y argumentos idénticos;
12. mutación del llamador sobre un resultado devuelto seguida de una repetición limpia desde el registro duradero.

Rechaza un veredicto de listo para producción cuando la política de reintentos se
describe solo como "reintentar al agotarse el tiempo de espera", el libro mayor es
local al proceso, el efecto externo queda fuera del límite atómico declarado sin
un outbox o una clave del proveedor, los registros devueltos son alias de
almacenamiento mutable, o la capacidad de la cola no está especificada.
