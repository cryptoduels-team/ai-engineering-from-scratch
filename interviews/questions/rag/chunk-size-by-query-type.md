---
id: chunk-size-by-query-type
title: Review a chunking choice before the first index build
card: rag
kind: tradeoff
level: 2
roles: [applied-ai-engineer, ai-data-engineer, forward-deployed-ai-engineer]
rounds: [design-review, ml-depth]
tags: [chunking, chunk-size, overlap, recall]
minutes: 10
lessons: [phases/05-nlp-foundations-to-advanced/23-chunking-strategies-rag, phases/11-llm-engineering/06-rag, phases/19-capstone-projects/64-chunking-strategies-advanced]
manuals: []
practice: []
cheatsheet: [rag]
related: [rag/overlap-measure-first, rag/take-home-stratified-eval]
updated: 2026-11-03
---

Un equipo está por indexar un corpus de documentos nuevo y te pide que revises el chunker. Escogieron semantic splitting, 1000 tokens por chunk y 20 por ciento de overlap, porque un post de blog lo recomendó. ¿Qué les dices?

## Respuesta corta

Empieza por el tipo de query, no por un post. Las preguntas factoides quieren 256 a 512 tokens, las preguntas analíticas o multi-hop 512 a 1024, y las preguntas de sección completa 1024 a 2048. Comienza con recursive splitting a 512 tokens y sin overlap, luego mide el recall at 5 en un set de 50 queries antes de mover ningún knob.

## Respuesta completa

### Por qué el tamaño sigue a la pregunta

Un chunk debe ser lo bastante grande para sostener la respuesta más su contexto local, y lo bastante pequeño para que el top k devuelva la respuesta y no ruido. Demasiado pequeño, a 64 a 128 tokens, un chunk dice "aumentó 15% el trimestre pasado" sin sujeto. Demasiado grande, a 2048 tokens y más, un chunk es 10% sobre ingresos y 90% sobre headcount, así que su embedding no apunta a ninguna parte.

| Tipo de query | Tamaño de chunk |
|---|---|
| Factoide | 256 a 512 tokens |
| Analítica o multi-hop | 512 a 1024 tokens |
| Comprensión de sección completa | 1024 a 2048 tokens |

### Qué dicen las mediciones

- Recursive splitting a 512 tokens ganó a semantic splitting 69% a 54% en el estudio de chunking.
- El overlap dio beneficio medible cero en el estudio de recuperación sparse, y cada token overlapped se embeddea y almacena de nuevo, así que el costo del índice crece con el overlap.
- La calidad de respuesta cae bruscamente alrededor de 2,500 tokens de contexto, así que los chunks más grandes topan con un cliff.
- Semantic splitting sin un tamaño mínimo produce fragmentos de 40 tokens que dañan la recuperación.

### Escoge un default sin un benchmark

Tres propiedades deciden el chunker primero: el tipo de documento, la longitud del párrafo, y si el formato porta estructura. La prosa sin estructura recibe recursive splitting. Markdown y docs de API reciben el header splitter. El código recibe un splitter syntax-aware. En duda, recursive splitting es el baseline single más fuerte.

### Luego mide

Construye un set de eval de 50 queries, estratificado por tipo de query, y lee el recall at 5 para cada candidato. Clampé cada chunker con un tamaño mínimo y uno máximo. Nunca dejes que un chunk cruce dos documentos.

## Preguntas de seguimiento

- **Nivel 2:** ¿Por qué el tamaño del chunk depende del tipo de pregunta? Esperado: el chunk tiene que contener la respuesta con su contexto, y aún ser lo bastante pequeño para que el top k sea sobre la respuesta y no sobre el ruido circundante.
- **Nivel 2:** El corpus es documentación de API en markdown. ¿Qué pruebas primero? Esperado: el header splitter estructural, porque el formato porta estructura explícita; suelta o une los chunks solo-de-header.
- **Nivel 3:** ¿Qué dos guardas necesita cada chunker, cualquier que sea la estrategia? Esperado: un tamaño mínimo y uno máximo, porque chunks de 5 tokens o de 5000 tokens ambos rompen la recuperación.
- **Nivel 3:** Cambias el modelo de embeddings después. ¿Qué corres de nuevo? Esperado: el eval de chunking, porque el ganador depende del corpus y del modelo, y semantic splitting mueve sus fronteras cuando el modelo cambia.

## Respuestas incorrectas

- "Semantic splitting es el mejor porque sigue el significado." Perdió contra recursive splitting a 512 tokens en el estudio medido, y hace fragmentos minúsculos a menos que fijes un piso.
- "El overlap es un margen de seguridad, mantenlo." Los estudios encontraron que el overlap a menudo no añade nada, y añade costo de índice en proporción a su tamaño; justifica cualquier overlap con una ablación.
- "Los chunks más grandes dan más contexto al modelo." La calidad cae alrededor de 2,500 tokens de contexto, y un chunk que cubre muchos temas diluye su propio embedding.

## Enseñado en

La lección de [chunking strategies](../../../phases/05-nlp-foundations-to-advanced/23-chunking-strategies-rag/) da la tabla de tamaños y las mediciones, la lección de [RAG](../../../phases/11-llm-engineering/06-rag/) explica las fallas de demasiado pequeño y demasiado grande, y la lección de [chunking comparison](../../../phases/19-capstone-projects/64-chunking-strategies-advanced/) escoge un default de tres propiedades.