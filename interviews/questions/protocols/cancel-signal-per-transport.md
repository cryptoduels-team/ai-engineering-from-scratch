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

Una librería de cliente expone un método `cancel(request)` que se comporta igual en stdio y en Streamable HTTP: escribe o envía por POST una notificación `notifications/cancelled` para el identificador de solicitud. Sobre HTTP, los servidores siguen ejecutando el trabajo y a veces envían una respuesta después de la cancelación. Un segundo método, `cancelTask`, devuelve éxito, la interfaz muestra "stopped", y el worker sigue. ¿Qué tiene de malo cada uno de los dos métodos?

## Respuesta corta

La cancelación es específica del transporte, y un task durable es una tercera cosa. En stdio el cliente envía `notifications/cancelled` con el identificador de solicitud y no recibe respuesta. En Streamable HTTP la señal es cerrar el flujo de respuesta de esa solicitud, y una notificación de cancelación enviada por POST es la señal equivocada. `tasks/cancel` acusa recibo de la intención para un task durable que puede quedarse `working` hasta que un checkpoint del worker observe el flag, así que la interfaz debe consultar hasta un estado terminal.

## Respuesta completa

### Tres mecanismos

| Mecanismo | Objetivo | Señal | Qué significa éxito |
|---|---|---|---|
| cancelación de solicitud en stdio | un RPC en vuelo | `notifications/cancelled` | el cliente abandonó la solicitud; el servidor debería parar si es práctico |
| cancelación de solicitud en HTTP | un flujo de respuesta en vuelo | cerrar el flujo | lo mismo |
| `tasks/cancel` | un Task durable | una solicitud MCP ordinaria | el servidor acusó recibo de la intención |

La intención es la misma en ambos transportes: el cliente ya no necesita el resultado. La señal en el cable difiere porque stdio comparte un canal para todo, mientras que cada solicitud HTTP posee su propio flujo de respuesta o SSE.

### La cancelación es una carrera

Dos órdenes son ambos válidos. Si la cancelación llega primero, el servidor marca la solicitud cancelada y suprime la respuesta cuando el worker termina. Si el worker comete primero, el servidor envía la respuesta e ignora la notificación tardía, y el cliente ignora una respuesta tardía para una solicitud que abandonó. Ningún lado puede probar qué evento vio el otro primero. Las cancelaciones mal formadas, desconocidas y ya completadas se ignoran, porque convertir esas carreras en errores crearía más carreras.

### Qué puede enviar un servidor

Un servidor no usa `notifications/cancelled` para cancelar llamadas de cliente arbitrarias. En stdio, la cancelación enviada por el servidor está reservada para terminar una solicitud `subscriptions/listen`. Las notificaciones de progreso deben aumentar y parar tras la finalización o la cancelación.

### Por qué el task sobrevive a la conexión

La razón para crear un Task es que su ciclo de vida sobrevive a una solicitud y a una conexión. No borres el estado del task cuando la conexión HTTP se cierra, y no trates un resultado de `tasks/cancel` como prueba de que el worker paró. Consulta el Task hasta un estado terminal.

### Dos tiempos de espera, no uno

Una cancelación a menudo viene de un tiempo de espera. Usa un idle timeout que el progreso pueda restablecer y un timeout máximo desde el inicio de la solicitud que nada restablece. Un comentario de keepalive en el flujo no es progreso.

## Preguntas de seguimiento

- **Nivel 2:** El servidor recibe una cancelación para una solicitud que ya terminó. ¿Devuelve un error? Esperado: no, ignora la notificación; una notificación no recibe respuesta en ningún caso.
- **Nivel 3:** El worker comete una mutación justo antes de que la cancelación llegue al servidor. ¿Qué hace cada lado? Esperado: el servidor ya envió la respuesta e ignora la notificación tardía; el cliente ignora la respuesta tardía, y el contrato de idempotencia decide si un reintento es seguro.
- **Nivel 3:** ¿Cuándo puede un servidor mismo enviar `notifications/cancelled`? Esperado: solo en stdio, para terminar una solicitud `subscriptions/listen`; nunca para llamadas de cliente ordinarias.
- **Nivel 4:** Un flujo `subscriptions/listen` se cae a mitad del task. ¿Cambia el estado el Task detrás de él? Esperado: no; el cliente abre una nueva solicitud de listen con un id nuevo y vuelve a leer el Task, y el estado durable no es tocado por el flujo caído.

## Respuestas incorrectas

- "Envía `notifications/cancelled` por POST también sobre HTTP, por simetría." Cada solicitud HTTP posee su flujo de respuesta, y cerrarlo es la señal que marca el fin de la solicitud.
- "Un `tasks/cancel` exitoso significa que el worker paró." Acusa recibo de la solicitud. El task puede quedarse `working` hasta un checkpoint, y el trabajo puede terminar primero.
- "Devuelve un error por una cancelación de un id de solicitud desconocido." Las cancelaciones desconocidas, mal formadas y completadas se ignoran por diseño.

## Enseñado en

La [lección de reliability](../../../phases/13-tools-and-protocols/29-mcp-reliability-cancellation-and-flow-control/) da los tres mecanismos y ambos órdenes de la carrera.