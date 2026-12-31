---
id: a2a-webhook-at-least-once
title: A webhook that may fire twice or not at all
card: protocols
kind: tradeoff
level: 3
roles: [agentic-ai-engineer, forward-deployed-ai-engineer]
rounds: [system-design, design-review]
tags: [a2a, push-notifications, webhook, idempotency, ssrf]
minutes: 10
lessons: []
manuals: [a2a-101#s-push-notification-configs, a2a-101#s-security-requirements]
practice: []
cheatsheet: [a2a-and-agent-messaging]
related: [protocols/a2a-stream-drop-resubscribe, protocols/retry-is-not-idempotency]
updated: 2026-11-03
---

Una ejecución de pruebas dura más que cualquier conexión que tu planificador pueda mantener abierta, así que quieres un webhook. Compara un webhook con el sondeo y con el streaming para este caso. Luego lista los deberes del receptor, dado que el agente solo promete intentar cada entrega al menos una vez, y que las operaciones de configuración devuelven las credenciales del webhook almacenadas a cualquiera que pueda llamarlas.

## Respuesta corta

Registra la configuración inline en `SendMessage` con `returnImmediately: true`, para que ningún evento se escape antes de que la configuración exista, y cierra la conexión. La entrega es al menos una vez, así que una notificación puede llegar dos veces o, tras una caída, no llegar en absoluto: el receptor responde 2xx, revisa el task id, procesa de forma idempotente, y lee el task con `GetTask` antes de actuar. Pon el secreto que tu receptor revisa en `authentication`, porque `token` no tiene cabecera estándar, y restringe quién puede llamar las cuatro operaciones de configuración, porque una lectura devuelve las credenciales en claro.

## Respuesta completa

### Tres maneras de esperar

| mecanismo | ¿Sostiene una conexión? | ¿Se entera de un cambio? | Costo cuando el cliente reinicia |
|---|---|---|---|
| sondeo con `GetTask` | no | en la próxima consulta | ninguno, el task está almacenado |
| `SendStreamingMessage` o `SubscribeToTask` | sí | de inmediato | frames perdidos; vuelve a suscribirte para obtener una instantánea |
| webhook | no | de inmediato, cuando la entrega tiene éxito | entregas perdidas; lee el task |

Un webhook encaja con trabajo que dura más que quien llama. Mueve el problema de la conexión al receptor y añade una segunda frontera de confianza.

### Qué llega

Cada notificación es un HTTP POST cuyo cuerpo es un `StreamResponse` en la forma HTTP+JSON, sin envelope JSON-RPC. En la ejecución grabada el primer cuerpo era un `statusUpdate` con `TASK_STATE_WORKING`, bajo `Content-Type: application/a2a+json`, `Authorization: Bearer <secret>` y `X-A2A-Notification-Token`. Los SDK difieren en el content type, en la cabecera del token, y en tiempos de espera de 5 s o 30 s, y ninguno de ellos reintenta. Así que acepta ambos content types, lee cualquiera de las dos cabeceras de token, y maneja cada miembro de `StreamResponse`, porque el SDK de referencia también envía por POST el primer `Task`.

### Los deberes del receptor

1. Responde con un status 2xx para confirmar la recepción.
2. Revisa que el task id coincida con un task que esperas.
3. Procesa de forma idempotente. Un status update es seguro de aplicar dos veces, con clave en task id y timestamp. Un `artifactUpdate` con `append: true` no lo es, y no existe un delivery id.
4. Trata cada notificación como una señal y lee el task con `GetTask` antes de actuar.
5. Revisa el valor de `Authorization` contra la credencial que pusiste en `authentication`.

### Los deberes del agente, y dónde fallan

El agente debe poner las credenciales configuradas en las cabeceras de la solicitud y debería validar la URL contra server-side request forgery, rechazando rangos privados como `10.0.0.0/8` y `192.168.0.0/16`, direcciones de loopback y link-local. El validador del SDK de referencia hace eso solo cuando el host lo activa. Una configuración debe quedarse hasta que el task se complete o un cliente la borre, y un borrado debe ser idempotente.

### El cambio

El registro inline cuesta un campo y cierra el hueco entre el primer evento y la configuración. El secreto en `authentication` cuesta un valor por ejecución y compra una comprobación que el receptor puede hacer. La lectura de vuelta de credenciales en claro es el precio de las cuatro operaciones de configuración, así que acótalas al dueño del task.

## Preguntas de seguimiento

- **Nivel 3:** Un `artifactUpdate` con `append: true` llega dos veces. ¿Por qué no puedes aplicarlo dos veces? Esperado: duplica partes, y no hay un delivery id para deduplicar, así que lee el task en su lugar.
- **Nivel 3:** El receptor estuvo caído un minuto. ¿Qué se perdió? Esperado: posiblemente todo, porque ningún SDK reintenta; lee el task cuando el receptor vuelve.
- **Nivel 4:** ¿Por qué debe el agente rechazar una URL de webhook dentro de un rango privado? Esperado: el agente llama esa URL por cada evento posterior del task, así que un solicitante externo podría apuntar las solicitudes del agente a un servicio interno.
- **Nivel 4:** ¿Quién puede llamar `ListTaskPushNotificationConfigs`, y por qué? Esperado: solo el dueño del task, porque la respuesta devuelve `credentials` y `token` sin cambiar.

## Respuestas incorrectas

- "Registra el webhook después de que el task arranque con la operación de creación." Los eventos antes de que la configuración exista se pierden. El registro inline no deja hueco.
- "Autentica en la cabecera del token." La especificación no da a `token` ningún transporte, y los SDK usan dos nombres de cabecera. Pon el secreto en `authentication` y revisa `Authorization`.
- "Aplica cada notificación como llega." Los duplicados y las entregas perdidas ambos suceden. El task almacenado es la fuente de verdad.

## Enseñado en

La [sección de push notification](../../../manuals/a2a-101/sections/4-6-push-notification-configs.md) registra las ocho entregas y la tabla de SDK, y la [sección de security requirements](../../../manuals/a2a-101/sections/6-3-security-requirements.md) lista las reglas del webhook.