---
id: tool-description-is-a-prompt
title: Tool descriptions decide which tool gets called
card: prompting-structured-output
kind: concept
level: 2
roles: [agentic-ai-engineer, applied-ai-engineer, ai-developer-relations-engineer]
rounds: [screen, ml-depth]
tags: [function-calling, tool-schema, tool-choice, error-handling]
minutes: 7
lessons: [phases/11-llm-engineering/09-function-calling]
manuals: []
practice: [tool-call-parser]
cheatsheet: [tool-calling]
related: [prompting-structured-output/structured-output-vs-function-call, prompting-structured-output/tool-call-security-rules]
updated: 2026-11-03
---

Un agente tiene ocho tools y sigue llamando la equivocada. Las descripciones de las herramientas son de una o dos palabras cada una, como "gets weather". ¿Qué hace la descripción, y cómo reescribirías una?

## Respuesta corta

El modelo lee la descripción para decidir cuándo y cómo llamar la herramienta, así que la descripción es un prompt para la selección de herramienta. Reescríbela como una oración completa que diga qué hace la herramienta y qué devuelve, por ejemplo que obtiene el clima actual de una ciudad y devuelve la temperatura en Celsius y las condiciones, y describe cada parámetro con un valor de ejemplo y un enum donde el conjunto es cerrado. Luego valida los argumentos contra el esquema antes de que nada se ejecute.

## Respuesta completa

### Qué ve el modelo

Una definición de herramienta es un contrato JSON Schema: un nombre, una descripción, y los parámetros con sus tipos, sus propias descripciones, y la lista de requeridos. El modelo nunca ve tu código. Escoge una herramienta y llena los argumentos desde este texto solo, así que una descripción vaga produce una selección peor que una precisa, y un parámetro con un ejemplo como un nombre de ciudad se llena más confiablemente que un string pelado.

### Más allá de la descripción

- **Elección de herramienta.** Auto deja que el modelo decida. Required fuerza al menos una llamada, lo que detiene al modelo de adivinar cuando sabes que se necesita un lookup. Una herramienta con nombre fuerza esa, para ruteo cuando la lógica upstream ya sabe.
- **Llamadas paralelas.** Dos ciudades en una pregunta pueden volver como dos llamadas en un turno; ejecuta ambas y devuelve ambos resultados.
- **Errores estructurados.** Devuelve las fallas como resultados con un mensaje, un código y sugerencias, como la ciudad no encontrada y los nombres más cercanos. Los modelos se autocorrigen con errores estructurados y no con errores vacíos o genéricos.
- **Un presupuesto de llamadas.** Fija un máximo de 10 a 20 llamadas por conversación para que un bucle no se desmande.

### Mídelo

Escribe un set de consultas con la herramienta esperada para cada una; el ejercicio de la lección usa 30. Corre la selección y reporta la porción que escogió la herramienta correcta, y lista los pares que se confunden.

## Preguntas de seguimiento

- **Nivel 2:** ¿Dónde más ayuda una descripción besides la herramienta misma? Esperado: en cada parámetro, con un valor de ejemplo y un enum donde el conjunto es cerrado, para que los argumentos salgan bien.
- **Nivel 2:** El modelo aún adivina en vez de llamar una herramienta cuando debería. ¿Qué setting cambia eso? Esperado: tool choice en required, o en una herramienta con nombre cuando la lógica upstream ya sabe cuál.
- **Nivel 3:** ¿Cómo pruebas que la reescritura funcionó? Esperado: un set de consultas de test con nombres de tool esperados, 30 en la lección, la porción que selecciona la herramienta correcta, y los pares confundidos listados.
- **Nivel 3:** Una herramienta falla. ¿Qué debería devolver para que el modelo se recupere? Esperado: un error estructurado con un mensaje, un código y sugerencias, no una excepción ni una respuesta vacía.

## Respuestas incorrectas

- "El modelo infiere el propósito desde el nombre de la función." Lee la descripción; una vaga produce una selección peor que una oración completa.
- "Describe cada tool en un párrafo para estar seguro." Las definiciones viajan con cada solicitud; una oración precisa más descripciones de parámetros es el objetivo.
- "Deja que el modelo llame cualquier función por nombre." La regla de la lección es un allowlist de las herramientas que tú defines, nunca una herramienta genérica de execute-by-name.

## Enseñado en

La lección de [function calling](../../../phases/11-llm-engineering/09-function-calling/) da el contrato de definición de tool, los modos de tool choice, los errores estructurados y el ejercicio de precisión de selección.