---
id: overlap-measure-first
title: Settle a chunk overlap argument with one ablation
card: rag
kind: tradeoff
level: 2
roles: [applied-ai-engineer, ai-data-engineer]
rounds: [design-review, ml-depth]
tags: [chunking, overlap, index-cost, ablation]
minutes: 8
lessons: [phases/05-nlp-foundations-to-advanced/23-chunking-strategies-rag, phases/11-llm-engineering/06-rag]
manuals: []
practice: []
cheatsheet: [rag]
related: [rag/chunk-size-by-query-type]
updated: 2026-11-03
---

Tu chunker mantiene un overlap de 100 tokens entre chunks vecinos. Después del último refresh del corpus el tamaño del índice y la factura de embeddings subieron, y un compañero dice que el overlap debe quedarse porque protege las oraciones que una frontera cortaría a la mitad. ¿Cómo lo dirimes?

## Respuesta corta

Dirímelo con una ablación, no con una opinión. Corre el mismo eval de recall at 5 con el overlap en cero y en el valor actual sobre un set de queries estratificado, y mantén el overlap solo si el número se mueve. Los estudios recientes encontraron que el overlap a menudo no añade beneficio medible, mientras añade costo de índice en proporción a su tamaño.

## Respuesta completa

### De dónde viene el overlap

El baseline de ventana fija corta cada N tokens sin regardar las oraciones. La lección de RAG muestra el layout clásico: chunks de 512 tokens con un overlap de 50 tokens, así que el chunk 1 sostiene los tokens 0 a 511 y el chunk 2 sostiene los tokens 462 a 973. La cola repetida se asegura de que una oración cortada en un punto desafortunado aparezca entera en alguna parte.

### Por qué importa menos ahora

Un splitter recursivo intenta el salto de párrafo primero, luego el salto de línea, luego el fin de oración, luego el espacio. Sus fronteras caen en cortes naturales, así que el problema que el overlap resolvía casi desaparece. La lección de chunking lista el overlap bajo cargo cult: los estudios de 2026 encontraron beneficio medible cero en el caso medido, y cada token overlapped se embeddea y almacena dos veces.

### El test

1. Mantén el chunker, el embedder y el set de queries fijos.
2. Corre recursive splitting a 512 tokens con overlap cero y con el overlap actual.
3. Compara el recall at 5 por slice de query, y compara los conteos de chunks.
4. Mantén el overlap solo donde un slice muestre una ganancia real, y registra la ablación junto al setting.

El chunker skill en la lección fija el overlap en cero por default y rechaza un overlap arriba de 20 por ciento sin una ablación que muestre que ayuda.

## Preguntas de seguimiento

- **Nivel 2:** ¿Por qué el splitter de ventana fija necesitaba overlap? Esperado: corta a un conteo fijo pase lo que pase el texto, así que una frontera puede partir una oración; la cola repetida pone esa oración entera en el siguiente chunk.
- **Nivel 2:** ¿Qué hace un splitter recursivo en su lugar? Esperado: parte en el párrafo, la línea y los separadores de oración por turnos, así que las fronteras aterrizan en cortes naturales.
- **Nivel 3:** ¿Qué regla aplica el chunker skill al overlap? Esperado: default cero, y rechazar cualquier overlap arriba de 20 por ciento sin una ablación.
- **Nivel 3:** La ablación muestra una ganancia solo en un tipo de documento. ¿Qué envías? Esperado: overlap para ese tipo solo, con la ablación registrada, y un re-run cuando cambie el corpus o el embedder.

## Respuestas incorrectas

- "El overlap es gratis, los embeddings son baratos." Cada token overlapped se embeddea y almacena dos veces, así que el costo del índice crece en proporción al overlap.
- "Un post de blog dice 20 por ciento de overlap." Los estudios encontraron ningún beneficio medible en el caso medido; la respuesta depende de tu corpus, así que mídelo allí.
- "Remuévelo en todas partes, no se necesita test." La ablación es barata y el resultado depende del corpus; un slice con pérdidas de frontera reales aparecería en ella.

## Enseñado en

La lección de [chunking strategies](../../../phases/05-nlp-foundations-to-advanced/23-chunking-strategies-rag/) reporta los estudios de overlap y fija la regla del skill, y la lección de [RAG](../../../phases/11-llm-engineering/06-rag/) muestra el layout de ventana fija para el que se construyó el overlap.