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

Sobre Streamable HTTP, un cliente llama `charge_account`. Un reverse proxy almacena en búfer el flujo de respuesta, el cliente alcanza su tiempo de espera y se desconecta, y el servidor comete el cobro un momento después. El cliente envía la llamada de nuevo con un id JSON-RPC fresco, y el cliente es cobrado dos veces. El equipo propone deduplicar por el id JSON-RPC. Diseña el arreglo.

## Respuesta corta

Un id JSON-RPC correlaciona un mensaje y nunca identifica una operación de negocio, así que dos ids son dos cobros para el servidor. Añade una idempotency key de aplicación a los argumentos, y haz que el servidor almacene la clave, un fingerprint de los argumentos y el resultado confirmado en una única transacción durable atómica. La misma clave con los mismos argumentos devuelve el resultado almacenado, y la misma clave con argumentos distintos es rechazada.

## Respuesta completa

### La clave, no el id

```json
{
  "name": "charge_account",
  "arguments": {"account": "acct-7", "cents": 1200, "idempotencyKey": "checkout-7"}
}
```

La lección muestra el caso de los dos ids: un cobro con id `41` pierde su respuesta, el reintento lleva el id `42`, y el servidor ve dos mensajes distintos. Sin una clave de aplicación no puede saber que son un solo checkout.

### La frontera del registro debe ser atómica y durable

Esta secuencia no es segura:

```text
check key
run mutation
store result
```

Dos workers pueden observar ambos una clave faltante y ejecutar ambos la mutación. Un crash después del efecto y antes del almacenamiento crea la misma ambigüedad en el reintento. La lección usa un registro SQLite respaldado por archivo con `BEGIN IMMEDIATE`, para que la comprobación de clave, el efecto de negocio, el contador de ejecución y el resultado almacenado se confirmen como una unidad, y dos conexiones compitiendo sobre una clave produzcan una sola ejecución. Devuelve copias defensivas de los resultados almacenados para que una mutación de quien hace la llamada no corrompa una reproducción posterior.

Una tabla local no hace atómico un pago real. Producción necesita una transacción durable compartida, un transactional outbox, o un proveedor upstream que imponga la misma clave. Un lock de proceso no protege ni réplicas ni reinicios.

### Clasifica cada mutación antes de reintentar

| Clase | Ejemplo | Regla |
|---|---|---|
| segura | una lectura determinista | reintenta con un id nuevo una vez entendida la frontera de fallo |
| condicional | una mutación con una clave durable | reintenta con la misma clave y argumentos idénticos |
| insegura | una mutación sin deduplicación | no reintentes automáticamente; reconcilia primero |

`idempotentHint` y `readOnlyHint` son hints no confiables. El contrato de aplicación y la implementación del servidor deciden.

### Arregla el timeout también

Usa dos relojes: un idle timeout que el progreso puede restablecer, y un timeout máximo desde el inicio de la solicitud que nada restablece. En el ejemplo de la lección, el progreso en `400`, `800` y `1200` ms mantiene vivo un reloj idle de `500` ms, y el máximo de `2000` ms aún cancela la solicitud. Para el proxy con buffering, envía `Content-Type: text/event-stream`, `Cache-Control: no-cache` y `X-Accel-Buffering: no`, y emite keepalives de comentario SSE en streams tranquilos. Un keepalive no es progreso y no debe restablecer el reloj idle.

### La carrera que el arreglo debe respetar

Cancelación y finalización compiten. Si gana la cancelación, el servidor suprime la respuesta. Si gana la finalización, el cliente ignora la cancelación tardía y el servidor ignora la notificación tardía. En HTTP la señal de cancelación es cerrar el flujo de respuesta de la solicitud, así que la desconexión en el escenario fue una cancelación que el servidor observó demasiado tarde para parar el commit. La clave lo hace inofensivo.

## Preguntas de seguimiento

- **Nivel 3:** La misma clave llega con un valor `cents` distinto. ¿Qué pasa? Esperado: el servidor compara el fingerprint de los argumentos y rechaza la llamada, porque una clave no debe aliar dos intenciones de negocio.
- **Nivel 3:** Dos workers ven la clave faltante al mismo instante. ¿Qué evita dos cobros? Esperado: la reserva de la clave, el efecto y el resultado se confirman en una transacción durable atómica; una secuencia de check-then-write no puede.
- **Nivel 4:** El cobro lo ejecuta un proveedor de pago externo. ¿Hace el registro local eso atómico? Esperado: no; o el proveedor acepta la misma clave de idempotencia, o un transactional outbox conecta el commit local con el efecto remoto.
- **Nivel 4:** El cliente reconecta un flujo `subscriptions/listen` caído. ¿Reenvía el cobro perdido? Esperado: no; abre una nueva solicitud de listen, vuelve a leer el estado autoritativo, deduplica por identificadores estables, y nunca reproduce una mutación insegura porque se perdió una respuesta.

## Respuestas incorrectas

- "Deduplica por el id JSON-RPC." Los ids correlacionan mensajes, y un reintento lleva un id nuevo por diseño.
- "Fija `idempotentHint` y deja que los clientes reintenten libremente." Las anotaciones son hints no confiables. El contrato de aplicación y el registro deciden la seguridad del reintento.
- "Comprueba la clave, ejecuta el cobro, luego almacena el resultado." Dos workers pueden perder ambos la clave, y un crash entre el efecto y el almacenamiento deja el reintento ambiguo.

## Enseñado en

La [lección de reliability](../../../phases/13-tools-and-protocols/29-mcp-reliability-cancellation-and-flow-control/) construye el registro atómico, los dos relojes y la matriz de reintentos.