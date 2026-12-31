---
name: skill-rag-pipeline
description: Construye y depura pipelines RAG desde los primeros principios
version: 1.0.0
phase: 11
lesson: 6
tags: [rag, retrieval, embeddings, vector-search, llm-engineering]
---

# Patrón de pipeline RAG

Todo sistema RAG sigue este patrón:

```
documents -> chunk -> embed -> store
query -> embed -> search(top_k) -> build_prompt -> generate
```

La indexación ocurre una vez por documento. La consulta ocurre en cada petición del usuario.

## Cuándo usar RAG

- El LLM necesita acceso a documentos privados o recientes
- El ajuste fino es demasiado caro o demasiado lento de actualizar
- Necesitas citar fuentes en las respuestas
- La base de conocimiento cambia con frecuencia

## Cuándo NO usar RAG

- La respuesta es conocimiento general que el LLM ya tiene
- La tarea es creativa (escritura, lluvia de ideas) y no factual
- Necesitas que el modelo adopte un estilo de razonamiento concreto (usa ajuste fino)

## Lista de comprobación de implementación

1. Trocea los documentos en segmentos de 256-512 tokens con 50 tokens de solapamiento
2. Embebe cada trozo con un modelo de embeddings consistente
3. Almacena los embeddings en una base de datos vectorial junto al texto original
4. Al consultar, embebe la pregunta del usuario con el mismo modelo
5. Recupera los top-k (5-10) trozos más similares por similitud del coseno
6. Construye un prompt: instrucción de sistema + contexto recuperado + pregunta del usuario
7. Genera la respuesta fundamentándola en el contexto recuperado
8. Devuelve la respuesta con referencias a las fuentes

## Errores frecuentes

- Usar modelos de embeddings distintos para indexar y para consultar (los vectores son incompatibles)
- Trozos demasiado pequeños (pierden contexto) o demasiado grandes (diluyen la relevancia)
- No incluir solapamiento entre trozos (parte frases en los límites)
- Olvidar reindexar cuando cambian los documentos
- Devolver al usuario los trozos recuperados sin generar una respuesta coherente
- No fijar temperature=0 en consultas RAG factuales (más temperatura = más alucinación)

## Depuración de la recuperación

Si no se recuperan los trozos correctos:
1. Imprime el embedding de la consulta y verifica que no es cero
2. Comprueba manualmente las similitudes del coseno de un trozo que sabes relevante
3. Prueba a reformular la consulta para que coincida con el vocabulario del documento
4. Verifica que el modelo de embeddings coincide entre la indexación y la consulta
5. Comprueba si el contenido relevante se perdió durante el troceado

## Parámetros de producción

- Tamaño de trozo: 256-512 tokens
- Solapamiento: 50 tokens (10-20 % del tamaño del trozo)
- Top-k: 5-10 para la mayoría de casos de uso
- Temperatura: 0 para respuestas factuales
- Modelo de embeddings: text-embedding-3-small (rentable) o text-embedding-3-large (mayor exactitud)
