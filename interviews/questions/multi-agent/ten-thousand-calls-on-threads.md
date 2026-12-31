---
id: ten-thousand-calls-on-threads
title: Ten thousand concurrent model calls on threads
card: multi-agent
kind: estimate
level: 2
roles: [agentic-ai-engineer, forward-deployed-ai-engineer]
rounds: [screen, system-design]
tags: [async, threads, concurrency, memory, io-bound]
minutes: 8
lessons: [phases/16-multi-agent-and-swarms/22-production-scaling-queues-checkpoints]
manuals: []
practice: []
cheatsheet: [production-agent-runtimes]
related: [multi-agent/a-worker-died-mid-run]
updated: 2026-11-03
---

Un runtime de swarm usa un thread por cada llamada de modelo en vuelo. En pico sostiene unas 10,000 llamadas a la vez. Estima la memoria que ocupan los threads antes de hacer cualquier trabajo, di qué están haciendo esos threads la mayor parte del tiempo, y di qué cambiarías.

## Respuesta corta

Un stack de thread es de unos 1 MB, así que 10,000 threads necesitan unos 10 GB de memoria solo para stacks, antes de que llegue el primer token. Esos threads están ociosos cerca del 99 por ciento del tiempo, esperando el siguiente token de un servicio de modelo. Mueve las llamadas al modelo a fibers cooperativas a través de I/O asíncrono, donde las mismas 10,000 llamadas caben en un proceso, y deja threads o procesos solo para trabajo ligado a CPU como los embeddings.

## Respuesta completa

### La estimación

| Cantidad | Valor |
|---|---|
| Stack por thread | unos 1 MB |
| Llamadas concurrentes | 10,000 |
| Memoria para stacks | unos 10 GB |

Ese es el costo de mantener las llamadas abiertas, no de hacer nada con ellas. Una llamada al modelo está ligada por I/O. El thread envía una solicitud y luego espera tokens, y está ocioso cerca del 99 por ciento de su vida.

### Qué cambian las fibers

Las fibers cooperativas ceden en I/O en vez de sostener un stack mientras esperan. En la demo de la lección, 500 llamadas simuladas concurrentes terminan en menos de un segundo en la versión asíncrona, mientras que la versión con threads toma varios segundos y usa órdenes de magnitud más memoria por unidad concurrente. A escala de agents, el I/O asíncrono es la arquitectura, no una optimización.

### La excepción

El post-procesamiento ligado a CPU quiere threads o procesos: embedding, trucos del tokenizador, cualquier cosa que compute en vez de esperar. Separa la capa de I/O de la capa de CPU y dale a cada una su propio modelo de concurrencia.

### Cómo se integra en el entorno de ejecución

La capa asíncrona maneja las llamadas en vuelo. La durabilidad es una preocupación separada: un checkpoint por paso bajo un run id de modo que un crash del proceso pierda las llamadas en vuelo y nada más, y cualquier worker reanude desde el último checkpoint. La carga pico diez veces el promedio es una razón para ambas: fibers para sostener las llamadas barato, y colas con leases para esparcirlas entre workers.

## Seguimientos

- **Nivel 2:** ¿Por qué importa más el conteo de threads que el conteo de solicitudes? Esperado: cada thread sostiene un stack esté o no haciendo trabajo, así que la memoria escala con la concurrencia, no con el rendimiento.
- **Nivel 2:** ¿Qué se rompe si corres el paso de embedding en el bucle asíncrono? Esperado: una tarea ligada a CPU bloquea el bucle, así que cada llamada en espera se estanca detrás de ella, y por eso el trabajo de CPU va a threads o procesos.
- **Nivel 3:** La memoria cabe tras el cambio. ¿Cuál es el siguiente límite? Esperado: los rate limits del servicio de modelo y la profundidad de la cola, así que el runtime necesita back-pressure y un lease por corrida en vez de más concurrencia.
- **Nivel 3:** ¿Cómo demuestras el cambio antes de enviarlo? Esperado: corre la comparación de la lección sobre tu propia forma de llamada, mide wall-clock y memoria pico de ambas versiones a la misma concurrencia, y deja los números junto a la decisión.

## Respuestas incorrectas

- "Agrega memoria hasta que los threads caben." La memoria para stacks ociosos es desperdicio, y el próximo pico necesita más, mientras que las fibers eliminan el costo.
- "Haz los threads más pequeños con un stack size reducido." Un stack más pequeño sigue siendo un stack por llamada ociosa, y el tiempo ocioso se queda en 99 por ciento.
- "Usa fibers para todo, incluidos los embeddings." Un paso ligado a CPU en el bucle cooperativo bloquea cada llamada en espera, así que la capa de CPU conserva threads o procesos.

## Enseñado en

La [lección de escalado en producción](../../../phases/16-multi-agent-and-swarms/22-production-scaling-queues-checkpoints/) corre las versiones asíncrona y de threads lado a lado.