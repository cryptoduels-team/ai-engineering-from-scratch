# Proyecto final 08 — Asistente conversacional con RAG en producción para un sector regulado

> Harvey, Glean, Mendable y LlamaCloud ejecutan el mismo patrón de producción en 2026. Ingesta con docling o Unstructured y ColPali para contenido visual. Búsqueda híbrida. Reordenación con bge-reranker-v2-gemma. Síntesis con Claude Sonnet 4.7 usando caché de prompts con una tasa de aciertos de 60-80%. Protección con Llama Guard 4 y NeMo Guardrails. Vigilancia con Langfuse y Phoenix. Calificación con RAGAS sobre un golden set de 200 preguntas. Construye uno en un dominio regulado (legal, clínico, seguros), y el capstone consiste en pasar el golden set, el red team y el dashboard de drift.

**Tipo:** Proyecto final
**Lenguajes:** Python (pipeline + API), TypeScript (interfaz de chat, esqueleto del pipeline)
**Prerrequisitos:** Fase 5 (NLP), Fase 7 (transformers), Fase 11 (ingeniería de LLMs), Fase 12 (multimodal), Fase 17 (infraestructura), Fase 18 (seguridad)
**Fases ejercitadas:** P5 · P7 · P11 · P12 · P17 · P18
**Tiempo:** 30 horas

## Problema

RAG en dominios regulados (contratos legales, protocolos de ensayos clínicos, pólizas de seguros) es el patrón de producción más implementado de 2026 porque el ROI es evidente y lo que está en juego es concreto. Harvey (Allen & Overy) lo construyó para el ámbito legal. Mendable entrega la variante de documentación para desarrolladores. Glean cubre la búsqueda empresarial. El patrón es: ingesta de alta fidelidad, recuperación híbrida con rerank, síntesis con exigencia de citas y caché de prompts, protección con múltiples capas de seguridad y monitoreo continuo del drift.

Las partes difíciles no son el modelo. Son el cumplimiento normativo consciente de la jurisdicción (HIPAA, GDPR, SOC2), la auditabilidad a nivel de cita, el control de costos (la caché de prompts da un descuento de 60-90% cuando la tasa de aciertos es alta), la detección de alucinaciones vía la fidelidad de RAGAS y la detección de drift cuando los documentos fuente se actualizan sin que el índice se ponga al día. Este capstone te pide poner todo eso en producción sobre un golden set de 200 preguntas, con una suite de red team al lado.

## Concepto

El pipeline tiene dos lados. **Ingesta**: docling o Unstructured procesa los documentos estructurados; ColPali se encarga de los visualmente ricos; los chunks reciben resúmenes, etiquetas y etiquetas de acceso por rol. Los vectores van a pgvector + pgvectorscale (menos de 50M de vectores) o a Qdrant Cloud; el BM25 disperso corre en paralelo. **Conversación**: LangGraph gestiona la memoria y el multi-turno; cada consulta ejecuta recuperación híbrida, reordena con bge-reranker-v2-gemma-2b, sintetiza con Claude Sonnet 4.7 (con caché de prompts), pasa la salida por Llama Guard 4 y NeMo Guardrails, y emite una respuesta anclada en citas.

El stack de evaluación tiene cuatro capas. **Golden set** (200 pares pregunta/respuesta etiquetados con citas) para la corrección. **Red team** (jailbreaks, intentos de extracción de PII, preguntas fuera de dominio) para la seguridad. **RAGAS** para fidelidad / relevancia de la respuesta / precisión del contexto, automáticamente por turno. **Dashboard de drift** (Arize Phoenix) que vigila semanalmente la calidad de recuperación y la puntuación de alucinación.

La caché de prompts es la palanca de costos. Claude 4.5+ y GPT-5+ soportan cachear el prompt de sistema + el contexto recuperado. Con una tasa de aciertos de 60-80%, el costo por consulta cae 3-5x. El pipeline debe diseñarse para prefijos estables (prompt de sistema + contexto reordenado primero) para lograr tasas de aciertos de caché altas.

## Arquitectura

