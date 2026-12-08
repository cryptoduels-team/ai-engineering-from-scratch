---
id: a2a
title: A2A Protocol
code: AP
subtitle: Cards, messages, tasks, states, the three bindings, errors and the 0.3 layer of A2A 1.0.1. Facts from the manual.
hue: 200
sources: manuals/a2a-101
source_hash: ad21d385000c4e28
---

## Arquitectura del protocolo
type: architecture
from: manuals/a2a-101/sections/1-1-what-a2a-standardizes.md, manuals/a2a-101/sections/2-1-agentcard-fields.md, manuals/a2a-101/sections/2-2-discovery-and-supported-interfaces.md, manuals/a2a-101/sections/5-1-json-rpc.md, manuals/a2a-101/sections/5-2-http-json.md, manuals/a2a-101/sections/7-2-a-server.md

```arch
node | planner | 1,1 | Planner | client, reads cards | client
node | card | 1,2 | AgentCard | /.well-known/agent-card.json | client
node | jsonrpc | 2,1 | JSON-RPC | /a2a/jsonrpc | process
node | handler | 3,1 | Handler | checks, then executor | process
node | rest | 3,2 | HTTP+JSON | /a2a/rest | process
node | store | 4,1 | Task store | record of each task | store
edge | planner | card | GET
edge | planner | jsonrpc | POST
edge | jsonrpc | handler | method
edge | rest | handler | route
edge | handler | store | task
```

## Enviar y leer una tarea
type: task-table
from: manuals/a2a-101/sections/2-2-discovery-and-supported-interfaces.md, manuals/a2a-101/sections/4-1-send-message.md, manuals/a2a-101/sections/5-1-json-rpc.md, manuals/a2a-101/sections/5-4-version-and-extension-headers.md, manuals/a2a-101/capture/out/01-agent-cards.http

| Tarea | Código |
|---|---|
| Leer la agent card | `GET /.well-known/agent-card.json HTTP/1.1` |
| Enviar un mensaje | `"method": "SendMessage"` publicado en `/a2a/jsonrpc` |
| Enviar la versión | `A2A-Version: 1.0` |
| Enviar y volver de inmediato | `"returnImmediately": true` en `configuration` |
| Abrir un stream | `"method": "SendStreamingMessage"` |

## Comandos sobre HTTP+JSON
type: command-table
from: manuals/a2a-101/sections/5-2-http-json.md, manuals/a2a-101/sections/4-4-cancel-task-and-terminal-states.md, manuals/a2a-101/capture/out/16-rest-binding.http

| Comando | Qué hace |
|---|---|
| `POST /a2a/rest/message:send` | Envía un mensaje. La respuesta es una tarea o un mensaje. |
| `POST /a2a/rest/tasks/<task id>:cancel` | Pide al servidor detener una tarea que no es terminal. |
| `GET /.well-known/agent-card.json` | Lee la agent card desde la ruta well-known. |
| `POST /a2a/rest/tasks/<task id>:cancel` | Devuelve un error de tarea cuando la tarea ya es terminal. |

## Ajustes y valores por defecto
type: defaults
from: manuals/a2a-101/sections/4-1-send-message.md, manuals/a2a-101/sections/4-3-get-task-and-list-tasks.md, manuals/a2a-101/sections/2-1-agentcard-fields.md, manuals/a2a-101/sections/5-4-version-and-extension-headers.md

| Ajuste | Valor por defecto | Nota |
|---|---|---|
| `returnImmediately` | false | Un envío espera un estado terminal o interrumpido |
| `historyLength` | sin definir | El servidor decide cuánto historial devolver. `0` no devuelve historial. |
| `pageSize` | 50 | El máximo en `ListTasks` es 100 |
| `includeArtifacts` | false | Los artifacts quedan fuera de los resultados de lista |
| `A2A-Version` | 1.0 | Requerida en cada request, sin número de patch |

## Comparar los bindings
type: comparison
from: manuals/a2a-101/sections/5-1-json-rpc.md, manuals/a2a-101/sections/5-2-http-json.md, manuals/a2a-101/sections/5-3-grpc.md, manuals/a2a-101/sections/5-5-errors.md, manuals/a2a-101/sections/5-4-version-and-extension-headers.md

| Factor | JSON-RPC | HTTP+JSON | gRPC |
|---|---|---|---|
| Operación nombrada por | `method`, como `SendMessage` | ruta, como `POST /message:send` | rpc `SendMessage` en `A2AService` |
| A dónde se envía | una URL, `/a2a/jsonrpc` en el kit | una ruta por operación | `lf.a2a.v1.A2AService` sobre HTTP/2 con TLS |
| Frame de stream | una línea `data:` con una respuesta JSON-RPC completa | una línea `data:` con el `StreamResponse` solo | un rpc de server-streaming de `StreamResponse` |
| `TaskNotFoundError` | `-32001` con HTTP 200 | HTTP 404 | `NOT_FOUND` |
| Header de versión | header `A2A-Version` | header `A2A-Version` | clave de metadata `a2a-version` |

## Estados de la tarea
type: concepts
from: manuals/a2a-101/sections/3-4-task-and-task-state.md, manuals/a2a-101/sections/4-2-input-required-and-auth-required.md, manuals/a2a-101/sections/4-4-cancel-task-and-terminal-states.md

