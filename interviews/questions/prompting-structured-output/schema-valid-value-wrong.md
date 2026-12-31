---
id: schema-valid-value-wrong
title: Zero validation errors and wrong invoice totals
card: prompting-structured-output
kind: debug
level: 3
roles: [applied-ai-engineer, ai-evaluation-reliability-engineer, forward-deployed-ai-engineer]
rounds: [debugging, design-review]
tags: [structured-outputs, hallucination, extraction-eval, enum]
minutes: 10
lessons: [phases/11-llm-engineering/03-structured-outputs, phases/05-nlp-foundations-to-advanced/20-structured-outputs-constrained-decoding, phases/13-tools-and-protocols/04-structured-output]
manuals: []
practice: []
cheatsheet: [structured-outputs]
related: [prompting-structured-output/json-mode-is-not-a-schema, prompting-structured-output/design-extraction-with-refusals]
updated: 2026-11-03
---

Un pipeline de extracción con enforcement estricto de esquema ha reportado cero errores de validación durante un mes. Una revisión de finanzas encuentra que una porción de los totales de factura extraídos no coinciden con los documentos originales, y que un campo de estado a menudo sostiene un valor que es permitido por el enum y equivocado para el documento. Los ingenieros dicen que el esquema garantiza la corrección. ¿Qué les dices, y qué construyes?

## Respuesta corta

El enforcement de esquema garantiza la shape, no la verdad. Un total con el tipo correcto y el número equivocado pasa cada verificación de formato, y un miembro del enum puede ser permitido y aún ser el equivocado. Construye un eval semántico: un set etiquetado de documentos con registros gold, exact match y precisión por campo, más una señal de confianza de extracción repetida o probabilidades de tokens que envíe los campos de baja confianza a revisión humana.

## Respuesta completa

### Las fallas que un esquema no puede ver

La lección de salidas estructuradas las lista incluso con el enforcement encendido:

| Falla | Ejemplo | Por qué el esquema la pasa |
|---|---|---|
| Valor inventado | el texto dice un monto y el registro sostiene otro | tipo correcto, contenido equivocado |
| Confusión de enum | el modelo escoge un miembro permitido que no calza con el documento | el miembro está en el set |
| Longitud de array | demasiadas o muy pocas líneas de detalle | no todos los proveedores enforcement los límites de items en tiempo de decode |
| Omisión opcional | un campo dejado fuera cuando era incómodo | opcional significa permitido estar ausente |

La lección de decoding restringido añade dos causas que empeoran los valores: una gramática demasiado estricta para datos faltantes, que empuja al modelo a inventar, y un campo de decisión colocado antes del razonamiento.

### Qué construir

1. **Un set etiquetado.** El ejercicio de la lección usa 50 documentos con registros etiquetados a mano. Etiqueta facturas reales, incluidos los casos difíciles.
2. **Métricas por campo.** Exact match sobre el registro, precisión por campo, y type compliance como una fila de sanity que debería sentarse cerca de 100 por ciento.
3. **Una confianza por campo.** Corre la extracción tres veces y mide la acordación, o lee las probabilidades de tokens, y marca los campos que discrepan.
4. **Una cola de revisión.** Los registros de baja confianza van a un humano antes de llegar a contabilidad.
5. **Reparaciones del esquema.** Pon un campo de razonamiento antes del estado, da a los miembros del enum descripciones que hagan explícito su significado, y añade un null o un miembro "other" si la fuente tiene casos que ningún miembro calza.

### Por qué el tamaño no lo arregla

La lección de salida estructurada nota que el enforcement de gramática deja a un modelo pequeño ganarle a uno mucho más grande en tareas estructuradas, porque el formato está desacoplado del tamaño del modelo. Los valores no. Solo un eval etiquetado te dice con qué frecuencia están bien.

## Preguntas de seguimiento

- **Nivel 3:** ¿Qué falla nunca puede ver un esquema? Esperado: un valor con el tipo correcto y el contenido equivocado, como un total copiado de la línea equivocada.
- **Nivel 3:** ¿Cómo consigues una confianza por campo sin un modelo nuevo? Esperado: corre la extracción tres veces y mide la acordación, o lee las probabilidades de tokens, y marca los campos que discrepan para revisión.
- **Nivel 4:** El enum de estado tiene un miembro que el modelo sigue escogiendo mal. ¿Cuáles son las arreglos candidatos? Esperado: describe los miembros para que su significado sea explícito, pon un campo de razonamiento antes del estado, y revisa si la fuente tiene casos que ningún miembro calza, lo que llama por un null o un miembro "other".
- **Nivel 4:** ¿Cómo se ve el reporte final del eval? Esperado: schema compliance cerca de 100 por ciento como fila de sanity, luego exact match y precisión por campo en el set etiquetado, con los campos más difíciles nombrados.

## Respuestas incorrectas

- "Cero errores de validación significa cero errores de extracción." La validación revisa la shape; la revisión encontró errores de valor que ninguna verificación de shape puede ver.
- "Cámbiate a un modelo más grande y los valores estarán bien." El tamaño cambia el rate de error, no el punto ciego; sin un eval etiquetado no puedes decir en cuánto.
- "Añade un patrón más tenso al campo del total." Una gramática más tensa no hace verdadero el número; una gramática demasiado estricta incluso empuja al modelo a inventar uno.

## Enseñado en

La lección de [salidas estructuradas](../../../phases/11-llm-engineering/03-structured-outputs/) lista las fallas que sobreviven a un schema y fija el eval de extracción etiquetado, la lección de [decoding restringido](../../../phases/05-nlp-foundations-to-advanced/20-structured-outputs-constrained-decoding/) cubre las causas de gramática estricta y orden de campos, y la lección de [salida estructurada](../../../phases/13-tools-and-protocols/04-structured-output/) separa la confiabilidad del formato del tamaño del modelo.