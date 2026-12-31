---
id: benchmark-jump-capability-or-leak
title: Eight points after a new training corpus
card: evaluation
kind: design
level: 4
roles: [ai-evaluation-reliability-engineer, ai-data-engineer, applied-ai-engineer]
rounds: [design-review, ml-depth]
tags: [contamination, benchmarks, model-diff, custom-eval]
minutes: 12
lessons: [phases/10-llms-from-scratch/10-evaluation, phases/11-llm-engineering/10-evaluation]
manuals: []
practice: []
cheatsheet: [llm-evaluation]
related: [evaluation/benchmarks-stop-discriminating]
updated: 2026-11-03
---

Un modelo que hiciste fine tuning saltó ocho puntos en un benchmark público después de agregar un nuevo corpus scrapeado de la web a la mezcla de entrenamiento. Liderazgo quiere anunciarlo. Diseña la auditoría que te dice si el salto es capacidad o fuga, y di qué publicarías en vez de eso si es fuga.

## Respuesta corta

Audita contaminación antes de que nadie anuncie nada. Busca en el corpus nuevo las preguntas del benchmark y sus paráfrasis cercanas, y reporta la porción encontrada, luego re-corre el modelo sobre un custom eval versionado que el corpus no puede contener, y compara los casos de test individuales contra el modelo previo. Si el solapamiento es material y el custom eval no se movió, el salto es memorización, y publicas el resultado del custom eval con la porción de contaminación.

## Respuesta completa

### Por qué el salto es sospechoso

Los corpus de entrenamiento scrapean la web y las preguntas del benchmark viven en la web. Nadie tiene que quererlo a propósito. Un corpus scrapeado nuevo es el camino más probable para que el test entre al entrenamiento, y un benchmark saturado premia la memorización con saltos grandes. La misma lección lista enseñar al test y la saturación como los otros dos mecanismos que mueven una puntuación sin mover la capacidad.

### La auditoría

1. **Búsqueda de contaminación.** Revisa qué porción de las preguntas del eval, o paráfrasis cercanas de ellas, aparece en el corpus nuevo. Reporta matches exactos y near matches por separado con el método.
2. **Model diff.** Compara las dos versiones del modelo caso por caso: qué ítems mejoraron, qué retrocedieron, qué se quedaron. Si las mejoras se agrupan en los ítems que encontró la búsqueda, el diff nombra la fuga.
3. **Custom eval.** Corre ambos modelos sobre tu propia suite versionada de al menos 200 casos con edge cases, mantenida separada de todo ejemplo de entrenamiento y de prompt. Una ganancia real se muestra allí con un intervalo; una fuga no.
4. **Chequeo de separación.** Confirma que ningún caso del eval se solapa con los ejemplos de prompt o con los datos de fine tuning, porque un caso de test que también fue un ejemplo de entrenamiento mide memorización.

### Qué publicar

Los números del custom eval con intervalos, la porción de contaminación y el método, y la puntuación del benchmark con esa advertencia adjunta. Nunca un número de benchmark pelado. Y agrega el paso de dedup al pipeline de entrenamiento para que el siguiente corpus se revise contra cada set de eval antes de que inicie el entrenamiento.

## Preguntas de seguimiento

- **Nivel 3:** La búsqueda encuentra matches exactos de una porción pequeña y paráfrasis de una mayor. ¿Cuál conteo? Esperado: ambos; las paráfrasis también fugan la respuesta, así que reporta matches exactos y cercanos por separado con el método.
- **Nivel 3:** El custom eval también subió. ¿Es real el salto? Esperado: más probable, si la suite está versionada, separada de los datos de entrenamiento y es lo bastante grande para que la subida exceda su intervalo.
- **Nivel 4:** ¿Cómo previenes la pregunta la próxima vez? Esperado: deduplica los corpus de entrenamiento contra cada set de eval antes de entrenar, mantén los datos de eval fuera de los prompts y de los datos de fine tuning, y registra la comprobación en el reporte de entrenamiento.

## Respuestas equivocadas

- "No incluimos el benchmark a propósito, así que está limpio." El scraping a escala web lo incluye sin intención; la lección lo llama el camino normal hacia la contaminación.
- "Ocho puntos es demasiado grande para ser ruido." El ruido no es la alternativa; la memorización lo es, y produce saltos grandes.
- "Anuncia el benchmark y agrega la advertencia después." Publica el custom eval con intervalos y la porción de contaminación; un número de benchmark pelado es la afirmación que no puedes defender.

## Enseñado en

La [lección de evaluación](../../../phases/10-llms-from-scratch/10-evaluation/) explica la contaminación y fija los ejercicios de detección de contaminación y model diff, y la [lección de evaluación y testing](../../../phases/11-llm-engineering/10-evaluation/) advierte contra testear sobre ejemplos de entrenamiento.