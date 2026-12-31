---
id: read-the-rrf-function
title: Read the rank fusion function
card: rag
kind: code-reading
level: 2
roles: [applied-ai-engineer, ai-data-engineer]
rounds: [coding, screen]
tags: [rrf, code-reading, hybrid-search]
minutes: 8
lessons: [phases/11-llm-engineering/07-advanced-rag, phases/19-capstone-projects/65-hybrid-retrieval-bm25-dense]
manuals: []
practice: [reciprocal-rank-fusion]
cheatsheet: [rag-production]
related: [rag/rrf-beats-score-sum]
updated: 2026-11-03
---

Lee esta función de fusión de la lección de RAG avanzado. Explica el `+ 1` en el denominador, di qué ignora la función a propósito, y describe qué pasa con un documento que aparece en solo una de las listas.

```python
def reciprocal_rank_fusion(ranked_lists, k=60):
    scores = {}
    for ranked_list in ranked_lists:
        for rank, (doc_id, _) in enumerate(ranked_list):
            if doc_id not in scores:
                scores[doc_id] = 0.0
            scores[doc_id] += 1.0 / (k + rank + 1)
    fused = sorted(scores.items(), key=lambda x: x[1], reverse=True)
    return fused
```

## Respuesta corta

`enumerate` empieza en cero, así que el `+ 1` convierte el índice en una posición que empieza en uno, y el documento superior recibe 1/61 como define la fórmula publicada. La función descarta la puntuación que vino con cada documento, porque las posiciones son la unidad comparable entre recuperadores. Un documento presente en una lista recibe una contribución y ninguna penalización por la otra, así que aún puede quedar bien si se posicionó alto donde apareció.

## Respuesta completa

### Recorre el bucle

1. El bucle externo visita cada lista ordenada, por ejemplo la lista vectorial y la lista BM25.
2. El bucle interno lee cada entrada como un par y descarta el segundo elemento, la puntuación propia del recuperador.
3. La contribución para un documento en el índice base cero `rank` es `1.0 / (k + rank + 1)`, que es uno sobre k más la posición base uno.
4. Las contribuciones se suman por document id a través de las listas.
5. El resultado se ordena por la contribución sumada, más alta primero.

### Qué hace quien llama

La búsqueda híbrida en la misma lección le pide a cada recuperador tres veces el top k final, fusiona las dos listas y devuelve el primer top k del resultado fusionado. Las listas candidatas más profundas dejan que un documento que es bueno en ambos recuperadores alcance la lista final incluso cuando es primero en ninguna.

### La versión del capstone

La lección de recuperación híbrida añade una lista `weights` con un multiplicador por lista ordenada, aplicado a cada contribución de posición, y lanza un error cuando el número de pesos no coincide con el número de listas. También mantiene un mapa de document id a documento para poder devolver documentos en vez de ids.

### La clave

La fusión corre sobre el document id. Dos fragmentos del mismo documento son dos claves. La lección del capstone recomienda la deduplicación por documento, porque un término que está fuera del vocabulario para BM25 da un cero y el recuperador denso aún devuelve ruido; la fusión por documento absorbe eso.

## Preguntas de seguimiento

- **Nivel 2:** ¿Qué cambia si eliminas el `+ 1`? Esperado: el documento superior recibe 1/60 en vez de 1/61, la curva se desplaza un poco, y la constante ya no coincide con la definición publicada.
- **Nivel 2:** ¿Por qué quien llama pide tres veces el k final de cada recuperador? Esperado: una lista más profunda deja que un documento que se posiciona bien en ambos recuperadores alcance el top k fusionado incluso cuando es primero en ninguna.
- **Nivel 3:** ¿Cómo deja la versión del capstone favorecer a un recuperador? Esperado: una lista de pesos con un multiplicador por lista ordenada, aplicado a la contribución de posición, con un error cuando las longitudes difieran.
- **Nivel 3:** ¿Cuál es la clave de la fusión, y por qué importa eso para los fragmentos? Esperado: el document id; los fragmentos de un documento son claves separadas a menos que dedupliques por documento, lo que la lección recomienda.

## Respuestas incorrectas

- "La función promedia las dos puntuaciones." Nunca lee las puntuaciones; suma una función de las posiciones.
- "Un documento ausente de una lista es penalizado." No recibe ninguna contribución de esa lista, lo que no es una penalización; aún puede quedar primero si fue primero en la otra.
- "k es el número de resultados a conservar." k es la constante de decaimiento en el denominador; quien llama recorta la lista fusionada al top k final.

## Enseñado en

La lección de [RAG avanzado](../../../phases/11-llm-engineering/07-advanced-rag/) da esta función y la fórmula, y la lección de [recuperación híbrida](../../../phases/19-capstone-projects/65-hybrid-retrieval-bm25-dense/) añade la versión con pesos y la deduplicación por documento.
