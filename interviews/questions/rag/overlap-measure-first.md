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

Resuélvelo con una ablación, no con una opinión. Corre la misma evaluación de recall at 5 con el solapamiento en cero y en el valor actual sobre un conjunto de consultas estratificado, y mantén el solapamiento solo si el número se mueve. Los estudios recientes encontraron que el solapamiento a menudo no añade beneficio medible, mientras suma costo de índice en proporción a su tamaño.

## Respuesta completa

### De dónde viene el solapamiento

La referencia de ventana fija corta cada N tokens sin mirar las oraciones. La lección de RAG muestra el diseño clásico: fragmentos de 512 tokens con un solapamiento de 50 tokens, así que el fragmento 1 sostiene los tokens 0 a 511 y el fragmento 2 sostiene los tokens 462 a 973. La cola repetida se asegura de que una oración cortada en un punto desafortunado aparezca entera en alguna parte.

### Por qué importa menos ahora

Un divisor recursivo intenta el salto de párrafo primero, luego el salto de línea, luego el fin de oración, luego el espacio. Sus fronteras caen en cortes naturales, así que el problema que el solapamiento resolvía casi desaparece. La lección de chunking lista el solapamiento como copia sin fundamento: los estudios de 2026 encontraron beneficio medible cero en el caso medido, y cada token solapado se embeddea y almacena dos veces.

### La prueba

1. Mantén fijos el troceador, el modelo de embeddings y el conjunto de consultas.
2. Corre división recursiva a 512 tokens con solapamiento cero y con el solapamiento actual.
3. Compara el recall at 5 por corte de consulta, y compara los conteos de fragmentos.
4. Mantén el solapamiento solo donde un corte muestre una ganancia real, y registra la ablación junto al ajuste.

El skill de troceado en la lección fija el solapamiento en cero por defecto y rechaza un solapamiento arriba de 20 por ciento sin una ablación que muestre que ayuda.

## Preguntas de seguimiento

- **Nivel 2:** ¿Por qué el divisor de ventana fija necesitaba solapamiento? Esperado: corta a un conteo fijo pase lo que pase con el texto, así que una frontera puede partir una oración; la cola repetida pone esa oración entera en el siguiente fragmento.
- **Nivel 2:** ¿Qué hace un divisor recursivo en su lugar? Esperado: parte en el párrafo, la línea y los separadores de oración por turnos, así que las fronteras aterrizan en cortes naturales.
- **Nivel 3:** ¿Qué regla aplica el skill de troceado al solapamiento? Esperado: cero por defecto, y rechazar cualquier solapamiento arriba de 20 por ciento sin una ablación.
- **Nivel 3:** La ablación muestra una ganancia solo en un tipo de documento. ¿Qué envías? Esperado: solapamiento para ese tipo solo, con la ablación registrada, y una nueva corrida cuando cambie el corpus o el modelo de embeddings.

## Respuestas incorrectas

- "El solapamiento es gratis, los embeddings son baratos." Cada token solapado se embeddea y almacena dos veces, así que el costo del índice crece en proporción al solapamiento.
- "Un post de blog dice 20 por ciento de solapamiento." Los estudios no encontraron ningún beneficio medible en el caso medido; la respuesta depende de tu corpus, así que mídelo allí.
- "Quítalo en todas partes, no se necesita prueba." La ablación es barata y el resultado depende del corpus; un corte con pérdidas de frontera reales aparecería en ella.

## Enseñado en

La lección de [chunking strategies](../../../phases/05-nlp-foundations-to-advanced/23-chunking-strategies-rag/) reporta los estudios de solapamiento y fija la regla del skill, y la lección de [RAG](../../../phases/11-llm-engineering/06-rag/) muestra el diseño de ventana fija para el que se construyó el solapamiento.
