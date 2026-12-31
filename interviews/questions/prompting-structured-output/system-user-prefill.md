---
id: system-user-prefill
title: The three parts of a chat call and the prefill trick
card: prompting-structured-output
kind: concept
level: 1
roles: [applied-ai-engineer, ai-developer-relations-engineer, forward-deployed-ai-engineer]
rounds: [screen, ml-breadth]
tags: [system-prompt, prefill, prompt-anatomy, constraints]
minutes: 6
lessons: [phases/11-llm-engineering/01-prompt-engineering]
manuals: []
practice: []
cheatsheet: [prompt-engineering]
related: [prompting-structured-output/json-mode-is-not-a-schema]
updated: 2026-11-03
---

Recuérrreme las tres partes de una llamada a una API de chat y para qué sirve cada una. Luego dime cómo conseguirías que un modelo devuelva un objeto JSON sin preámbulo, sin una API de salida estructurada.

## Respuesta corta

El mensaje de sistema fija identidad, reglas y restricciones de salida, y persiste entre turnos. El mensaje de usuario lleva la tarea y cambia cada turno. El assistant prefill arranca la respuesta del modelo por él, así que un prefill de una llave de apertura hace que el modelo continúe como JSON sin preámbulo, en los proveedores que aceptan un turno parcial de assistant.

## Respuesta completa

### Las tres partes

| Parte | Rol | Vida |
|---|---|---|
| Mensaje de sistema | identidad, reglas de comportamiento, reglas de salida; el modelo lo trata como el contexto de mayor prioridad | persiste entre turnos |
| Mensaje de usuario | la tarea o la pregunta | cambia cada turno |
| Assistant prefill | los primeros caracteres de la respuesta, escritos por ti | un turno |

Sin un mensaje de sistema, el mensaje de usuario está under-constrained y el modelo llena los huecos con suposiciones.

### El prefill

Envía un mensaje final con el rol de assistant y el contenido `{`. El modelo continúa desde ahí, así que la respuesta es el resto del objeto, y tu código pone la llave de vuelta al frente. Sin preámbulo, sin code fence. Donde el proveedor no acepta un turno parcial de assistant, usa su modo de salida estructurada en su lugar.

### Escribe la instrucción, no el deseo

Las reglas de la lección para una instrucción clara: nombra el formato, la longitud, la audiencia, qué incluir y qué excluir, y da un ejemplo de la salida. Tres tipos de restricción funcionan: las negativas que remueven regiones del espacio de salida, las positivas que garantizan una estructura en cada respuesta, y las condicionales que manejan casos borde.

### No sobre-constrainas

Un system prompt de 2,000 palabras de reglas le deja menos espacio al modelo para la tarea. La lección mantiene la mayoría de los system prompts bajo 500 tokens, y los revisa por contradicciones, porque cuando dos reglas entran en conflicto el modelo escoge una al azar.

## Preguntas de seguimiento

- **Nivel 1:** ¿Por qué el mensaje de sistema viene primero? Esperado: el modelo le da la mayor prioridad, y se queda constante mientras los turnos de usuario cambian.
- **Nivel 2:** ¿Qué ahorra el prefill comparado con una instrucción de responder en JSON? Esperado: el preámbulo y el code fence; la respuesta empieza dentro del objeto, así que el analizador ve JSON desde el primer carácter.
- **Nivel 2:** Tu system prompt ha crecido a 2,000 palabras de reglas. ¿Qué dice la lección? Esperado: sobre-constraining; el modelo gasta su capacidad en las reglas en vez de la tarea, y la mayoría de las tareas quiere un system prompt bajo 500 tokens.
- **Nivel 3:** ¿Cómo escribes un prompt que se comporte igual en varios proveedores? Esperado: inglés simple, un formato explícito, delimitadores estilo XML, las instrucciones al inicio y al final, temperatura cero mientras testeas, y dos o tres ejemplos.

## Respuestas incorrectas

- "El mensaje de sistema es solo el primer mensaje de usuario." Se procesa con una prioridad más alta y persiste mientras los turnos de usuario cambian.
- "Un prefill funciona en cada proveedor." Solo algunos aceptan un turno parcial de assistant; en los demás usa el modo de salida estructurada.
- "Más reglas en el system prompt significan más control." Pasado un punto el modelo gasta su capacidad en las reglas; la lección mantiene la mayoría de los system prompts bajo 500 tokens.

## Enseñado en

La lección de [prompt engineering](../../../phases/11-llm-engineering/01-prompt-engineering/) da la anatomía de una llamada, el prefill y las reglas para instrucciones claras.