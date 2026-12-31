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

Construye dos lados. El lado de ingesta analiza cada documento, lo trocea por documento con un divisor consciente de la estructura, genera los embeddings de los fragmentos, e indexa vectores densos y un índice BM25 con metadata y etiquetas de acceso en cada fragmento. El lado de consulta filtra por acceso primero, corre recuperación híbrida con fusión por posición, reordena un pool de candidatos con un cross-encoder, y genera una respuesta citada con un camino de rechazo. Pruébalo con un conjunto de referencia etiquetado por expertos de dominio y una evaluación de recuperación que reporte el recall at k por clase de consulta, luego mide calidad de recuperación semanalmente, fidelidad y corrección de citaciones por turno, y costo por consulta en producción.

## Respuesta completa

### Requisitos primero

- **Frescura.** Actualizaciones semanales significan re-indexar los documentos cambiados, no reentrenar un modelo.
- **Acceso.** Distintos derechos significan etiquetas por fragmento y un filtro antes de la recuperación.
- **Auditoría.** Las respuestas deben apuntar a los pasajes de los que vinieron.
- **Escala.** Cientos de miles de páginas no caben en ningún prompt; la recuperación decide lo que el modelo ve.

### Ingesta

1. Analiza cada documento a texto y estructura.
2. Trocea por documento. Comienza con división recursiva a 512 tokens y sin solapamiento; usa el divisor por encabezados para markdown; limita cada fragmento con un mínimo y un máximo; nunca dejes que un fragmento cruce dos documentos.
3. Adjunta metadata: fuente, fecha, versión, categoría, autor, etiqueta de rol, jurisdicción o etiqueta de unidad de negocio.
4. Genera el embedding de cada fragmento y escribe el vector con su payload. Construye un índice BM25 al lado con pesos de campo para que una coincidencia de título o código cuente más que una coincidencia de body.

### Consulta

1. Filtra el espacio candidato por la etiqueta de rol de quien consulta antes de cualquier búsqueda.
2. Corre recuperación densa y BM25 en paralelo y fusiona por posición.
3. Envía el top 20 a un cross-encoder y conserva el top 5, el embudo que usa el capstone de producción.
4. Construye el prompt con las partes estables primero: el system prompt y las políticas estáticas, luego el contexto reordenado, luego la pregunta. El capstone apunta a una tasa de aciertos de caché de 60 a 80 por ciento sobre ese prefijo, lo que baja el costo por consulta de 3 a 5 veces.
5. Genera con instrucciones de citar cada afirmación y de rechazar cuando los fragmentos no responden; aplica la puerta de la puntuación rank-1 del reordenador antes de la generación y descarta las afirmaciones sin citación después de ella.

### Evaluación antes del lanzamiento

- Un conjunto de referencia de 200 pares de pregunta y respuesta con citaciones, etiquetado por un experto de dominio, como requiere el capstone.
- Qrels en niveles: un conjunto de humo de 20 consultas en CI, un conjunto de regresión de 200 nocturno, un conjunto profundo de 2000 semanalmente.
- Métricas de recuperación por clase de consulta: recall at k primero, luego MRR, luego nDCG si la relevancia es graduada.
- Métricas de respuesta: fidelidad y relevancia, juzgadas por un modelo de otra familia.
- Un equipo rojo de 50 prompts adversarios: escapes de instrucciones, intentos de extracción de datos, preguntas fuera de dominio y fugas entre unidades.

### Las primeras tres mediciones de producción

1. **Calidad de recuperación sobre el conjunto de referencia, semanalmente.** El capstone alerta sobre una caída de 5 por ciento. Dividelá por tipo de documento y unidad de negocio.
2. **Fidelidad y corrección de citaciones por turno.** Estas atrapan al generador inventando o citando mal mientras la recuperación está bien.
3. **Costo y latencia por consulta por etapa.** Tasa de aciertos de caché, tokens por consulta, y la división entre recuperación, en el rango de la lección de 50 a 200 ms, y generación, en el rango de 500 a 3000 ms.

## Preguntas de seguimiento

- **Nivel 3:** ¿Dónde vive el control de acceso? Esperado: en el filtro de recuperación, como etiquetas de rol en los fragmentos aplicadas antes de la búsqueda de similitud, y nunca en el texto del prompt.
- **Nivel 3:** Un documento cambia el martes. ¿Qué está desactualizado y por cuánto? Esperado: sus fragmentos, hasta el próximo re-index; vuelve a embeber solo los documentos cambiados, lleva la versión en la metadata, y vigila la brecha entre actualizaciones de fuente y de índice.
- **Nivel 4:** ¿Cómo mantienes el costo del modelo bajo a este volumen? Esperado: un prompt amigable con la caché con el system prompt y las políticas primero, el contexto reordenado luego y la pregunta al final; el capstone apunta a una tasa de aciertos de 60 a 80 por ciento y un costo por consulta 3 a 5 veces menor.
- **Nivel 4:** El conjunto de referencia pasa y un departamento aún reporta malas respuestas. ¿Qué haces? Esperado: divide la evaluación por tipo de documento y clase de consulta, añade las consultas reales de ese departamento a los qrels, y revisa si sus documentos están troceados por un divisor que cuadre con su formato.

## Respuestas incorrectas

- "Pon cada documento en un prompt largo." Cientos de miles de páginas no caben, y la lección presupuesta 2,500 a 5,000 tokens de texto recuperado por consulta por una razón.
- "Ajusta el modelo sobre los documentos cada semana." No puede citar, queda desactualizado entre corridas, y no puede hacer cumplir los derechos de acceso.
- "La búsqueda vectorial sola basta." Los identificadores, códigos y nombres exactos necesitan el lado léxico; corre ambos y fusiona.
- "Envía sin un conjunto etiquetado, la demo funciona." Una demo sobre diez documentos no dice nada sobre cientos de miles de páginas; etiqueta el conjunto de referencia primero.

## Enseñado en

La lección de [RAG](../../../phases/11-llm-engineering/06-rag/) construye las dos fases, la lección de [RAG avanzado](../../../phases/11-llm-engineering/07-advanced-rag/) añade búsqueda híbrida, reordenación y filtros de metadata, la lección de [RAG end-to-end](../../../phases/19-capstone-projects/69-end-to-end-rag-system/) compone las etapas con un generador citado, el capstone de [RAG de producción](../../../phases/19-capstone-projects/08-production-rag-chatbot/) fija el conjunto de referencia, el equipo rojo y los objetivos de caché, y la lección de [evaluación de RAG](../../../phases/19-capstone-projects/68-rag-eval-precision-recall/) reparte los qrels en niveles.
