---
id: drift-score-on-prompts
title: Detect that the questions changed when the evals did not
card: production-mlops
kind: concept
level: 2
roles: [ai-evaluation-reliability-engineer, ai-data-engineer, applied-ai-engineer]
rounds: [ml-breadth, system-design]
tags: [drift, psi, embeddings, monitoring]
minutes: 8
lessons: [phases/19-capstone-projects/11-llm-observability-dashboard]
manuals: []
practice: []
cheatsheet: [genai-observability]
related: [production-mlops/five-minute-detection, production-mlops/evals-or-ab-test]
updated: 2026-11-03
---

Tus puntuaciones de eval han estado planos todo el año. Un product owner te dice que lo que los usuarios preguntan ha cambiado mucho desde la primavera. ¿Cómo detectas ese cambio desde la telemetría, y qué haces con el resultado?

## Respuesta corta

Embebe los prompts, agrúpalos por semana, y compara la semana con un baseline móvil usando un population stability index o una divergencia KL. Una puntuación al alza significa que la distribución de entrada se movió, incluso cuando las puntuaciones en tu set de eval fijo no lo hicieron. Alerta por encima de un umbral, luego muestrea y etiqueta prompts de la nueva distribución, refresca el set de eval, y revisa ruteo y prompts contra él.

## Respuesta completa

### Por qué los evals no pueden verlo

Un eval corre el modelo sobre un set fijo y etiquetado. Mide el modelo sobre las preguntas de la primavera pasada. Cuando cambian las preguntas, el set de eval no, así que la puntuación se queda plano mientras el producto sirve silenciosamente a una población distinta.

### El detector

El capstone corre un job semanal. Agrupa los embeddings de prompt de la semana y computa el PSI contra el baseline móvil de 4 semanas. La tabla de términos clave da la lectura usual: un PSI por encima de 0.2 señala un desplazamiento significativo. La salida de muestra muestra una semana tranquila en 0.08, por debajo de ese umbral. El mismo job puede usar una divergencia KL sobre los mismos embeddings. Rastrea la tendencia de la puntuación de eval al lado, para que ambas vistas estén en una sola página.

### Por aplicación, no solo global

Una puntuación global promedia la deriva hacia afuera. El ejercicio del capstone computa el PSI por application id, lo que muestra qué superficie se movió. Un bot de soporte y un asistente de código rara vez derivan juntos.

### Qué hacer con un desplazamiento real

1. Muestrea prompts de la nueva distribución, etiquétalos, y refresca el set de eval.
2. Re-corre los evals sobre el set refrescado. Un score plano en el set viejo no dice nada sobre el nuevo.
3. Revisa todo lo entrenado o ajustado sobre la distribución vieja: un clasificador de ruteo, los templates de prompt, los umbrales del cache.

### Dónde vive

En el plano de observabilidad: los spans aterrizan en el span store, el job semanal los lee, escribe una métrica, y la cadena de alertas la recoge.

## Preguntas de seguimiento

- **Nivel 2:** ¿Cuál es la diferencia entre un PSI sobre prompts y una puntuación de eval que cae? Esperado: el PSI mide las entradas, el eval mide el modelo sobre entradas fijas, y el primero puede moverse mientras el segundo se queda plano.
- **Nivel 2:** ¿Por qué correr el detector por application id? Esperado: una puntuación global promedia la deriva hacia afuera, y la vista por aplicación muestra qué superficie se movió.
- **Nivel 3:** ¿Qué sale mal con una referencia de una semana? Esperado: la estacionalidad semanal parece deriva, y la referencia se mueve junto con las entradas que debería medir.
- **Nivel 3:** El PSI cruzó el umbral después de una campaña de marketing. ¿Es eso un problema? Esperado: es un desplazamiento real en las entradas. La cuestión es si la calidad se sostuvo sobre ellas, así que muestrea, etiqueta y evalúa.

## Respuestas incorrectas

- "Scores de eval planos significan que no hay deriva." El set de eval es fijo, así que no puede ver el cambio de entradas.
- "Compara los strings crudos de los prompt." La redacción varía en cada solicitud. Los embeddings capturan la distribución del tema.
- "Alerta con cualquier score por encima de cero." Los valores pequeños son ruido. El umbral del capstone es 0.2.

## Enseñado en

El [capstone del dashboard de observabilidad](../../../phases/19-capstone-projects/11-llm-observability-dashboard/) corre el job semanal de PSI sobre embeddings de prompt y fija la cadena de alertas.