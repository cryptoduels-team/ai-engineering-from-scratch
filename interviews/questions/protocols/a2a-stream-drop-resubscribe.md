---
id: a2a-stream-drop-resubscribe
title: Recover a dropped A2A stream without replay
card: protocols
kind: design
level: 3
roles: [agentic-ai-engineer, forward-deployed-ai-engineer]
rounds: [system-design, debugging]
tags: [a2a, streaming, subscribe, artifacts, reconnect]
minutes: 10
lessons: []
manuals: [a2a-101#s-streaming-and-subscribe-to-task, a2a-101#s-artifact-and-chunks]
practice: []
cheatsheet: [a2a, a2a-and-agent-messaging]
related: [protocols/a2a-rejected-task-loop, protocols/a2a-webhook-at-least-once]
updated: 2026-11-03
---

Tu cliente vigila un test run largo por `SendStreamingMessage`. Después de cuatro frames la conexión se cae, mientras el agente sigue trabajando y añade más líneas al artifact de log. Diseña la recuperación: cómo el cliente aprende lo que se perdió, cómo reconstruye el log, y cómo sabe cuándo dejar de reconectar.

## Respuesta corta

Nada se replaya, porque un stream es una vista en vivo y la especificación define ningún cursor. El cliente llama `SubscribeToTask` con el task id, y el primer frame debe ser un snapshot de `Task` que ya sostiene cada chunk escrito mientras el cliente estuvo fuera. El cliente reemplaza su artifact parcial con la copia del snapshot y añade los frames que siguen. Cuando un subscribe posterior responde `UnsupportedOperationError`, el task es terminal, así que el cliente deja de reconectar y lee el task final con `GetTask`.

## Respuesta completa

### Qué es un stream

Cada evento lleva un `StreamResponse` con exactamente uno de `task`, `message`, `statusUpdate` o `artifactUpdate`. Cada implementación debe entregar los eventos en el orden en que los creó y a cada stream abierto del task. El lifecycle de un task no depende del lifecycle de ningún stream individual.

En el run grabado el cliente cerró después de cuatro frames. El agente luego añadió dos chunks que ninguna conexión llevó. Esos eventos se fueron, y el task almacenado sostiene ambos chunks.

### El snapshot es la fuente de verdad

```text
SubscribeToTask {id}
  frame 1: task snapshot, state WORKING, artifact test-log with parts 01 to 04
  frames 2 to 5: artifactUpdate, chunks 05 to 08, append true
  frame 6: statusUpdate, TASK_STATE_COMPLETED, "96 passed"
```

Reconstruye por `artifactId`. Un chunk sin `append` reemplaza el artifact o lo crea, y un chunk con `append: true` añade sus partes al artifact almacenado con ese id. El snapshot sostiene solo el `status` actual, así que un cliente que reconecta puede perderse status updates. Los resultados pertenecen en artifacts por esa razón.

### Cuándo termina el stream

La versión 1.0 removió el flag `final`, así que ningún frame anuncia el final. Un stream debe cerrarse cuando el task alcanza un terminal state. En un estado interrumpido las fuentes discrepan: el kit grabado cierra en `TASK_STATE_INPUT_REQUIRED` y se queda abierto a través de `TASK_STATE_AUTH_REQUIRED`, y los seis SDKs se parten igual. Así que un close por sí mismo significa que esa lectura terminó. Llama `GetTask`, y si el task no es terminal, actúa sobre su estado y subscribe de nuevo.

### Cuándo parar

Un `SubscribeToTask` sobre un task completed falla con `UnsupportedOperationError`, `-32004`, como JSON simple sin stream. Esa es la señal de parada. Lee el task final con `GetTask` y trata los artifacts allí como el resultado.

### Dos reglas más de las capturas

- Envía el primer chunk de cada artifact sin `append`, porque los servidores discrepan sobre `append: true` en un id desconocido: uno falla el task, uno suelta el chunk, dos arrancan un artifact nuevo.
- Sobre HTTP+JSON, envía `POST` a `/tasks/{id}:subscribe`, porque dos SDK servers no rutean ningún `GET`; un servidor debería aceptar ambos.

## Preguntas de seguimiento

- **Nivel 3:** ¿Por qué reemplazar el artifact desde el snapshot en vez de hacer merge? Esperado: los chunks perdidos nunca se replayan y el snapshot es la copia almacenada, así que un merge duplicaría partes.
- **Nivel 3:** El stream se cierra justo después de un frame de status en `TASK_STATE_INPUT_REQUIRED`. ¿Terminó el task? Esperado: no; el close terminó la lectura, así que llama `GetTask` y responde la pregunta sobre el mismo task.
- **Nivel 4:** El último status message decía "done" pero no llegó un terminal state antes del close. ¿En qué confías? Esperado: en el state de `GetTask`; un task está terminado solo cuando un terminal state está registrado, nunca en el close ni en prosa.
- **Nivel 4:** ¿Cómo se relaciona `lastChunk` con el final del task? Esperado: cierra solo un artifact; el stream grabado llevó dos frames más después de un `lastChunk`, y un task canceled puede almacenar un artifact que nunca recibió uno.

## Respuestas incorrectas

- "Reconecta con un último event id para que el servidor replaye." La especificación define ningún cursor ni replay. `SubscribeToTask` empieza con un snapshot en su lugar.
- "El close significa que el task terminó." Los servidores cierran en estados distintos. Confirma el state con `GetTask` antes de parar.
- "Conserva los chunks que tenías y añade los del snapshot." Eso duplica partes. El snapshot reemplaza tu copia, y los frames siguientes añaden.

## Enseñado en

La [sección de streaming](../../../manuals/a2a-101/sections/4-5-streaming-and-subscribe-to-task.md) registra el stream caído y el snapshot, y la [sección de artifact](../../../manuals/a2a-101/sections/3-3-artifact-and-chunks.md) da las reglas de reconstrucción.