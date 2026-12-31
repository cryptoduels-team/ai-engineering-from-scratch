---
name: skill-advanced-rag
description: Construye RAG de calidad de producción con búsqueda híbrida, reordenación y evaluación
version: 1.0.0
phase: 11
lesson: 7
tags: [rag, hybrid-search, bm25, reranking, hyde, evaluation]
---

# Patrón RAG avanzado

RAG básico: embed de consulta -> búsqueda vectorial -> top-k -> generar.
RAG avanzado: embed de consulta + BM25 -> fusión de rankings -> reordenar -> top-k -> generar.

```
query -> [vector search (top-50)] -+-> RRF fusion -> reranker (top-5) -> prompt -> LLM
                                   |
query -> [BM25 search (top-50)]  --+
```

## Cuándo subir de nivel desde el RAG básico

- La calidad de recuperación cae por debajo del 70 % de recall@5
- Los usuarios reportan respuestas incorrectas o irrelevantes
- El corpus crece más allá de 100K trozos
- Las consultas usan vocabulario distinto al de los documentos
- Las preguntas multi-salto fallan de forma consistente

## Lista de comprobación de implementación

1. Añade un índice BM25 junto al índice vectorial
2. Ejecuta ambas búsquedas en paralelo (top-50 cada una)
3. Combina con Reciprocal Rank Fusion (k=60)
4. Reordena los candidatos principales con un codificador cruzado
5. Toma los 5 primeros para el prompt final
6. Añade evaluación de fidelidad sobre un conjunto de pruebas

## Guía de selección de técnicas

- **Búsqueda híbrida**: úsala siempre en producción. No cuesta nada extra en tiempo de consulta.
- **Reordenación**: úsala cuando recall@50 sea bueno pero recall@5 sea malo. Añade 50-200ms de latencia.
- **HyDE**: úsala cuando las consultas sean vagas o usen vocabulario distinto al de los documentos. Añade una llamada al LLM.
- **Trozos padre-hijo**: úsalos cuando los trozos pequeños carezcan de contexto pero los grandes diluyan la relevancia.
- **Filtrado por metadatos**: úsalo cuando el corpus tenga categorías claras (fecha, tipo de fuente, departamento).
- **Descomposición de consultas**: úsala para preguntas multi-salto que requieren información de varios documentos.

## Errores frecuentes

- Ejecutar BM25 y la búsqueda vectorial con conjuntos de trozos distintos (deben buscar en el mismo corpus)
- Usar un conjunto de candidatos demasiado pequeño para reordenar (top-10 es demasiado poco; usa top-50)
- Añadir HyDE a todas las consultas (solo ayuda cuando el desajuste de vocabulario es el cuello de botella)
- No evaluar los cambios (mide recall@k antes y después de cada técnica)
- Sobrecargar el pipeline antes de medir dónde falla

## Flujo de trabajo de evaluación

1. Crea 50+ preguntas de prueba con los trozos de respuesta conocidos
2. Mide recall@5 y recall@10 para cada método de recuperación
3. En las consultas en que la recuperación acierta, mide la fidelidad de las respuestas generadas
4. Sigue las métricas cada semana a medida que crece el corpus
5. Investiga los fallos individuales antes de añadir más técnicas
