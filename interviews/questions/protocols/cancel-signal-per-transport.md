---
id: cancel-signal-per-transport
title: Three cancellations that look like one
card: protocols
kind: concept
level: 2
roles: [agentic-ai-engineer, forward-deployed-ai-engineer]
rounds: [ml-depth, coding]
tags: [mcp, cancellation, stdio, streamable-http, tasks]
minutes: 8
lessons: [phases/13-tools-and-protocols/29-mcp-reliability-cancellation-and-flow-control]
manuals: []
practice: []
cheatsheet: [mcp-client-transports, mcp-tasks-elicitation-apps]
related: [protocols/retry-is-not-idempotency]
updated: 2026-11-03
---

Una librería de cliente expone un método `cancel(request)` que se comporta igual en stdio y en Streamable HTTP: escribe o POSTea una notificación `notifications/cancelled` para el request id. Sobre HTTP, los servidores siguen corriendo el trabajo y a veces envían una respuesta después del cancel. Un segundo método, `cancelTask`, devuelve éxito, la UI muestra "stopped", y el worker sigue. ¿Qué tiene de malo ambos métodos?

## Respuesta corta

La cancelación es específica del transporte, y un task durable es una tercera cosa. En stdio el cliente envía `notifications/cancelled` con el request id y no recibe respuesta. En Streamable HTTP la señal es cerrar el stream de respuesta de esa request, y una notificación de cancelación POSTeada es la señal equivocada. `tasks/cancel` acusa recibo de la intención para un task durable que puede quedarse `working` hasta que un checkpoint del worker observe el flag, así que la UI debe hacer poll hasta un status terminal.

## Respuesta completa

### Tres mecanismos

| Mecanismo | Objetivo | Señal | Qué significa éxito |
|---|---|---|---|
| cancelación de request en stdio | un RPC in-flight | `notifications/cancelled` | el cliente abandonó la request; el servidor debería parar si es práctico |
| cancelación de request en HTTP | un stream de respuesta in-flight | cerrar el stream | lo mismo |
| `tasks/cancel` | un Task durable | una request MCP ordinary | el servidor acusó recibo de la intención |

La intención es la misma en ambos transportes: el cliente ya no necesita el resultado. La señal en el wire difiere porque stdio comparte un canal para todo, mientras que cada request HTTP posee su propio stream de respuesta o SSE.

### La cancelación es una carrera

Dos órdenes son ambos válidos. Si la cancelación llega primero, el servidor marca la request cancelada y suprime la respuesta cuando el worker termina. Si el worker comete primero, el servidor envía la respuesta e ignora la notificación tardía, y el cliente ignora una respuesta tardía para una request que abandonó. Ningún lado puede probar qué evento vio el otro primero. Las cancelaciones mal formadas, desconocidas y ya completadas se ignoran, porque convertir esas carreras en errores crearía más carreras.

### Qué puede enviar un servidor

Un servidor no usa `notifications/cancelled` para cancelar llamadas de cliente arbitrarias. En stdio, la cancelación enviada por el servidor está reservada para terminar una request `subscriptions/listen`. Las notificaciones de progreso deben aumentar y parar tras la finalización o la cancelación.

### Por qué el task sobrevive a la conexión

La razón para crear un Task es que su lifecycle sobrevive a una request y a una conexión. No borres el estado del task cuando la conexión HTTP se cierra, y no trates un resultado de `tasks/cancel` como prueba de que el worker paró. Hazle poll al Task hasta un status terminal.

### Dos timeouts, no uno

Un cancel a menudo viene de un timeout. Usa un idle timeout que el progreso pueda resetear y un timeout máximo desde el inicio de la request que nada resetea. Un comentario de keepalive en el stream no es progreso.

## Preguntas de seguimiento

- **Nivel 2:** El servidor recibe una cancelación para una request que ya terminó. ¿Devuelve un error? Esperado: no, ignora la notificación; una notificación no recibe respuesta en ningún caso.
- **Nivel 3:** El worker comete una mutación justo antes de que el cancel llegue al servidor. ¿Qué hace cada lado? Esperado: el servidor ya envió la respuesta e ignora la notificación tardía; el cliente ignora la respuesta tardía, y el contrato de idempotencia decide si un retry es seguro.
- **Nivel 3:** ¿Cuándo puede un servidor mismo enviar `notifications/cancelled`? Esperado: solo en stdio, para terminar una request `subscriptions/listen`; nunca para llamadas de cliente ordinarias.
- **Nivel 4:** Un stream `subscriptions/listen` se cae a mitad del task. ¿Cambia el estado el Task detrás de él? Esperado: no; el cliente abre una nueva request de listen con un id nuevo y refetch-ea el Task, y el estado durable no es tocado por el stream caído.

## Respuestas incorrectas

- "POSTea `notifications/cancelled` sobre HTTP también, por simetría." Cada request HTTP posee su stream de respuesta, y cerrarlo es la señal que matchea el lifetime de la request.
- "Un `tasks/cancel` exitoso significa que el worker paró." Acusa recibo de la request. El task puede quedarse `working` hasta un checkpoint, y el trabajo puede terminar primero.
- "Devuelve un error por una cancelación de un request id desconocido." Las cancelaciones desconocidas, mal formadas y completadas se ignoran por diseño.

## Enseñado en

La [lección de reliability](../../../phases/13-tools-and-protocols/29-mcp-reliability-cancellation-and-flow-control/) da los tres mecanismos y ambos órdenes de la carrera.