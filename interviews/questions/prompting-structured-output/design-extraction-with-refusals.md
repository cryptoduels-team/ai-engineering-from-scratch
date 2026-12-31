---
id: design-extraction-with-refusals
title: Design an extraction service for purchase-order emails
card: prompting-structured-output
kind: design
level: 3
roles: [applied-ai-engineer, forward-deployed-ai-engineer, agentic-ai-engineer]
rounds: [system-design, design-review]
tags: [structured-outputs, json-schema, strict-mode, refusal, extraction]
minutes: 20
lessons: [phases/13-tools-and-protocols/04-structured-output, phases/11-llm-engineering/03-structured-outputs, phases/05-nlp-foundations-to-advanced/20-structured-outputs-constrained-decoding]
manuals: []
practice: []
cheatsheet: [structured-outputs]
related: [prompting-structured-output/three-failure-modes-structured, prompting-structured-output/schema-valid-value-wrong]
updated: 2026-11-03
---

Diseña el servicio de extracción para emails de órdenes de compra. La entrada es texto libre; la salida es un registro tipado con un cliente, líneas de detalle y un total. Cubre el esquema, el modo de enforcement, el manejo de retry y de rechazo, y cómo pruebas que funciona antes de que toque el sistema de contabilidad.

## Respuesta corta

Escribe un JSON Schema 2020-12 con las restricciones que importan: campos requeridos, enums para conjuntos cerrados, un mínimo de cero en el total, additional properties prohibidas, y cualquier campo de razonamiento antes de cualquier campo de decisión. Córrelo en el modo de esquema estricto del proveedor para que una respuesta que termina no puede tener un error de parseo ni una violación de esquema, revisa el stop reason para que una respuesta cortada en el límite de tokens vaya al path de error, y trata un rechazo como un resultado tipado que va a una cola de revisión. Prueba con un set etiquetado de emails reales puntuado por campo, una verificación de rechazo sobre entradas que no deben extraerse, y una ejecución al lado del proceso humano antes de que se escriba ningún registro.

## Respuesta completa

### El esquema

- `type`, `properties` y `required` para la shape; cada propiedad listada como requerida, con null permitido donde la fuente puede carecer de un valor.
- `enum` para conjuntos cerrados como moneda o estado; `minimum` sobre el total; `pattern`, `minLength` y `maxLength` sobre identificadores; `items` para las líneas de detalle.
- `additionalProperties: false` en todas partes, lo que bloquea campos inventados y lo que exige el modo estricto.
- Orden de campos como lógica: cualquier campo `reasoning` antes de `total` o `status`, porque el modelo se compromete con el primer campo que escribe.

En Python, un modelo de Pydantic genera este schema; el servicio mantiene el esquema como el contrato y el modelo como su binding.

### El modo de enforcement

| Situación | Escoge |
|---|---|
| Un modelo frontier hosted, un esquema plano | el modo de esquema estricto del proveedor |
| Varios proveedores, retries aceptables | una librería de retry sobre el modelo de Pydantic, que es portable y no toca logits |
| Un modelo local, validez requerida | un motor de gramática, finito para un esquema plano y libre de contexto para uno recursivo |

El modo estricto es el valor predeterminado aquí: una salida terminada analiza y valida por construcción. Dos fallas quedan: el rechazo, y una respuesta cortada en el límite de tokens, que aún puede fallar el parseo. Revisa el stop reason antes de leer la salida, y manda una respuesta incompleta al path de error.

### Retry y rechazo

Fuera del modo estricto: genera, analiza, valida, inyecta los errores tipados y reintenta, como máximo tres veces. Más de tres significa que el esquema o el prompt están mal para algunas entradas. En cada modo: un rechazo es un resultado de primera clase con una razón adjunta. Logéalo, devuélvelo tipado, mándalo a la cola de revisión, y nunca lo reintentes, porque forzar un registro sobre una entrada que no calza produce un registro inventado.

### La prueba antes de que contabilidad vea un registro

1. **Un set etiquetado** de emails reales con registros gold; la lección de salidas estructuradas usa 50 documentos. Reporta exact match, precisión por campo y compliance de tipo.
2. **Una verificación de rechazo.** Construye entradas que no deben extraerse, como una letra de canción, una prueba o un email en blanco, y cuenta rechazos contra salidas inventadas.
3. **Una confianza por campo** de extracción repetida o probabilidades de tokens, con registros de baja confianza ruteados a un humano.
4. **Una versión de esquema** en cada registro, y un diff de esquema que separa cambios breaking de no-breaking antes de cualquier deploy.
5. **Una ejecución lado a lado** contra el proceso humano sobre el set etiquetado, con el servicio sin escribir nada hasta que los números por campo crucen la barra que fijaste con finanzas.

## Preguntas de seguimiento

- **Nivel 3:** ¿Por qué prohibir additional properties? Esperado: bloquea campos inventados, y el modo estricto lo requiere en todas partes.
- **Nivel 3:** Esperas cambiar de proveedor el próximo año. ¿Qué modo eliges? Esperado: una librería de retry sobre el modelo de Pydantic para portabilidad, o mantén el esquema idéntico entre proveedores para que cada modo estricto reciba el mismo contrato.
- **Nivel 4:** ¿Cómo versionas el esquema una vez que existen registros? Esperado: un campo de versión en cada registro y un diff de esquema que separa cambios breaking de no-breaking. El modo estricto hace cada campo requerido, así que un campo añadido también es breaking, porque los registros escritos antes de él no lo contienen; los campos removidos y los tipos cambiados son breaking, y las restricciones relajadas no.
- **Nivel 4:** ¿Qué falla no puede remover este diseño, y adónde va? Esperado: un valor equivocado con el tipo correcto; va al eval por campo y a las opciones de confianza, y los registros de baja confianza van a revisión.

## Respuestas incorrectas

- "Pide JSON por prompt y parsea, el modelo es bueno." Eso funciona el 85 a 95 por ciento del tiempo y falla de seis maneras distintas; contabilidad necesita el contrato.
- "Reintenta los rechazos hasta que el modelo dé un registro." Un rechazo dice que la entrada no calza; forzar un registro lo inventa.
- "La validación después de la generación es tan buena como el modo estricto." Es confiable pero paga cada retry, y una salida truncada cuesta un turno cada vez.

## Enseñado en

La lección de [salida estructurada](../../../phases/13-tools-and-protocols/04-structured-output/) da las construcciones del schema, las reglas del modo estricto, el patrón de retry y el manejo de rechazo; la lección de [salidas estructuradas](../../../phases/11-llm-engineering/03-structured-outputs/) fija el eval etiquetado y el diff de schema; y la lección de [decoding restringido](../../../phases/05-nlp-foundations-to-advanced/20-structured-outputs-constrained-decoding/) da la tabla de modos y la regla del orden de campos.