---
id: retries-that-amplify
title: The provider slowed down and your service fell over
card: production-mlops
kind: debug
level: 3
roles: [ai-evaluation-reliability-engineer, inference-engineer, applied-ai-engineer]
rounds: [debugging, system-design]
tags: [retries, backoff, fallback, rate-limits]
minutes: 12
lessons: [phases/11-llm-engineering/13-production-app, phases/17-infrastructure-and-production/24-chaos-engineering-llm]
manuals: []
practice: []
cheatsheet: [production-llm-app, sre-for-ai]
related: [production-mlops/budget-burn-pauses-chaos, production-mlops/checks-in-order-of-cost]
updated: 2026-11-03
---

Durante un slow-down del proveedor, el proveedor empezó a devolver errores de rate-limit. En minutos tu propio servicio se quedó sin memoria y crash-eó, aunque tu tráfico entrante no había cambiado. Reconstruye qué pasó, y arregla la política de reintentos.

## Respuesta corta

El gateway reintentó cada llamada rate-limited, y cada reintento en espera mantuvo su conexión, sus buffers y su estado de solicitud en memoria. Los reintentos multiplicaron la concurrencia in-flight varias veces sobre el tráfico real, y la memoria fue con ello. Arregla la política con backoff exponencial y jitter, un número pequeño y fijo de intentos, un tope a las solicitudes in-flight, y una cadena de fallback que hace fail-over en vez de esperar.

## Respuesta completa

### La cadena de eventos

1. El proveedor devuelve 429 para una porción de las llamadas.
2. El gateway reintenta cada una. Cada reintento sostiene una conexión, un buffer y el estado de la solicitud mientras espera.
3. Las solicitudes in-flight se vuelven el tráfico multiplicado por los intentos. La lección de chaos nombra esta concurrencia amplificada por reintentos.
4. La memoria sigue el conteo in-flight, y el servicio que estaba saludable hace un minuto se queda sin ella.

### La política de reintentos en el capstone de la aplicación de producción

Backoff exponencial con jitter: espera cerca de 1 segundo, luego 2, luego 4, con una dispersión aleatoria añadida a cada espera, y abandona tras 3 reintentos con una respuesta de fallback. La tabla de la lección separa los casos:

| Falla | Reintento | Fallback |
|---|---|---|
| 429, rate limit | sí, con backoff | encola la solicitud y dile al usuario que está en progreso |
| 500, error de servidor | sí, 3 intentos | cambia al modelo de fallback |
| timeout sobre 30 segundos | sí, 1 intento | un prompt más corto o un modelo más pequeño |

El jitter importa tanto como el backoff. Sin él, cada cliente reintenta en el mismo instante y el proveedor ve una onda en cada ciclo.

### Acota la concurrencia, no solo los intentos

Los intentos acotan los reintentos de una solicitud. Nada acota cuántas requests esperan a la vez. Añade un tope a las solicitudes in-flight en el gateway y un reintento budget como porción del tráfico. Cuando se alcanza el tope, falla rápido hacia la cola o el mecanismo alternativo en vez de sostener memoria.

### La cadena de fallback

Modelo primario, luego un modelo secundario, luego una respuesta en caché, luego un mensaje corto de no disponible. Cada paso troca calidad por disponibilidad, y el usuario siempre recibe algo.

### Testéalo antes del próximo slow-down

El primer experimento específico de modelo de la lección de chaos inyecta un rate-limit de proveedor por unos minutos y vigila el mecanismo alternativo. La mayoría de los equipos aprende allí que el mecanismo alternativo nunca fue ejercitado del todo.

## Preguntas de seguimiento

- **Nivel 3:** ¿Por qué el backoff solo no detiene el crecimiento de memoria? Esperado: el backoff dispersa los reintentos en el tiempo, y cada reintento en espera aún sostiene su estado. El arreglo necesita un tope a las solicitudes in-flight.
- **Nivel 3:** ¿Qué hace una cola que no hace un reintento? Esperado: almacena la solicitud sin una conexión ni un worker, y le da al usuario un mensaje de progreso en vez de un tiempo de espera.
- **Nivel 4:** El modelo de fallback es más barato y más débil. ¿Quién decide que es aceptable, y cómo lo vigilas? Esperado: el product owner nombra los paths que pueden degradar. Registra la tasa de fallback por path, y alerta cuando se queda alta.

## Respuestas incorrectas

- "Reintenta más rápido para que la cola se drene antes de que la memoria se acabe." Los reintentos más rápidos elevan el rate de solicitudes contra un proveedor que ya te está limitando.
- "Sube los reintentos máximos para que los usuarios nunca vean un error." Cada intento sostiene memoria. Más intentos multiplican el estado in-flight.
- "El proveedor causó la caída, no hay nada que arreglar aquí." El proveedor causó los errores. La política de reintentos los convirtió en una caída.

## Enseñado en

La [lección de la app de producción](../../../phases/11-llm-engineering/13-production-app/) da el backoff, los límites de reintentos y la cadena de fallback, y la [lección de chaos engineering](../../../phases/17-infrastructure-and-production/24-chaos-engineering-llm/) nombra la tormenta de reintentos como la falla a testear.