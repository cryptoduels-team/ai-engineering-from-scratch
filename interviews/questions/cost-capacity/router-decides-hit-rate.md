---
id: router-decides-hit-rate
title: A second replica that undoes the prefix cache
card: cost-capacity
kind: design
level: 3
roles: [inference-engineer, applied-ai-engineer]
rounds: [system-design, ml-depth]
tags: [routing, prefix-cache, replicas, session-affinity]
minutes: 15
lessons: [phases/17-infrastructure-and-production/19-ai-gateways]
manuals: [sglang-101#s-sgl-model-gateway, vllm-101#s-run-vllm-on-kubernetes]
practice: []
cheatsheet: [sglang-serving, llm-routing-gateways, gpu-kubernetes]
related: [cost-capacity/hit-rate-gauge-lies, inference-serving/prefix-cache-order]
updated: 2026-11-03
---

Agregas una segunda réplica de serving para duplicar capacidad. El rendimiento sube, pero el tiempo de primer token de las sesiones de chat largas empeora, y la tasa de hits de la caché cae en ambos servidores. Explica la causa, y diseña el routing para que la segunda réplica deje de deshacer la caché.

## Respuesta corta

Cada réplica tiene su propia KV cache, y un router que reparte requests al azar o por turno manda el turno cinco de un chat a la réplica que nunca vio los turnos uno a cuatro. Esa réplica prefildea toda la historia de nuevo, que es el miss de prefijo que la caché existe para evitar. Enruta cada conversación de vuelta a la réplica que sostiene su prefijo con una política cache-aware que recuerda qué servidor vio qué texto, con una comprobación de balance de carga delante. Luego lee la tasa de hits en los servidores mismos, porque el registro del router es una conjetura.

## Respuesta completa

### El mecanismo

Un Service simple de Kubernetes reparte requests al azar. El controlador de paralelismo de datos in-server de SGLang usa round robin por defecto, que ignora los prefijos. De cualquier forma, los turnos de una conversación aterrizan en réplicas distintas, y cada réplica computa la historia que la otra ya sostiene. Un reporte de campo en el manual de SGLang midió el daño: con routing turno por turno, 23 por ciento de los tokens de entrada se computaban de nuevo. Una cabecera de solicitud que fijaba cada conversación a una GPU subió la tasa de hits de la caché de 64.7 a 92.1 por ciento y redujo a la mitad el tiempo mediano de primer token.

### Cómo un router cache-aware elige servidor

El gateway de SGLang mantiene un árbol radix aproximado por modelo, sobre los caracteres del texto de la solicitud, así que nunca tokeniza para enrutar. Para cada solicitud hace tres cosas en orden:

1. Revisa el balance. Cuando la carga del servidor más ocupado excede en 64 a la más liviana y es más de 1.5 veces la más liviana, la solicitud va al servidor menos cargado.
2. De lo contrario calcula la tasa de match, la porción del texto de la solicitud que hace match con el árbol. Por encima de 0.3, la solicitud va al servidor con el match más largo.
3. Por debajo de 0.3, va al servidor menos cargado.

Cada 120 segundos una tarea de fondo recorta cada árbol a lo más 67,108,864 nodos. La comprobación de balance viene primero a propósito: una política prefijo-primero apilaría toda conversación larga en un servidor caliente.

### El árbol es una conjetura

El gateway registra a dónde envió el texto. Nunca le pregunta a un servidor qué sostiene todavía, y un servidor puede evictar el prefijo más tarde. Así que una solicitud puede llegar al servidor que nombra el árbol y aun así prefildear. Revisa la tasa de hits en los servidores mismos, desde sus contadores sobre una ventana, y no solo las decisiones de routing.

### Elige la política por tráfico

Routing cache-aware para tráfico de chat y agent, donde los turnos comparten prefijos largos. Una política power-of-two o round-robin para tráfico batch con prompts únicos, porque una tasa de match bajo el umbral no da afinidad de todas formas. No pongas tráfico multi-turno detrás de paralelismo de datos in-server con su defecto round-robin.

### La misma idea en las capas de vLLM

El manual de vLLM lista routers que leen las métricas del motor para elegir una réplica, y uno que además lee los eventos de KV cache que el motor publica con `--kv-events-config`, para que un request vaya a la réplica que sostiene su prefijo. El router del stack de producción mantiene una sesión en una réplica. En el vocabulario de la lección de gateways, esto es provider routing un nivel abajo: el AI gateway enruta entre proveedores, y el router del motor enruta entre réplicas.

### Fija el router con el motor

El manual de SGLang registra un incidente donde la misma build de motor dio 132,140 tokens por segundo con una versión de router y 69,767 con la siguiente. Haz benchmark del router y el motor como un sistema, y fija ambas versiones.

## Preguntas de seguimiento

- **Nivel 3:** ¿Por qué el router revisa el balance de carga antes que el match de prefijo? Esperado: una política prefijo-primero mandaría toda conversación larga a un servidor caliente. El test de desbalance manda la solicitud al servidor menos cargado cuando la brecha es grande.
- **Nivel 3:** ¿Qué tráfico no debería usar la política cache-aware? Esperado: tráfico batch con prompts únicos. Una tasa de match bajo el umbral no da afinidad, así que una política basada en carga hace el mismo trabajo con menos estado.
- **Nivel 4:** La tasa de hits de un servidor se queda baja aunque el gateway enruta sus conversaciones ahí. ¿Por qué? Esperado: el árbol del gateway registra a dónde envió texto, no lo que el servidor aún sostiene. El servidor evictó el prefijo, así que el request prefildea. Lee los contadores propios del servidor.
- **Nivel 4:** Actualizas el router sin tocar el motor. ¿Qué mides? Esperado: throughput y tasa de hits del router y el motor como un sistema, porque un cambio de router solo redujo a la mitad el rendimiento en un incidente reportado.

## Respuestas equivocadas

- "Agrega una réplica y la tasa de hits de cada servidor se queda igual." Cada réplica tiene su propia cache, y el routing aleatorio divide cada conversación entre ambas.
- "Hashea el id de usuario a un servidor y listo." Mantiene a un usuario en un servidor e ignora la carga. El gateway del manual balancea primero, así que un usuario caliente no puede saturar una réplica sin alivio.
- "Enciende el paralelismo de datos in-server en vez de un gateway." Su método por defecto es round robin, que ignora los prefijos, que es el problema que estás resolviendo.

## Enseñado en

La [sección de model gateway de SGLang 101](../../../manuals/sglang-101/sections/6-4-sgl-model-gateway.md) explica el routing cache-aware y el reporte de campo, la [sección de Kubernetes de vLLM 101](../../../manuals/vllm-101/sections/6-4-run-vllm-on-kubernetes.md) nombra los routers que leen métricas del motor y eventos de cache, y la [lección de AI gateways](../../../phases/17-infrastructure-and-production/19-ai-gateways/) coloca el routing entre las features del gateway.