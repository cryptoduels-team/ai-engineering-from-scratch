---
name: skill-embedding-patterns
description: Patrones de producción para embeddings, búsqueda vectorial y similitud
version: 1.0.0
phase: 11
lesson: 4
tags: [embeddings, vectors, similarity, search, chunking, quantization]
---

# Patrones de embeddings

Todo flujo de trabajo de embeddings sigue este contrato:

```
text -> embed(text) -> vector (float array)
similarity(vector_a, vector_b) -> score (float)
```

El modelo de embeddings y la métrica de similitud son las dos únicas decisiones que importan. Todo lo demás es tubería.

## Cuándo usar embeddings

- Búsqueda semántica sobre documentos (encontrar significado, no palabras clave)
- Agrupamiento de elementos similares (tickets de soporte, reseñas de producto, informes de errores)
- Clasificación por vecinos más cercanos (etiquetar elementos nuevos por similitud con ejemplos etiquetados)
- Sistemas de recomendación (encontrar elementos similares a lo que le gustó al usuario)
- Deduplicación (encontrar contenido casi duplicado con un umbral de similitud)

## Cuándo NO usar embeddings

- Coincidencia exacta de palabras clave (usa búsqueda de texto completo)
- Consultas estructuradas (usa SQL, filtros)
- Conjuntos de datos pequeños donde etiquetar a mano es más rápido (<100 elementos)
- Tareas en las que la explicabilidad importa más que la exactitud (los embeddings son opacos)

## Selección de modelo

Elige según tus restricciones:

- **Necesitas una API, mejor relación calidad-precio**: OpenAI text-embedding-3-small (1536d, $0.02/1M tokens)
- **Necesitas máxima exactitud**: Voyage-3 (1024d, $0.06/1M tokens, mejor MTEB)
- **Necesitas local/privado**: BGE-M3 (1024d, gratis, multilingüe, se recomienda GPU)
- **Necesitas prototipado local rápido**: all-MiniLM-L6-v2 (384d, gratis, se ejecuta en CPU)
- **Necesitas multilingüe**: Cohere embed-v3 (1024d) o BGE-M3 (ambos multilingües sólidos)

Regla: no mezcles nunca modelos de embeddings entre la indexación y las consultas. Los vectores de modelos distintos viven en espacios incompatibles.

## Reglas de troceado

1. Apunta a 256-512 tokens por trozo con 50 tokens de solapamiento
2. No partas a mitad de frase si puedes evitarlo
3. Incluye metadatos (archivo de origen, título de sección, posición) en cada trozo
4. En documentos estructurados (Markdown, HTML), corta primero en los límites de encabezado
5. Prueba la calidad del troceado buscando respuestas conocidas y comprobando la recuperación

## Selección de la métrica de similitud

- **Similitud del coseno**: opción por defecto, admite texto de longitud variable, normalizada
- **Producto escalar**: úsalo cuando los vectores ya estén normalizados a longitud unitaria (los de OpenAI lo están), algo más rápido
- **Distancia euclídea**: para agrupamiento, cuando importa la posición absoluta

Las tres dan el mismo ranking cuando los vectores están normalizados. La elección solo importa con vectores sin normalizar.

## Optimización de almacenamiento

Tres niveles de compresión, acumulables:

1. **Truncamiento Matryoshka**: reduce dimensiones (1536 -> 256 = 6x de ahorro, 3-5 % de pérdida de exactitud)
2. **Cuantización float16**: reduce a la mitad el almacenamiento por dimensión (2x de ahorro, <1 % de pérdida de exactitud)
3. **Cuantización binaria**: 1 bit por dimensión (32x de ahorro, 5-10 % de pérdida de exactitud, úsala con re-puntuación)

Patrón de producción: búsqueda binaria sobre el corpus completo, re-puntúa los 1000 primeros con vectores float32.

## Recuperar y luego reordenar

Pipeline de dos etapas para la mejor exactitud:

1. El bi-codificador recupera los 100 candidatos principales (rápido, usa embeddings precalculados)
2. El codificador cruzado reordena hasta los 10 primeros (lento, procesa cada par consulta-documento)

Esto supera en 10-15 % a la recuperación de una sola etapa en métricas de precisión. Úsalo cuando la exactitud importe más que la latencia.

## Errores frecuentes

- Usar modelos de embeddings distintos para indexar y para consultar
- Embeber documentos completos en vez de trozos (el embedding se convierte en el promedio de todo)
- No normalizar los vectores antes de la similitud del coseno (la mayoría de modelos pre-normalizan, pero verifícalo)
- Ignorar el solapamiento (las frases partidas en los límites pierden contexto)
- Almacenar solo los vectores sin el texto original (necesitas ambos para recuperar)
- No recalcular los embeddings cuando cambia el modelo (los vectores antiguos son incompatibles)
- Elegir dimensiones solo por la exactitud (el almacenamiento y la latencia escalan linealmente con las dimensiones)

## Depuración de embeddings

Si los resultados de búsqueda son pobres:

1. Verifica que el embedding de la consulta no es cero (una entrada vacía o solo con espacios produce vectores nulos)
2. Comprueba manualmente la puntuación de similitud de un documento que sabes relevante
3. Prueba a reformular la consulta para que coincida con el vocabulario del documento
4. Inspecciona los límites de los trozos para asegurarte de que el contenido relevante no queda partido entre trozos
5. Compara los resultados top-k entre métricas (coseno, producto escalar, euclídea) para detectar problemas de normalización
6. Prueba con una consulta trivialmente coincidente (copia una frase de un documento) para confirmar que el pipeline funciona

## Parámetros de producción

- Tamaño de trozo: 256-512 tokens
- Solapamiento de trozos: 50 tokens (10-20 % del tamaño del trozo)
- Recuperación top-k: 5-10 para uso directo, 50-100 para reordenar
- Umbral de similitud: 0.7+ para coseno (por debajo, los resultados suelen ser irrelevantes)
- Embeddings por lotes: procesa 100-500 textos por llamada a la API para mejorar el rendimiento
- Reconstrucción del índice: recalcula embeddings cuando cambie el modelo o los documentos se actualicen de forma significativa
