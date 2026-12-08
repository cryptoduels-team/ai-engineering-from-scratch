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

Construye primero un set de queries etiquetado, estratificado por tipo de query, con gold document ids y texto de gold answer para cada query. Corre cada configuración contra el mismo set y reporta el recall at 5 para cada slice, más el MRR y la porción de queries cuyo top 5 sostiene un chunk con el texto de gold answer, y lee el spread entre configuraciones. Etiqueta a nivel de documento para que los mismos labels califiquen cada chunker; si etiquetas a nivel de chunk, registra el chunker en los qrels y re-etiqueta tras cualquier cambio de chunker.

## Respuesta completa

### El entregable

1. **Un archivo de qrels.** Un registro por query con el texto de la query, los gold document ids, un mapa de relevancia graduada y el substring de gold answer. Etiqueta a nivel de documento, no a nivel de chunk, para que los labels sobrevivan a un cambio de chunker.
2. **Un set estratificado.** La lección de chunking usa un set de 50 queries repartido entre preguntas factoides, analíticas y multi-hop. Las queries multi-hop revelan ganadores distintos que las factoides, y un promedio esconde la clase perdedora.
3. **La matriz de runs.** Dos chunkers por dos retrievers, cada celda contra los mismos qrels, los mismos valores de k.
4. **Las métricas.** Recall at 5 como el número primario, precision at k al lado, MRR para la posición del primer hit, nDCG si los labels están graduados, y un answer hit at 5 que cuenta una query solo cuando un chunk del top cinco contiene el substring de gold answer. El recall a nivel de documento no puede separar dos chunkers cuando ambos devuelven chunks del documento gold y solo uno devuelve el chunk con la respuesta. El answer hit mide solo cobertura de span exacto: una respuesta multi-hop repartida entre varios chunks puede perderlo mientras el top cinco aún soporte la respuesta, así que léelo al lado del recall y no como un score completo de recuperación.
5. **El reporte.** Una tabla con una fila por configuración y una columna por slice, luego una recomendación y la razón, luego lo que medirías después.

### Qué esperar

La lección de comparación de chunking muestra el patrón: el header splitter estructural gana en markdown, el semantic clustering gana en prosa simple, y recursive splitting se defiende en un corpus mixto. El retriever híbrido gana al baseline léxico en recall. Tu corpus decide cuál de estos se sostiene.

### Las guardas que buscan los correctores

- El nivel de etiquetado está registrado en el header de los qrels, y los gold ids a nivel de chunk nombran el chunker con el que fueron producidos.
- Cualquier par de entrenamiento para un reranker es disjunto de las queries del eval.
- Los resultados por query están persistidos, no solo los promedios.
- El write-up nombra lo que este eval no puede decir: la calidad de respuesta, que necesita faithfulness y relevancia juzgadas por un modelo de otra familia o a mano.

## Preguntas de seguimiento

- **Nivel 3:** ¿Por qué partes las queries por tipo? Esperado: las queries factoides y multi-hop revelan ganadores distintos, y un promedio esconde la clase que pierde.
- **Nivel 3:** Los labels fueron producidos con el chunker A. ¿Puedes reusarlos para el chunker B? Esperado: solo si los labels están a nivel de documento o span; los chunk ids cambian con las fronteras, así que registra el chunker en los qrels y re-etiqueta de otro modo.
- **Nivel 4:** ¿Cómo justificas el conteo de queries en el write-up? Esperado: un set estratificado de 50 queries para la primera decisión, luego tiers de 20 queries en CI, 200 nightly y 2000 semanalmente, con una nota de qué puede y no puede detectar cada tier.
- **Nivel 4:** ¿Qué te niegas a concluir después de una noche? Esperado: cualquier cosa sobre calidad de respuesta, porque el eval califica la recuperación; la faithfulness y la relevancia necesitan un judge, y un judge de la propia familia del generador está biasado.

## Respuestas incorrectas

- "Escribí diez preguntas yo mismo y corrí cada configuración." Diez preguntas de un tipo no pueden separar cuatro configuraciones ni exponer una clase que siempre falla.
- "Aquí está el recall promedio de cada configuración." Un promedio esconde los ganadores por slice y la clase que falla.
- "Cambié el chunker y reusé los labels a nivel de chunk." Los chunk ids ya no se alinean con los chunks nuevos; etiqueta a nivel de documento, o re-etiqueta y registra el chunker en el header de los qrels.

## Enseñado en

La lección de [chunking strategies](../../../phases/05-nlp-foundations-to-advanced/23-chunking-strategies-rag/) fija el set estratificado de 50 queries, la lección de [evaluación de RAG](../../../phases/19-capstone-projects/68-rag-eval-precision-recall/) define los qrels y los tiers, y la lección de [chunking comparison](../../../phases/19-capstone-projects/64-chunking-strategies-advanced/) muestra qué splitter gana sobre qué corpus.