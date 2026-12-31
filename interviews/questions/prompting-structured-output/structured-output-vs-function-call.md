---
id: structured-output-vs-function-call
title: Typed data or an action, and why the difference matters
card: prompting-structured-output
kind: tradeoff
level: 2
roles: [applied-ai-engineer, agentic-ai-engineer, ai-developer-relations-engineer]
rounds: [screen, system-design]
tags: [structured-outputs, function-calling, tool-use, json-schema]
minutes: 7
lessons: [phases/11-llm-engineering/09-function-calling, phases/11-llm-engineering/03-structured-outputs]
manuals: []
practice: []
cheatsheet: [structured-outputs, tool-calling]
related: [prompting-structured-output/tool-description-is-a-prompt, prompting-structured-output/json-mode-is-not-a-schema]
updated: 2026-11-03
---

Necesitas dos cosas del mismo modelo: un resumen tipado de un ticket de soporte, y la capacidad de buscar la cuenta del cliente durante la conversación. Un compañero quiere construir ambas como herramientas. ¿Qué mecanismo calza con cada una, y por qué importa la distinción?

## Respuesta corta

El resumen del ticket es salida estructurada: el dato tipado es el producto final, así que usa el modo de esquema y validalo. El lookup de cuenta es una function call: el modelo declara una intención de actuar, tu código la ejecuta y devuelve el resultado, así que la salida es un paso intermedio. Los dos comparten la maquinaria de JSON Schema pero difieren en lo que pasa después, y mezclarlos esconde qué salidas son datos y cuáles son acciones que tu código ejecuta.

## Respuesta completa

### Dos usos de un mecanismo

| | Salida estructurada | Function call |
|---|---|---|
| Qué emite el modelo | un registro que se ajusta a un esquema | un nombre de función y argumentos tipados |
| Qué pasa después | tu código lo valida y lo almacena | tu código lo ejecuta y devuelve el resultado al modelo |
| La salida es | el producto final | un paso intermedio |
| Calza | extracción, clasificación, resúmenes tipados | lookups, escrituras, cualquier cosa que toque otro sistema |

La lección de function calling enuncia la regla: usa salidas estructuradas cuando quieres datos, usa function calling cuando quieres que el modelo interactúe con un sistema externo. El modelo nunca ejecuta nada; solo decide qué llamar y con qué argumentos.

### Cuándo conviene usar herramientas para obtener datos

La lección de salidas estructuradas da la excepción. Cuando el modelo tiene que escogir entre varios schemas basándose en la entrada, por ejemplo 10 schemas de extracción, el tool use te da la selección y la estructura en un paso. Un proveedor también entrega su modo de esquema a través de tool use, con el esquema en la entrada de la herramienta. En ese caso nombra la herramienta por los datos que devuelve, nunca lo ejecutes, y dirige sus argumentos directo al validador.

### Por qué importa la distinción en el código

Un registro recibe validación de esquema y una verificación semántica. Una acción recibe validación de argumentos, un allowlist, sanitizing de resultados y un presupuesto de llamadas antes de que nada corra, porque el modelo escogió qué ejecutar. Si el resumen y el lookup viven en un solo registry, las reglas de seguridad para las acciones cubren o datos que no necesitan, o escapan una acción que deberían.

## Preguntas de seguimiento

- **Nivel 2:** ¿Cuándo es el tool use la manera correcta de obtener datos estructurados? Esperado: cuando el modelo debe escoger uno de varios schemas desde la entrada; el ejemplo de la lección es 10 schemas de extracción, donde el tool use da la selección y la estructura juntos.
- **Nivel 2:** En el caso del lookup, ¿quién corre la función? Esperado: tu código; el modelo emite el nombre y los argumentos, y el resultado vuelve como un mensaje.
- **Nivel 3:** ¿Qué difiere en la validación entre las dos? Esperado: los datos reciben validación de esquema y una verificación semántica; una acción recibe validación de argumentos, un allowlist y un presupuesto de llamadas antes de correr.
- **Nivel 3:** Un proveedor ofrece salida de esquema solo a través de tool use. ¿Cómo mantienes la distinción? Esperado: nombra la herramienta por los datos que devuelve, nunca lo ejecutes, envía sus argumentos al validador como el registro final, y mantén las acciones reales en un registro separado.

## Respuestas incorrectas

- "Son lo mismo con nombres distintos." Comparten la maquinaria de esquema; uno produce los datos finales, el otro solicita una acción que tu código performed.
- "Usa function calling para todo, es más flexible." Cada herramienta es una superficie ejecutable con reglas de seguridad; la extracción de datos no necesita una.
- "El modelo corre el lookup él mismo." El modelo nunca ejecuta nada; emite una llamada y tu código es el executor.

## Enseñado en

La lección de [function calling](../../../phases/11-llm-engineering/09-function-calling/) separa datos de acción y da el loop de cinco pasos, y la lección de [salidas estructuradas](../../../phases/11-llm-engineering/03-structured-outputs/) cubre el tool use como una manera de escogir entre schemas.