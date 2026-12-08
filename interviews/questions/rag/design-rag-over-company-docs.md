---
id: design-rag-over-company-docs
title: Design a question answering service over company documents
card: rag
kind: design
level: 3
roles: [applied-ai-engineer, forward-deployed-ai-engineer, ai-data-engineer, ai-evaluation-reliability-engineer]
rounds: [system-design]
tags: [rag, system-design, hybrid-search, access-control, evaluation]
minutes: 30
lessons: [phases/11-llm-engineering/06-rag, phases/11-llm-engineering/07-advanced-rag, phases/19-capstone-projects/69-end-to-end-rag-system, phases/19-capstone-projects/08-production-rag-chatbot, phases/19-capstone-projects/68-rag-eval-precision-recall]
manuals: []
practice: []
cheatsheet: [rag, rag-production]
related: [rag/filter-before-search, rag/refuse-when-confidence-is-low, rag/take-home-stratified-eval]
updated: 2026-11-03
---

Diseña un servicio de respuesta a preguntas sobre los documentos internos de una empresa: wikis, políticas, contratos y artículos de soporte, unos pocos cientos de miles de páginas, con actualizaciones semanales. Los usuarios son empleados con distintos derechos de acceso. Recorre el pipeline, la evaluación, y las primeras tres cosas que medirías en producción.

## Respuesta corta

Construye dos lados. El lado de ingesta parsea cada documento, lo chunk-ea por documento con un splitter structure-aware, embeddea los chunks, e indexa vectores dense y un índice BM25 con metadata y etiquetas de acceso en cada chunk. El lado de query filtra por acceso primero, corre recuperación híbrida con rank fusion, rerankea un pool de candidatos con un cross-encoder, y genera una respuesta citada con un path de rechazo. Pruébalo con un golden set etiquetado por expertos de dominio y un eval de recuperación que reporte el recall at k por clase de query, luego mide calidad de recuperación semanalmente, faithfulness y corrección de citaciones por turno, y costo por query en producción.

## Respuesta completa

### Requisitos primero

- **Frescura.** Actualizaciones semanales significan re-indexar los documentos cambiados, no reentrenar un modelo.
- **Acceso.** Distintos derechos significan etiquetas por chunk y un filtro antes de la recuperación.
- **Auditoría.** Las respuestas deben apuntar a los pasajes de los que vinieron.
- **Escala.** Cientos de miles de páginas no caben en ningún prompt; la recuperación decide lo que el modelo ve.

### Ingesta

1. Parsea cada documento a texto y estructura.
2. Chunk-ea por documento. Comienza con recursive splitting a 512 tokens y sin overlap; usa el header splitter para markdown; clampé cada chunk con un mínimo y un máximo; nunca dejes que un chunk cruce dos documentos.
3. Adjunta metadata: fuente, fecha, versión, categoría, autor, etiqueta de rol, jurisdicción o tag de unidad de negocio.
4. Embeddea cada chunk y escribe el vector con su payload. Construye un índice BM25 al lado con pesos de campo para que un match de título o código cuente más que un match de body.

### Query

1. Filtra el espacio candidato por la etiqueta de rol del caller antes de cualquier búsqueda.
2. Corre recuperación dense y BM25 en paralelo y fusiona por rank.
3. Envía el top 20 a un cross-encoder y conserva el top 5, el embudo que usa el capstone de producción.
4. Construye el prompt con las partes estables primero: el system prompt y las políticas estáticas, luego el contexto rerankeado, luego la pregunta. El capstone apunta a un cache hit rate de 60 a 80 por ciento sobre ese prefix, lo que baja el costo por query de 3 a 5 veces.
5. Genera con instrucciones de citar cada claim y de rechazar cuando los snippets no responden; haz gate en la nota rank-1 del reranker antes de la generación y suelta los claims sin citación después de ella.

### Evaluación antes del lanzamiento

- Un golden set de 200 pares de pregunta y respuesta con citaciones, etiquetado por un experto de dominio, como requiere el capstone.
- Qrels en tiers: un set de smoke de 20 queries en CI, un set de regresión de 200 nightly, un set profundo de 2000 semanalmente.
- Métricas de recuperación por clase de query: recall at k primero, luego MRR, luego nDCG si la relevancia es graduada.
- Métricas de respuesta: faithfulness y relevancia, juzgadas por un modelo de otra familia.
- Un red team de 50 prompts adversarios: jailbreaks, intentos de extracción de datos, preguntas fuera de dominio y fugas cross-unidad.

### Las primeras tres mediciones de producción

1. **Calidad de recuperación sobre el golden set, semanalmente.** El capstone alerta sobre una caída de 5 por ciento. Shortéala por tipo de documento y unidad de negocio.
2. **Faithfulness y corrección de citaciones por turno.** Estos atrapan al generador inventando o mal citando mientras la recuperación está bien.
3. **Costo y latencia por query por etapa.** Cache hit rate, tokens por query, y la división entre recuperación, en el rango de la lección de 50 a 200 ms, y generación, en el rango de 500 a 3000 ms.

## Preguntas de seguimiento

- **Nivel 3:** ¿Dónde vive el control de acceso? Esperado: en el filtro de recuperación, como etiquetas de rol en los chunks aplicadas antes de la búsqueda de similitud, y nunca en el texto del prompt.
- **Nivel 3:** Un documento cambia el martes. ¿Qué está stale y por cuánto? Esperado: sus chunks, hasta el próximo re-index; re-embeddea solo los documentos cambiados, lleva la versión en la metadata, y vigila la brecha entre actualizaciones de fuente y de índice.
- **Nivel 4:** ¿Cómo mantienes el costo del modelo bajo a este volumen? Esperado: un prompt cache-friendly con el system prompt y las políticas primero, el contexto rerankeado luego y la pregunta al final; el capstone apunta a un hit rate de 60 a 80 por ciento y un costo por query 3 a 5 veces menor.
- **Nivel 4:** El golden set pasa y un departamento aún reporta malas respuestas. ¿Qué haces? Esperado: shortea el eval por tipo de documento y clase de query, añade las queries reales de ese departamento a los qrels, y revisa si sus documentos están chunkeados por un splitter que calce con su formato.

## Respuestas incorrectas

- "Pon cada documento en un prompt largo." Cientos de miles de páginas no caben, y la lección presupuesta 2,500 a 5,000 tokens de texto recuperado por query por una razón.
- "Tuneа el modelo sobre los documentos cada semana." No puede citar, se vuelve stale entre runs, y no puede enforcement los derechos de acceso.
- "La búsqueda vectorial sola basta." Los identificadores, códigos y nombres exactos necesitan el lado léxico; corre ambos y fusiona.
- "Envía sin un set etiquetado, la demo funciona." Una demo sobre diez documentos no dice nada sobre cientos de miles de páginas; etiqueta el golden set primero.

## Enseñado en

La lección de [RAG](../../../phases/11-llm-engineering/06-rag/) construye las dos fases, la lección de [RAG avanzado](../../../phases/11-llm-engineering/07-advanced-rag/) añade búsqueda híbrida, reranking y filtros de metadata, la lección de [RAG end-to-end](../../../phases/19-capstone-projects/69-end-to-end-rag-system/) compone las etapas con un generador citado, el capstone de [RAG de producción](../../../phases/19-capstone-projects/08-production-rag-chatbot/) fija el golden set, el red team y los objetivos de cache, y la lección de [evaluación de RAG](../../../phases/19-capstone-projects/68-rag-eval-precision-recall/) tier-ea los qrels.