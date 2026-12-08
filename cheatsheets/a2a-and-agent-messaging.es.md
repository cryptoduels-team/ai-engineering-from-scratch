---
id: a2a-and-agent-messaging
title: A2A and Agent Communication Protocols
code: A2
subtitle: MCP, A2A, ACP, ANP and FIPA-ACL side by side. Agent Cards, tasks, wire names and failures. A2A 1.0.1.
hue: 165
sources: phases/13-tools-and-protocols/19-a2a-protocol, phases/16-multi-agent-and-swarms/02-fipa-acl-heritage, phases/16-multi-agent-and-swarms/03-communication-protocols, phases/16-multi-agent-and-swarms/12-a2a-protocol
source_hash: 67d717f0e4fbfde7
---

## Cuatro protocolos lado a lado
type: comparison
span: 2
from: phases/16-multi-agent-and-swarms/03-communication-protocols/docs/en.md

| Factor | MCP | A2A | ACP | ANP |
|---|---|---|---|---|
| Uso primario | Agente a herramienta | Agente a agente | Agente a agente | Agente a agente |
| Formato de la spec | JSON-RPC | JSON-RPC / REST / gRPC | OpenAPI 3.1 (REST) | JSON-RPC |
| Descubrimiento | Listado de herramientas | `/.well-known/agent-card.json` | `GET /agents`, `/.well-known/agent.yml` | `/.well-known/agent-descriptions` |
| Identidad | Implícita (local) | Security schemes (OAuth, mTLS) | A nivel de servidor | W3C DID (`did:wba`) con E2EE |
| Pista de auditoría | N/A | Básica (historial de tareas) | TrajectoryMetadata | No especificada formalmente |
| Streaming | N/A | SSE | SSE | Agnóstico del transporte |
| Función única | Schemas de herramientas | Agent Cards + Skills | Pista de auditoría de trayectoria | Negociación de meta-protocolo |
| Estado | Estable | Estable (v1.0) | Fusionándose en A2A | Desarrollo activo |

## Cuándo usar X
type: concepts
from: phases/16-multi-agent-and-swarms/03-communication-protocols/docs/en.md, phases/13-tools-and-protocols/19-a2a-protocol/docs/en.md, phases/16-multi-agent-and-swarms/12-a2a-protocol/docs/en.md

- **MCP**: quieres invocar una herramienta específica. Agente a herramienta.
- **A2A**: quieres delegar una tarea completa a otro agente.
- **Patrones A2A + ACP**: necesitas pistas de auditoría para compliance.
- **ANP + A2A**: los agentes están fuera de tu organización y no comparten infraestructura.
- **A2A + message broker**: agentes externos sobre infraestructura compartida.
- **RPC directo**: micro-llamadas sensibles a la latencia. El ciclo de vida de A2A es async.
- **Sin protocolo**: los agentes no necesitan hablar entre sí.

## Llamada A2A sobre HTTP+JSON
type: architecture
from: phases/16-multi-agent-and-swarms/12-a2a-protocol/docs/en.md, phases/16-multi-agent-and-swarms/12-a2a-protocol/code/main.py

```arch
node | client | 1,1 | Client agent | sends A2A-Version: 1.0 | client
node | card | 2,1 | Agent Card | /.well-known/agent-card.json | store
node | send | 1,2 | POST /message:send | returnImmediately | process
node | store | 2,2 | TaskStore | state + artifacts | store
node | poll | 3,2 | GET /tasks/{id} | until a terminal state | process
edge | client | card | discover
edge | client | send | message
edge | send | store | create task
edge | store | poll | task
```

## Ciclo de vida de una tarea con pausa
type: flow
from: phases/13-tools-and-protocols/19-a2a-protocol/docs/en.md, phases/13-tools-and-protocols/19-a2a-protocol/code/main.py, phases/16-multi-agent-and-swarms/03-communication-protocols/docs/en.md