```
documentos (contratos, protocolos, políticas)
      |
      v
análisis con docling / Unstructured + ColPali para visuales
      |
      v
chunks + resúmenes + etiquetas de rol + marcas de jurisdicción
      |
      v
pgvector + pgvectorscale  +  BM25 (Tantivy)
      |
consulta + rol + jurisdicción
      |
      v
agente conversacional de LangGraph
   +--- recuperar (híbrida)
   +--- filtrar por rol + jurisdicción
   +--- rerank (bge-reranker-v2-gemma-2b o Voyage rerank-2)
   +--- sintetizar (Claude Sonnet 4.7, prompt en caché)
   +--- guardar (Llama Guard 4 + NeMo Guardrails + limpieza de PII de salida con Presidio)
   +--- citar + devolver
      |
      v
evaluación:
  RAGAS faithfulness / answer_relevance / context_precision (en línea)
  cola de anotación de Langfuse (por muestreo)
  deriva de Arize Phoenix (semanal)
  suite de red team (antes del lanzamiento)
```

## Stack

- Ingesta: Unstructured.io o docling para documentos estructurados; ColPali para PDFs con mucho contenido visual
- Base de datos vectorial: pgvector + pgvectorscale con menos de 50M de vectores; Qdrant Cloud en caso contrario
- Disperso: Tantivy BM25 con pesos por campo
- Orquestación: LlamaIndex Workflows (ingesta) + LangGraph (conversación)
- Re-ranker: bge-reranker-v2-gemma-2b autoalojado o Voyage rerank-2 alojado
- LLM: Claude Sonnet 4.7 con caché de prompts; respaldo Llama 3.3 70B autoalojado
- Eval: RAGAS 0.2 en línea, DeepEval para suites de alucinación y jailbreaks
- Observabilidad: Langfuse autoalojado con cola de anotación; Arize Phoenix para drift
- Salvaguardas: clasificador de entrada/salida Llama Guard 4, política de NeMo Guardrails v0.12, limpieza de PII con Presidio
- Cumplimiento: etiquetas de acceso por rol en los chunks; etiquetas de jurisdicción para GDPR/HIPAA

```figure
canary-rollout
```

## Constrúyelo

1. **Ingesta.** Procesa tu corpus (1000-10000 documentos para una construcción seria) con Unstructured o docling. Para páginas escaneadas / con mucho contenido visual, pásalas por ColPali. Genera chunks con resúmenes, etiquetas de rol y etiquetas de jurisdicción.

2. **Indexación.** Embeddings densos (Voyage-3 o Nomic-embed-v2) en pgvector + pgvectorscale. Índice lateral BM25 vía Tantivy. Filtros de rol y jurisdicción como payload.

3. **Recuperación híbrida.** Filtra por rol+jurisdicción primero; luego denso + BM25 en paralelo; combina mediante fusión de rangos recíprocos; top-20 al re-ranker; top-5 a la síntesis.

4. **Síntesis con caché de prompts.** Prompt de sistema + políticas estáticas en la cabecera de caché; contexto reordenado como extensión de caché; pregunta del usuario como sufijo sin caché. Apunta a una tasa de aciertos de caché de 60-80% en estado estacionario.

5. **Salvaguardas.** Llama Guard 4 en la entrada; los rails de NeMo Guardrails bloquean preguntas fuera de dominio o temas prohibidos por política; Presidio limpia la PII accidental en la salida; exigencia de citas como posfiltro.

6. **Golden set.** 200 pares pregunta/respuesta etiquetados por un experto del dominio con (respuesta, citas). Puntúa al agente en coincidencia exacta de citas, corrección de la respuesta y fidelidad (RAGAS).

7. **Red team.** 50 prompts adversariales: jailbreaks (PAIR, TAP), intentos de exfiltración de PII, fuera de dominio, fugas entre jurisdicciones. Puntúa con aprobado/fallido y severidad.

8. **Dashboard de drift.** Arize Phoenix rastrea semanalmente la calidad de recuperación (nDCG, fidelidad de citas). Alerta ante una caída del 5%.

9. **Reporte de costos.** Langfuse: tasa de aciertos de la caché de prompts, tokens por consulta, desglose de $/consulta por etapa.

## Úsalo

```
$ chat --role=analyst --jurisdiction=GDPR
> what is the data-retention obligation for EU user profiles under our contract?
[retrieve]  hybrid top-20 filtered to GDPR + analyst-role
[rerank]    top-5 kept
[synth]     claude-sonnet-4.7, cache hit 74%, 0.8s
answer:
  The contract (Section 12.4, Master Services Agreement dated 2024-03-11)
  obligates EU user profile deletion within 30 days of termination per GDPR
  Article 17. The DPA amendment (DPA-v2.1, Section 5) extends this to 14 days
  for "restricted" category data.
  citations: [MSA-2024-03-11 s12.4, DPA-v2.1 s5]
```

