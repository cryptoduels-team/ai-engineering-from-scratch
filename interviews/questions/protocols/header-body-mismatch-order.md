---
id: header-body-mismatch-order
title: The gateway that authorized a read and ran a delete
card: protocols
kind: debug
level: 3
roles: [agentic-ai-engineer, forward-deployed-ai-engineer]
rounds: [debugging, system-design]
tags: [mcp, streamable-http, headers, gateway, validation-order]
minutes: 10
lessons: [phases/13-tools-and-protocols/06-mcp-fundamentals, phases/13-tools-and-protocols/09-mcp-transports, phases/13-tools-and-protocols/15-mcp-security-tool-poisoning]
manuals: []
practice: []
cheatsheet: [mcp-gateways-operations, mcp-security-auth]
related: [protocols/post-only-streamable-http, protocols/descriptor-pin-rug-pull]
updated: 2026-11-03
---

Un gateway delante de un servidor MCP autoriza cada `tools/call` leyendo el header `Mcp-Name` y chequeándolo contra el rol del caller. El servidor origin detrás de él ejecuta `params.name` desde el body JSON. Un atacante envía `Mcp-Name: notes.read` con un body cuyo `params.name` es `notes.delete`. El gateway también rechaza un `MCP-Protocol-Version` no soportado antes de mirar cualquier otra cosa. Recorre qué pasa, y da el orden de validación que enviarías.

## Respuesta corta

El gateway aprueba una lectura mientras el origin corre un delete, porque dos componentes deciden desde dos campos distintos. Envía un orden fijo: valida los tipos JSON-RPC y de metadata, compara cada header espejado con el body, y solo después de que la igualdad esté probada revisa si la versión matcheada es soportada. Un desacuerdo es HTTP `400` con `-32020` incluso cuando uno de los dos valores de versión no es soportado, así que la request muere antes de que se seleccione un backend, se cheque un rol o se gaste un token de rate-limit.

## Respuesta completa

### Los headers espejados

| Header | Debe igualar |
|---|---|
| `MCP-Protocol-Version` | `params._meta.io.modelcontextprotocol/protocolVersion` |
| `Mcp-Method` | el `method` JSON-RPC |
| `Mcp-Name` | `params.name`, o `params.uri` para `resources/read` |

Los nombres de header no distinguen mayúsculas. Los valores de header sí. Un nombre no ASCII o unsafe viaja como el sentinel `=?base64?{value}?=`, y el servidor lo decodifica antes de la comparación.

### El orden y los códigos

1. Parsea un envelope. Confirma que `jsonrpc` es `"2.0"`, que existe un `id` en una request (una notificación no tiene ninguno), que `method` es un string y que `params` es un objeto.
2. Requiere el string de versión y el objeto de capability en `params._meta`. Metadata faltante o mal formada es `-32602`.
3. Compara cada header espejado con el body. Un mismatch es HTTP `400` con `-32020`, incluso cuando un valor no es soportado.
4. Con la igualdad establecida, rechaza una versión matcheada pero no soportada con HTTP `400` y `-32022`, con data exactamente `{"supported":["2026-07-28"],"requested":"<actual>"}`.
5. Revisa las capabilities requeridas, rutea por `method`, valida los argumentos específicos del método.
6. Autentica y autoriza la operación concreta antes de que su handler corra.
7. Devuelve un resultado completo con identidad del servidor, luego olvida la metadata con scope de request.

Un método desconocido es HTTP `404` con `-32601`. Una notificación no tiene `id` y no recibe body JSON-RPC; una aceptada recibe `202` con un body vacío.

### Por qué importa el orden

Cada paso deja una pieza de evidencia distinta: entrada mal formada, confusión de headers, negociación de versión, falla de capability, autorización y falla del handler se mantienen separadas. Chequear soporte de versión antes de la igualdad de headers mezcla dos clases y deja que un header fabricado llegue a una decisión. Validar ruteo antes de la política cierra el hueco en el que un componente autoriza el body mientras otro rutea por el header.

### Qué hace el gateway después de la validación

La autorización aún viene del principal autenticado y la política de recursos, no del header y no de `clientCapabilities`. La secuencia es: autentica la credencial del transporte, valida versión, headers y shape, revisa la compatibilidad de capabilities, luego autoriza al principal contra el verbo exacto, recurso y argumentos normalizados, y solo entonces ejecuta o solicita input de usuario.

## Preguntas de seguimiento

- **Nivel 3:** Header y body dicen ambos versión `2027-01-01`. ¿Qué respuesta? Esperado: HTTP `400` con `-32022` y data `{"supported":["2026-07-28"],"requested":"2027-01-01"}`.
- **Nivel 3:** `Mcp-Name` lleva una URI de recurso con caracteres no ASCII. ¿Cómo lo compara el servidor? Esperado: el cliente envía el sentinel base64 UTF-8 exacto, y el servidor lo decodifica antes de compararlo con `params.uri`.
- **Nivel 4:** ¿Por qué debe correr la verificación de mismatch antes de que se consuma un token de rate-limit? Esperado: una request rechazada debería costar nada y dejar su propia evidencia; de otro modo un atacante gasta quota o dispara política contra el objeto equivocado.
- **Nivel 4:** La request del atacante también lleva un bearer token válido. ¿Cambia eso el resultado? Esperado: no; la validación del wire falla primero, y la autentificación te dice quién envió una request mal formada, no que pueda correr.

## Respuestas incorrectas

- "Confía en el header, porque el gateway rutea por él." El body es lo que se ejecuta. Los dos deben probarse iguales antes de que cualquiera se use para una decisión.
- "Chequea el soporte de versión primero para que los clientes malos fallen rápido." Un mismatch debe devolver `-32020` incluso cuando una versión no es soportada; el soporte se cheque solo después de la igualdad.
- "Los valores de header no distinguen mayúsculas como los nombres." Los valores distinguen mayúsculas, y un nombre que difiere en mayúsculas es un nombre distinto.

## Enseñado en

La [lección de fundamentals](../../../phases/13-tools-and-protocols/06-mcp-fundamentals/) da el orden del lifecycle, la [lección de transportes](../../../phases/13-tools-and-protocols/09-mcp-transports/) define los headers espejados, y la [lección de seguridad](../../../phases/13-tools-and-protocols/15-mcp-security-tool-poisoning/) sitúa el ruteo antes de la política.