1. **Client**: envía `SendMessage` sin `taskId`. El servidor crea la Task.
2. **Server**: pone `TASK_STATE_SUBMITTED`, luego `TASK_STATE_WORKING`.
3. **Server**: faltan datos. Pone `TASK_STATE_INPUT_REQUIRED` con un mensaje `ROLE_AGENT`.
4. **Client**: envía un nuevo mensaje con el mismo `taskId` y una parte `data`.
5. **Server**: vuelve a `TASK_STATE_WORKING` y agrega un Artifact.
6. **Server**: pone `TASK_STATE_COMPLETED`. Los estados terminales son inmutables.
7. **Client**: un seguimiento crea una nueva tarea dentro del mismo `contextId`.

## Tareas A2A en el cable
type: task-table
span: 2
from: phases/13-tools-and-protocols/19-a2a-protocol/docs/en.md, phases/16-multi-agent-and-swarms/12-a2a-protocol/docs/en.md, phases/16-multi-agent-and-swarms/12-a2a-protocol/code/main.py

| Tarea | Código |
|---|---|
| Descubrir un agente | `GET /.well-known/agent-card.json` |
| Enviar y esperar (JSON-RPC) | `"method": "SendMessage"` |
| Enviar, volver de inmediato (HTTP+JSON) | `POST /message:send` con `configuration.returnImmediately` |
| Consultar una tarea | `GetTask` o `GET /tasks/{id}` |
| Transmitir una tarea por SSE | `SendStreamingMessage` o `POST /message:stream` |
| Reconectarse a una tarea en curso | `SubscribeToTask` o `/tasks/{id}:subscribe` |
| Cancelar o listar tareas | `CancelTask`, `ListTasks` |
| Correr el server y el client de demo | `python3 code/main.py` |

## Forma de la Agent Card y del Message
type: annotated-code
lang: json
from: phases/13-tools-and-protocols/19-a2a-protocol/docs/en.md

```json
{"name": "research-agent", "version": "1.2.0",
 "supportedInterfaces": [{"url": "<url>",           // pick the first binding you speak
   "protocolBinding": "JSONRPC", "protocolVersion": "1.0"}],
 "capabilities": {"streaming": true, "pushNotifications": true},
 "securitySchemes": {"bearer": {"httpAuthSecurityScheme": {"scheme": "Bearer"}}},
 "securityRequirements": [{"schemes": {"bearer": {"list": []}}}],
 "defaultInputModes": ["text/plain"],               // media types
 "skills": [{"id": "summarize_paper", "tags": ["research"]}]}
{"messageId": "msg-001", "role": "ROLE_USER",       // or ROLE_AGENT
 "parts": [{"text": "Summarize this paper."},       // one content field per Part
   {"raw": "...", "filename": "paper.pdf", "mediaType": "application/pdf"},
   {"data": {"targetLength": "3 paragraphs"}}]}     // no kind field
```

## Valores por defecto y números
type: defaults
from: phases/13-tools-and-protocols/19-a2a-protocol/docs/en.md, phases/16-multi-agent-and-swarms/12-a2a-protocol/docs/en.md, phases/16-multi-agent-and-swarms/12-a2a-protocol/code/main.py, phases/16-multi-agent-and-swarms/03-communication-protocols/docs/en.md

| Ajuste | Valor por defecto | Nota |
|---|---|---|
| `A2A_VERSION` | "1.0" | Envía `A2A-Version: 1.0` en cada request |
| Sin header `A2A-Version` | 0.3 | El servidor lee el request como versión 0.3 |
| `returnImmediately` | False | `SendMessage` bloquea hasta terminal o interrumpido |
| `A2A_MEDIA_TYPE` | "application/a2a+json" | Content type del binding HTTP+JSON |
| `PORT` | 8765 | Server de demo de la lección 16.12 |
| Negociación ANP | máx 10 rondas | Luego timeout |

## Herencia FIPA-ACL
type: comparison
from: phases/16-multi-agent-and-swarms/02-fipa-acl-heritage/docs/en.md

