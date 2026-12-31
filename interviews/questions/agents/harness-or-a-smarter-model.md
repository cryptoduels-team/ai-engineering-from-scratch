---
id: harness-or-a-smarter-model
title: Build the harness now, or wait for a smarter model
card: agents
kind: tradeoff
level: 3
roles: [agentic-ai-engineer, forward-deployed-ai-engineer, ai-evaluation-reliability-engineer]
rounds: [system-design, design-review]
tags: [harness, model-capability, reliability, receipts, primitives]
minutes: 10
lessons: [phases/14-agent-engineering/31-agent-workbench-why-models-fail]
manuals: []
practice: []
cheatsheet: [agent-harness]
related: [agents/seven-surfaces-one-symptom-each, agents/vendor-patterns-to-primitives]
updated: 2026-11-03
---

El leadership quiere pausar el trabajo de harness dos trimestres y esperar a la siguiente generación de modelos, con la teoría de que un modelo mejor no necesitará el scaffolding. Haz el caso con evidencia, y di qué parte de su argumento tiene razón.

## Respuesta corta

Hoy la ingeniería que carga el peso está alrededor del modelo, no dentro de él, y los números lo dicen. El mismo modelo movió un coding agent de fuera del top 30 al puesto cinco en un benchmark de terminal cuando solo cambió el harness, y un equipo que eliminó el 80 por ciento de las herramientas de su agent vio el éxito pasar del 80 al 100 por ciento. La mayoría de los proyectos de agent enterprise que fallan fallan alrededor del runtime, no del reasoning. El leadership tiene razón en que los modelos absorben los trucos del harness con el tiempo, y por eso construyes el harness desde primitivas que sobreviven a un cambio de modelo.

## Respuesta completa

### Los recibos

| Observación | Qué cambió | Resultado |
|---|---|---|
| Coding agent en un benchmark de terminal | Solo el harness, mismo modelo | De fuera del top 30 al puesto cinco |
| El agent de un equipo | Eliminó el 80 por ciento de las herramientas | Tasa de éxito del 80 al 100 por ciento |
| Agents legales | Optimización del harness sola | La precisión se más que duplicó |
| Proyectos de agent enterprise | Ninguno | El 88 por ciento no llega a producción, con fallas alrededor del runtime |
| Tres frameworks abiertos en un benchmark | Ninguno | Alrededor del 50 por ciento de completitud de tareas |
| Un web agent en contexto largo | Contexto más largo | De 40-50 por ciento a menos de 10 por ciento, sobre todo loops infinitos y pérdida de objetivo |

Las dos últimas filas son el argumento contra esperar. Los bucles infinitos y la pérdida de objetivo no son fallas de reasoning. Son un presupuesto de turnos faltante, un state file faltante y un scope faltante.

### De qué está hecho el harness

Las siete superficies son una capa de cara al usuario. Debajo de ellas están las primitivas que todo sistema de producción confiable ya tiene: funciones, workers, triggers, un runtime, un wire, colas, persistencia de sesión y una política de autorización. El bucle del agent es un worker que consume eventos, llama funciones, escribe registros y emite triggers. Nada de eso es específico de esta generación de modelo, y nada de eso desaparece cuando el modelo mejora.

### Lo que el leadership tiene bien

Los modelos sí absorben los trucos del harness. Un patrón que hace dos años era un truco de prompt hoy es nativo, y el esquema de thought-token del bucle original se volvió un canal de reasoning. La afirmación honesta no es que el harness gane para siempre. Es que hoy la carga está alrededor del modelo, y que las primitivas que construyas para sostenerla son las que necesitarías para cualquier sistema de producción, con modelo o sin él.

### La propuesta al leadership

Construye las superficies como primitivas, no como texto de prompt. Mantén el state, el scope, el feedback, el gate y el handoff como archivos y comprobaciones que no saben qué modelo está en el bucle. Cuando llegue el siguiente modelo, cámbialo y mantén las superficies. El trabajo de harness no es una apuesta contra el modelo. Es la parte del sistema que conservas.

## Preguntas de seguimiento

- **Nivel 3:** ¿Cuál de los recibos es la evidencia más débil, y por qué? Esperado: la tasa de falla enterprise, porque es una cifra de encuesta sin una comparación controlada, mientras que el cambio de puesto en el benchmark mantuvo el modelo fijo.
- **Nivel 3:** Un modelo más nuevo deja de necesitar el detector de repeticiones. ¿Qué eliminas? Esperado: nada todavía, porque el detector es un trigger más una función que cuesta poco, y lo eliminas solo cuando los datos de trace muestran que nunca se dispara.
- **Nivel 4:** ¿Cómo haces visible la inversión en harness al leadership cada trimestre? Esperado: corre el mismo conjunto de tareas con y sin las superficies sobre el modelo actual, reporta completitud, violaciones de scope e intervenciones, y muestra la brecha.
- **Nivel 4:** ¿Cuál es la pieza de harness más propensa a ser absorbida por los modelos la próxima? Esperado: una elección razonada, como la autocorrección sobre errores de herramienta, con el argumento de que el modelo ve la observación y la superficie solo la formatea.

## Respuestas equivocadas

- "El modelo es el producto, así que el harness es overhead." El harness decidió el puesto en el benchmark mientras el modelo se quedó igual.
- "Una ventana de contexto más larga va a arreglar la pérdida de objetivo." El resultado de contexto largo en la lección fue en la dirección opuesta, con la completitud cayendo bajo el 10 por ciento a medida que crecía el contexto.
- "El trabajo de harness es prompt engineering con otro nombre." El prompting le dice al modelo lo que quieres este turno, y el harness lleva el trabajo entre turnos y sesiones en archivos y comprobaciones.

## Enseñado en

La [lección de por qué los modelos capaces aún fallan](../../../phases/14-agent-engineering/31-agent-workbench-why-models-fail/) reúne los recibos y reduce el harness a primitivas.