---
id: tool-budget-fifty-tools
title: What fifty tool definitions cost on every call
card: prompting-structured-output
kind: estimate
level: 3
roles: [agentic-ai-engineer, applied-ai-engineer, forward-deployed-ai-engineer]
rounds: [system-design, screen]
tags: [context-engineering, tool-pruning, token-budget, estimate]
minutes: 9
lessons: [phases/11-llm-engineering/05-context-engineering]
manuals: []
practice: []
cheatsheet: [context-engineering]
related: [prompting-structured-output/lost-in-the-middle-order, prompting-structured-output/tool-description-is-a-prompt]
updated: 2026-11-03
---

Un asistente de código expone 50 tools, cada una definida con un nombre, una descripción y un esquema de parámetros. Estima cuánto cuestan las definiciones de herramientas en cada llamada, y di cómo recortarías ese costo sin remover una sola tool del producto.

## Respuesta corta

Cada definición cuesta 50 a 200 tokens, así que 50 tools a 150 tokens cada una son 7,500 tokens antes de que la conversación empiece, repetidos en cada llamada. Clasifica la intención de la consulta e incluye solo las herramientas que coinciden con ella; la lección pone la reducción en 60 a 80 por ciento, desde unos 8,000 tokens hasta unos 1,000. El producto conserva cada herramienta; solo la lista de definiciones por llamada cambia.

## Respuesta completa

### El conteo en el contexto

El desglose de la lección para un asistente de código: system prompt 500 tokens, definiciones de herramientas para 50 tools 8,000, documentación recuperada 4,000, historial para diez turnos 6,000, la consulta 200, y un presupuesto de generación de 4,000, para un total de 22,700 tokens. El block de herramientas es el ítem más grande, y a diferencia del historial no depende de qué tan larga ha sido la conversación.

### Por qué se repite

Las definiciones viven en el contexto, así que una conversación de 50 turnos paga el block completo 50 veces. Cada token de él también desplaza un token que podría llevar señal, que es el punto de context engineering: la ventana es un recurso escaso, no un dump.

### Poda sin remover

1. Clasifica la intención de la consulta. La lección lo hace con listas de keywords por intención: código, calendario, email, investigación, datos.
2. Etiqueta cada herramienta con las categorías a las que sirve.
3. Incluye las herramientas cuyas categorías corresponden a las intenciones, en orden, hasta que se alcance un presupuesto de tokens; el selector de la lección se detiene en 2,000 tokens.
4. Una pregunta de código nunca ve las herramientas de calendario, y una pregunta de scheduling nunca ve las herramientas de file system.

### Revisa el costo de equivocarse

Podar arriesga dejar fuera una herramienta que el clasificador no predijo. El ejercicio de la lección mide el éxito de tarea con 5, 10, 20 y 50 tools incluidas y compara las curvas; una puntuación de prioridad por herramienta, llenado en orden descendente hasta que el presupuesto se gasta, es el refinamiento sobre un incluir o excluir binario.

## Preguntas de seguimiento

- **Nivel 3:** ¿Por qué se repite el costo? Esperado: las definiciones se sientan en el contexto en cada llamada, así que una conversación de 50 turnos paga el block completo 50 veces.
- **Nivel 3:** ¿Cómo escoge la lección qué tools enviar? Esperado: clasificación de intención por keyword sobre la consulta, luego las herramientas cuyas categorías coinciden, añadidas hasta que se alcance un presupuesto de 2,000 tokens.
- **Nivel 4:** ¿Qué arriesga podar, y cómo lo revisas? Esperado: una herramienta necesaria dejada fuera por una consulta mal leída; mide el éxito de tarea con 5, 10, 20 y 50 tools incluidas y observa los misses por intención.
- **Nivel 4:** ¿Cómo se comparan los 7,500 tokens con el resto del desglose de la lección? Esperado: el desglose totaliza 22,700 tokens, y el block de herramientas a unos 8,000 es el ítem más grande, por delante del historial en 6,000 y el texto recuperado en 4,000.

## Respuestas incorrectas

- "Los tokens son baratos, envía las 50." Es el block más grande en el desglose de la lección y se repite en cada llamada; además desplaza contexto que lleva señal.
- "Acorta cada descripción a una palabra." Entonces el modelo no puede distinguir las herramientas; poda por relevancia y mantén cada descripción precisa.
- "Remueve las tools poco usadas del producto." El producto no tiene por qué cambiar; la lista de definiciones por llamada sí.

## Enseñado en

La lección de [context engineering](../../../phases/11-llm-engineering/05-context-engineering/) da el desglose de tokens, los números de poda de tools y el selector dinámico de tools.