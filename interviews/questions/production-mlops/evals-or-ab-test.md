---
id: evals-or-ab-test
title: Why a higher eval score still needs an experiment
card: production-mlops
kind: concept
level: 1
roles: [ai-evaluation-reliability-engineer, applied-ai-engineer, ai-data-engineer]
rounds: [screen, ml-breadth]
tags: [evals, ab-testing, experiments, product-metrics]
minutes: 5
lessons: [phases/17-infrastructure-and-production/21-ab-testing-llm-features, phases/17-infrastructure-and-production/20-shadow-canary-progressive]
manuals: []
practice: []
cheatsheet: [progressive-delivery, llm-evaluation]
related: [production-mlops/peeking-at-an-ab-test, production-mlops/shadow-mode-is-a-smoke-test]
updated: 2026-11-03
---

Tu prompt nuevo puntúa más alto que el viejo en tu set etiquetado. Un product manager pregunta por qué aún quieres un test online randomizado antes del lanzamiento completo. Da la versión de dos minutos.

## Respuesta corta

Un eval te dice si el modelo puede hacer la tarea sobre una distribución fija y etiquetada. Un test randomizado con usuarios en vivo te dice si los usuarios lo notan y les importa. Un prompt puede ganar en el set etiquetado y no mover ninguna métrica de producto, o moverla en la dirección equivocada. Necesitas ambos: el eval bloquea una regresión antes de que ningún usuario la vea, y el experimento confirma el efecto de producto después.

## Respuesta completa

### Dos preguntas distintas

Un eval corre offline sobre un set etiquetado con un juez, que puede ser una rúbrica, un modelo o una persona. Responde: ¿la salida es correcta, útil y segura en esta distribución?

Un A/B test corre online con usuarios en vivo asignados al azar. Responde: ¿la variante mueve la métrica a nivel de usuario que importa, como la retención o la finalización de tareas?

### Por qué uno no basta

Todo ingeniero senior puede nombrar una funcionalidad que se lanzó porque se sentía mejor, sin experimento. Muchas degradaron una métrica de producto que nadie vigiló durante meses. El eval no puede ver la preferencia del usuario. El experimento no puede atrapar una regresión antes de la exposición. Cada uno cubre el punto ciego del otro.

### Qué probar online

La lección nombra tres ejes testeables:

1. Redacción y estructura del prompt. Métricas: éxito de tarea, retención, costo por solicitud.
2. Elección de modelo. Métricas: precisión de tarea, costo por solicitud y latencia P99 juntos.
3. Parámetros de generación como temperatura y top-p. Métrica: específica de tarea.

### El orden

Eval primero. Luego shadow y un canary para probar que la variante es estable. Luego un A/B test con un split de 50 por ciento cuando la variante es una alternativa distinta. Cuando es solo una versión mejorada del mismo comportamiento, el canary puede ir al 100 por ciento sin el paso de A/B. Mejorada significa que el eval mostró la ganancia. Las puertas del canary no miden la finalización de tareas, así que el salto confía en el eval para eso.

## Preguntas de seguimiento

- **Nivel 1:** Nombra una métrica que produce un experimento y un eval no. Esperado: una métrica a nivel de usuario como la retención, la conversión o la tasa de no-me-gusta.
- **Nivel 2:** El canary pasó, y el experimento muestra una caída pequeña en conversión. ¿Lo envías? Esperado: no por defecto. Escribe el criterio de escalación antes de que arranque el test, y trata una métrica primaria negativa como una parada.
- **Nivel 2:** ¿Cuándo te saltas el experimento después de un canary? Esperado: cuando la versión nueva es una mejora del mismo comportamiento, no una alternativa con una curva de costo o un tono distinto.
- **Nivel 3:** ¿Por qué el no-determinismo del modelo cambia el tamaño de muestra? Esperado: entradas idénticas dan salidas distintas, así que la muestra efectiva es menor que la nominal. La lección multiplica la muestra requerida por unos 1.3 a 1.5.

## Respuestas incorrectas

- "El set de eval es más grande, así que es más confiable." El set de eval es fijo y etiquetado, y mide corrección, no lo que prefieren los usuarios.
- "Corre el experimento y sáltate el eval para ahorrar una semana." Sin el eval, una regresión llega a los usuarios antes de que alguien pueda verla.
- "Si el eval y el experimento discrepan, el experimento está mal." Miden cosas distintas. Una respuesta correcta que a los usuarios no les gusta es un resultado real.

## Enseñado en

La [lección de A/B testing](../../../phases/17-infrastructure-and-production/21-ab-testing-llm-features/) separa evals de experimentos, y la [lección de progressive delivery](../../../phases/17-infrastructure-and-production/20-shadow-canary-progressive/) sitúa el experimento después del canary.