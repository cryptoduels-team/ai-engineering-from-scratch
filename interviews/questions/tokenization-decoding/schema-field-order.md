---
id: schema-field-order
title: Every output validates and the answers are wrong
card: tokenization-decoding
kind: design
level: 3
roles: [applied-ai-engineer, agentic-ai-engineer, forward-deployed-ai-engineer, ai-evaluation-reliability-engineer]
rounds: [design-review, system-design]
tags: [structured-output, json-schema, field-order, constrained-decoding, schema-design]
minutes: 10
lessons: [phases/05-nlp-foundations-to-advanced/20-structured-outputs-constrained-decoding]
manuals: []
practice: []
cheatsheet: [structured-outputs]
related: [tokenization-decoding/constrained-decoding-how]
updated: 2026-11-03
---

Revisas el esquema de un servicio de extracción. Es `{"answer": ..., "reasoning": ..., "date": <un regex estricto de año-mes-día>}`, reforzado por constrained decoding. El cumplimiento es perfecto, aun así la precisión es pobre y algunas fechas son inventadas. ¿Qué está mal con el diseño, y cómo lo cambias?

## Respuesta corta

Dos fallas que ningún validador puede atrapar. El campo answer viene antes que el campo reasoning, así que el modelo se compromete con una respuesta antes de haber razonado, y el patrón estricto de fecha no deja una manera legal de decir desconocido, así que el modelo cumple inventando una fecha. Pon reasoning primero y answer al final, y permite un null o un centinela para una fecha faltante; el orden de campos es lógica, no formato, y una gramática demasiado estricta fuerza un valor incorrecto con confianza.

## Respuesta completa

### Falla uno: compromiso prematuro

La generación es de izquierda a derecha. Con `answer` primero, el modelo debe emitir la etiqueta antes de haber escrito una sola palabra de análisis; el reasoning que sigue es una justificación de una elección ya hecha. Intercambia el orden y el modelo escribe su análisis en el contexto sobre el que la respuesta queda condicionada. El JSON es igualmente válido de cualquier modo. Solo el segundo modo es correcto.

```json
{"reasoning": "... therefore ...", "answer": "yes"}
```

### Falla dos: una gramática sin salida

El regex de fecha admite solo fechas bien formadas. Cuando la fuente no tiene fecha, el modelo no puede emitir "unknown", y una máscara que prohíbe cada token honesto deja solo los deshonestos. Permite `null` o una cadena centinela en el esquema e instruye al modelo a usarla.

### Las otras trampas a comprobar en la misma revisión

- **Schemas recursivos detrás de una biblioteca de máquina de estados.** La máquina aplana la recursión a una profundidad fija; las estructuras anidadas necesitan un motor de gramática libre de contexto.
- **Enums enormes.** Un enum de 10,000 opciones compila lento o hace timeout; estrecha los candidatos con un retriever primero, luego restringe a esos.
- **Modo JSON simple sin schema.** Garantiza sintaxis, no tus campos.

### El plan de validación que lo habría atrapado

La tasa de cumplimiento es un número de cuatro. Agrega validez semántica, medida con un evaluador o un conjunto etiquetado, la tasa de cobertura de campos, y la latencia en p50 y p99. Un sistema con cumplimiento perfecto y validez semántica pobre es exactamente este caso.

### La regla para el equipo

Rechaza cualquier schema que ponga `answer` o `decision` antes de sus campos de reasoning. Rechaza el modo JSON pelado sin schema. Marca cualquier schema recursivo que se siente detrás de una biblioteca solo de máquina de estados.

## Seguimientos

- **Nivel 3:** ¿Cómo mides validez semántica cuando el cumplimiento ya es perfecto? Esperado: una muestra etiquetada puntuada por un evaluador o por reglas sobre el contenido, rastreada por separado del cumplimiento del esquema.
- **Nivel 3:** La salida necesita un árbol, como comentarios anidados. ¿Qué cambia? Esperado: una biblioteca de máquina de estados aplana la recursión; muévete a un motor de gramática libre de contexto.
- **Nivel 4:** El producto hace streaming de la respuesta al usuario y la quiere primero por latencia. ¿Cómo resuelves el conflicto? Esperado: nombra el trade; las opciones son dos llamadas, reasoning en un campo oculto antes de una respuesta visible, o aceptar la latencia; nunca answer-first con la misma expectativa de precisión.
- **Nivel 4:** ¿Cómo habrían aparecido las fechas inventadas en el monitoreo? Esperado: una tasa de cobertura de campos cerca de 100 por ciento en un corpus donde la fecha a menudo falta es ella misma la alarma; compara la tasa con la tasa base del campo en la fuente.

## Respuestas equivocadas

- "Aprieta el regex para que solo pasen fechas plausibles." La gramática ya es el problema; una más estricta fuerza más invención.
- "Agrega una línea al prompt pidiéndole al modelo que sea honesto." La máscara prohíbe los tokens honestos; ninguna instrucción puede hacer que el modelo emita un token con logit en menos infinito.
- "La validación pasa, así que el sistema funciona." La validación comprueba la forma; no puede ver que la respuesta se comprometió antes del reasoning o que una fecha fue inventada.

## Enseñado en

La [lección de salidas estructuradas y constrained decoding](../../../phases/05-nlp-foundations-to-advanced/20-structured-outputs-constrained-decoding/) nombra la trampa del orden de campos, la gramática demasiado estricta, y el plan de validación.