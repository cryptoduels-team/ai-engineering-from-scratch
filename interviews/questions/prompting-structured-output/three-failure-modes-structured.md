---
id: three-failure-modes-structured
title: The three ways a structured output call fails
card: prompting-structured-output
kind: concept
level: 2
roles: [applied-ai-engineer, agentic-ai-engineer, forward-deployed-ai-engineer]
rounds: [screen, ml-depth]
tags: [structured-outputs, refusal, retry, strict-mode]
minutes: 7
lessons: [phases/13-tools-and-protocols/04-structured-output, phases/11-llm-engineering/03-structured-outputs]
manuals: []
practice: []
cheatsheet: [structured-outputs]
related: [prompting-structured-output/json-mode-is-not-a-schema, prompting-structured-output/design-extraction-with-refusals]
updated: 2026-11-03
---

Un servicio de extracción convierte emails de órdenes de compra en registros tipados. Nombra las maneras en que una llamada de salida estructurada puede fallar, di cuáles de ellas desaparecen bajo enforcement estricto de esquema, y describe cómo debería tratar el código lo que queda.

## Respuesta corta

Tres maneras: un error de parseo, donde la salida no es JSON; una violación de esquema, donde analiza pero rompe un tipo, un campo requerido, un enum o un rango; y un rechazo, donde el modelo decide que la entrada no calza con el esquema. El enforcement estricto remueve las dos primeras por construcción para una respuesta que termina. El rechazo se queda, y debe ser un resultado tipado que el código registra y devuelve, nunca un reintento. Una respuesta cortada en el límite de tokens aún puede fallar el parseo, así que revisa el stop reason antes de leer la salida.

## Respuesta completa

### Tres enfoques, tres perfiles de falla

1. **Pide JSON por prompt.** Funciona el 85 a 95 por ciento del tiempo en un modelo frontier. Falla de seis maneras: una llave faltante, una coma final, tipos equivocados, campos inventados, truncación en el límite de tokens, y prosa filtrada como "here is your JSON".
2. **Valida después de la generación.** Genera libremente, analiza, valida contra el esquema, y en caso de falla inyecta el error y reintenta. Confiable pero pagas cada retry.
3. **Decoding restringido.** El proveedor enmascara tokens inválidos en tiempo de decode, así que una salida terminada analiza y valida por construcción. La falla del lado del modelo colapsa a un modo, el rechazo; una respuesta cortada en el límite de tokens y un error de solicitud aún necesitan su propio path de error.

### El bucle de retry, cuando estás fuera del modo estricto

```text
generate -> parse -> validate -> if fail, inject the error and retry, at most 3 times
```

Un reintento usualmente basta. Tres atrapa los flakes de modelos débiles. Más de tres significa que el esquema o el prompt están mal para algunas entradas, y el arreglo está allí, no en un cuarto intento. El validador debería devolver una lista de errores tipados con un path y un mensaje por cada falla, que es la shape que el prompt de retry necesita.

### La rama del rechazo

El modelo declina porque la entrada no calza, por ejemplo el email era un poema y no una orden, o por una razón de seguridad. El rechazo lleva la razón. Logéalo, devuélvelo tipado, y no lo reintentes. La lección también usa los rechazos como señal de seguridad aguas abajo.

### Una setting de esquema que importa

`additionalProperties: false` prohíbe los campos que el esquema no nombró, que es como el modo estricto cierra la puerta a los campos inventados. El modo estricto lo requiere en todas partes.

## Preguntas de seguimiento

- **Nivel 2:** ¿Cuántos retries, y qué te dice necesitar más? Esperado: como máximo tres; uno usualmente basta, y más allá de tres el esquema o el prompt están mal para algunas entradas.
- **Nivel 2:** ¿Por qué la rama del rechazo no debe reintentar? Esperado: el modelo declinó por una razón, a menudo fit o seguridad; un reintento desperdicia costo y puede empujar una extracción equivocada.
- **Nivel 3:** ¿Qué necesita el prompt de retry del validador? Esperado: una lista de errores tipados con un path y un mensaje por falla, para que el modelo sepa qué campo arreglar.
- **Nivel 3:** ¿Qué setting de esquema bloquea los campos inventados? Esperado: additional properties en false, que el modo estricto requiere en todas partes.

## Respuestas incorrectas

- "Un rechazo es una llamada fallida, reintentalo." Es un resultado de primera clase con una razón adjunta; logéalo y devuélvelo tipado.
- "El modo estricto remueve toda falla." Remueve errores de parseo y violaciones de esquema para una respuesta terminada; los rechazos, las respuestas truncadas y los valores equivocados con el tipo correcto quedan.
- "Reintenta hasta que valide." Pasados tres reintentos el costo crece y el esquema es el problema real.

## Enseñado en

La lección de [salida estructurada](../../../phases/13-tools-and-protocols/04-structured-output/) nombra los tres modos de falla, el patrón de retry y la rama del rechazo, y la lección de [salidas estructuradas](../../../phases/11-llm-engineering/03-structured-outputs/) cubre la validación con feedback de error.