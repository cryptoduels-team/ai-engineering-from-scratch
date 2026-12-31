---
id: bm25-idf-plus-one
title: Read the four lines that score a BM25 term
card: rag
kind: code-reading
level: 3
roles: [applied-ai-engineer, ai-data-engineer]
rounds: [coding, ml-depth]
tags: [bm25, code-reading, idf, lexical]
minutes: 10
lessons: [phases/11-llm-engineering/07-advanced-rag, phases/19-capstone-projects/65-hybrid-retrieval-bm25-dense]
manuals: []
practice: [bm25]
cheatsheet: [rag-production]
related: [rag/error-code-query-misses, rag/rrf-beats-score-sum]
updated: 2026-11-03
---

Lee estas cuatro líneas de un scorer BM25 de la lección de recuperación avanzada. Explica el `+ 1` dentro del logaritmo, di qué controlan `k1` y `b`, y describe qué pasa con un término que aparece en más de la mitad de los documentos.

```python
idf = math.log((self.n_docs - df + 0.5) / (df + 0.5) + 1)
numerator = tf * (self.k1 + 1)
denominator = tf + self.k1 * (1 - self.b + self.b * doc_len / self.avg_dl)
score += idf * numerator / denominator
```

## Respuesta corta

El `+ 1` dentro del logaritmo es la frecuencia inversa de documento suavizada: sin él, un término que está en la mayoría de los documentos recibe un peso negativo, y con él el peso se queda positivo. `k1` fija qué tan rápido las ocurrencias repetidas dejan de sumar puntuación, y `b` fija cuánto se penaliza un documento largo. Un término presente en la mayoría de los documentos recibe un peso cerca de cero, que es el tratamiento correcto para una palabra vacía.

## Respuesta completa

### La frecuencia inversa de documento

El cociente dentro del logaritmo es el número de documentos sin el término, más medio, sobre el número con el término, más medio. Cuando menos documentos contienen el término que los que no, el cociente está por encima de uno y el logaritmo es positivo. Cuando el término cruza la línea del medio-corpus, el cociente cae por debajo de uno y el logaritmo solo se vuelve negativo. El `+ 1` lo mantiene positivo. La lección del capstone anota que esto importa para las palabras vacías, que aparecen en la mayoría de los documentos, y en corpus pequeños donde un término común puede cruzar la línea.

### Saturación de la frecuencia de término

El factor de frecuencia de término es `tf * (k1 + 1)` sobre `tf + k1 * (...)`. A medida que `tf` crece, el factor se acerca a `k1 + 1`, así que un documento que repite un término 50 veces no es 50 veces más relevante que uno que lo tiene una vez. La lección de RAG avanzado pone `k1` en 1.2 por defecto; la lección del capstone usa 1.5 y la llama la recomendación publicada, con el consejo de no moverla sin un benchmark.

### Normalización de longitud

`b` escala el término de longitud. Con `b` en cero, la longitud del documento se ignora. Con `b` en uno, la penalización de longitud es completa. Ambas lecciones usan 0.75 por defecto: los documentos más largos se penalizan, pero no linealmente.

### Pesos de campo

El capstone implementa la ponderación de campos como un multiplicador sobre los conteos de términos en tiempo de indexación, por ejemplo el nombre del símbolo repetido sobre el body. El código de puntuación se queda igual.

## Preguntas de seguimiento

- **Nivel 3:** ¿Cuál es el peso de un término que aparece en cada documento? Esperado: df iguala el conteo de documentos, el cociente dentro del logaritmo está cerca de cero, el logaritmo de cerca de uno está cerca de cero, así que el término añade casi nada.
- **Nivel 3:** Un documento repite un término de la consulta 50 veces. ¿Cómo se compara su puntuación con una sola ocurrencia? Esperado: no es 50 veces más alto; el factor de frecuencia de término satura hacia k1 más 1.
- **Nivel 4:** ¿Cuándo moverías `b`? Esperado: hacia arriba cuando los documentos largos realmente dicen menos por palabra, y hacia cero cuando la longitud del documento no tiene nada que ver con el tema.
- **Nivel 4:** Las dos lecciones usan `k1` distinto por defecto. ¿Qué haces? Esperado: mantén el valor publicado a menos que un benchmark sobre tu propio corpus diga lo contrario, y tunea k1 y b repitiendo el arnés de evaluación en vez de por intuición.

## Respuestas incorrectas

- "El +1 evita un logaritmo de cero." El cociente nunca es cero por el medio en el numerador; el +1 evita que el peso se vuelva negativo cuando el término pasa la mitad del corpus.
- "k1 es el número de resultados a conservar." k1 es la constante de saturación de la frecuencia de término.
- "Un b más alto favorece documentos largos." Un b más alto penaliza más la longitud; b en cero ignora la longitud.

## Enseñado en

La lección de [RAG avanzado](../../../phases/11-llm-engineering/07-advanced-rag/) da este scorer, y la lección de [recuperación híbrida](../../../phases/19-capstone-projects/65-hybrid-retrieval-bm25-dense/) explica el IDF suavizado, los valores por defecto y la ponderación de campos.
