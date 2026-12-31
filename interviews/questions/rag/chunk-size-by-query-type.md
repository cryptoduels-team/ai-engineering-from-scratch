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

Un equipo está por indexar un corpus de documentos nuevo y te pide que revises el chunker. Escogieron semantic splitting, 1000 tokens por fragmento y 20 por ciento de overlap, porque un post de blog lo recomendó. ¿Qué les dices?

## Respuesta corta

Empieza por el tipo de consulta, no por un post. Las preguntas factoides quieren 256 a 512 tokens, las preguntas analíticas o multi-hop 512 a 1024, y las preguntas de sección completa 1024 a 2048. Comienza con división recursiva a 512 tokens y sin solapamiento, luego mide el recall at 5 en un conjunto de 50 consultas antes de mover ningún knob.

## Respuesta completa

### Por qué el tamaño sigue a la pregunta

Un fragmento debe ser lo bastante grande para sostener la respuesta más su contexto local, y lo bastante pequeño para que el top k devuelva la respuesta y no ruido. Demasiado pequeño, a 64 a 128 tokens, un fragmento dice "aumentó 15% el trimestre pasado" sin sujeto. Demasiado grande, a 2048 tokens y más, un fragmento es 10% sobre ingresos y 90% sobre headcount, así que su embedding no apunta a ninguna parte.

| Tipo de consulta | Tamaño de fragmento |
|---|---|
| Factoide | 256 a 512 tokens |
| Analítica o multi-hop | 512 a 1024 tokens |
| Comprensión de sección completa | 1024 a 2048 tokens |

### Qué dicen las mediciones

- La división recursiva a 512 tokens ganó a la división semántica 69% a 54% en el estudio de chunking.
- El solapamiento dio beneficio medible cero en el estudio de recuperación dispersa, y cada token solapado se embeddea y almacena de nuevo, así que el costo del índice crece con el solapamiento.
- La calidad de respuesta cae bruscamente alrededor de 2,500 tokens de contexto, así que los fragmentos más grandes chocan con un precipicio.
- La división semántica sin un tamaño mínimo produce fragmentos de 40 tokens que dañan la recuperación.

### Escoge un valor predeterminado sin un benchmark

Tres propiedades deciden el troceador primero: el tipo de documento, la longitud del párrafo, y si el formato porta estructura. La prosa sin estructura recibe división recursiva. Markdown y docs de API reciben el divisor por encabezados. El código recibe un divisor consciente de la sintaxis. En duda, la división recursiva es la línea base individual más fuerte.

### Luego mide

Construye un conjunto de evaluación de 50 consultas, estratificado por tipo de consulta, y lee el recall at 5 para cada candidato. Limita cada troceador con un tamaño mínimo y uno máximo. Nunca dejes que un fragmento cruce dos documentos.

## Preguntas de seguimiento

- **Nivel 2:** ¿Por qué el tamaño del fragmento depende del tipo de pregunta? Esperado: el fragmento tiene que contener la respuesta con su contexto, y aún ser lo bastante pequeño para que el top k sea sobre la respuesta y no sobre el ruido circundante.
- **Nivel 2:** El corpus es documentación de API en markdown. ¿Qué pruebas primero? Esperado: el divisor estructural por encabezados, porque el formato porta estructura explícita; suelta o une los fragmentos que solo son encabezado.
- **Nivel 3:** ¿Qué dos guardas necesita cada troceador, cualquiera que sea la estrategia? Esperado: un tamaño mínimo y uno máximo, porque fragmentos de 5 tokens o de 5000 tokens ambos rompen la recuperación.
- **Nivel 3:** Cambias el modelo de embeddings después. ¿Qué corres de nuevo? Esperado: la evaluación de troceado, porque el ganador depende del corpus y del modelo, y la división semántica mueve sus fronteras cuando el modelo cambia.

## Respuestas incorrectas

- "La división semántica es la mejor porque sigue el significado." Perdió contra la división recursiva a 512 tokens en el estudio medido, y hace fragmentos minúsculos a menos que fijes un piso.
- "El solapamiento es un margen de seguridad, mantenlo." Los estudios encontraron que el solapamiento a menudo no añade nada, y añade costo de índice en proporción a su tamaño; justifica cualquier solapamiento con una ablación.
- "Los fragmentos más grandes dan más contexto al modelo." La calidad cae alrededor de 2,500 tokens de contexto, y un fragmento que cubre muchos temas diluye su propio embedding.

## Enseñado en

La lección de [chunking strategies](../../../phases/05-nlp-foundations-to-advanced/23-chunking-strategies-rag/) da la tabla de tamaños y las mediciones, la lección de [RAG](../../../phases/11-llm-engineering/06-rag/) explica las fallas de demasiado pequeño y demasiado grande, y la lección de [chunking comparison](../../../phases/19-capstone-projects/64-chunking-strategies-advanced/) escoge un valor por defecto de tres propiedades.