| Spec moderna | Análogo FIPA | Conserva | Descarta |
|---|---|---|---|
| MCP `tools/call` | `request` | intención, correlation id | semántica, ontología |
| MCP `resources/read` | `query-ref` | intención, correlation id | semántica formal |
| Ciclo de vida de Task A2A | contract-net + request-when | ciclo de vida async | garantías de completitud |
| Eventos de streaming A2A | subscribe/notify | push async | suscripción de predicado tipado |
| NLIP | contenido en lenguaje natural | nativo de LLM | schema |

## Solución de problemas
type: troubleshooting
from: phases/13-tools-and-protocols/19-a2a-protocol/code/main.py, phases/16-multi-agent-and-swarms/12-a2a-protocol/code/main.py, phases/16-multi-agent-and-swarms/03-communication-protocols/docs/en.md, phases/16-multi-agent-and-swarms/02-fipa-acl-heritage/docs/en.md, phases/16-multi-agent-and-swarms/12-a2a-protocol/docs/en.md

| Síntoma | Causa | Arreglo |
|---|---|---|
| Error JSON-RPC `-32009` | `A2A-Version` faltante o incorrecto | Envía `A2A-Version: 1.0` |
| Error JSON-RPC `-32601` | Nombre de método desconocido | Usa nombres PascalCase como `SendMessage` |
| HTTP 400 `VERSION_NOT_SUPPORTED` | Llamada HTTP+JSON sin el header | Agrega el header a cada request |
| HTTP 404 `TASK_NOT_FOUND` | Id de tarea desconocido en `GET /tasks/{id}` | Usa el id de la respuesta `task` |
| Se pierden actualizaciones tras completar | La tarea es inmutable una vez terminal | Verifica el estado terminal antes de ceder |
| Basura tras un update de la card | Drift de schema entre versiones | Versiona skills y schemas de output |
| Misma palabra, acción equivocada | Drift semántico sin ontología | JSON Schema en `content`, artifacts tipados |
| 50 agentes golpean `GET /agents` | Thundering herd de descubrimiento | Pon las Agent Cards en cache con TTL |

## Abreviaciones
type: glossary
from: phases/16-multi-agent-and-swarms/03-communication-protocols/docs/en.md, phases/16-multi-agent-and-swarms/02-fipa-acl-heritage/docs/en.md, phases/16-multi-agent-and-swarms/12-a2a-protocol/docs/en.md

- **A2A**: Agent2Agent. Protocolo entre pares con Agent Cards y tareas.
- **ACP**: Agent Communication Protocol. REST con TrajectoryMetadata.
- **ANP**: Agent Network Protocol. Identidad `did:wba` y E2EE con HPKE.
- **DID**: Decentralized Identifier. Identidad W3C en el dominio propio del agente.
- **NLIP**: Ecma Natural Language Interaction Protocol. Tipo de contenido en lenguaje natural.
- **FIPA**: Foundation for Intelligent Physical Agents. ACL estandarizada en 2000.
- **ACL**: Agent Communication Language. Performative más contenido más metadata.
- **KQML**: Knowledge Query and Manipulation Language (1993). Predecesor de FIPA.

## Preguntas
type: qa
from: phases/13-tools-and-protocols/19-a2a-protocol/docs/en.md, phases/16-multi-agent-and-swarms/12-a2a-protocol/docs/en.md, phases/16-multi-agent-and-swarms/03-communication-protocols/docs/en.md, phases/16-multi-agent-and-swarms/02-fipa-acl-heritage/docs/en.md

- **¿Qué ve el llamador en A2A?** Estado de la tarea y artifacts. Los internals del agente llamado siguen opacos.
- **¿Cómo detengo tareas duplicadas al reintentar?** Deduplica por el `messageId` del client.
- **¿Cómo se firma una Agent Card?** Un JWS en `signatures` sobre el JSON canónico RFC 8785, sin `signatures`.
- **¿Qué agrega ACP?** Cada parte puede llevar metadata `tool_name`, `tool_input` y `tool_output`.
- **Falló el fetch del DID. ¿Abierto o cerrado?** Falla cerrado con el principio de mínima confianza.
- **¿Qué protocolos de FIPA vale la pena portar?** Contract Net, Subscribe/Notify y Request-When.