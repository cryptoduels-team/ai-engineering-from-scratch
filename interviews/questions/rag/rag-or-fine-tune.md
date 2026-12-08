---
id: rag-or-fine-tune
title: Retrieval or fine-tuning for the policy wiki
card: rag
kind: concept
level: 1
roles: [applied-ai-engineer, forward-deployed-ai-engineer, ai-developer-relations-engineer]
rounds: [screen, ml-breadth]
tags: [rag, fine-tuning, freshness, auditability]
minutes: 6
lessons: [phases/11-llm-engineering/06-rag]
manuals: []
practice: []
cheatsheet: [rag]
related: [rag/recall-at-k-first]
updated: 2026-11-03
---

Un equipo de producto quiere un asistente que responda preguntas sobre el wiki de política interno. Un ingeniero propone tunea el modelo sobre las páginas del wiki. Otro propone buscar las páginas en tiempo de pregunta y pegar los matches en el prompt. ¿Cuál escoges, y en qué caso aún tunea el modelo?

## Respuesta corta

Escoge recuperación para conocimiento. El modelo nunca cambia, el store de documentos se actualiza en minutos, y puedes mostrar los pasajes detrás de cada respuesta. El fine-tuning calza cuando necesitas un estilo, un tono o un patrón de razonamiento que un prompt no puede alcanzar, no cuando necesitas hechos.

## Respuesta completa

### Por qué gana la recuperación en hechos

La lección alinea los dos en cinco preocupaciones:

| Preocupación | Modelo tuneado | Recuperación |
|---|---|---|
| Costo | un training run cuesta desde $1,000 hasta más de $100,000 | una query cuesta $0.01 a $0.10 por el embedding y la llamada al modelo |
| Frescura | stale hasta el próximo training run | re-indexa la página cambiada y la próxima query la ve |
| Auditoría | ninguna manera de trazar un hecho a una página | los pasajes recuperados son visibles y pueden devolverse |
| Grounding | el modelo aún inventa hechos libremente | el prompt le dice al modelo que responda solo desde los pasajes |
| Privacidad | las páginas se hornean en los pesos | las páginas se quedan en tu propio store |

El fine-tuning cambia los pesos para siempre. La recuperación cambia el contexto para una request. Para hechos, lo que quieres es un contexto temporal.

### El único caso para el fine-tuning

Cuando la meta es cómo escribe o razona el modelo, y el prompting no llega ahí, el fine-tuning es la herramienta correcta. Una voz fija, un formato de casa o un hábito de razonamiento vive mejor en los pesos que en una instrucción larga.

### La shape del sistema

La recuperación corre en dos fases. La fase de índice chunk-ea cada página, embeddea cada chunk y almacena los vectores con el texto. La fase de query embeddea la pregunta, encuentra los top k chunks, construye un prompt desde ellos y llama al modelo. La lección presupuesta k en 5 a 10 chunks y 2,500 a 5,000 tokens de texto recuperado por query.

## Preguntas de seguimiento

- **Nivel 1:** Cambia una página de política. ¿Qué pasa en cada enfoque? Esperado: con recuperación re-indexas esa página y la próxima respuesta usa el texto nuevo; con un modelo tuneado el hecho viejo se queda hasta que entrenes de nuevo.
- **Nivel 2:** Un revisor legal pregunta de qué página vino una respuesta. ¿Qué enfoque puede mostrarlo? Esperado: la recuperación, porque los pasajes que entraron al prompt se conocen y pueden devolverse con la respuesta.
- **Nivel 2:** ¿Por qué la historia de privacidad es diferente? Esperado: con recuperación las páginas se quedan en tu store y solo los chunks matchean van al modelo para una llamada; con fine-tuning el contenido está dentro de los pesos del modelo que despliegas.
- **Nivel 3:** La respuesta está mal aunque el pasaje correcto está en el store. ¿Qué etapa revisas primero? Esperado: la recuperación, con el recall at k, porque el modelo no puede usar un pasaje que la búsqueda no devolvió.

## Respuestas incorrectas

- "Tuneа el modelo, porque entonces conoce los documentos." Los pesos sostienen una copia que se vuelve stale, y nada en el output dice de qué página vino un hecho.
- "La recuperación siempre es mejor." Un estilo fijo, un tono o un patrón de razonamiento se aprende mejor con fine-tuning que con un prompt.
- "Sáltate la búsqueda y pon el wiki entero en el prompt." La lección presupuesta 2,500 a 5,000 tokens de texto recuperado por query; un wiki entero no cabe, y el texto no relacionado diluye el prompt.

## Enseñado en

La lección de [RAG](../../../phases/11-llm-engineering/06-rag/) compara los dos enfoques y construye las fases de índice y query.