---
id: rag-service-company-docs
title: Design cited search over ten repositories of code
card: system-design
kind: design
level: 3
roles: [applied-ai-engineer, forward-deployed-ai-engineer, ai-data-engineer, agentic-ai-engineer]
rounds: [system-design]
tags: [rag, hybrid-retrieval, reranking, citations, incremental-indexing]
minutes: 25
lessons: [phases/19-capstone-projects/02-rag-over-codebase, phases/11-llm-engineering/13-production-app]
manuals: []
practice: []
cheatsheet: [rag-production, rag]
related: [system-design/batched-inference-api-budget, system-design/eval-platform-ship-gate]
updated: 2026-11-03
---

Una organización de ingeniería quiere hacer preguntas a través de 10 repositorios con unas 2M líneas de código y obtener respuestas que citen archivo y línea. El índice debe mantenerse fresco en cada push. Diseña la ingestión, la recuperación, el paso de respuesta, la ruta de frescura, y la evaluación, con los presupuestos que te comprometerías a cumplir.

## Respuesta corta

Analiza cada archivo en nodos de función y clase y chunka en esas fronteras, dale a cada chunk un embedding denso, términos dispersos y un resumen de una oración, y guarda un grafo de imports y llamadas entre fragmentos. Una consulta corre búsqueda densa y dispersa en paralelo, fusiona y deduplica, rerankea las top 50 con un cross-encoder para conservar 10, y las entrega a un modelo de contexto largo que debe citar cada afirmación por archivo y línea; las afirmaciones sin cita se descartan. Un push dispara un diff a nivel de símbolo para que solo los chunks cambiados se re-embedded, con un presupuesto de menos de 60 segundos para un push de 50 archivos. La calidad se mide en 100 preguntas cross-repo etiquetadas con MRR@10, nDCG@10, fidelidad de citas y latencia p50 y p99.

## Respuesta completa

### Ingestión

- Un webhook de push inicia un worker que colecta los archivos cambiados.
- Un analizador con gramáticas para los lenguajes de la flota extrae nodos de función y clase con su span de código completo. Los chunks siguen fronteras de nodo, no ventanas fijas de tokens.
- Cada fragmento recibe tres representaciones: un embedding denso de código, términos dispersos en un índice ponderado por campo con nombres de símbolo pesados 4, cuerpos 1 y resúmenes 2, y un resumen de una oración escrito por un modelo pequeño con el preámbulo del sistema en caché.
- Un grafo de símbolos registra imports, llamadas e herencia a través de archivos y repositorios, usado en tiempo de consulta para expandir la recuperación a través de fronteras de repo.

El resumen es la tercera modalidad recuperable: un usuario pregunta cómo se autoriza algo, el código dice `check_permission`, y el resumen dice autorización.

### Recuperación y respuesta

1. Dispara búsqueda densa y dispersa en paralelo, deduplica por repositorio, ruta y símbolo.
2. Reranca las top 50 con un cross-encoder y conserva las top 10.
3. Llama al sintetizador con los chunks rerankeados y un system prompt en caché, requiriendo un ancla de archivo y línea en cada afirmación.
4. Analiza la salida y comprueba cada ancla contra el span en el commit indexado; una afirmación sin ancla, o con un span que falta o que no la apoya, se vuelve a pedir o se descarta. Solo regresan afirmaciones verificadas.

La búsqueda coseno ingenua sola está envenenada por boilerplate generado, duplicación de monorepo y símbolos rara vez importados, que es por lo que existen la búsqueda híbrida, el reordenador y el grafo.

### Frescura

En cada webhook computa el diff a nivel de símbolo. Re-embedea solo los chunks cuyo texto cambió, recomputa las aristas de import, llamada y herencia de los símbolos cambiados, y elimina los fragmentos, resúmenes y aristas de archivos y símbolos removidos de todos los stores. El presupuesto es un push de 50 archivos buscable en menos de 60 segundos para toda la flota, sin reprocesar las 2M líneas.

### Evaluación y presupuestos

| Peso | Criterio | Medida |
|---|---|---|
| 25 | Calidad de recuperación | MRR@10 y nDCG@10 en 100 preguntas selladas |
| 20 | Fidelidad de citas | Parte de afirmaciones con ancla verificable de archivo y línea |
| 20 | Latencia y escala | Latencia de consulta p95 a 10k QPS sobre el corpus indexado |
| 20 | Indexación incremental | Tiempo de push a buscable en un commit de 50 archivos |
| 15 | Formateo de la respuesta | Citas clickables, previsualizaciones de snippet, affordance de seguimiento |

Una re-ejecución semanal de las 100 preguntas con una alerta ante una caída de MRR@10 mayor a 5% atrapa drift en el índice o en los modelos.

### El servicio alrededor

La ruta de consulta vive dentro del stack de producción de la lección de aplicación: un gateway con límites por usuario, guardrails en entrada y salida, streaming de la respuesta, logs estructurados por paso de recuperación y síntesis, y tracking de costo que atribuye por separado el modelo de resumen, los embeddings, el reordenador y el sintetizador.

## Seguimientos

- **Nivel 3:** ¿Por qué chunka en nodos de sintaxis en vez de ventanas fijas de tokens? Esperado: una ventana corta funciones por la mitad y mezcla vecinos; un nodo es una unidad coherente con un nombre de símbolo estable para citar y deduplicar.
- **Nivel 3:** ¿Qué agrega el reordenador que los dos recuperadores no pueden? Esperado: puntúa cada par consulta y candidato junto, lo cual es más preciso que el coseno sobre embeddings separados, a un costo que solo las top 50 pueden pagar.
- **Nivel 4:** El boilerplate generado compone un quinto del corpus. ¿Qué pasa y qué cambias? Esperado: envenenamiento de recuperación, donde código generado casi duplicado aprieta los resultados; marca los chunks generados en el contenido y baja su peso.
- **Nivel 4:** Una pregunta necesita código de cuatro repositorios. ¿Qué componente lleva eso? Esperado: el grafo de símbolos expande el conjunto de candidatos a través de aristas de import y llamada, así que el reordenador ve chunks de repositorios que la primera búsqueda se perdió.

## Respuestas equivocadas

- "Una ventana de contexto de un millón de tokens reemplaza la recuperación." El contexto ayuda pero no ordena; las preguntas cross-repo aún necesitan recuperación y citas.
- "Los embeddings densos solos bastan para código." Los nombres exactos de símbolo necesitan el índice disperso, y el resumen atrapa la intención que el texto de código no enuncia.
- "Re-indexa toda la flota en cada push para mantenerlo simple." Reprocesar 2M líneas por commit revienta el presupuesto de frescura; el diff mantiene el índice consistente por una fracción del trabajo.

## Enseñado en

El [capstone de RAG sobre un codebase](../../../phases/19-capstone-projects/02-rag-over-codebase/) da la ingestión, la recuperación híbrida, la regla de citas, el presupuesto de frescura y la rúbrica, y la [lección de aplicación LLM en producción](../../../phases/11-llm-engineering/13-production-app/) da el servicio alrededor de la ruta de consulta.