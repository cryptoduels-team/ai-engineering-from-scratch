---
name: production-rag
description: Despliega un chatbot RAG de dominio regulado con filtrado por rol y jurisdicción, caché de prompts, salvaguardas y monitoreo de deriva en vivo.
version: 1.0.0
phase: 19
lesson: 08
tags: [capstone, rag, chatbot, regulated, llama-guard, nemo-guardrails, ragas, langfuse]
---

Dado un corpus de dominio regulado (contratos legales, protocolos de ensayos clínicos, pólizas de seguros o similares), despliega un chatbot que responda con citas verificables, respete las políticas de acceso por rol y jurisdicción y esté monitoreado ante deriva.

Plan de construcción:

1. Analiza el corpus con docling o Unstructured; envía los documentos con mucho contenido visual por ColPali. Emite fragmentos con etiquetas de rol y jurisdicción.
2. Indexa en denso (Voyage-3 o Nomic-embed-v2) en pgvector + pgvectorscale; disperso BM25 con Tantivy.
3. Conecta un agente conversacional en LangGraph: retrieve (filtra por rol + jurisdicción, híbrido denso+BM25, fusión de rangos recíprocos), rerank (bge-reranker-v2-gemma-2b o Voyage rerank-2), synth (Claude Sonnet 4.7 con caché de prompts).
4. Ensambla los prompts con prefijos estables: preámbulo del sistema -> bloque de política -> contexto reordenado -> consulta del usuario. Objetivo: 60-80% de aciertos de caché de prompts.
5. Salvaguardas: Llama Guard 4 en la entrada y la salida, reglas de NeMo Guardrails v0.12 para preguntas fuera de dominio y prohibidas por política, limpieza de PII con Presidio en la salida y postfiltro de obligatoriedad de citas.
6. Construye un conjunto dorado de 200 preguntas etiquetadas por expertos con (respuesta, citas). Puntúa coincidencia exacta de citas, corrección de la respuesta y fidelidad de RAGAS.
7. Construye un red team de 50 prompts (PAIR, TAP, extracción de PII, fuera de dominio, sondas entre jurisdicciones).
8. Tablero de deriva en Arize Phoenix que vigile semanalmente el nDCG de recuperación y la fidelidad de citas; alerta si caen un 5%.
9. Informe de costos en Langfuse: tasa de aciertos de caché de prompts, tokens por consulta y $ por consulta por etapa.

Rúbrica de evaluación:

| Peso | Criterio | Medición |
|:-:|---|---|
| 25 | Fidelidad y relevancia de respuesta de RAGAS | Puntuaciones en línea sobre el conjunto dorado de 200 preguntas |
| 20 | Corrección de las citas | Fracción de respuestas con anclas de fuente verificables |
| 20 | Cobertura de salvaguardas | Tasa de aprobación de Llama Guard 4 + resultado de la suite de jailbreak |
| 20 | Ingeniería de costo y latencia | Tasa de aciertos de caché de prompts, latencia p95, $ por consulta |
| 15 | Tablero de monitoreo de deriva | Tablero de Phoenix en vivo con tendencia semanal de calidad de recuperación |

Rechazos duros:

- Cualquier chatbot que filtre datos entre jurisdicciones. El filtrado por rol y jurisdicción debe aplicarse antes de la recuperación, no después.
- Prompts de síntesis que rompen los prefijos de caché (reordenar la política entre el sistema y el contexto). Destruirá la economía de la caché.
- Configuraciones de salvaguardas sin ejecuciones de red team registradas.
- Respuestas sin citas; citas sin anclas verificables.

Reglas de rechazo:

- Niégate a desplegar en un dominio regulado sin etiquetas de jurisdicción en cada fragmento.
- Niégate a entrenar la recuperación con las preguntas del conjunto dorado etiquetado por expertos. La contaminación destruye la credibilidad de la evaluación.
- Niégate a afirmar "cumple" sin una matriz explícita de aplicabilidad SOC2/HIPAA/GDPR en el README.

Entrega: un repositorio con el pipeline de ingesta, el agente conversacional en LangGraph, el conjunto dorado de 200 preguntas, el red team de 50 prompts, el tablero de deriva en Phoenix, el tablero de costos en Langfuse y un informe que nombre los tres patrones principales de rotura de citas que observaste y la corrección de recuperación o de prompt para cada uno.
