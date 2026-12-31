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

Escribes el paso de búsqueda de un pipeline de recuperación. Un compañero quiere rankear chunks por el dot product crudo entre el vector de la consulta y cada vector de fragmento. ¿Qué usas en su lugar, y cuándo es el dot product la elección correcta?

## Respuesta corta

Usa la similitud coseno, que es el producto escalar dividido entre las longitudes de los dos vectores. Mide solo el ángulo, así que un fragmento largo y uno corto compiten por dirección y no por tamaño. El producto escalar crudo es correcto solo cuando la longitud del vector porta un significado que quieres recompensar.

## Respuesta completa

### Tres medidas

| Medida | Qué hace | Comportamiento |
|---|---|---|
| Coseno | el coseno del ángulo entre dos vectores, de -1 a 1 | ignora la longitud, el valor predeterminado para recuperación |
| Producto escalar | la suma de los productos de cada par de valores | los vectores más largos puntúan más alto |
| Distancia L2 | la distancia en línea recta entre los dos puntos | más pequeña es más cercana, sensible a la longitud |

El coseno normaliza por longitud, así que fragmentos de tamaños distintos se comparan solo por dirección. Cuando alguien dice vector search, casi siempre quiere decir coseno.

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

La guarda devuelve cero cuando un vector no tiene longitud, para que un fragmento vacío no divida por cero.

### Cuándo los dos concuerdan

Muchos modelos de embeddings devuelven vectores de longitud unitaria, o quien llama pide salida normalizada. La lección de question answering codifica con normalización encendida y luego ordena con un producto de matriz simple. Con vectores unitarios el producto escalar iguala al coseno, así que la operación más barata da el mismo orden.

## Preguntas de seguimiento

- **Nivel 1:** ¿Qué significan los valores 1, 0 y -1 para el coseno? Esperado: la misma dirección, ortogonal, y direcciones opuestas.
- **Nivel 2:** Tu modelo de embeddings devuelve vectores unitarios. ¿Aún importa la elección? Esperado: no, porque con vectores unitarios el producto escalar y el coseno son iguales, que es por lo que la lección normaliza y luego usa un producto de matriz.
- **Nivel 2:** ¿Por qué la distancia L2 trata distinto un fragmento largo y uno corto? Esperado: mide la distancia en línea recta, así que un vector más largo queda más lejos incluso cuando apunta igual.
- **Nivel 3:** ¿Cuándo mantendrías el producto escalar crudo a propósito? Esperado: cuando el modelo fue entrenado de modo que la longitud porta una señal, como más contenido en un documento más largo, y quieres esa señal en la posición.

## Respuestas incorrectas

- "El producto escalar y el coseno dan el mismo orden." Solo cuando todo vector tiene la misma longitud; de otro modo los vectores más largos ganan en el producto escalar.
- "Un coseno más pequeño significa una coincidencia más cercana." Un coseno más grande significa un ángulo más pequeño; más pequeño es más cercano solo para una distancia como L2.
- "Usa lo que el almacén vectorial trae por defecto." La medida debe coincidir con cómo se produjeron y normalizaron los vectores, así que revisa el modelo de embeddings antes que el almacén.

## Enseñado en

La lección de [RAG](../../../phases/11-llm-engineering/06-rag/) define las tres medidas y la guarda, y la lección de [question answering](../../../phases/05-nlp-foundations-to-advanced/13-question-answering/) ordena vectores normalizados con un producto de matriz.
