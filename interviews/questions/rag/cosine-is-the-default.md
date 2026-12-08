---
id: cosine-is-the-default
title: Why vector search ranks by cosine
card: rag
kind: concept
level: 1
roles: [applied-ai-engineer, ai-data-engineer]
rounds: [screen, ml-breadth]
tags: [embeddings, cosine, vector-search]
minutes: 5
lessons: [phases/11-llm-engineering/06-rag, phases/05-nlp-foundations-to-advanced/13-question-answering]
manuals: []
practice: [cosine-top-k]
cheatsheet: [embeddings-vector-search]
related: []
updated: 2026-11-03
---

Escribes el paso de búsqueda de un pipeline de recuperación. Un compañero quiere rankear chunks por el dot product crudo entre el vector de la query y cada vector de chunk. ¿Qué usas en su lugar, y cuándo es el dot product la elección correcta?

## Respuesta corta

Usa la similitud coseno, que es el dot product dividido entre las longitudes de los dos vectores. Mide solo el ángulo, así que un chunk largo y uno corto compiten por dirección y no por tamaño. El dot product crudo es correcto solo cuando la longitud del vector porta un significado que quieres recompensar.

## Respuesta completa

### Tres medidas

| Medida | Qué hace | Comportamiento |
|---|---|---|
| Coseno | el coseno del ángulo entre dos vectores, de -1 a 1 | ignora la longitud, el default para recuperación |
| Dot product | la suma de los productos de cada par de valores | los vectores más largos scorean más alto |
| Distancia L2 | la distancia en línea recta entre los dos puntos | más pequeña es más cercana, sensible a la longitud |

El coseno normaliza por longitud, así que chunks de tamaños distintos se comparan solo por dirección. Cuando alguien dice vector search, casi siempre quiere decir coseno.

### El código

```python
def cosine_similarity(a, b):
    dot = sum(x * y for x, y in zip(a, b))
    norm_a = math.sqrt(sum(x * x for x in a))
    norm_b = math.sqrt(sum(x * x for x in b))
    if norm_a == 0 or norm_b == 0:
        return 0.0
    return dot / (norm_a * norm_b)
```

La guarda devuelve cero cuando un vector no tiene longitud, para que un chunk vacío no divida por cero.

### Cuándo los dos concuerdan

Muchos modelos de embeddings devuelven vectores de longitud unitaria, o el caller pide salida normalizada. La lección de question answering encodea con normalización encendida y luego rankea con un producto de matriz simple. Con vectores unitarios el dot product iguala el coseno, así que la operación más barata da el mismo orden.

## Preguntas de seguimiento

- **Nivel 1:** ¿Qué significan los valores 1, 0 y -1 para el coseno? Esperado: la misma dirección, ortogonal, y direcciones opuestas.
- **Nivel 2:** Tu embedder devuelve vectores unitarios. ¿Aún importa la elección? Esperado: no, porque con vectores unitarios el dot product y el coseno son iguales, que es por lo que la lección normaliza y luego usa un producto de matriz.
- **Nivel 2:** ¿Por qué la distancia L2 trata distinto un chunk largo y uno corto? Esperado: mide la distancia en línea recta, así que un vector más largo se sienta más lejos incluso cuando apunta igual.
- **Nivel 3:** ¿Cuándo mantendrías el dot product crudo a propósito? Esperado: cuando el modelo fue entrenado de modo que la longitud porta una señal, como más contenido en un documento más largo, y quieres esa señal en el rank.

## Respuestas incorrectas

- "El dot product y el coseno dan el mismo orden." Solo cuando todo vector tiene la misma longitud; de otro modo los vectores más largos ganan en el dot product.
- "Un coseno más pequeño significa un match más cercano." Un coseno más grande significa un ángulo más pequeño; más pequeño es más cercano solo para una distancia como L2.
- "Usa lo que el vector store defaultee." La medida debe matchear cómo los vectores fueron producidos y normalizados, así que revisa el embedder antes que el store.

## Enseñado en

La lección de [RAG](../../../phases/11-llm-engineering/06-rag/) define las tres medidas y la guarda, y la lección de [question answering](../../../phases/05-nlp-foundations-to-advanced/13-question-answering/) rankea vectores normalizados con un producto de matriz.