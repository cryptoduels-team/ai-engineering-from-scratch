---
id: answer-before-reasoning
title: Valid JSON, worse accuracy, and the field order to blame
card: prompting-structured-output
kind: debug
level: 2
roles: [applied-ai-engineer, agentic-ai-engineer]
rounds: [debugging, ml-depth]
tags: [constrained-decoding, schema-design, field-order, reasoning]
minutes: 8
lessons: [phases/05-nlp-foundations-to-advanced/20-structured-outputs-constrained-decoding, phases/11-llm-engineering/03-structured-outputs]
manuals: []
practice: []
cheatsheet: [structured-outputs]
related: [prompting-structured-output/json-mode-is-not-a-schema, prompting-structured-output/read-the-constrained-decoder]
updated: 2026-11-03
---

Un clasificador usa decoding restringido con un esquema de dos campos, `answer` y `reasoning`, en ese orden. La salida siempre es JSON válido y la precisión es peor que la de la versión de texto libre. ¿Qué está mal?

## Respuesta corta

El orden de los campos. El modelo se compromete con la respuesta antes de escribir ningún razonamiento, así que los tokens de razonamiento nunca dan forma a la respuesta, y pierdes la ganancia que da el paso a paso. Pon `reasoning` primero y `answer` al final; el esquema sigue siendo válido, y ningún validador señalará jamás la diferencia, porque el orden es lógica y no formato.

## Respuesta completa

### La trampa

La lección de decoding restringido la llama la trampa que te cuesta. Con `answer` primero, el modelo escribe el token de decisión en la primera posición donde la gramática lo permite, y el razonamiento que sigue es una historia sobre una elección ya hecha. Con `reasoning` primero, la cadena viene antes de la decisión, y el token de decisión está condicionado en ella. Ambos documentos validan. Solo uno es correcto.

La habilidad de la lección rechaza cualquier diseño que ponga un campo `answer` o `decision` antes de los campos de razonamiento.

### Vecinos del mismo error

| Elección de esquema | Qué sale mal | Arreglo |
|---|---|---|
| Un patrón estricto para un valor que puede faltar, como una fecha | el modelo inventa un valor para satisfacer la gramática | permite null o un sentinel |
| Un campo dejado opcional que importa | el modelo lo omite cuando es incómodo | hazlo requerido y permite null, para que la ausencia sea explícita |
| Anidar cuatro niveles o más | cada nivel es un lugar más donde perder la estructura | aplana |
| Un enum con miles de opciones | la gramática compila lento o hace timeout | predice primero una lista corta de candidatos, luego restringe a ella |

### Por qué la respuesta sin restricciones hizo mejor

Una respuesta de texto libre tiende a explicar antes de concluir, así que tenía la cadena por accidente. El esquema restringido la removió. El arreglo la restaura a propósito.

## Preguntas de seguimiento

- **Nivel 2:** ¿Por qué ningún validador puede atrapar esto? Esperado: ambos órdenes son válidos contra el esquema; el daño está en lo que el modelo ha visto cuando escribe el token de respuesta.
- **Nivel 2:** El esquema fuerza un patrón de fecha y el modelo llena fechas que no están en el texto. ¿Cuál es ese error relacionado? Esperado: una gramática demasiado estricta para datos faltantes; permite null o un sentinel para que el modelo no invente un valor.
- **Nivel 3:** Un campo es opcional y el modelo lo deja fuera cuando importa. ¿Qué cambias? Esperado: hazlo requerido y permite null, para que el modelo tenga que enunciar que el valor falta.
- **Nivel 3:** El esquema anida cuatro niveles y suben los errores. ¿Qué haces? Esperado: aplana, porque cada nivel de anidación es un lugar más donde perderle el rastro a la estructura.

## Respuestas incorrectas

- "El decoding restringido garantiza una salida correcta." Garantiza la shape; la lección muestra JSON válido con una respuesta equivocada.
- "El orden no importa en JSON." Sí le importa al parser; le importa al modelo, que escribe los campos en orden.
- "Añade una verificación de que el razonamiento sostiene la respuesta." Eso es un eval, no un arreglo; el arreglo es generar el razonamiento primero.

## Enseñado en

La lección de [decoding restringido](../../../phases/05-nlp-foundations-to-advanced/20-structured-outputs-constrained-decoding/) nombra la trampa del orden de campos y la trampa de la gramática estricta, y la lección de [salidas estructuradas](../../../phases/11-llm-engineering/03-structured-outputs/) cubre la profundidad de anidación y los campos opcionales.