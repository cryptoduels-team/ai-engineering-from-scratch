---
id: a2a-and-agent-messaging
title: A2A and Agent Communication Protocols
code: A2
subtitle: Compara MCP, A2A, ACP, ANP y FIPA-ACL. Agent Cards, tareas, nombres de campos y fallos en A2A 1.0.1.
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
| Uso principal | Agente a herramienta | Agente a agente | Agente a agente | Agente a agente |
| Formato de la especificación | JSON-RPC | JSON-RPC / REST / gRPC | OpenAPI 3.1 (REST) | JSON-RPC |
| Descubrimiento | Listado de herramientas | `/.well-known/agent-card.json` | `GET /agents`, `/.well-known/agent.yml` | `/.well-known/agent-descriptions` |
| Identidad | Implícita (local) | Esquemas de seguridad (OAuth, mTLS) | A nivel de servidor | W3C DID (`did:wba`) con E2EE |
| Registro de auditoría | N/A | Básica (historial de tareas) | TrajectoryMetadata | No especificada formalmente |
| Streaming | N/A | SSE | SSE | Independiente del transporte |
| Rasgo distintivo | Esquemas de herramientas | Tarjetas y habilidades de agentes | Auditoría de trayectorias | Negociación del metaprotocolo |
| Estado | Estable | Estable (v1.0) | En proceso de integración con A2A | Desarrollo activo |

## Qué protocolo elegir
type: concepts
from: phases/16-multi-agent-and-swarms/03-communication-protocols/docs/en.md, phases/13-tools-and-protocols/19-a2a-protocol/docs/en.md, phases/16-multi-agent-and-swarms/12-a2a-protocol/docs/en.md

- **MCP**: quieres invocar una herramienta específica. Agente a herramienta.
- **A2A**: quieres delegar una tarea completa a otro agente.
- **A2A + ACP**: necesitas registros de auditoría por motivos normativos.
- **ANP + A2A**: los agentes están fuera de tu organización y no comparten infraestructura.
- **A2A + intermediario de mensajes**: agentes externos que comparten infraestructura.
- **RPC directo**: llamadas breves sensibles a la latencia. El ciclo de A2A es asíncrono.
- **Sin protocolo**: los agentes no necesitan hablar entre sí.

## Llamada A2A sobre HTTP+JSON
type: architecture
from: phases/16-multi-agent-and-swarms/12-a2a-protocol/docs/en.md, phases/16-multi-agent-and-swarms/12-a2a-protocol/code/main.py

```arch
node | client | 1,1 | Agente cliente | envía A2A-Version: 1.0 | client
node | card | 2,1 | Agent Card | /.well-known/agent-card.json | store
node | send | 1,2 | POST /message:send | returnImmediately | process
node | store | 2,2 | TaskStore | estado + artefactos | store
node | poll | 3,2 | GET /tasks/{id} | hasta un estado terminal | process
edge | client | card | descubrir
edge | client | send | mensaje
edge | send | store | crear tarea
edge | store | poll | tarea
```

## Ciclo de vida de una tarea con pausa
type: flow
from: phases/13-tools-and-protocols/19-a2a-protocol/docs/en.md, phases/13-tools-and-protocols/19-a2a-protocol/code/main.py, phases/16-multi-agent-and-swarms/03-communication-protocols/docs/en.md

1. **Cliente**: envía `SendMessage` sin `taskId`. El servidor crea la tarea.
2. **Servidor**: pasa de `TASK_STATE_SUBMITTED` a `TASK_STATE_WORKING`.
3. **Servidor**: si faltan datos, pasa a `TASK_STATE_INPUT_REQUIRED` con un mensaje `ROLE_AGENT`.
4. **Cliente**: envía otro mensaje con el mismo `taskId` y una parte `data`.
5. **Servidor**: vuelve a `TASK_STATE_WORKING` y añade un artefacto.
6. **Servidor**: establece `TASK_STATE_COMPLETED`. Los estados finales son inmutables.
7. **Cliente**: para continuar, crea otra tarea con el mismo `contextId`.

