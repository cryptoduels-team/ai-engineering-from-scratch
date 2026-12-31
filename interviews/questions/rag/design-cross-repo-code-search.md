---
id: design-cross-repo-code-search
title: Design code search across ten repositories that stays fresh
card: rag
kind: design
level: 4
roles: [applied-ai-engineer, ai-data-engineer, forward-deployed-ai-engineer]
rounds: [system-design]
tags: [code-search, ast-chunking, symbol-graph, incremental-index, citations]
minutes: 30
lessons: [phases/19-capstone-projects/02-rag-over-codebase, phases/11-llm-engineering/07-advanced-rag]
manuals: []
practice: []
cheatsheet: [rag-production]
related: [rag/design-rag-over-company-docs, rag/hyde-invents-a-symbol]
updated: 2026-11-03
---

Diseña un servicio de búsqueda de código que responda preguntas como "cómo se enforcement el presupuesto de retry de upload" a través de 10 repositorios con unos 2M líneas de código, y que se mantenga fresco en cada push. ¿Qué es diferente de la recuperación de documentos, y dónde se rompe?

## Respuesta corta

Trocea en nodos del árbol de sintaxis, funciones y clases, no en ventanas fijas, y dale a cada fragmento tres formas recuperables: un embedding denso de código, términos BM25 con el nombre del símbolo repetido sobre el body, y un resumen de una oración en lenguaje natural. Recupera en híbrido, reordena con un cross-encoder, y sintetiza con citaciones obligatorias de archivo y línea que un filtro posterior hace cumplir. La frescura es la parte difícil: un push dispara una comparación a nivel de símbolo para que solo los fragmentos cambiados se vuelvan a embeber y solo las relaciones entre archivos afectadas se recalculen.

## Respuesta completa

### Por qué las ventanas fijas fallan en código

Una ventana fija corta un identificador a la mitad y separa el body de una función de su firma. El capstone analiza cada archivo con un analizador de árbol de sintaxis, extrae nodos de función y clase, y emite un fragmento por nodo con su repositorio, path, línea de inicio, línea de fin, símbolo y body. La frontera del fragmento es la unidad que el usuario quiere citada.

### Tres representaciones por fragmento

| Forma | Atrapa |
|---|---|
| Embedding denso del código | preguntas parafraseadas sobre comportamiento |
| BM25 con pesos de campo, nombre de símbolo 4, summary 2, body 1 | nombres de símbolos literales y "find the function named X" |
| Un resumen de una oración desde un modelo pequeño cacheado | un usuario que dice "authorized" cuando el código dice `check_permission` |

Los usuarios preguntan en inglés sobre código que usa otras palabras. El resumen añade la modalidad que ni el embedding de código ni el índice léxico cubren.

### El grafo de símbolos

Registra relaciones de imports, llamadas y herencia a través de archivos y repositorios. En tiempo de consulta, expande la recuperación a lo largo de esas relaciones para que una pregunta que cruza cuatro repositorios aún encuentre la cadena de quien llama a la configuración del presupuesto.

### El recorrido de la consulta

Recupera en denso y BM25 en paralelo, deduplica por repositorio, path y símbolo, reordena el top 50 y conserva el top 10, sintetiza con un system prompt cacheado, y exige un anclaje de repositorio, path y rango de línea en cada afirmación. Una afirmación sin anclaje se marca para volver a preguntar o se descarta.

### Frescura incremental

Un push dispara una comparación de archivos cambiados y símbolos cambiados. Solo los fragmentos cuyo texto cambió se vuelven a embeber. Las relaciones entre archivos de los fragmentos cambiados se recalculan, lo que cubre imports, llamadas y herencia, así que una llamada o clase base cambiada no deja una relación obsoleta. Un archivo o símbolo borrado saca sus fragmentos de los índices denso y léxico y sus relaciones del grafo, para que la búsqueda no lo pueda devolver después del push. El objetivo del capstone es un push de 50 archivos localizable en menos de 60 segundos en la flota de 2M líneas.

### Evaluación

Etiqueta 100 preguntas entre repositorios con respuestas esperadas de archivo y línea. Mide MRR at 10, nDCG at 10, fidelidad de citas como la fracción de afirmaciones con un anclaje verificable, y latencia p50 y p99. Repite el conjunto semanalmente y alerta sobre una caída de MRR at 10 arriba de 5 por ciento.

### Dónde se rompe

- **Código generado.** El texto repetitivo de generadores de código envenena la recuperación con casi duplicados; marca los fragmentos generados en el payload y baja su peso. El capstone inyecta 20 por ciento de código generado para mostrar el efecto.
- **Duplicación en monorepo.** El código de utilidad repetido reparte la señal léxica sobre copias; deduplica por símbolo.
- **La cola larga.** Los símbolos raramente importados tienen embeddings débiles; el lado léxico y el resumen los cargan.
- **Un push grande.** Un commit que retoca la mitad de los archivos es donde se prueba el recorrido incremental; mide el tiempo de push a localizable, no solo el promedio.

## Preguntas de seguimiento

- **Nivel 3:** ¿Por qué tres formas por fragmento y no un buen embedding? Esperado: los usuarios preguntan cómo algo está autorizado mientras el código dice `check_permission`; el resumen tiende un puente sobre una brecha de vocabulario que ni el embedding de código ni BM25 cubren.
- **Nivel 3:** ¿Qué aporta el grafo de símbolos en tiempo de consulta? Esperado: expansión a través de las fronteras de repositorio, desde una función a quienes la llaman y a sus imports, para que una pregunta que abarca varios repositorios encuentre la cadena completa.
- **Nivel 4:** Entra texto generado repetitivo al corpus. ¿Qué pasa y qué haces? Esperado: el código casi duplicado envenena la recuperación; marca los fragmentos generados en el payload y baja su peso.
- **Nivel 4:** ¿Cuál es el objetivo de frescura y cómo lo sostienes? Esperado: un push de 50 archivos localizable en menos de 60 segundos en la flota de 2M líneas, volviendo a embeber solo los fragmentos cambiados y recalculando solo las relaciones afectadas.

## Respuestas incorrectas

- "Trocea el código cada 512 tokens como la prosa." Las ventanas fijas cortan identificadores a la mitad y separan una función de su firma; corta en nodos del árbol de sintaxis.
- "Re-indexa toda la flota en cada push." Dos millones de líneas por commit nunca alcanza; compara a nivel de símbolo.
- "Las citaciones son opcionales para respuestas de código." El capstone rechaza cualquier afirmación sin un anclaje de archivo y línea; el filtro posterior la descarta o vuelve a preguntar.

## Enseñado en

El capstone de [RAG sobre codebase](../../../phases/19-capstone-projects/02-rag-over-codebase/) fija los fragmentos conscientes de sintaxis, las tres formas, el grafo de símbolos, la re-indexación incremental y la evaluación, y la lección de [RAG avanzado](../../../phases/11-llm-engineering/07-advanced-rag/) suministra la búsqueda híbrida y la reordenación.
