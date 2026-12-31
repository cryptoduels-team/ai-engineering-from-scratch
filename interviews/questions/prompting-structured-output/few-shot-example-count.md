---
id: few-shot-example-count
title: How many examples go in the prompt, and which ones
card: prompting-structured-output
kind: tradeoff
level: 2
roles: [applied-ai-engineer, ai-developer-relations-engineer, forward-deployed-ai-engineer]
rounds: [screen, ml-depth]
tags: [few-shot, example-selection, context-budget, classification]
minutes: 7
lessons: [phases/11-llm-engineering/02-few-shot-cot, phases/11-llm-engineering/01-prompt-engineering, phases/11-llm-engineering/15-prompt-caching]
manuals: []
practice: []
cheatsheet: [prompt-engineering]
related: [prompting-structured-output/cot-when-it-hurts]
updated: 2026-11-03
---

Un prompt de clasificación tiene ocho etiquetas de salida. Un ingeniero quiere veinte ejemplos en el prompt para estar seguro, otro quiere ninguno y una instrucción más larga. ¿Cuántos ejemplos incluyes, cuáles, y qué lo decide?

## Respuesta corta

De tres a cinco para la mayoría de las tareas, y para un clasificador con muchas etiquetas un ejemplo por etiqueta, así que ocho aquí. Escoge ejemplos semánticamente cercanos a la entrada y que cubran cada etiqueta, porque los ejemplos similares superan a los aleatorios por 5 a 15 por ciento en clasificación. Por debajo de tres el modelo tiene demasiado poca señal para extraer el patrón; por encima de cinco pagas tokens de contexto en cada llamada por retornos decrecientes.

## Respuesta completa

### Los ejemplos son instrucciones comprimidas

En vez de describir el formato, lo muestras. En vez de explicar el razonamiento, lo demuestras. El modelo reconoce un patrón más confiablemente de lo que interpreta una regla abstracta. En tareas simples de sentimiento, zero-shot y few-shot quedan dentro del 2 por ciento uno de otro; en aritmética multi-paso y razonamiento simbólico los ejemplos añaden 10 a 25 por ciento.

### Qué ejemplos

1. **Similitud semántica.** Escoge los ejemplos más cercanos a la entrada en el espacio de embeddings. En tiempo de request esto significa un pool de ejemplos etiquetados y una selección de vecino más cercano por consulta.
2. **Diversidad de etiquetas.** Cubre cada categoría de salida, o el modelo nunca ve que una etiqueta existe.
3. **Match de dificultad.** Casa la complejidad del problema objetivo.

### El costo

Few-shot añade 200 a 500 tokens a cada llamada. Dos cosas lo mantienen barato. Sostén el conteo en la rodilla, tres a cinco. Y si los ejemplos son un set fijo, ponlos en la parte estable del prompt, después del mensaje de sistema y las definiciones de herramientas y antes de cualquier cosa que cambie por solicitud, para que un prefijo cache los sirva a la tasa con descuento. Los ejemplos escogidos por consulta por vecino más cercano cambian entre solicitudes, y un prefijo cache se detiene en el primer token que difiere. Pon esos por debajo del breakpoint del cache: el mensaje de sistema y las definiciones de herramientas por encima de ellos aún hit, y los ejemplos pagan la tasa completa.

### Cuándo gana zero-shot

Preguntas factuales simples, tareas creativas donde los ejemplos restringen la salida, y tareas donde encontrar buenos ejemplos es más difícil que escribir una buena instrucción. La lección de prompt engineering aún recomienda dos o tres ejemplos para un prompt que tiene que comportarse igual entre proveedores, porque los ejemplos transfieren mejor que las instrucciones solas.

## Preguntas de seguimiento

- **Nivel 2:** ¿Cuándo gana zero-shot? Esperado: preguntas factuales simples, tareas creativas donde los ejemplos restringen, y tareas donde buenos ejemplos son más difíciles de encontrar que una buena instrucción.
- **Nivel 2:** ¿Qué hacen los ejemplos que una instrucción no? Esperado: muestran el formato y el razonamiento en vez de describirlos, y el modelo reconoce un patrón mostrado más confiablemente de lo que interpreta una regla.
- **Nivel 3:** ¿Cómo escoges los ejemplos en tiempo de solicitud? Esperado: embebe un pool etiquetado y selecciona los ejemplos más cercanos a la entrada manteniendo la cobertura de etiquetas; la lección midió una ganancia de 5 a 15 por ciento sobre la selección aleatoria.
- **Nivel 3:** Los ejemplos cuestan 200 a 500 tokens en cada llamada. ¿Cómo lo contienes? Esperado: mantén el conteo en tres a cinco; coloca un set fijo de ejemplos en el prefijo estable para que el prompt cache los sirva a la tasa con descuento, y coloca los ejemplos escogidos por consulta por debajo del breakpoint, porque cambian en cada solicitud.

## Respuestas incorrectas

- "Más ejemplos siempre son más seguros." Por encima de cinco los retornos disminuyen y cada ejemplo cuesta contexto en cada llamada.
- "Los ejemplos aleatorios están bien, el modelo generaliza." Los ejemplos similares superan a los aleatorios por 5 a 15 por ciento en clasificación.
- "Describe las etiquetas en detalle y sáltate los ejemplos." Para una tarea sensible al formato con muchas etiquetas, los ejemplos transfieren el patrón mejor que una descripción, y entre proveedores también.

## Enseñado en

La lección de [few-shot y chain-of-thought](../../../phases/11-llm-engineering/02-few-shot-cot/) da los conteos y los principios de selección, la lección de [prompt engineering](../../../phases/11-llm-engineering/01-prompt-engineering/) recomienda ejemplos para prompts cross-provider, y la lección de [prompt caching](../../../phases/11-llm-engineering/15-prompt-caching/) los coloca en el prefijo cacheable.