## Operaciones del protocolo A2A
type: task-table
span: 2
from: phases/13-tools-and-protocols/19-a2a-protocol/docs/en.md, phases/16-multi-agent-and-swarms/12-a2a-protocol/docs/en.md, phases/16-multi-agent-and-swarms/12-a2a-protocol/code/main.py

| Tarea | Código |
|---|---|
| Descubrir un agente | `GET /.well-known/agent-card.json` |
| Enviar y esperar (JSON-RPC) | `"method": "SendMessage"` |
| Enviar sin esperar (HTTP+JSON) | `POST /message:send` con `configuration.returnImmediately` |
| Consultar una tarea | `GetTask` o `GET /tasks/{id}` |
| Transmitir una tarea por SSE | `SendStreamingMessage` o `POST /message:stream` |
| Reconectarse a una tarea en curso | `SubscribeToTask` o `/tasks/{id}:subscribe` |
| Cancelar o listar tareas | `CancelTask`, `ListTasks` |
| Ejecutar el servidor y el cliente de ejemplo | `python3 code/main.py` |

## Estructura de Agent Card y Message
type: annotated-code
lang: json
from: phases/13-tools-and-protocols/19-a2a-protocol/docs/en.md

```json
{"name": "research-agent", "version": "1.2.0",
 "supportedInterfaces": [{"url": "<url>",           // elige el primer protocolo compatible
   "protocolBinding": "JSONRPC", "protocolVersion": "1.0"}],
 "capabilities": {"streaming": true, "pushNotifications": true},
 "securitySchemes": {"bearer": {"httpAuthSecurityScheme": {"scheme": "Bearer"}}},
 "securityRequirements": [{"schemes": {"bearer": {"list": []}}}],
 "defaultInputModes": ["text/plain"],               // tipos de contenido
 "skills": [{"id": "summarize_paper", "tags": ["research"]}]}
{"messageId": "msg-001", "role": "ROLE_USER",       // o ROLE_AGENT
 "parts": [{"text": "Summarize this paper."},       // un campo de contenido por Part
   {"raw": "...", "filename": "paper.pdf", "mediaType": "application/pdf"},
   {"data": {"targetLength": "3 paragraphs"}}]}     // sin campo kind
```

## Valores por defecto y números
type: defaults
from: phases/13-tools-and-protocols/19-a2a-protocol/docs/en.md, phases/16-multi-agent-and-swarms/12-a2a-protocol/docs/en.md, phases/16-multi-agent-and-swarms/12-a2a-protocol/code/main.py, phases/16-multi-agent-and-swarms/03-communication-protocols/docs/en.md

| Ajuste | Valor por defecto | Nota |
|---|---|---|
| `A2A_VERSION` | "1.0" | Envía `A2A-Version: 1.0` en cada solicitud |
| Sin cabecera `A2A-Version` | 0.3 | El servidor interpreta la solicitud como versión 0.3 |
| `returnImmediately` | False | `SendMessage` espera hasta que la tarea termine o se interrumpa |
| `A2A_MEDIA_TYPE` | "application/a2a+json" | Tipo de contenido de HTTP+JSON |
| `PORT` | 8765 | Servidor de ejemplo de la lección 16.12 |
| Negociación ANP | máximo de 10 rondas | Después se agota el tiempo |

## Herencia FIPA-ACL
type: comparison
from: phases/16-multi-agent-and-swarms/02-fipa-acl-heritage/docs/en.md

| Especificación actual | Análogo FIPA | Conserva | Descarta |
|---|---|---|---|
| MCP `tools/call` | `request` | intención, ID de correlación | semántica, ontología |
| MCP `resources/read` | `query-ref` | intención, ID de correlación | semántica formal |
| Tarea A2A | contract-net + request-when | ciclo asíncrono | garantías de finalización |
| Eventos de A2A | subscribe/notify | notificación asíncrona | suscripción por predicado tipado |
| NLIP | contenido en lenguaje natural | nativo de LLM | esquema |

