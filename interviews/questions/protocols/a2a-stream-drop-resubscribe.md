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

Tu cliente vigila una ejecución de pruebas larga por `SendStreamingMessage`. Después de cuatro frames la conexión se cae, mientras el agente sigue trabajando y añade más líneas al artefacto de log. Diseña la recuperación: cómo el cliente aprende lo que se perdió, cómo reconstruye el log, y cómo sabe cuándo dejar de reconectar.

## Respuesta corta

Nada se reproduce, porque un flujo es una vista en vivo y la especificación no define ningún cursor. El cliente llama `SubscribeToTask` con el id del task, y el primer frame debe ser una instantánea de `Task` que ya contiene cada fragmento escrito mientras el cliente estuvo fuera. El cliente reemplaza su artefacto parcial con la copia de la instantánea y añade los frames que siguen. Cuando una suscripción posterior responde `UnsupportedOperationError`, el task es terminal, así que el cliente deja de reconectar y lee el task final con `GetTask`.

## Respuesta completa

### Qué es un flujo

Cada evento lleva un `StreamResponse` con exactamente uno de `task`, `message`, `statusUpdate` o `artifactUpdate`. Cada implementación debe entregar los eventos en el orden en que los creó y a cada stream abierto del task. El ciclo de vida de un task no depende del ciclo de vida de ningún stream individual.

En la ejecución grabada el cliente cerró después de cuatro frames. El agente luego añadió dos fragmentos que ninguna conexión llevó. Esos eventos se perdieron, y el task almacenado contiene ambos fragmentos.

### La instantánea es la fuente de verdad

```text
SubscribeToTask {id}
  frame 1: task snapshot, state WORKING, artifact test-log with parts 01 to 04
  frames 2 to 5: artifactUpdate, chunks 05 to 08, append true
  frame 6: statusUpdate, TASK_STATE_COMPLETED, "96 passed"
```

Reconstruye por `artifactId`. Un fragmento sin `append` reemplaza el artifact o lo crea, y un fragmento con `append: true` añade sus partes al artifact almacenado con ese id. La instantánea contiene solo el `status` actual, así que un cliente que reconecta puede perderse actualizaciones de estado. Los resultados pertenecen a los artefactos por esa razón.

### Cuándo termina el flujo

La versión 1.0 eliminó el flag `final`, así que ningún frame anuncia el final. Un flujo debe cerrarse cuando el task alcanza un estado terminal. En un estado interrumpido las fuentes discrepan: el kit grabado cierra en `TASK_STATE_INPUT_REQUIRED` y se queda abierto a través de `TASK_STATE_AUTH_REQUIRED`, y los seis SDK se dividen igual. Así que un cierre por sí mismo solo significa que esa lectura terminó. Llama `GetTask`, y si el task no es terminal, actúa sobre su estado y vuelve a suscribirte.

### Cuándo parar

Un `SubscribeToTask` sobre un task completado falla con `UnsupportedOperationError`, `-32004`, como JSON simple sin stream. Esa es la señal de parada. Lee el task final con `GetTask` y trata los artefactos de ahí como el resultado.

### Dos reglas más de las capturas

- Envía el primer fragmento de cada artifact sin `append`, porque los servidores discrepan sobre `append: true` en un id desconocido: uno falla el task, uno descarta el fragmento, dos inician un artifact nuevo.
- Sobre HTTP+JSON, envía `POST` a `/tasks/{id}:subscribe`, porque dos servidores SDK no enrutan ningún `GET`; un servidor debería aceptar ambos.

## Preguntas de seguimiento

- **Nivel 3:** ¿Por qué reemplazar el artifact desde el snapshot en vez de hacer merge? Esperado: los fragmentos perdidos nunca se reproducen y la instantánea es la copia almacenada, así que una fusión duplicaría partes.
- **Nivel 3:** El flujo se cierra justo después de un frame de estado en `TASK_STATE_INPUT_REQUIRED`. ¿Terminó el task? Esperado: no; el cierre terminó la lectura, así que llama `GetTask` y responde la pregunta sobre el mismo task.
- **Nivel 4:** El último mensaje de estado decía "done" pero no llegó un estado terminal antes del cierre. ¿En qué confías? Esperado: en el estado de `GetTask`; un task está terminado solo cuando un estado terminal está registrado, nunca en el cierre ni en la prosa.
- **Nivel 4:** ¿Cómo se relaciona `lastChunk` con el final del task? Esperado: cierra solo un artifact; el flujo grabado llevó dos frames más después de un `lastChunk`, y un task cancelado puede almacenar un artifact que nunca recibió uno.

## Respuestas incorrectas

- "Reconecta con un último event id para que el servidor reproduzca los eventos." La especificación no define ningún cursor ni reproducción. `SubscribeToTask` empieza con una instantánea en su lugar.
- "El cierre significa que el task terminó." Los servidores cierran en estados distintos. Confirma el estado con `GetTask` antes de parar.
- "Conserva los fragmentos que tenías y añade los del snapshot." Eso duplica partes. La instantánea reemplaza tu copia, y los frames siguientes añaden.

## Enseñado en

La [sección de streaming](../../../manuals/a2a-101/sections/4-5-streaming-and-subscribe-to-task.md) registra el stream caído y la instantánea, y la [sección de artifact](../../../manuals/a2a-101/sections/3-3-artifact-and-chunks.md) da las reglas de reconstrucción.