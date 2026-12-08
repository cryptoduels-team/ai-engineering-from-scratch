---
id: draft-lost-across-replicas
title: The draft that vanished on the second replica
card: protocols
kind: debug
level: 3
roles: [agentic-ai-engineer, forward-deployed-ai-engineer]
rounds: [debugging, system-design]
tags: [mcp, stateless, replicas, state-handle, load-balancer]
minutes: 10
lessons: [phases/13-tools-and-protocols/09-mcp-transports, phases/19-capstone-projects/13-mcp-server-with-registry]
manuals: []
practice: []
cheatsheet: [mcp-server-build]
related: [protocols/post-only-streamable-http, protocols/stateless-request-metadata]
updated: 2026-11-03
---

Un servidor MCP de documentos corre como dos réplicas detrás de un balanceador. Su tool `draft_create` mantiene el draft nuevo en un diccionario dentro del proceso y devuelve `{"ok": true}`. La llamada siguiente, `draft_append`, falla cerca de la mitad de las veces con "no draft", y las fallas cesan cuando el operador activa sticky routing. Explica la falla, di por qué el arreglo del operador está mal, y rediseña las dos tools.

## Respuesta corta

La primera llamada creó el draft en la memoria de una réplica y no devolvió nombre para él, porque el diseño supuso que la conexión identifica el draft. La segunda llamada es un POST nuevo que puede aterrizar en la otra réplica, la que tiene metadata de protocolo válida y ninguna manera de cargar el draft. El sticky routing esconde el bug hasta que un restart, un rollout o un failover mueve la próxima request. Devuelve un handle opaco minteado por el servidor desde `draft_create`, mantén el draft en un store compartido durable, y haz que `draft_append` tome el handle como un argumento ordinary.

## Respuesta completa

### La falla mecánica

1. La request A llega a la réplica uno y crea un draft en ese proceso.
2. La respuesta no devuelve ningún handle de draft.
3. La request B es un POST nuevo y llega a la réplica dos.
4. La réplica dos no puede nombrar ni cargar el draft, así que la llamada falla o lee el objeto local equivocado.
5. El sticky routing parece arreglar el síntoma hasta que la próxima request se mueve.

La mitad de los appends falla porque la mitad de las requests aterriza en la otra réplica. Nada en la revisión actual ata dos requests juntas: no hay `Mcp-Session-Id`, y cada request es interpretable de forma independiente.

### La frontera correcta

El contexto de protocolo se queda en cada request. El estado durable de aplicación vive en un store compartido bajo un handle que el servidor mintea y devuelve al cliente. La llamada siguiente suministra el handle, cualquier réplica carga el mismo registro, y la autorización liga el registro al principal autenticado y al tenant. La memoria de la réplica puede cache el registro. No puede ser la única copia que la corrección necesita.

### El par rediseñado

- `draft_create` devuelve `{"draftId": "<unguessable>"}` desde un store compartido, ligado al principal, con una expiración.
- `draft_append` toma `draftId` como argumento, autoriza al principal para ese draft en cada llamada, y aplica control de concurrencia e idempotencia para el append.

### Escoge el mecanismo por lifetime

| Lifetime | Mecanismo |
|---|---|
| una llamada | variables request-local |
| una continuación MRTR corta | `requestState` protegida por integridad y echoada por el cliente |
| un draft o task durable | un handle explícito más persistencia compartida, expiración, control de concurrencia e idempotencia |

Ninguna de estas es una sesión de protocolo MCP.

### Prueba que funcione

Coloca dos réplicas stateless detrás de un solo balancer y envía al menos `100` requests concurrentes. Routea llamadas consecutivas a réplicas alternadas y muestra que la corrección no depende de la afinidad. Reemplaza la memoria oculta del proceso con un handle explícito donde el workflow necesite persistencia.

## Preguntas de seguimiento

- **Nivel 3:** ¿Dónde puede usarse aún la memoria de la réplica? Esperado: como cache del registro almacenado, nunca como la única copia que la corrección requiere.
- **Nivel 3:** ¿Cómo testeas que el arreglo sostiene? Esperado: alterna réplicas para llamadas consecutivas y corre muchas requests concurrentes; cada append debe encontrar su draft sin afinidad.
- **Nivel 4:** ¿Qué necesita el handle besides ser aleatorio? Esperado: ligación al principal y tenant autenticados, expiración, autorización en cada uso, y reglas de concurrencia más idempotencia para los appends.
- **Nivel 4:** ¿Por qué no llevar el draft en `requestState` en vez de un store? Esperado: `requestState` calza con una continuación input-required corta; un draft durable necesita persistencia compartida, y un valor echoado por el cliente no es storage.

## Respuestas incorrectas

- "El sticky routing lo arregló, así que envíalo." La afinidad se rompe en un restart, rollout, reschedule o failover. La corrección no debe depender de qué réplica responde.
- "Replica el diccionario entre los dos procesos." Eso esconde contexto de protocolo en un store como sustituto de la sesión removida. El arreglo es un handle explícito y storage compartido que el cliente puede nombrar.
- "Usa `Mcp-Session-Id` para encontrar el draft." La revisión actual ignora ese header y nunca lo mintea.

## Enseñado en

La [lección de transportes](../../../phases/13-tools-and-protocols/09-mcp-transports/) traza la falla de réplica oculta paso a paso, y el [capstone](../../../phases/19-capstone-projects/13-mcp-server-with-registry/) exige dos réplicas sin afinidad.