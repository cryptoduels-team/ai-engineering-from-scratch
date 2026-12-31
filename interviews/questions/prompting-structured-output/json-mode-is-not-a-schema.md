---
id: json-mode-is-not-a-schema
title: What JSON mode guarantees and what it does not
card: prompting-structured-output
kind: concept
level: 1
roles: [applied-ai-engineer, agentic-ai-engineer, ai-developer-relations-engineer]
rounds: [screen, ml-breadth]
tags: [json-mode, json-schema, strict-mode, constrained-decoding]
minutes: 6
lessons: [phases/11-llm-engineering/03-structured-outputs, phases/05-nlp-foundations-to-advanced/20-structured-outputs-constrained-decoding, phases/13-tools-and-protocols/04-structured-output]
manuals: []
practice: []
cheatsheet: [structured-outputs]
related: [prompting-structured-output/three-failure-modes-structured, prompting-structured-output/schema-valid-value-wrong]
updated: 2026-11-03
---

Un compañero activó el JSON mode del proveedor y dice que la salida de extracción está ahora garantizada. ¿Qué garantiza el JSON mode, qué no, y qué activas en su lugar?

## Respuesta corta

El JSON mode garantiza que una salida terminada analiza, nada más; una respuesta cortada en el límite de tokens aún puede fallar, así que revisa primero el finish reason. No garantiza tus claves, tus tipos, tus valores de enum ni la ausencia de campos extra. Activa el modo de esquema, donde el proveedor toma un JSON Schema y restringe el decoding a él, y mantén una verificación de tu lado sobre los valores que un esquema no puede juzgar.

## Respuesta completa

### Cuatro niveles de control

| Nivel | Garantía | Falla típica |
|---|---|---|
| Un prompt que dice "responde en JSON" | ninguna; cerca de 90 por ciento válido | code fences, texto de preámbulo, truncación, estructura equivocada |
| JSON mode | sintaxis válida | keys extra, tipos equivocados, campos faltantes |
| Modo de esquema | la salida conforms a tu schema | un valor equivocado con el tipo correcto, o un rechazo |
| Decoding restringido | cada token es válido para el esquema | lo mismo que el modo de esquema; así se construye el modo de esquema |

La lección de decoding restringido es contundente sobre esto: el JSON mode puro garantiza JSON válido, no JSON que sea válido para tu caso de uso, así que siempre proporciona un esquema completo.

### Qué te pide el modo de esquema estricto

La lección de salida estructurada lista las reglas del modo estricto: cada propiedad aparece en `required`, `additionalProperties` es false en todas partes, y no hay una referencia sin resolver. Un esquema que rompe estas se rechaza en tiempo de solicitud con un 400.

### Qué se queda contigo

Bajo el enforcement estricto dos fallas desaparecen para una respuesta que termina, el error de parseo y la violación de esquema. Una respuesta cortada en el límite de tokens aún puede fallar el parseo, así que revisa el finish reason antes de leerla. Dos más quedan. El modelo puede rechazar cuando la entrada no calza con el esquema, lo que tu código trata como un resultado tipado. Y el modelo puede llenar un campo con un valor que tiene el tipo correcto y el contenido equivocado; ninguna capa de formato ve eso.

## Preguntas de seguimiento

- **Nivel 1:** ¿Qué falla queda bajo el modo de esquema estricto? Esperado: un rechazo, cuando el modelo decide que la entrada no calza con el esquema; trátalo como un resultado tipado, y dirige una respuesta cortada en el límite de tokens al path de error.
- **Nivel 2:** ¿Qué exige el modo estricto del esquema? Esperado: cada propiedad requerida, additional properties prohibidas, sin referencias sin resolver; de otro modo la solicitud se rechaza con un 400.
- **Nivel 2:** La salida calza con el esquema y el precio está mal. ¿Qué capa falló? Esperado: ninguna de las capas de formato; el valor está inventado, y solo una verificación semántica o un eval lo atrapa.
- **Nivel 3:** Un campo a veces es desconocido en el texto fuente. ¿Cómo escribes el esquema? Esperado: permite null o un sentinel; una gramática que fuerza un valor hace que el modelo invente uno, como una fecha.

## Respuestas incorrectas

- "El JSON mode significa que las keys matchean mi modelo." Solo garantiza sintaxis; keys extra, tipos equivocados y campos faltantes aún suceden.
- "Añadir 'responde en JSON válido' al prompt es lo mismo." Un enfoque solo-prompt es de cerca de 90 por ciento confiable y falla con fences, preámbulos y truncación.
- "Con el modo de schema puedo soltar la validación." Un esquema no puede atrapar un valor equivocado con el tipo correcto; mantén una verificación semántica.

## Enseñado en

La lección de [salidas estructuradas](../../../phases/11-llm-engineering/03-structured-outputs/) expone los cuatro niveles, la lección de [decoding restringido](../../../phases/05-nlp-foundations-to-advanced/20-structured-outputs-constrained-decoding/) advierte contra el JSON mode sin schema, y la lección de [salida estructurada](../../../phases/13-tools-and-protocols/04-structured-output/) da las reglas del modo estricto.