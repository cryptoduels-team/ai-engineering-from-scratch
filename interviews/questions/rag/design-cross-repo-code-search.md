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

Chunkea en nodos del árbol de sintaxis, funciones y clases, no en ventanas fijas, y dale a cada chunk tres formas recuperables: un dense embedding de código, términos BM25 con el nombre del símbolo pineado sobre el body, y un summary de una oración en lenguaje natural. Recupera híbrido, rerankea con un cross-encoder, y sintetiza con citaciones obligatorias de archivo y línea que un post-filter enforcement. La frescura es la parte difícil: un push dispara un diff a nivel de símbolo para que solo los chunks cambiados re-embedeen y solo los edges cross-file afectados recomputen.

## Respuesta completa

### Por qué las ventanas fijas fallan en código

Una ventana fija corta un identificador a la mitad y separa el body de una función de su firma. El capstone parsea cada archivo con un parser de árbol de sintaxis, extrae nodos de función y clase, y emite un chunk por nodo con su repositorio, path, línea de inicio, línea de fin, símbolo y body. La frontera del chunk es la unidad que el usuario quiere citada.

### Tres representaciones por chunk

| Forma | Atrapa |
|---|---|
| Dense embedding del código | preguntas parafraseadas sobre comportamiento |
| BM25 con pesos de campo, nombre de símbolo 4, summary 2, body 1 | nombres de símbolos literales y "find the function named X" |
| Un summary de una oración desde un modelo pequeño cacheado | un usuario que dice "authorized" cuando el código dice `check_permission` |

Los usuarios preguntan en inglés sobre código que usa otras palabras. El summary añade la modalidad que ni el embedding de código ni el índice léxico cubren.

### El symbol graph

Registra edges de imports, llamadas e herencia a través de archivos y repositorios. En tiempo de query, expande la recuperación a lo largo de los edges para que una pregunta que cruza cuatro repositorios aún encuentre la cadena del caller a la configuración del presupuesto.

### El path de la query

Recupera dense y BM25 en paralelo, deduplica por repositorio, path y símbolo, rerankea el top 50 y conserva el top 10, sintetiza con un system prompt cacheado, y exige un anchor de repositorio, path y rango de línea en cada claim. Un claim sin anchor se marca para re-preguntar o se suelta.

### Frescura incremental

Un push dispara un diff de archivos cambiados y símbolos cambiados. Solo los chunks cuyo texto cambió re-embedean. Los edges cross-file de los chunks cambiados recomputan, lo que cubre imports, llamadas e herencia, así que una llamada o clase base cambiada no deja un edge stale. Un archivo o símbolo borrado remueve sus chunks de los índices dense y léxicos y sus edges del graph, para que la búsqueda no lo pueda devolver después del push. El objetivo del capstone es un push de 50 archivos searchable en menos de 60 segundos en la flota de 2M líneas.

### Evaluación

Etiqueta 100 preguntas cross-repositorio con respuestas gold de archivo y línea. Mide MRR at 10, nDCG at 10, citation faithfulness como la fracción de claims con un anchor verificable, y latencia p50 y p99. Re-corre el set semanalmente y alerta sobre una caída de MRR at 10 arriba de 5 por ciento.

### Dónde se rompe

- **Código generado.** El boilerplate de generadores de código envenena la recuperación con near duplicates; marca los chunks generados en el payload y baja su peso. El capstone inyecta 20 por ciento de código generado para mostrar el efecto.
- **Duplicación en monorepo.** El código de utility repetido reparte la señal léxica sobre copias; deduplica por símbolo.
- **La cola larga.** Los símbolos raramente importados tienen embeddings débiles; el lado léxico y el summary los cargan.
- **Un push grande.** Un commit que retoca la mitad de los archivos es donde se testea el path incremental; mide el tiempo push-to-searchable, no solo el promedio.

## Preguntas de seguimiento

- **Nivel 3:** ¿Por qué tres formas por chunk y no un buen embedding? Esperado: los usuarios preguntan cómo algo está autorizado mientras el código dice `check_permission`; el summary puentea una brecha de vocabulario que ni el embedding de código ni BM25 cubren.
- **Nivel 3:** ¿Qué compra el symbol graph en tiempo de query? Esperado: expansión a través de las fronteras de repositorio, desde una función a sus callers e imports, para que una pregunta que abarca varios repositorios encuentre la cadena completa.
- **Nivel 4:** Boilerplate generado entra al corpus. ¿Qué pasa y qué haces? Esperado: el código near-duplicate envenena la recuperación; marca los chunks generados en el payload y baja su peso.
- **Nivel 4:** ¿Cuál es el objetivo de frescura y cómo lo sostienes? Esperado: un push de 50 archivos searchable en menos de 60 segundos en la flota de 2M líneas, re-embedeando solo los chunks cambiados y recomputando solo los edges afectados.

## Respuestas incorrectas

- "Chunké el código cada 512 tokens como la prosa." Las ventanas fijas cortan identificadores a la mitad y separan una función de su firma; corta en nodos del árbol de sintaxis.
- "Re-indexa toda la flota en cada push." Dos millones de líneas por commit nunca alcanza; haz diff a nivel de símbolo.
- "Las citaciones son opcionales para respuestas de código." El capstone rechaza cualquier claim sin un anchor de archivo y línea; el post-filter lo suelta o re-pregunta.

## Enseñado en

El capstone de [RAG sobre codebase](../../../phases/19-capstone-projects/02-rag-over-codebase/) fija los chunks syntax-aware, las tres formas, el symbol graph, el re-index incremental y el eval, y la lección de [RAG avanzado](../../../phases/11-llm-engineering/07-advanced-rag/) suministra la búsqueda híbrida y el reranking.