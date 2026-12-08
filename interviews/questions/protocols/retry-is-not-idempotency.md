---
id: retry-is-not-idempotency
title: The charge that ran twice after a timeout
card: protocols
kind: design
level: 3
roles: [agentic-ai-engineer, forward-deployed-ai-engineer, ai-evaluation-reliability-engineer]
rounds: [system-design, debugging]
tags: [mcp, idempotency, retry, cancellation, timeout, backpressure]
minutes: 12
lessons: [phases/13-tools-and-protocols/29-mcp-reliability-cancellation-and-flow-control]
manuals: []
practice: []
cheatsheet: [mcp-gateways-operations]
related: [protocols/cancel-signal-per-transport, protocols/draft-lost-across-replicas]
updated: 2026-11-03
---

Sobre Streamable HTTP, un cliente llama `charge_account`. Un reverse proxy buffer-ea el stream de respuesta, el cliente alcanza su timeout y se desconecta, y el servidor comete el cobro un momento después. El cliente envía la llamada de nuevo con un id JSON-RPC fresco, y el cliente es cobrado dos veces. El equipo propone deduplicar por el id JSON-RPC. Diseña el arreglo.

## Respuesta corta

Un id JSON-RPC correlaciona un mensaje y nunca identifica una operación de negocio, así que dos ids son dos cobros para el servidor. Añade una idempotency key de aplicación a los argumentos, y haz que el servidor almacene la key, un fingerprint de los argumentos y el resultado comiteado en una transacción durable atómica sola. La misma key con los mismos argumentos devuelve el resultado almacenado, y la misma key con argumentos distintos es rechazada.

## Respuesta completa

### La key, no el id

```json
{
  "name": "charge_account",
  "arguments": {"account": "acct-7", "cents": 1200, "idempotencyKey": "checkout-7"}
}
```

La lección muestra el caso de los dos ids: un cobro con id `41` pierde su respuesta, el retry lleva el id `42`, y el servidor ve dos mensajes distintos. Sin una key de aplicación no puede saber que son un solo checkout.

### La frontera del ledger debe ser atómica y durable

Esta secuencia no es segura:

```text
check key
run mutation
store result
```

Dos workers pueden observar ambos una key faltante y correr ambos la mutación. Un crash después del efecto y antes del store crea la misma ambigüedad en el retry. La lección usa un ledger SQLite file-backed con `BEGIN IMMEDIATE`, para que el chequeo de key, el efecto de negocio, el counter de ejecución y el resultado almacenado comiteen como una unidad, y dos conexiones compitiendo sobre una key produzcan una ejecución. Devuelve copias defensivas de los resultados almacenados para que una mutación del caller no corrompa un replay posterior.

Una tabla local no hace atómico un pago real. Producción necesita una transacción durable compartida, un transactional outbox, o un proveedor upstream que enforcement la misma key. Un lock de proceso no protege ni réplicas ni restarts.

### Clasifica cada mutación antes de reintentar

| Clase | Ejemplo | Regla |
|---|---|---|
| segura | una lectura determinista | reintenta con un id nuevo una vez entendida la frontera de falla |
| condicional | una mutación con una key durable | reintenta con la misma key y argumentos idénticos |
| insegura | una mutación sin deduplicación | no reintentes automáticamente; reconcilia primero |

`idempotentHint` y `readOnlyHint` son hints no confiables. El contrato de aplicación y la implementación del servidor deciden.

### Arregla el timeout también

Usa dos relojes: un idle timeout que el progreso puede resetear, y un timeout máximo desde el inicio de la request que nada resetea. En el ejemplo de la lección, el progreso en `400`, `800` y `1200` ms mantiene vivo un reloj idle de `500` ms, y el máximo de `2000` ms aún cancela la request. Para el proxy con buffering, envía `Content-Type: text/event-stream`, `Cache-Control: no-cache` y `X-Accel-Buffering: no`, y emite keepalives de comentario SSE en streams tranquilos. Un keepalive no es progreso y no debe resetear el reloj idle.

### La carrera que el arreglo debe respetar

Cancelación y finalización compiten. Si gana la cancelación, el servidor suprime la respuesta. Si gana la finalización, el cliente ignora la cancelación tardía y el servidor ignora la notificación tardía. En HTTP la señal de cancelación es cerrar el stream de respuesta de la request, así que la desconexión en el escenario fue una cancelación que el servidor observó demasiado tarde para parar el commit. La key lo hace inofensivo.

## Preguntas de seguimiento

- **Nivel 3:** La misma key llega con un valor `cents` distinto. ¿Qué pasa? Esperado: el servidor compara el fingerprint de los argumentos y rechaza la llamada, porque una key no debe aliar dos intenciones de negocio.
- **Nivel 3:** Dos workers ven la key faltante al mismo instante. ¿Qué evita dos cobros? Esperado: el claim de la key, el efecto y el resultado comitean en una transacción durable atómica; una secuencia de check-then-write no puede.
- **Nivel 4:** El cobro lo ejecuta un proveedor de pago externo. ¿Hace el ledger local eso atómico? Esperado: no; o el proveedor acepta la misma idempotency key, o un transactional outbox puentea el commit local al efecto remoto.
- **Nivel 4:** El cliente reconecta un stream `subscriptions/listen` caído. ¿Reenvía el cobro perdido? Esperado: no; abre una nueva request de listen, refetch-ea el estado autoritativo, deduplica por identificadores estables, y nunca replayea una mutación insegura porque se perdió una respuesta.

## Respuestas incorrectas

- "Deduplica por el id JSON-RPC." Los ids correlacionan mensajes, y un retry lleva un id nuevo por diseño.
- "Fija `idempotentHint` y deja que los clientes reintrenten libremente." Las anotaciones son hints no confiables. El contrato de aplicación y el ledger deciden la seguridad del retry.
- "Chequea la key, corre el cobro, luego almacena el resultado." Dos workers pueden perder ambos la key, y un crash entre el efecto y el store deja el retry ambiguo.

## Enseñado en

La [lección de reliability](../../../phases/13-tools-and-protocols/29-mcp-reliability-cancellation-and-flow-control/) construye el ledger atómico, los dos relojes y la matriz de retry.