## Solución de problemas
type: troubleshooting
from: phases/13-tools-and-protocols/19-a2a-protocol/code/main.py, phases/16-multi-agent-and-swarms/12-a2a-protocol/code/main.py, phases/16-multi-agent-and-swarms/03-communication-protocols/docs/en.md, phases/16-multi-agent-and-swarms/02-fipa-acl-heritage/docs/en.md, phases/16-multi-agent-and-swarms/12-a2a-protocol/docs/en.md

| Síntoma | Causa | Arreglo |
|---|---|---|
| Error JSON-RPC `-32009` | `A2A-Version` faltante o incorrecto | Envía `A2A-Version: 1.0` |
| Error JSON-RPC `-32601` | Nombre de método desconocido | Usa nombres PascalCase como `SendMessage` |
| HTTP 400 `VERSION_NOT_SUPPORTED` | Falta la cabecera HTTP+JSON | Inclúyela en cada solicitud |
| HTTP 404 `TASK_NOT_FOUND` | ID de tarea desconocido en `GET /tasks/{id}` | Usa el ID de la respuesta `task` |
| Se pierden actualizaciones al finalizar | La tarea ya es inmutable | Verifica su estado antes de entregar el control |
| Datos ilegibles tras actualizar la tarjeta | Cambios de esquema | Versiona habilidades y esquemas de salida |
| Misma palabra, acción errónea | Ambigüedad semántica | JSON Schema en `content` y artefactos tipados |
| 50 agentes consultan `GET /agents` a la vez | Descubrimiento simultáneo | Guarda las tarjetas en caché con TTL |

## Abreviaciones
type: glossary
from: phases/16-multi-agent-and-swarms/03-communication-protocols/docs/en.md, phases/16-multi-agent-and-swarms/02-fipa-acl-heritage/docs/en.md, phases/16-multi-agent-and-swarms/12-a2a-protocol/docs/en.md

- **A2A**: Agent2Agent. Protocolo entre pares con Agent Cards y tareas.
- **ACP**: Agent Communication Protocol. REST con TrajectoryMetadata.
- **ANP**: Agent Network Protocol. Identidad `did:wba` y E2EE con HPKE.
- **DID**: Decentralized Identifier. Identidad W3C en el dominio propio del agente.
- **NLIP**: Ecma Natural Language Interaction Protocol. Tipo de contenido en lenguaje natural.
- **FIPA**: Foundation for Intelligent Physical Agents. ACL estandarizada en 2000.
- **ACL**: Agent Communication Language. Acto comunicativo, contenido y metadatos.
- **KQML**: Knowledge Query and Manipulation Language (1993). Predecesor de FIPA.

## Preguntas
type: qa
from: phases/13-tools-and-protocols/19-a2a-protocol/docs/en.md, phases/16-multi-agent-and-swarms/12-a2a-protocol/docs/en.md, phases/16-multi-agent-and-swarms/03-communication-protocols/docs/en.md, phases/16-multi-agent-and-swarms/02-fipa-acl-heritage/docs/en.md

- **¿Qué ve el cliente en A2A?** El estado de la tarea y sus artefactos, no el funcionamiento interno del agente.
- **¿Cómo evito duplicados al reintentar?** Usa el `messageId` del cliente para detectar repeticiones.
- **¿Cómo se firma una Agent Card?** Un JWS en `signatures` sobre el JSON canónico RFC 8785, sin `signatures`.
- **¿Qué agrega ACP?** Cada parte puede incluir los metadatos `tool_name`, `tool_input` y `tool_output`.
- **¿Qué hago si no puedo obtener el DID?** Deniega el acceso si no puedes verificar la identidad.
- **¿Qué protocolos de FIPA vale la pena portar?** Contract Net, Subscribe/Notify y Request-When.