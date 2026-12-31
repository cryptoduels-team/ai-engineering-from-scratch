---
id: streaming-and-fallback
title: Keep a chat service answering when the provider does not
card: system-design
kind: design
level: 2
roles: [applied-ai-engineer, inference-engineer, forward-deployed-ai-engineer, agentic-ai-engineer]
rounds: [system-design]
tags: [streaming, retries, fallback-chain, graceful-degradation]
minutes: 15
lessons: [phases/11-llm-engineering/13-production-app]
manuals: []
practice: []
cheatsheet: [production-llm-app]
related: [system-design/batched-inference-api-budget, system-design/llm-cost-projection]
updated: 2026-11-03
---

Diseña la ruta de solicitudes de un servicio de chat que llama a un modelo hospedado. Los usuarios se van cuando no aparece nada en unos segundos, el proveedor devuelve rate limits y errores de servidor de noche, y el vector store detrás de la recuperación a veces hace timeout. Cubre lo que ve el usuario, cómo reintentas, y qué pasa cuando cada parte falla.

## Respuesta corta

Fluye los tokens por server-sent events para que el primer token aparezca en unos cientos de milisegundos aunque la respuesta completa tome segundos. Reintenta fallas del proveedor con backoff exponencial y jitter, acotado a tres reintentos, luego cae por una cadena ordenada de modelos hasta una respuesta almacenada en caché y finalmente un mensaje corto de no disponible. Los sistemas secundarios se degradan en vez de fallar la solicitud: sin contexto de recuperación cuando el vector store está caído, una llamada directa al modelo cuando el cache está caído, y un mensaje claro cuando un guardrail bloquea.

## Respuesta completa

### Streaming

Una respuesta de unos cientos de tokens de salida toma 3-8 segundos en terminar. Sin streaming el usuario mira un spinner todo ese tiempo. Con streaming el primer token llega en 200-500ms, el tiempo total es el mismo, y la latencia percibida baja. Server-sent events es el valor predeterminado: una dirección, sobre HTTP simple, consumido por el event source del navegador o cualquier cliente HTTP. Websockets es para necesidades bidireccionales como voz, y long polling es para clientes que no pueden hacer ninguna de las dos.

### Tres capas de falla

| Capa | Ejemplo | Recuperación |
|---|---|---|
| Provider | 429 rate limit, 500 error de servidor, timeout | Backoff con jitter, luego la cadena de fallback |
| Modelo | JSON mal formado, nombre de función inventado | Reintenta una vez con el error en el prompt |
| Aplicación | Vector store lento, cache caído, excepción de guardrail | Degradar: salta el sistema secundario |

El backoff empieza en un segundo, se duplica en cada intento y agrega jitter aleatorio para que muchos clientes no reintenten al mismo paso. Tres reintentos es el tope; después la solicitud pasa al siguiente modelo. Toda llamada externa tiene un tiempo de espera, con un default alrededor de 30s.

### La cadena de fallback

Modelo primario, luego un modelo más barato o más disponible, luego uno más pequeño, luego una respuesta almacenada en caché, luego el mensaje de no disponible. Cada paso intercambia calidad por disponibilidad. El usuario siempre recibe algo, y el log registra qué paso respondió para que el cost tracker y el dashboard de calidad lo atribuyan.

### Tabla de degradación

- 429: reintenta con backoff; pon la solicitud en cola y dile al usuario que se está procesando.
- 500: reintenta hasta tres veces, luego cambia de modelo; transparente para el usuario.
- Timeout: un reintento con un prompt más corto o un modelo más pequeño.
- Salida mal formada: reintenta con el error adjunto, si no devuelve el texto crudo.
- Bloqueo de guardrail: sin reintento; explica por qué se bloqueó la solicitud.
- Vector store caído: sin reintento al store; responde sin contexto de recuperación.
- Cache caído: sin reintento al cache; llama al modelo directamente.

### El contrato visible para el usuario

Los objetivos del dashboard son una mediana bajo 2s y un p99 bajo 10s. El streaming mueve el tiempo al primer token dentro del objetivo de la mediana incluso cuando la respuesta completa no lo hace. Una respuesta streameda tiene una trampa: la línea de status se envía antes del primer token, así que una falla después de eso debe enviarse como un evento de error dentro del flujo.

## Seguimientos

- **Nivel 2:** ¿Por qué agregar jitter al backoff? Esperado: muchos clientes que fallan a la vez de otro modo reintentarían en los mismos instantes y reproducirían la sobrecarga.
- **Nivel 2:** ¿Por qué un bloqueo de guardrail no se reintenta? Esperado: la entrada es el problema; reintentar el mismo input da el mismo bloqueo y gasta una llamada.
- **Nivel 3:** El modelo de fallback tiene un precio distinto. ¿Dónde se nota? Esperado: en el cost tracker por solicitud y por modelo, para que el dashboard muestre el costo de la caída, no solo su tasa.
- **Nivel 3:** El flujo ya comenzó y el modelo falla. ¿Qué aún puede hacer el servidor? Esperado: enviar un evento de error dentro del flujo, porque el status HTTP ya está comprometido.

## Respuestas equivocadas

- "Reintenta hasta que el provider responda." Los reintentos sin límite se apilan durante una caída; acótalos y cae por la cadena.
- "Si la recuperación está caída, falla la solicitud para que la respuesta conserve el contexto." Un sistema secundario no debe tumbar el flujo primario; responde con contexto reducido y registrándolo.
- "Retén toda la respuesta y envíala de una vez para simplificar." El usuario no ve nada en segundos y se va; el tiempo total es el mismo de cualquier modo.

## Enseñado en

La [lección de aplicación LLM en producción](../../../phases/11-llm-engineering/13-production-app/) da los protocolos de streaming, las tres capas de falla, la schedule de backoff y la cadena de fallback.