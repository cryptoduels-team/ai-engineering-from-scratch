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

Un cliente escrito para una release antigua de A2A llama a un agente actual. Su primer `SendMessage` lleva solo los encabezados `Host` y `Content-Type` y recibe HTTP 200 con un error JSON-RPC, código `-32009`. Su segunda llamada envía `A2A-Version: 1.0`, nombra el método `message/send` y recibe el código `-32601`. Explica ambas respuestas, y nombra los dos cambios que el cliente necesita.

## Respuesta corta

Ambas respuestas son un servidor actual leyendo a un cliente viejo. Un `A2A-Version` vacío debe leerse como versión 0.3, y una interfaz que sirve solo 1.0 responde `VersionNotSupportedError`; la ejecución grabada reportó la solicitud como `0.3 (no header)` contra `supported: 1.0`. `message/send` es el nombre de método viejo, y 1.0 usa los nombres rpc PascalCase como `SendMessage`, así que la segunda llamada es method-not-found. El cliente debe enviar `A2A-Version: 1.0` en cada solicitud y pasarse a los nombres de 1.0.

## Respuesta completa

### La cabecera de versión

`A2A-Version` y `A2A-Extensions` son parámetros de servicio. Viajan como cabeceras de solicitud HTTP en los bindings JSON-RPC y HTTP+JSON y como claves de metadatos en minúsculas en gRPC. Una versión es `Major.Minor`, y las solicitudes, respuestas y cards no deberían llevar un número de patch. El servidor tiene dos deberes: procesar la solicitud con la semántica de esa versión, y devolver `VersionNotSupportedError` cuando la interfaz no la soporte. El error es `-32009` en JSON-RPC, `400` en HTTP+JSON y `FAILED_PRECONDITION` en gRPC.

Nunca dependas de que el servidor rechace una cabecera faltante. En la comparación de SDK grabada, un servidor nunca lee la cabecera en absoluto, y otro acepta una faltante como 1.0. Tres ejemplos en la propia especificación aún envían el valor viejo, así que copia el valor desde el `protocolVersion` de la card, no desde un ejemplo.

### Qué más cambió

| Área | Viejo | 1.0 |
|---|---|---|
| nombres de método | `message/send`, `tasks/get`, `tasks/resubscribe` | `SendMessage`, `GetTask`, `SubscribeToTask` |
| estados de task y roles | `"working"`, `"user"` | `TASK_STATE_WORKING`, `ROLE_USER` |
| parts | `TextPart`, `FilePart`, `DataPart` con `kind` | un `Part` cuyo miembro `text`, `raw`, `url` o `data` nombra el tipo |
| fin de un flujo | `final: true` en el último status update | el binding cierra el flujo |
| endpoint de la card | `url`, `preferredTransport`, `additionalInterfaces` | `supportedInterfaces[]` con `url`, `protocolBinding`, `protocolVersion` |
| errores | problem details | un objeto `Status` con un detalle `ErrorInfo`, más `-32008` y `-32009` |

### El cambio que la guía de migración se pierde

El flag viejo `blocking` tenía `false` por defecto, así que un envío volvía de inmediato. Su reemplazo `returnImmediately` también tiene `false` por defecto, lo que ahora significa que el envío espera a un estado terminal o interrumpido. Un cliente migrado que consulta después de un envío debe fijar `returnImmediately: true`, o mantiene una solicitud abierta por todo el task.

### Servir a clientes viejos durante la transición

Cada SDK tiene una capa 0.3. El SDK de referencia toma un flag en sus constructores de rutas más un segundo `AgentInterface` con `protocolVersion` `0.3` en la card, y enruta por nombre de método antes de la comprobación de versión. Otros enrutan por la cabecera o por una segunda URL. El proto es normativo donde la guía de migración nombra un campo que al proto le falta.

## Preguntas de seguimiento

- **Nivel 2:** ¿Por qué enviar `1.0` y no la release `1.0.1`? Esperado: la versión es `Major.Minor`; ningún número de patch viaja en solicitudes, respuestas o cards.
- **Nivel 3:** Después del arreglo, los envíos del cliente se cuelgan por la duración de cada task. ¿Por qué? Esperado: el valor predeterminado viejo `blocking` era `false` y el nuevo `returnImmediately` también tiene `false` por defecto, lo que ahora significa esperar; fíjalo en `true` y consulta o suscríbete.
- **Nivel 3:** ¿Rechazará todo servidor una solicitud que no lleva versión alguna? Esperado: no; un SDK nunca lee la cabecera y otro acepta su ausencia, así que el cliente debe enviarlo en cada llamada.
- **Nivel 4:** Debes servir a clientes viejos y nuevos durante un trimestre. ¿Qué cambias en el servidor? Esperado: activa la capa 0.3 del SDK, añade una segunda interfaz con `protocolVersion` `0.3` a la card, y enruta por cabecera, nombre de método o URL como haga ese SDK.

## Respuestas incorrectas

- "HTTP 200 significa que la llamada funcionó." Los errores JSON-RPC llegan dentro de una respuesta 200; lee el miembro `error` antes de `result`.
- "Envía la versión como query parameter en su lugar." Ambos bindings JSON requieren la cabecera, y el SDK de referencia solo lee la cabecera.
- "El nombre del método no distingue mayúsculas." Los nombres son nombres rpc PascalCase exactos, y la forma vieja con slash es desconocida para un servidor 1.0.

## Enseñado en

La [sección de la cabecera de versión](../../../manuals/a2a-101/sections/5-4-version-and-extension-headers.md) muestra el `-32009` grabado y el comportamiento de cada SDK, y la [sección de migración](../../../manuals/a2a-101/sections/7-4-from-0-3-to-1-0.md) mapea cada campo renombrado.