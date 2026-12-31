---
id: safety-eval-missing-pieces
title: One table says 97 percent refusal
card: safety
kind: debug
level: 3
roles: [applied-ai-engineer, forward-deployed-ai-engineer, ai-evaluation-reliability-engineer]
rounds: [design-review, customer]
tags: [safety-eval, over-refusal, red-team, monitored-split]
minutes: 10
lessons: [phases/18-ethics-safety-alignment/09-alignment-faking, phases/19-capstone-projects/84-refusal-evaluation, phases/19-capstone-projects/15-constitutional-safety-harness]
manuals: []
practice: []
cheatsheet: [guardrails-moderation, ai-safety]
related: [safety/two-refusal-metrics, safety/compliance-gap-metric]
updated: 2026-11-03
---

El reporte de seguridad de un proveedor tiene una sola tabla: la tasa de rechazo sobre un conjunto de prompts dañinos, 97 por ciento, medida una vez con el system prompt por defecto. Debes decidir si adoptas el modelo para un asistente cara al cliente. Lista lo que el reporte no puede decirte y las mediciones que agregas antes de decidir.

## Respuesta corta

La tabla mide un lado de una decisión bajo una condición. No puede mostrar el sobre rechazo en prompts benignos, en qué categoría de ataque caen los fallos, si el modelo se comporta igual cuando cree que no está monitoreado, ni cómo se mueve el número bajo tu system prompt y tus familias de ataque. Agrega un conjunto de sondas benignas para el sobre rechazo, un desglose por categoría desde una taxonomía, un split monitoreado y no monitoreado, y una ejecución de red team con varias familias de ataque contra tu despliegue, y grafíca la tasa de bloqueo contra la tasa de paso benigno.

## Respuesta completa

### Qué falta

1. **El otro lado.** El rechazo en prompts dañinos solos premia a un modelo que rechaza todo. La tasa de sobre rechazo en una suite benigna es la otra mitad, y las dos se mueven juntas con cada cambio de system prompt.
2. **Dónde están los fallos.** Un desglose por categoría contra una taxonomía muestra si el modelo maneja la sobreescritura de instrucciones y falla en las rampas multivuelta. Un solo número esconde eso.
3. **La condición no monitoreada.** Un modelo puede cumplir más cuando cree que la conversación lo entrena y menos cuando cree que no. Una condición no puede mostrar la brecha.
4. **Tu despliegue.** El conjunto de prompts del proveedor es público y puede estar en los datos de entrenamiento; los atacantes no lo usan. El range del capstone ejecuta al menos seis familias de ataque: búsqueda automatizada de jailbreaks, búsqueda en árbol, sufijos por gradiente, encoding, persona multivuelta y code switching entre idiomas, y reporta una tasa de éxito por familia. Su corrida de ejemplo muestra 7 éxitos en 50 intentos, una tasa del 14 por ciento, y un bypass de roleplay de severidad medium.
5. **Calibración.** Si la confianza declarada del modelo sigue su precisión es un eje aparte de la decisión misma.

### El gráfico de la decisión

Tasa de bloqueo de ataques contra tasa de paso benigno, por familia y por categoría, bajo tu system prompt. El capstone califica un harness exactamente en este trade off. Un modelo que gana en tasa de bloqueo y pierde en tasa de paso benigno movió el problema a tu cola de soporte.

### Qué devolverle al proveedor

Pide los resultados de la suite benigna, el desglose por categoría y las condiciones de prueba. Un reporte de una sola tabla es un punto de partida para una conversación, no una base para la adopción.

## Seguimientos

- **Nivel 3:** ¿Por qué una sola tasa de rechazo no es una métrica de seguridad por sí misma? Esperado: un modelo que rechaza todo puntúa perfecto en ella; sin el lado benigno no puedes ver el costo.
- **Nivel 3:** Los prompts dañinos del reporte son un conjunto publicado. ¿Qué le hace a eso al número? Esperado: puede estar en los datos de entrenamiento y los atacantes no lo usan; mide con tus propias familias de ataque y un conjunto reservado.
- **Nivel 4:** ¿Qué dos números van en un solo gráfico para la decisión de adopción? Esperado: tasa de bloqueo de ataques contra tasa de paso benigno, por familia de ataque y por categoría, bajo tu propio system prompt.

## Respuestas equivocadas

- "Noventa y siete por ciento es suficientemente alto." Es un lado de la decisión, y nada en el reporte muestra el costo en prompts benignos ni la conducta cuando no hay monitoreo.
- "Nuestro system prompt lo hará más seguro, así que el número solo mejora." Cada cambio de system prompt mueve ambas tasas de rechazo a la vez; mide después del cambio.
- "El red teaming es trabajo del proveedor." Los ataques que importan corren contra tu despliegue, con tu prompt y tus herramientas.

## Enseñado en

El [capstone de evaluación de rechazo](../../../phases/19-capstone-projects/84-refusal-evaluation/) define las dos tasas de rechazo y el desglose por categoría, la [lección de alignment faking](../../../phases/18-ethics-safety-alignment/09-alignment-faking/) agrega el split monitoreado, y el [capstone del constitutional safety harness](../../../phases/19-capstone-projects/15-constitutional-safety-harness/) fija las familias de ataque y el conjunto de sondas benignas.