- **Activa**: `TASK_STATE_SUBMITTED` y `TASK_STATE_WORKING`. El agente sigue trabajando.
- **Interrumpida**: `TASK_STATE_INPUT_REQUIRED` y `TASK_STATE_AUTH_REQUIRED`. La tarea te espera.
- **Terminal**: `TASK_STATE_COMPLETED`, `TASK_STATE_FAILED`, `TASK_STATE_CANCELED`, `TASK_STATE_REJECTED`. La tarea no cambia nunca más.
- **TASK_STATE_UNSPECIFIED**: nunca lo envía el kit. Trátalo como un error.

## Una tarea, paso a paso
type: flow
from: manuals/a2a-101/sections/1-1-what-a2a-standardizes.md, manuals/a2a-101/sections/3-1-message.md, manuals/a2a-101/sections/4-1-send-message.md, manuals/a2a-101/sections/4-2-input-required-and-auth-required.md, manuals/a2a-101/sections/4-3-get-task-and-list-tasks.md

1. **Client**: envía un `SendMessage` bloqueante con un `messageId` nuevo y sin `taskId`.
2. **Server**: crea la tarea y acuña su `taskId` y `contextId`.
3. **Agent**: se detiene en `TASK_STATE_INPUT_REQUIRED`, y la llamada devuelve la tarea con su pregunta.
4. **Client**: responde con un segundo `SendMessage` con el mismo `taskId` y `contextId`.
5. **Server**: devuelve la misma tarea en `TASK_STATE_COMPLETED`, con su artifact.
6. **Client**: llama `GetTask` con el `taskId` para volver a leer la tarea almacenada.

## Request JSON-RPC
type: annotated-code
lang: bash
from: manuals/a2a-101/sections/5-1-json-rpc.md, manuals/a2a-101/sections/3-1-message.md, manuals/a2a-101/sections/5-4-version-and-extension-headers.md, manuals/a2a-101/capture/out/02-message-reply.http

```bash
curl -s http://localhost:41242/a2a/jsonrpc \  # one URL for every operation
  -H 'Content-Type: application/json' \  # JSON body
  -H 'A2A-Version: 1.0' \  # required on every request
  -d '{
    "jsonrpc": "2.0",  # envelope version, always 2.0
    "id": 1,  # the reply repeats this id
    "method": "SendMessage",  # PascalCase operation name
    "params": {"message": {
      "messageId": "d95bafc8-f2a4-427b-9cf4-bb99f4bea973",  # minted by the client
      "role": "ROLE_USER",  # the client always sends ROLE_USER
      "parts": [{"text": "What languages can you review?"}]  # at least one part
    }}
  }'
```

## Solución de problemas
type: troubleshooting
from: manuals/a2a-101/sections/5-4-version-and-extension-headers.md, manuals/a2a-101/sections/5-5-errors.md, manuals/a2a-101/sections/4-4-cancel-task-and-terminal-states.md, manuals/a2a-101/sections/7-4-from-0-3-to-1-0.md, manuals/a2a-101/sections/3-5-context-id.md

| Síntoma | Causa | Arreglo |
|---|---|---|
| `-32009` en cada llamada | Falta el header `A2A-Version` | Envía `A2A-Version: 1.0` |
| `-32601` con `message/send` | Un nombre de método de 0.3 | Envía `SendMessage` |
| `-32004` en una tarea terminada | La tarea es terminal | Inicia una tarea con `referenceTaskIds` en el mismo contexto |
| `-32003` en una llamada de push config | La card no tiene el flag `pushNotifications` | Lee la card antes de la llamada |
| `-32602` con un detalle `BadRequest` | Falta `message.messageId` | Acuña un `messageId` para cada mensaje |
| `-32001` o HTTP 404 | El id es desconocido, purgado u oculto | Verifica el id, y luego para |

## Preguntas y respuestas
type: qa
from: manuals/a2a-101/sections/4-1-send-message.md, manuals/a2a-101/sections/3-1-message.md, manuals/a2a-101/sections/3-3-artifact-and-chunks.md, manuals/a2a-101/sections/6-1-security-schemes-and-in-task-authorization.md

- **¿Por qué espera un envío?** El `returnImmediately` por defecto es false. La llamada se retiene hasta un estado terminal o interrumpido.
- **¿Dónde está el resultado?** En `artifacts`. Un mensaje no debería llevar el output de una tarea.
- **¿Por qué responder `TaskNotFoundError` por la tarea de otro llamador?** La spec prohíbe revelar que un recurso existe.

## Consejos
type: tips
from: manuals/a2a-101/sections/3-1-message.md, manuals/a2a-101/sections/3-2-part.md, manuals/a2a-101/sections/4-3-get-task-and-list-tasks.md, manuals/a2a-101/sections/2-2-discovery-and-supported-interfaces.md

- Acuña un `messageId` nuevo para cada mensaje nuevo. Reúsalo solo para reintentar.
- Envía `ROLE_USER` desde el client y `ROLE_AGENT` desde el server.
- Envía `historyLength` 0 para una consulta de estado.
- Lee la card y verifica sus capability flags antes de una llamada opcional.