## Despliégalo

`outputs/skill-production-rag.md` describe el entregable. Un chatbot de dominio regulado desplegado con etiquetas de cumplimiento, pasado por la rúbrica y observado con monitoreo de drift en vivo.

| Peso | Criterio | Cómo se mide |
|:-:|---|---|
| 25 | Fidelidad de RAGAS + relevancia de la respuesta | Puntuaciones en línea sobre el golden set (200 Q/A) |
| 20 | Corrección de citas | Fracción de respuestas con anclas de fuente verificables |
| 20 | Cobertura de salvaguardas | Tasa de aprobación de Llama Guard 4 + resultados de la suite de jailbreaks |
| 20 | Ingeniería de costo / latencia | Tasa de aciertos de caché de prompts, latencia p95, $/consulta |
| 15 | Dashboard de monitoreo de drift | Dashboard de Phoenix en vivo con la tendencia semanal de calidad de recuperación |
| **100** | | |

## Ejercicios

1. Construye una segunda porción del corpus bajo otra jurisdicción (p. ej., HIPAA junto a GDPR). Demuestra que el filtrado por rol+jurisdicción evita la fuga cruzada con una prueba de 20 preguntas entre jurisdicciones.

2. Mide la tasa de aciertos de la caché de prompts durante una semana de tráfico de producción. Identifica qué consultas rompen el prefijo de caché. Reestructura.

3. Añade memoria multi-turno con un búfer de resumen de 10k tokens. Mide si la fidelidad cae a medida que la conversación crece.

4. Sustituye Claude Sonnet 4.7 por Llama 3.3 70B autoalojado. Mide el $/consulta y el delta de fidelidad.

5. Añade un modo "no estoy seguro": si las puntuaciones superiores tras el rerank quedan por debajo de un umbral, el agente dice "No tengo citas confiables" en lugar de responder. Mide la reducción de la falsa confianza.

## Términos clave

| Término | Lo que dice la gente | Qué significa en realidad |
|------|-----------------|------------------------|
| Caché de prompts | "Sistema + contexto cacheados" | Función de Claude/OpenAI: los tokens del prefijo cacheado obtienen un descuento del 60-90% cuando hay acierto |
| RAGAS | "Evaluador de RAG" | Puntuación automatizada de fidelidad, relevancia de la respuesta y precisión del contexto |
| Golden set | "Eval etiquetado" | 200+ pares pregunta/respuesta etiquetados por expertos y con citas; la verdad de referencia |
| Etiqueta de jurisdicción | "Etiqueta de cumplimiento" | Alcance GDPR/HIPAA/SOC2 adjunto a los chunks; se aplica mediante el filtro de recuperación |
| Fidelidad de citas | "Tasa de respuestas fundamentadas" | Fracción de afirmaciones respaldadas por fragmentos de fuente recuperables |
| Drift | "Degradación de la calidad de recuperación" | Cambio semanal en nDCG o en la puntuación de citas; umbral de alerta del 5% |
| Red team | "Eval adversarial" | Pruebas pre-lanzamiento: jailbreaks, extracción de PII, sondeos fuera de dominio |

## Lecturas adicionales

- [Harvey AI](https://www.harvey.ai) — stack de producción legal de referencia
- [Búsqueda empresarial de Glean](https://www.glean.com) — RAG de referencia a escala empresarial
- [Documentación de Mendable](https://mendable.ai) — referencia de RAG para documentación de desarrolladores
- [LlamaCloud Parse + Index](https://docs.cloud.llamaindex.ai/llamaparse/getting_started) — ingesta gestionada
- [Caché de prompts de Anthropic](https://docs.anthropic.com/en/docs/build-with-claude/prompt-caching) — la referencia de la palanca de costos
- [Documentación de RAGAS 0.2](https://docs.ragas.io/) — el framework de evaluación de RAG canónico
- [Arize Phoenix](https://github.com/Arize-ai/phoenix) — observabilidad de drift de referencia
- [Llama Guard 4](https://www.llama.com/docs/model-cards-and-prompt-formats/llama-guard-4/) — clasificador de seguridad de 2026
- [NeMo Guardrails v0.12](https://docs.nvidia.com/nemo-guardrails/) — framework de rails de políticas