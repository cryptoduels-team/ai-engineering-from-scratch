---
id: take-home-stratified-eval
title: Build the eval that picks a retrieval configuration
card: rag
kind: take-home
level: 3
roles: [applied-ai-engineer, ai-evaluation-reliability-engineer, ai-data-engineer]
rounds: [take-home]
tags: [rag-eval, qrels, recall, stratified, take-home]
minutes: 60
lessons: [phases/05-nlp-foundations-to-advanced/23-chunking-strategies-rag, phases/19-capstone-projects/68-rag-eval-precision-recall, phases/19-capstone-projects/64-chunking-strategies-advanced]
manuals: []
practice: []
cheatsheet: [llm-evaluation, rag]
related: [rag/chunk-size-by-query-type, rag/recall-at-k-first]
updated: 2026-11-03
---

Take-home. Recibes un corpus de unos pocos cientos de documentos internos y un pipeline de recuperación con dos chunkers y dos retrievers detrás de flags. Construye la evaluación que le dice al equipo qué configuración enviar, y escribe qué significan los números. Tienes una noche.

## Respuesta corta

Construye primero un conjunto de consultas etiquetado, estratificado por tipo de consulta, con document ids de referencia y texto de respuesta de referencia para cada consulta. Corre cada configuración contra el mismo conjunto y reporta el recall at 5 para cada corte, más el MRR y la porción de consultas cuyo top 5 sostiene un fragmento con el texto de respuesta de referencia, y lee la dispersión entre configuraciones. Etiqueta a nivel de documento para que las mismas etiquetas califiquen cada troceador; si etiquetas a nivel de fragmento, registra el troceador en los qrels y vuelve a etiquetar tras cualquier cambio de troceador.

## Respuesta completa

### El entregable

1. **Un archivo de qrels.** Un registro por consulta con el texto de la consulta, los document ids de referencia, un mapa de relevancia graduada y el fragmento de texto de respuesta de referencia. Etiqueta a nivel de documento, no a nivel de fragmento, para que las etiquetas sobrevivan a un cambio de troceador.
2. **Un conjunto estratificado.** La lección de chunking usa un conjunto de 50 consultas repartido entre preguntas factoides, analíticas y multi-hop. Las consultas multi-hop revelan ganadores distintos que las factoides, y un promedio esconde la clase perdedora.
3. **La matriz de corridas.** Dos troceadores por dos recuperadores, cada celda contra los mismos qrels, los mismos valores de k.
4. **Las métricas.** Recall at 5 como el número primario, precisión at k al lado, MRR para la posición del primer acierto, nDCG si las etiquetas están graduadas, y un acierto de respuesta at 5 que cuenta una consulta solo cuando un fragmento del top cinco contiene el fragmento de texto de respuesta de referencia. El recall a nivel de documento no puede separar dos troceadores cuando ambos devuelven fragmentos del documento de referencia y solo uno devuelve el fragmento con la respuesta. El acierto de respuesta solo mide cobertura de extensión exacta: una respuesta multi-hop repartida entre varios fragmentos puede perderlo mientras el top cinco aún sostiene la respuesta, así que léelo al lado del recall y no como una puntuación completa de recuperación.
5. **El reporte.** Una tabla con una fila por configuración y una columna por corte, luego una recomendación y la razón, luego lo que medirías después.

### Qué esperar

La lección de comparación de chunking muestra el patrón: el divisor por encabezados gana en markdown, el agrupamiento semántico gana en prosa simple, y la división recursiva se defiende en un corpus mixto. El recuperador híbrido gana a la línea base léxica en exhaustividad. Tu corpus decide cuál de estos se sostiene.

### Las guardas que buscan los correctores

- El nivel de etiquetado está registrado en la cabecera de los qrels, y los ids de referencia a nivel de fragmento nombran el troceador con el que fueron producidos.
- Cualquier par de entrenamiento para un reordenador es disjunto de las consultas de la evaluación.
- Los resultados por consulta están guardados, no solo los promedios.
- El informe nombra lo que esta evaluación no puede decir: la calidad de respuesta, que necesita fidelidad y relevancia juzgadas por un modelo de otra familia o a mano.

## Preguntas de seguimiento

- **Nivel 3:** ¿Por qué partes las consultas por tipo? Esperado: las consultas factoides y multi-hop revelan ganadores distintos, y un promedio esconde la clase que pierde.
- **Nivel 3:** Las etiquetas fueron producidas con el troceador A. ¿Puedes reusarlas para el troceador B? Esperado: solo si las etiquetas están a nivel de documento o de extensión; los ids de fragmento cambian con las fronteras, así que registra el troceador en los qrels y vuelve a etiquetar de otro modo.
- **Nivel 4:** ¿Cómo justificas el conteo de consultas en el informe? Esperado: un conjunto estratificado de 50 consultas para la primera decisión, luego niveles de 20 consultas en CI, 200 de noche y 2000 semanalmente, con una nota de qué puede y no puede detectar cada nivel.
- **Nivel 4:** ¿Qué te niegas a concluir después de una noche? Esperado: cualquier cosa sobre calidad de respuesta, porque la evaluación califica la recuperación; la fidelidad y la relevancia necesitan un juez, y un juez de la propia familia del generador está sesgado.

## Respuestas incorrectas

- "Escribí diez preguntas yo mismo y corrí cada configuración." Diez preguntas de un tipo no pueden separar cuatro configuraciones ni exponer una clase que siempre falla.
- "Aquí está el recall promedio de cada configuración." Un promedio esconde los ganadores por corte y la clase que falla.
- "Cambié el troceador y reusé las etiquetas a nivel de fragmento." Los ids de fragmento ya no se alinean con los fragmentos nuevos; etiqueta a nivel de documento, o vuelve a etiquetar y registra el troceador en la cabecera de los qrels.

## Enseñado en

La lección de [chunking strategies](../../../phases/05-nlp-foundations-to-advanced/23-chunking-strategies-rag/) fija el conjunto estratificado de 50 consultas, la lección de [evaluación de RAG](../../../phases/19-capstone-projects/68-rag-eval-precision-recall/) define los qrels y los niveles, y la lección de [chunking comparison](../../../phases/19-capstone-projects/64-chunking-strategies-advanced/) muestra qué divisor gana sobre qué corpus.
