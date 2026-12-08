---
id: a2a-version-header-missing
title: Two errors from a client that forgot the version
card: protocols
kind: debug
level: 2
roles: [agentic-ai-engineer, forward-deployed-ai-engineer, ai-developer-relations-engineer]
rounds: [debugging, coding]
tags: [a2a, versioning, json-rpc, migration, headers]
minutes: 8
lessons: []
manuals: [a2a-101#s-version-and-extension-headers, a2a-101#s-from-0-3-to-1-0]
practice: []
cheatsheet: [a2a, a2a-and-agent-messaging]
related: [protocols/a2a-card-before-the-call, protocols/a2a-rejected-task-loop]
updated: 2026-11-03
---

Un cliente escrito para una release antigua de A2A llama a un agente actual. Su primer `SendMessage` lleva solo los headers `Host` y `Content-Type` y recibe HTTP 200 con un error JSON-RPC, código `-32009`. Su segunda llamada envía `A2A-Version: 1.0`, nombra el método `message/send` y recibe el código `-32601`. Explica ambas respuestas, y nombra los dos cambios que el cliente necesita.

## Respuesta corta

Ambas respuestas son un servidor actual leyendo un cliente viejo. Un `A2A-Version` vacío debe leerse como versión 0.3, y una interfaz que sirve solo 1.0 responde `VersionNotSupportedError`; el run grabado reportó la request como `0.3 (no header)` contra `supported: 1.0`. `message/send` es el nombre de método viejo, y 1.0 usa los nombres rpc PascalCase como `SendMessage`, así que la segunda llamada es method-not-found. El cliente debe enviar `A2A-Version: 1.0` en cada request y cambiarse a los nombres de 1.0.

## Respuesta completa

### El header de versión

`A2A-Version` y `A2A-Extensions` son parámetros de servicio. Viajan como HTTP request headers en los bindings JSON-RPC y HTTP+JSON y como metadata keys en minúsculas en gRPC. Una versión es `Major.Minor`, y las requests, respuestas y cards no deberían llevar un número de patch. El servidor tiene dos deberes: procesar la request con la semántica de esa versión, y devolver `VersionNotSupportedError` cuando la interfaz no la soporte. El error es `-32009` en JSON-RPC, `400` en HTTP+JSON y `FAILED_PRECONDITION` en gRPC.

Nunca dependas de que el servidor rechace un header faltante. En la comparación de SDKs grabada, un servidor nunca lee el header en absoluto, y otro acepta uno faltante como 1.0. Tres samples en la propia especificación aún envían el valor viejo, así que copia el valor desde el `protocolVersion` de la card, no desde un sample.

### Qué más cambió

| Área | Viejo | 1.0 |
|---|---|---|
| nombres de método | `message/send`, `tasks/get`, `tasks/resubscribe` | `SendMessage`, `GetTask`, `SubscribeToTask` |
| estados de task y roles | `"working"`, `"user"` | `TASK_STATE_WORKING`, `ROLE_USER` |
| parts | `TextPart`, `FilePart`, `DataPart` con `kind` | un `Part` cuyo miembro `text`, `raw`, `url` o `data` nombra el tipo |
| fin de un stream | `final: true` en el último status update | el binding cierra el stream |
| endpoint de la card | `url`, `preferredTransport`, `additionalInterfaces` | `supportedInterfaces[]` con `url`, `protocolBinding`, `protocolVersion` |
| errores | problem details | un objeto `Status` con un detalle `ErrorInfo`, más `-32008` y `-32009` |

### El cambio que la guía de migración se pierde

El flag viejo `blocking` defaulteaba a false, así que un send retornaba de inmediato. Su reemplazo `returnImmediately` también defaultea a false, lo que ahora significa que el send espera un terminal o interrupted state. Un cliente migrado que hace poll después de un send debe fijar `returnImmediately: true`, o sostiene una request abierta por todo el task.

### Sirviendo a clientes viejos durante el overlap

Cada SDK tiene una capa 0.3. El SDK de referencia toma un flag en sus route builders más un segundo `AgentInterface` con `protocolVersion` `0.3` en la card, y rutea por nombre de método antes del chequeo de versión. Otros rutean por el header o por una segunda URL. El proto es normativo donde la guía de migración nombra un campo que al proto le falta.

## Preguntas de seguimiento

- **Nivel 2:** ¿Por qué enviar `1.0` y no la release `1.0.1`? Esperado: la versión es `Major.Minor`; ningún número de patch viaja en requests, respuestas o cards.
- **Nivel 3:** Después del arreglo, los sends del cliente se cuelgan por la duración de cada task. ¿Por qué? Esperado: el default viejo `blocking` era false y el nuevo `returnImmediately` también defaultea a false, lo que ahora significa esperar; fíjalo en true y haz poll o subscribe.
- **Nivel 3:** ¿Rechazará todo servidor una request que no lleva versión alguna? Esperado: no; un SDK nunca lee el header y otro acepta su ausencia, así que el cliente debe enviarlo en cada llamada.
- **Nivel 4:** Debes servir a clientes viejos y nuevos durante un trimestre. ¿Qué cambias en el servidor? Esperado: activa la capa 0.3 del SDK, añade una segunda interfaz con `protocolVersion` `0.3` a la card, y rutea por header, nombre de método o URL como haga ese SDK.

## Respuestas incorrectas

- "HTTP 200 significa que la llamada funcionó." Los errores JSON-RPC llegan dentro de una respuesta 200; lee el miembro `error` antes de `result`.
- "Envía la versión como query parameter en su lugar." Ambos bindings JSON requieren el header, y el SDK de referencia solo lee el header.
- "El nombre del método no distingue mayúsculas." Los nombres son nombres rpc PascalCase exactos, y la forma vieja con slash es desconocida para un servidor 1.0.

## Enseñado en

La [sección del header de versión](../../../manuals/a2a-101/sections/5-4-version-and-extension-headers.md) muestra el `-32009` grabado y el comportamiento de cada SDK, y la [sección de migración](../../../manuals/a2a-101/sections/7-4-from-0-3-to-1-0.md) mapea cada campo renombrado.