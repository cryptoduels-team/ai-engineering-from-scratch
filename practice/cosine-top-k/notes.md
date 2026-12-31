## Por qué normalizar primero

Después de la normalización, cada fila no nula tiene longitud 1. El producto punto de dos vectores unitarios es el coseno del ángulo entre ellos. Un solo producto matricial luego puntúa cada consulta contra cada documento. Muchos índices vectoriales guardan embeddings normalizados por esta razón y buscan con el producto punto.

## El vector de ceros

Un vector de ceros no tiene dirección, así que el coseno no está definido. La función de la lección `cosine_similarity` devuelve 0 para este caso. Un embedding de ceros puede venir de un fragmento vacío o de un texto sin palabras conocidas. Si divides por su norma, obtienes NaN, y NaN rompe el ordenamiento.

## La regla de desempate

Los empates exactos ocurren más de lo que esperas. Los fragmentos duplicados dan la misma puntuación, y lo mismo hacen los vectores de ceros. Un sort estable sobre las puntuaciones con el signo invertido mantiene el orden de índice dentro de un empate. La lección obtiene el mismo orden con el sort de Python con `reverse=True`, que también es estable.

## Cómo seguir

Las lecciones de RAG usan esta búsqueda como primera etapa. Luego un reranker o un paso de fusión con BM25 reordena los mejores candidatos.