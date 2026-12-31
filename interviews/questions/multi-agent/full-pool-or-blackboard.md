---
id: full-pool-or-blackboard
title: Every agent reads everything, or agents subscribe to topics
card: multi-agent
kind: tradeoff
level: 2
roles: [agentic-ai-engineer, forward-deployed-ai-engineer]
rounds: [design-review, system-design]
tags: [message-pool, blackboard, subscription, projection, write-contention]
minutes: 10
lessons: [phases/16-multi-agent-and-swarms/13-shared-memory-blackboard]
manuals: []
practice: []
cheatsheet: [multi-agent]
related: [multi-agent/a-number-that-never-existed, multi-agent/four-primitives-for-any-framework]
updated: 2026-11-03
---

Un equipo de cuatro agents comparte un registro de mensajes, y cada agent lee todo. El equipo está por crecer a unos cuantos docenas de agents, y el contexto que carga cada agent ya es grande. Compara mantener el log único con pasarse a topics a los que los agents se suscriben, y di cómo manejarías a varios agents escribiendo a la vez.

## Respuesta corta

Un pool completo es simple, transparente y fácil de inspeccionar, y deja de escalar a unos 10 agents porque la ventana de cada agent se llena con el trabajo de los demás. Un blackboard con suscripciones enruta solo los mensajes relevantes a cada agent, así que escala más lejos, y cuesta un esquema previo que hace que los topics signifiquen algo. Muchos sistemas mezclan los dos: un pool pequeño en la capa de planeación y blackboards debajo de ella. Para las escrituras, la mayoría de los sistemas serializa a través de un solo writer, porque las llamadas al modelo son lo bastante lentas como para que la contención sea rara.

## Respuesta completa

### Las dos topologías

| Topología | Quién lee qué | Gana cuando | Cuesta |
|---|---|---|---|
| Pool completo de mensajes | Cada agent lee cada mensaje | Pocos agents, roles mixtos, horizonte corto | El contexto crece con cada turno, y el envenenamiento se propaga a todos |
| Blackboard con suscripciones | Los agents declaran topics y reciben solo esos | Muchos agents, roles similares, vida larga | Debe existir un esquema antes de que los topics signifiquen algo |

El pool gana cuando razonar sobre quién dijo qué es barato porque todos vieron todo. El blackboard gana cuando dirigir ahorra tokens y mantiene el trabajo no relacionado fuera de cada ventana.

### La proyección va un paso más allá

Un blackboard le da a cada suscriptor de un topic la misma vista. Una proyección por agent le da a cada rol una vista computada desde el estado global, que es lo que hacen los state reducers en los runtimes de grafo. Escala más lejos y necesita un esquema, y sin uno cada agent reconstruye su propia proyección en su prompt.

### Las escrituras

Las escrituras concurrentes de muchos agents son un problema de concurrencia, no un problema del modelo. Tres patrones funcionan:

1. **Un solo writer.** Todas las escrituras pasan por un coordinador que las serializa. Simple, y un cuello de botella.
2. **Concurrencia optimista con versiones.** Cada entrada lleva una versión, y una escritura falla y reintenta ante una discrepancia.
3. **Partición por topic.** Cada agent es dueño de topics, así que no hay contención cross-topic, y las fronteras de partición deben diseñarse.

La mayoría de los frameworks usa por defecto el single writer, porque las llamadas al modelo son lo bastante lentas como para que el cuello de botella no moleste.

### Lo que no cambia

Ambas topologías son estado compartido, la única parte con estado del sistema, y ambas necesitan procedencia en cada entrada, un log append-only y un verifier de solo-lectura. La partición por topic limita quién lee una entrada envenenada. No detiene el envenenamiento.

### El patrón tiene historia

El blackboard precede a los agents de modelo en cuatro décadas. Fuentes de conocimiento especialista vigilan un board compartido, contribuyen soluciones parciales y se disparan entre sí. Los sistemas actuales son el mismo patrón con agents de modelo como las fuentes de conocimiento y entradas estructuradas como las soluciones parciales, y la literatura vieja ya documenta la contención de escrituras y la consistencia.

## Seguimientos

- **Nivel 2:** Una capa de planeación de tres agents y una capa de workers de treinta. ¿Qué topología dónde? Esperado: un pool completo para los tres planificadores, que necesitan verse entre sí, y blackboards para los workers, que solo necesitan sus topics.
- **Nivel 2:** ¿Qué escenarios de envenenamiento hace más difíciles la partición por topic? Esperado: una entrada envenenada alcanza solo a los suscriptores de su topic, así que se corta la propagación cross-topic, mientras que los suscriptores de ese topic se envenenan del mismo modo.
- **Nivel 3:** ¿Cuándo te moverías de un single writer a versioning optimista? Esperado: cuando las escrituras sean frecuentes como para que la cola del coordinador agregue latencia visible, lo cual es raro mientras cada escritura sigue a una llamada de modelo lenta.
- **Nivel 3:** ¿Qué se tuerce cuando agregas un blackboard sin schema? Esperado: los topics se nombran ad hoc, los agents se suscriben a los equivocados o a todos, y reconstruyes el pool completo con más código.

## Respuestas incorrectas

- "Mantén el pool y dale a los agents ventanas más grandes." El pool crece con cada turno de cada agent, y una ventana más grande retrasa el límite sin eliminarlo.
- "Pasa mensajes directamente entre agents en vez de compartir estado." Los mensajes directos son estado compartido con copia extra, y pierden el log inspeccionable.
- "Particiona por topic y el problema del envenenamiento está resuelto." Las particiones limitan la propagación, y una entrada sin procedencia y sin verifier aun envenena a cada suscriptor de su topic.

## Enseñado en

La [lección de memoria compartida](../../../phases/16-multi-agent-and-swarms/13-shared-memory-blackboard/) construye ambas topologías y los patrones de contención de escrituras.