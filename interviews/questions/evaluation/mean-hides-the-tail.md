---
id: mean-hides-the-tail
title: The mean is green and users see failures
card: evaluation
kind: debug
level: 2
roles: [ai-evaluation-reliability-engineer, applied-ai-engineer, forward-deployed-ai-engineer]
rounds: [debugging, ml-depth]
tags: [aggregation, pass-rate, bottom-quantile, faithfulness]
minutes: 8
lessons: [phases/05-nlp-foundations-to-advanced/27-llm-evaluation-frameworks, phases/10-llms-from-scratch/10-evaluation]
manuals: []
practice: []
cheatsheet: [llm-evaluation]
related: [evaluation/judge-calibration-before-trust]
updated: 2026-11-03
---

Un dashboard de fidelidad reporta una media de 0.85 sobre mil casos, por encima del umbral de release de 0.8. Los tickets de soporte dicen que el asistente inventa detalles de política en algunas respuestas. El dueño del eval dice que la métrica está verde. ¿Dónde miras, y qué cambias en el reporte?

## Respuesta corta

Una media esconde la cola. Una media de 0.85 es consistente con un 5 por ciento de fallas catastróficas, y esa porción es la que se convierte en tickets. Ordena los casos por puntuación y lee el 10 por ciento más bajo. Luego agrega al reporte una tasa de pase con umbral y una alerta del cuantil bajo, junto a la media.

## Respuesta completa

### Por qué el dashboard está verde

La mayoría de los casos puntúan alto mientras una pequeña porción puntúa cerca de cero. El promedio apenas se mueve, porque la porción es pequeña. Los usuarios de esa porción reciben una política inventada, y ningún promedio les dice que fue raro.

### Qué reportar

- **Tasa de pase.** La fracción de casos por encima de un umbral. Mide la confiabilidad, que es lo que sienten los usuarios, así que es más accionable que la media.
- **Cuantil bajo.** La lección rechaza reportes de solo agregado sin el 10 por ciento más bajo expuesto. Lee esos casos a mano cada ejecución.
- **Scores por categoría.** Si la cola viene de una categoría, la corrección es local y la puerta debería vigilar esa categoría.

### Cómo depurarlo

1. Saca los casos de puntuación más bajo y léelos. Confirma que coinciden con los tickets.
2. Revisa cómo se contaron los scores faltantes. Un evaluador que retornó JSON malo produce un score faltante, y descartarlos sube la media.
3. Revisa que el evaluador fue calibrado en el extremo bajo. Un set etiquetado a mano hecho de casos fáciles no dice nada sobre la cola.

## Preguntas de seguimiento

- **Nivel 2:** ¿Por qué la lección prefiere la porción de casos por encima de un corte a la media? Esperado: cuenta cuántos casos son suficientemente buenos, así que mide la confiabilidad.
- **Nivel 2:** Los casos más bajos vienen todos de una categoría. ¿Qué cambia? Esperado: la corrección es local; reporta scores por categoría y gatea sobre la categoría más débil, no sobre el agregado.
- **Nivel 3:** Los scores faltantes por fallas de parseo se descartaron antes de promediar. ¿Qué hizo eso? Esperado: subió la media, porque las peores salidas a menudo fallan el parseo; cuéntalas como fallas o repórtalas por separado.
- **Nivel 3:** ¿Qué alerta agregas a la puerta de release? Esperado: un piso sobre el 10 por ciento más bajo y un umbral de tasa de pase, ambos junto a la media.

## Respuestas equivocadas

- "La media pasó, así que el release pasó." Una media de 0.85 a menudo esconde una porción catastrófica del 5 por ciento; la puerta necesita la cola.
- "Sube el umbral de la media a 0.9." Un umbral de media más alto aún esconde una pequeña porción de ceros; agrega una medida de distribución.
- "El judge es ruidoso en el fondo, así que ignora esos casos." Ahí es donde viven las fallas; calibra el evaluador sobre casos de puntuación bajo también.

## Enseñado en

La [lección de frameworks de evaluación de LLMs](../../../phases/05-nlp-foundations-to-advanced/27-llm-evaluation-frameworks/) lista la trampa del agregado crudo y la regla del cuantil bajo, y la [lección de evaluación](../../../phases/10-llms-from-scratch/10-evaluation/) define la tasa de pase como el resumen más accionable.