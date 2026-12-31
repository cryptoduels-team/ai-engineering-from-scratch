---
id: benchmarks-stop-discriminating
title: Two points on a saturated benchmark
card: evaluation
kind: concept
level: 1
roles: [applied-ai-engineer, ai-evaluation-reliability-engineer, forward-deployed-ai-engineer, ai-developer-relations-engineer]
rounds: [screen, ml-breadth, customer]
tags: [benchmarks, contamination, saturation, model-selection]
minutes: 6
lessons: [phases/10-llms-from-scratch/10-evaluation]
manuals: []
practice: []
cheatsheet: [llm-evaluation]
related: [evaluation/benchmark-jump-capability-or-leak]
updated: 2026-11-03
---

Un proveedor te muestra que su modelo nuevo puntúa 89 por ciento en un benchmark público de opción múltiple y que el modelo que tú corres hoy puntúa 87. Ellos dicen que la brecha prueba que el modelo nuevo es más listo. ¿Por qué no te convences, y qué pides en vez de eso?

## Respuesta corta

Los benchmarks públicos dejan de separar modelos una vez que todos los modelos frontier se sientan en una banda estrecha cerca del tope. Tres mecanismos causan esto: datos de entrenamiento que contienen el test, mezclas de entrenamiento ajustadas al formato del test, y saturación, donde las preguntas que quedan son ambiguas o están mal etiquetadas. Una brecha de dos puntos en esa banda es ruido o memorización. Pide una ejecución sobre tu tarea con tus datos.

## Respuesta completa

### La compresión

El benchmark de la lección tiene 15,908 preguntas a través de 57 materias. En tres años los modelos frontier se comprimieron en un rango de 3 puntos en el tope. Un modelo que puntúan 88.7 por ciento en él no podía contar las letras de una palabra corta, una tarea que no necesita conocimiento del mundo. El score mide el benchmark, no el trabajo.

### Tres mecanismos

1. **Contaminación de datos.** Los corpus de entrenamiento scrapean la web, y las preguntas viven en la web. Nadie tiene que hacer trampa para que las respuestas terminen en el entrenamiento.
2. **Enseñar al test.** Los labs ajustan la mezcla de entrenamiento hacia el formato. En un test de opción múltiple de 4 opciones, un modelo que aprende la distribución de respuestas gana puntos sin conocer las respuestas.
3. **Saturación.** Cuando todos los modelos puntúan 85 a 90 por ciento, el 10 a 15 por ciento de preguntas restante suele ser ambigua, mal etiquetada u oscura. Pasar de 87 a 89 puede significar dos preguntas memorizadas más.

### Qué pedir

- Un custom eval sobre tu tarea: al menos 50 casos para un prototipo y 200 o más para una decisión de producción, con edge cases e inputs adversarios.
- Resultados por categoría, no un agregado único.
- Una comprobación de contaminación: busca las preguntas del eval y sus paráfrasis cercanas en el corpus de entrenamiento.

Los benchmarks aún ayudan en la selección gruesa de modelos. La decisión final necesita tu eval.

## Preguntas de seguimiento

- **Nivel 1:** Nombra las tres categorías de evaluación. Esperado: benchmarks públicos, custom evals sobre tus propios datos, y evals humanos.
- **Nivel 2:** Un modelo no conoce una respuesta. ¿Cómo le ayuda aún el formato del test? Esperado: el test tiene cuatro opciones con una distribución de respuestas casi uniforme, así que el conocimiento del formato solo ya sube la puntuación.
- **Nivel 2:** ¿Para qué sirven aún los benchmarks? Esperado: selección gruesa de modelos antes de construir un custom eval.
- **Nivel 3:** ¿Cómo probarías si un benchmark se filtró al entrenamiento? Esperado: busca las preguntas del eval y sus paráfrasis cercanas en el corpus de entrenamiento, y reporta la porción que aparece.

## Respuestas equivocadas

- "Dos puntos en un benchmark estándar son una brecha real." En el tope de un benchmark saturado las preguntas restantes suelen ser ambiguas u oscuras, así que dos puntos pueden ser dos preguntas memorizadas.
- "Los labs hacen trampa entrenando sobre el test." El scraping a escala web jala las preguntas sin intención; el efecto es el mismo, y la corrección es una auditoría de contaminación, no una acusación.
- "Usa el benchmark de coding en vez de eso." Un benchmark de completación de funciones con 164 problemas cubre generación aislada de funciones y no dice nada sobre debugging o refactoring entre archivos.

## Enseñado en

La [lección de evaluación de la fase de LLMs desde cero](../../../phases/10-llms-from-scratch/10-evaluation/) explica la contaminación, el enseñar al test y la saturación.