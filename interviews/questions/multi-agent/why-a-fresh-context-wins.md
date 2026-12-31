---
id: why-a-fresh-context-wins
title: Why a lead with workers beats one agent on research
card: multi-agent
kind: concept
level: 1
roles: [agentic-ai-engineer, applied-ai-engineer]
rounds: [screen, ml-breadth]
tags: [supervisor, fresh-context, token-usage, parallelism, synthesis]
minutes: 6
lessons: [phases/16-multi-agent-and-swarms/05-supervisor-orchestrator-pattern]
manuals: []
practice: []
cheatsheet: [multi-agent, research-agent-pipeline]
related: [multi-agent/the-single-agent-ceiling]
updated: 2026-11-03
---

Un sistema de investigación con un lead agent y varios worker agents le ganó a un agent único por un amplio margen en una evaluación interna. Explica el mecanismo, y di qué variable única explica la mayor parte de la ganancia.

## Respuesta corta

El lead planea y descompone la pregunta, cada worker recibe una ventana fresca para una sub-pregunta estrecha, y el lead sintetiza los summaries de los workers sin leer nunca las fuentes crudas. Tres mecanismos cargan la ganancia: contexto fresco por worker, un prompt estrecho por rol, y workers que corren al mismo tiempo. La variable que explica la mayor parte es el uso total de tokens, que la fuente de la lección pone en 80 por ciento de la varianza en un benchmark de browsing. Un worker que no carga los tokens de planeación del lead tiene espacio para leer.

## Respuesta completa

### La forma

El lead recibe la pregunta, la parte en sub-preguntas, y le manda una a cada worker. Cada worker empieza desde su propio system prompt y su sub-pregunta, no desde el historial del lead. Los workers devuelven summaries. El lead nunca ve el material crudo, solo los summaries, y escribe la respuesta a partir de ellos.

### Los tres mecanismos

1. **Contexto fresco.** Un worker en una sub-pregunta no carga las decenas de miles de tokens que el lead gastó planeando. Tiene una ventana completa para su pregunta. La cifra de la lección es una ventana de 200k por worker contra los 40k que el lead ya usó.
2. **Especialización por prompt.** El prompt del lead dice descomponer y sintetizar. El prompt de cada worker dice encuentra qué cambió en una cosa. Los prompts estrechos producen salidas estrechas y usables.
3. **Paralelismo.** Los workers corren en paralelo, así que el tiempo wall-clock es más o menos el worker más largo más planeación más síntesis, no la suma de todos los workers.

### La ganancia y su precio

La lección reporta una ganancia de 90.2 por ciento sobre el agent único en la evaluación interna, y un costo de unas 15 veces los tokens de un agent único. La misma fuente dice que cerca del 80 por ciento de la varianza en un benchmark de browsing se explica solo por el uso de tokens. El patrón gana porque gasta más tokens donde ayudan, no porque el lead sea listo.

### Lecciones operacionales que vienen con él

Escala el esfuerzo a la pregunta: una consulta simple necesita un agent y unos cuantos tool calls, y una compleja puede necesitar más de diez workers, y el lead debe estimar eso. Descompone lo amplio primero, luego profundiza donde una respuesta lo justifique. Los agents de vida larga con estado necesitan un despliegue gradual donde las versiones viejas se drenen, no un hot swap.

## Seguimientos

- **Nivel 1:** ¿Por qué el lead no lee las fuentes crudas? Esperado: para que su ventana se quede libre para planeación y síntesis, y para que cada fuente se lea una sola vez, por el worker que la posee.
- **Nivel 2:** ¿Cuándo el patrón pierde contra una pipeline? Esperado: cuando el paso dos necesita la salida del paso uno, porque entonces no hay trabajo en paralelo y los agents extra solo agregan tokens.
- **Nivel 2:** ¿Qué hace el lead cuando dos workers discrepan? Esperado: re-pregunta o nota el desacuerdo en la respuesta, y nunca escoge un lado en silencio.
- **Nivel 3:** Un worker deriva más allá de su sub-pregunta. ¿Qué lo detiene? Esperado: un scope explícito en su prompt, un tiempo de espera de unas dos veces el runtime mediano del worker, y un tope de tokens, tras el cual el lead lo re-genera con una pregunta más estrecha o procede sin él.

## Respuestas incorrectas

- "El lead es un modelo más grande, así que es más listo." La ganancia rastrea el uso de tokens, y los workers hacen la lectura; un lead más grande solo no cambia nada del contexto.
- "Multi-agent es más barato porque los workers son pequeños." Cuesta unas 15 veces los tokens, y vale la pena solo cuando el valor de la tarea lo cubre.
- "Dale al lead también las fuentes crudas, para que pueda revisar a los workers." Eso llena la ventana del lead con lo que los workers ya leyeron y quita la ventaja del contexto fresco.

## Enseñado en

La [lección del patrón supervisor](../../../phases/16-multi-agent-and-swarms/05-supervisor-orchestrator-pattern/) construye al lead y a los workers en paralelo y reporta la ganancia medida.