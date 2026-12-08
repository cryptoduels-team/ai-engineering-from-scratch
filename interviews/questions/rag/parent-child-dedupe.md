---
id: parent-child-dedupe
title: Read the parent-document retrieval function
card: rag
kind: code-reading
level: 2
roles: [applied-ai-engineer, ai-data-engineer]
rounds: [coding, ml-depth]
tags: [chunking, parent-child, code-reading, context-budget]
minutes: 8
lessons: [phases/05-nlp-foundations-to-advanced/23-chunking-strategies-rag, phases/11-llm-engineering/07-advanced-rag]
manuals: []
practice: []
cheatsheet: [rag]
related: [rag/chunk-size-by-query-type, rag/cosine-is-the-default]
updated: 2026-11-03
---

Lee esta función de recuperación de la lección de chunking. ¿Qué problema resuelve el layout de dos niveles, qué hace el set `seen`, y cuántos parents puede devolver la función?

```python
def retrieve_parent(child_query, mapping, encoder, top_k=3):
    child_embs = encoder.encode([m["child"] for m in mapping], normalize_embeddings=True)
    q_emb = encoder.encode([child_query], normalize_embeddings=True)[0]
    scores = child_embs @ q_emb
    top = np.argsort(-scores)[:top_k]
    seen, parents = set(), []
    for i in top:
        if mapping[i]["parent_idx"] not in seen:
            parents.append(mapping[i]["parent"])
            seen.add(mapping[i]["parent_idx"])
    return parents
```

## Respuesta corta

Los child chunks pequeños se indexan para un match preciso y el parent más grande se devuelve para contexto, lo que remueve el trade-off entre un hit preciso y suficiente texto circundante. El set `seen` suelta un parent al que varios children top mappean, para que el prompt no reciba el mismo texto dos veces. Para un mapping que no esté vacío y un `top_k` positivo, la función devuelve entre uno y `top_k` parents, menos cuando los children comparten un parent; un mapping vacío o un `top_k` de cero no devuelve ninguno.

## Respuesta completa

### El layout

El chunking estándar fuerza una elección: los chunks pequeños matchean con precisión pero carecen de contexto, los grandes portan contexto pero cubren muchos temas. El layout de dos niveles indexa los children pequeños y almacena el parent del que vino cada child. La lección de chunking parte los parents a 2048 y los children a 256 por default, y la lección de RAG avanzado dibuja un parent de 512 tokens con cuatro children de 128 tokens. Una query sobre un detalle matchea un child con precisión, y el prompt recibe el parent entero, incluidas las líneas alrededor del detalle.

### Recorre la función

1. Encodea cada child y la query con normalización encendida, para que el producto de matriz iguale el coseno.
2. Ordena los children por score y conserva los top k índices.
3. Para cada child top, busca su parent index; si ese parent no fue visto, añade el texto del parent y márcalo.
4. Devuelve los parents en el orden de su mejor child.

### Por qué deduplicar

Varios children de un parent a menudo matchean la misma query, porque se sientan en la misma sección. Sin el set, el prompt recibiría el mismo parent dos o tres veces y desperdiciaría su presupuesto de contexto. La lección llama a esto el key insight del patrón.

### Qué cambia en producción

La función re-encodea cada child en cada llamada. Un índice real almacena los vectores de child una vez y solo embeddea la query. El layout de dos niveles también degrada con gracia: un match de child pobre aún devuelve un parent razonable.

## Preguntas de seguimiento

- **Nivel 2:** ¿Por qué indexar el child y no el parent? Esperado: un chunk pequeño matchea una pregunta específica con precisión, mientras uno grande cubre muchos temas y su embedding no apunta en particular a ninguna parte.
- **Nivel 2:** ¿Por qué un producto de matriz simple y no un coseno? Esperado: los vectores se normalizan en tiempo de encode, así que el dot product iguala el coseno.
- **Nivel 3:** ¿Qué hace esta función en cada llamada que el código de producción no debe? Esperado: re-encodea todos los children; almacena los vectores de child una vez en tiempo de indexación y embeddea solo la query.
- **Nivel 3:** Dos parents tienen cada uno un child que matchea, y un tercer parent tiene tres children que matchean por debajo del corte. ¿Qué se pierde? Esperado: rankea solo por el mejor child; un parent con varios buenos children no recibe crédito extra a menos que agregues los scores de children por parent.

## Respuestas incorrectas

- "Devuelve el parent de cada child top, duplicados incluidos." Varios children mappean a un parent, y el texto repetido desperdicia el presupuesto de contexto.
- "Haz que el child sea tan grande como el parent." Entonces no hay ganancia de precisión; el punto es una unidad de match pequeña y una unidad de contexto grande.
- "La función siempre devuelve exactamente top_k parents." Devuelve menos cuando los children comparten un parent.

## Enseñado en

La lección de [chunking strategies](../../../phases/05-nlp-foundations-to-advanced/23-chunking-strategies-rag/) da esta función y el insight de deduplicación, y la lección de [RAG avanzado](../../../phases/11-llm-engineering/07-advanced-rag/) dibuja el layout de parent y child.