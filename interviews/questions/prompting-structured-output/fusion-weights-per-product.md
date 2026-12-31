---
id: fusion-weights-per-product
title: Tune a three-store memory for three products
card: prompting-structured-output
kind: design
level: 4
roles: [agentic-ai-engineer, applied-ai-engineer, forward-deployed-ai-engineer]
rounds: [system-design]
tags: [agent-memory, hybrid-memory, fusion-scoring, scope]
minutes: 15
lessons: [phases/14-agent-engineering/09-hybrid-memory-mem0, phases/14-agent-engineering/07-memory-virtual-context-memgpt]
manuals: []
practice: []
cheatsheet: [context-engineering]
related: [prompting-structured-output/take-home-two-tier-memory, prompting-structured-output/sleep-time-consolidation]
updated: 2026-11-03
---

Tú posees la capa de memoria para tres productos en una sola plataforma: un asistente de chat de consumidor, un agente de revisión de compliance y un agente de recuperación de investigación. El sistema de memoria corre un vector store, un key-value store y un graph store en paralelo y fusiona sus resultados. ¿Cómo configuras la fusión para cada producto, y qué error de scoping te conseguiría un page?

## Respuesta corta

El score fusionado es una suma ponderada de relevancia, importancia y recencia, y los pesos se ajustan por producto: recencia arriba para el asistente de chat, importancia arriba para el agente de compliance, relevancia arriba para el agente de recuperación. Cada store gana una clase de consulta que las otras pierden, así que los pesos dirigen qué clase domina sin soltar un store. El error que pagea es una fuga de scope: cada escritura escoge el scope de usuario, de sesión o de agente, y una recuperación que mezcla scopes sin pesos por scope le cuenta a un usuario sobre el proyecto de otro usuario.

## Respuesta completa

### Por qué tres stores

| Clase de query | Ejemplo | Ganador |
|---|---|---|
| Similitud semántica | de qué hablamos sobre drift la semana pasada | vector |
| Búsqueda de hecho | el número de teléfono del usuario | key-value, con clave en usuario, tipo de hecho y entidad |
| Razonamiento de relación | qué clientes comparten una entidad de facturación | graph, como aristas tipadas |

Un solo store está mal para dos de las tres clases. Una escritura extrae hechos del texto y escribe cada uno en los tres stores; una búsqueda corre los tres y fusiona.

### La fusión

La puntuación es `w_relevance * relevance + w_importance * importance + w_recency * recency`. La relevancia es el coseno, el match exacto de clave o el peso del path en el graph. La importancia se etiqueta en la escritura o se aprende. La recencia decae con el tiempo desde la última escritura o lectura. Es una suma ponderada y no una jerarquía, porque una jerarquía haría que dos de las tres clases esperen en el store equivocado.

| Producto | Peso a subir | Por qué |
|---|---|---|
| Asistente de chat | recencia | los últimos turnos importan más |
| Agente de compliance | importancia | nombres, ids y políticas superan al chatter |
| Agente de recuperación | relevancia | decide la pregunta, no el reloj |

### Verdad temporal para compliance

Cuando un hecho nuevo contradice una arista del graph, la arista vieja se marca inválida y nunca se borra. Una pregunta sobre qué era verdadero en marzo traversea las aristas válidas en ese momento. El agente de compliance depende de esto.

### La regla de scope

Cada escritura escoge un scope: la memoria de usuario persiste entre sesiones, la memoria de sesión vive en un thread, la memoria de agente es por instancia. La recuperación puede leer entre scopes con pesos por scope, pero una búsqueda que los mezcla sin pensar es como un asistente le cuenta a un usuario sobre el proyecto de otro usuario.

### Mantenimiento que escala con el corpus

- Los resultados del vector derivan a medida que el corpus crece; re-embebe los registros más usados en un schedule.
- El set de tipos del key-value crece a medida que los equipos añaden tipos; audítalo trimestralmente.
- Un extractor ruidoso añade docenas de aristas por mensaje; pon un tope a las escrituras de graph por add y suelta las aristas de baja confianza.

## Preguntas de seguimiento

- **Nivel 3:** ¿Qué clase de query gana cada store? Esperado: vector para similitud semántica, key-value para una búsqueda de hecho, graph para razonamiento de relación.
- **Nivel 4:** ¿Por qué una suma ponderada y no vector primero con fallbacks? Esperado: cada store gana una clase distinta; una jerarquía hace que dos de tres clases esperen en el store equivocado.
- **Nivel 4:** El agente de compliance pregunta qué era verdadero en marzo. ¿Qué store responde, y cómo? Esperado: el graph, traverseando las aristas válidas en ese momento; las aristas contradictorias se marcan inválidas y se conservan.
- **Nivel 4:** ¿Qué falla crece con el corpus, y cuál es el mantenimiento? Esperado: la deriva de embeddings en el vector store; re-embebe los registros más usados periódicamente, audita el set de tipos del key-value trimestralmente, y pon un tope a las escrituras de graph por add.

## Respuestas incorrectas

- "Un vector store basta, los embeddings capturan todo." Una búsqueda de hecho es wasteful en un vector store y una consulta de relación es imposible en uno.
- "Fija los pesos una vez para la plataforma." El chat quiere recencia, compliance quiere importancia, retrieval quiere relevancia; una sola setting está mal para dos de los tres.
- "Borra el hecho viejo cuando uno nuevo lo contradice." Márcalo inválido y consérvalo, o la consulta temporal pierde su historial.

## Enseñado en

La lección de [memoria híbrida](../../../phases/14-agent-engineering/09-hybrid-memory-mem0/) da los tres stores, la fórmula de fusión, la taxonomía de scope y la lista de mantenimiento, y la lección de [contexto virtual](../../../phases/14-agent-engineering/07-memory-virtual-context-memgpt/) sitúa el patrón entre los tipos de memoria.