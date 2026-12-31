---
id: rerank-pool-size
title: Pick how many candidates the reranker scores
card: rag
kind: tradeoff
level: 3
roles: [applied-ai-engineer, ai-evaluation-reliability-engineer]
rounds: [system-design, ml-depth]
tags: [reranking, cross-encoder, latency, recall]
minutes: 10
lessons: [phases/19-capstone-projects/66-reranker-cross-encoder]
manuals: []
practice: []
cheatsheet: [rag-production]
related: [rag/bi-encoder-vs-cross-encoder, rag/cross-encoder-passes-per-query]
updated: 2026-11-03
---

Incorporas un codificador cruzado (cross-encoder) después de la recuperación híbrida. El prompt final incluye K fragmentos. ¿Cómo eliges N, la cantidad de candidatos que evaluará el reordenador? Un ingeniero propone reducir N para cumplir el límite de latencia. ¿En qué condiciones rechazarías esa propuesta?

## Respuesta corta

Prueba distintos valores de N con consultas reservadas para evaluación y compara la exhaustividad tras la reordenación con la latencia. En el ejemplo, la mejora se reduce entre 20 y 50 candidatos y, a partir de ahí, evaluar más pares añade costo sin mejorar el resultado. Como regla práctica, empieza con al menos tres veces K candidatos: el reordenador no puede recuperar un fragmento que no recibió.

## Respuesta completa

### Cuántos candidatos conviene evaluar

El codificador dual recupera N candidatos. El codificador cruzado evalúa cada par de consulta y documento y conserva los K mejores. En la curva ilustrativa de la lección, la exhaustividad en la posición 1 mejora cuando N pasa de 5 a 20, aumenta menos al llegar a 50 y se mantiene al llegar a 100. Son cifras ilustrativas, no mediciones de los datos de prueba. Determina dónde empieza a aplanarse la curva en tu propio sistema.

### El límite de la recuperación inicial

La exhaustividad entre los N candidatos iniciales limita la que puede alcanzar el reordenador. Si N es igual a K, solo se puede modificar el orden de los K fragmentos, no el conjunto seleccionado. Por eso la exhaustividad entre los K primeros permanece igual aunque el mejor resultado suba al primer puesto.

### Cómo controlar el costo

- Procesa los N pares en un lote durante una sola pasada del modelo. Evaluarlos uno por uno exige N pasadas consecutivas.
- Calcula la memoria necesaria. Los pesos de un codificador cruzado de 22 millones de parámetros ocupan 88 MB en float32, sin contar la memoria del lote.
- Guarda las puntuaciones en caché usando como clave el hash de la consulta y el identificador del documento. Mientras no cambien los documentos ni el modelo, puedes reutilizarlas y reducir la latencia.

### Evalúa los dos modelos y N en conjunto

El valor de N depende tanto del codificador dual como del codificador cruzado. Si cambias uno de los modelos, vuelve a comparar los valores de N.

## Preguntas de seguimiento

- **Nivel 3:** ¿Por qué se aplana la curva? Esperado: a partir de cierto punto es poco probable que los candidatos adicionales sean pertinentes. El modelo sigue gastando recursos en evaluarlos, pero apenas mejora la selección.
- **Nivel 3:** ¿Qué ocurre si reduces N de 50 a 10 para ahorrar tiempo? Esperado: puede bajar la exhaustividad máxima, porque los fragmentos descartados ya no se pueden seleccionar. Vuelve a evaluar el sistema para medir el efecto.
- **Nivel 4:** Si cambia el modelo de embeddings, ¿sigue siendo válido el valor elegido de N? Esperado: hay que comprobarlo. El nuevo codificador dual puede recuperar un conjunto distinto de candidatos. Repite la evaluación antes del despliegue.
- **Nivel 4:** ¿Cómo reduces la latencia sin disminuir N? Esperado: procesa los N pares en un solo lote y guarda las puntuaciones en caché por consulta e identificador del documento.

## Respuestas incorrectas

- "Fija N igual a K para ahorrar tiempo." Solo se puede cambiar el orden de los K fragmentos. La exhaustividad entre los K primeros se mantiene igual.
- "Cuanto mayor sea N, mejor." Una vez que se aplana la curva, evaluar más candidatos aumenta el costo sin aportar una mejora apreciable.
- "Elige N una vez y mantenlo." La elección de N depende de ambos modelos. Si cambias uno, vuelve a evaluarla.

## Enseñado en

La [lección sobre el codificador cruzado](../../../phases/19-capstone-projects/66-reranker-cross-encoder/) muestra cómo comparar calidad y latencia, explica la regla de tres veces K y detalla cómo procesar los pares por lotes y estimar la memoria necesaria.
