---
id: evidence-ladder-for-workflows
title: Weigh what a stakeholder tells you about their workflow
card: behavioral
kind: concept
level: 2
roles: [forward-deployed-ai-engineer, applied-ai-engineer, ai-developer-relations-engineer]
rounds: [behavioral, customer]
tags: [workflow-discovery, evidence, requirements]
minutes: 10
lessons: [phases/14-agent-engineering/48-discover-the-real-workflow]
manuals: []
practice: []
cheatsheet: [product-discovery]
related: [behavioral/two-users-two-workflows]
updated: 2026-11-03
---

Un lead de cliente pasa una hora describiendo cómo su equipo de soporte maneja una solicitud de reembolso. Ahora tienes que decidir qué hace la primera versión de un asistente. Cuéntame cómo tratas esa hora de descripción y qué haces después.

## Respuesta corta

Una entrevista es comportamiento reportado, que es el tercer peldaño de una escalera de cuatro. Etiqueta cada afirmación de esa hora por su peldaño, y luego busca evidencia directa para las afirmaciones que más importan: un trace, una grabación, un ticket o un formulario completado. Los pasos que queden sin prueba permanecen visibles como afirmaciones abiertas en vez de convertirse en requisitos.

## Respuesta completa

### La escalera

1. Comportamiento directo: una observación, un trace, una grabación o un evento del sistema.
2. Un artefacto: un ticket, un runbook, un log, un formulario o una salida terminada.
3. Comportamiento reportado: una persona describe lo que hace.
4. Inferencia: el equipo concluye lo que probablemente pasa.

Las cuatro ayudan. Solo las dos primeras prueban el comportamiento actual. Cuando escribo el workflow, cada paso lleva su peldaño, así que la confianza no crece por sí sola.

### Lo que reconstruyo

No empiezo con deseos de características. Reconstruyo lo que pasa ahora, paso por paso, con el actor, el trigger, la acción, la entrada, la salida, la fricción, quién tiene autoridad para un cambio consecuente, y la evidencia. El workflow es más grande que la pantalla. Incluye espera, copiar y pegar, canales laterales, aprobaciones, recuperación de errores y pasos que la gente dejó de notar.

### Cuatro cosas que busco

- Fricción: esfuerzo repetido, demora, re-ingreso o recuperación.
- Estado oculto: hechos que viven en la memoria, el chat o notas personales.
- Autoridad: la persona o sistema con permiso para hacer el cambio consecuente.
- Excepciones: el caso donde el camino normal deja de ser normal.

Los asistentes fallan más seguido en los handoffs y las excepciones, porque solo se moldeó el happy path. Así que lo primero que pido después de la entrevista es un trace real de una excepción.

### Cómo esto cambia la primera versión

Un paso con evidencia directa puede volverse un requisito. Un paso con solo evidencia reportada se vuelve una suposición por probar. La descripción de la hora me dice dónde mirar, no qué construir.

## Preguntas de seguimiento

- **Nivel 2:** El lead dice "siempre revisamos primero el historial de pedidos". ¿Cómo lo confirmas? Esperado: pide una grabación o un registro de tres casos reales y marca la afirmación como reportada hasta que uno de ellos la muestre.
- **Nivel 2:** ¿Qué es la proporción de evidencia directa y por qué la rastreas? Esperado: la porción de pasos del workflow respaldada por observación o un artefacto; una proporción baja significa que el modelo del workflow es en su mayoría creencia.
- **Nivel 3:** Solo puedes observar el happy path. ¿Cuál es el riesgo? Esperado: el camino de excepción, donde vive la mayoría de las fallas, queda sin moldear, así que el asistente se rompe en el handoff que importa.
- **Nivel 3:** Una característica propuesta elimina un paso visible. ¿Qué compruebas antes de aceptarla? Esperado: si el trabajo oculto detrás de ese paso sigue existiendo, para que la característica solo mueva el esfuerzo a un lugar invisible.

## Respuestas equivocadas

- "El cliente conoce su proceso, así que la entrevista es el requisito." Una descripción es comportamiento reportado; es útil pero no prueba lo que pasa.
- "Promedia las descripciones de varias personas en un solo workflow." Un workflow promediado puede no describir a nadie; las variantes deben permanecer separadas hasta conocer su causa.
- "Infiere los pasos faltantes a partir de equipos similares." La inferencia es el peldaño más débil y debe quedar etiquetada como conjetura.

## Enseñado en

La [lección de workflow discovery](../../../phases/14-agent-engineering/48-discover-the-real-workflow/) da la escalera de evidencia y el registro de pasos.