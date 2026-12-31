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

Los fragmentos hijo pequeños se indexan para una coincidencia precisa y el padre más grande se devuelve para contexto, lo que elimina el compromiso entre una coincidencia precisa y suficiente texto circundante. El conjunto `seen` descarta un padre al que varios hijos del top apuntan, para que el prompt no reciba el mismo texto dos veces. Para un mapeo no vacío y un `top_k` positivo, la función devuelve entre uno y `top_k` padres, menos cuando los hijos comparten un padre; un mapeo vacío o un `top_k` de cero no devuelve ninguno.

## Respuesta completa

### El diseño

El troceado estándar fuerza una elección: los fragmentos pequeños coinciden con precisión pero carecen de contexto, los grandes llevan contexto pero cubren muchos temas. El diseño de dos niveles indexa los hijos pequeños y almacena el padre del que vino cada hijo. La lección de chunking parte los padres a 2048 y los hijos a 256 por defecto, y la lección de RAG avanzado dibuja un padre de 512 tokens con cuatro hijos de 128 tokens. Una consulta sobre un detalle coincide con un hijo con precisión, y el prompt recibe el padre entero, incluidas las líneas alrededor del detalle.

### Recorre la función

1. Codifica cada hijo y la consulta con normalización encendida, para que el producto de matriz iguale al coseno.
2. Ordena los hijos por puntuación y conserva los k índices superiores.
3. Para cada hijo del top, busca su índice de padre; si ese padre no fue visto, añade el texto del padre y márcalo.
4. Devuelve los padres en el orden de su mejor hijo.

### Por qué deduplicar

Varios hijos de un padre a menudo coinciden con la misma consulta, porque están en la misma sección. Sin el conjunto, el prompt recibiría el mismo padre dos o tres veces y desperdiciaría su presupuesto de contexto. La lección llama a esto la idea clave del patrón.

### Qué cambia en producción

La función vuelve a codificar cada hijo en cada llamada. Un índice real almacena los vectores de hijo una vez y solo embeddea la consulta. El diseño de dos niveles también degrada con gracia: una coincidencia pobre de hijo aún devuelve un padre razonable.

## Preguntas de seguimiento

- **Nivel 2:** ¿Por qué indexar el hijo y no el padre? Esperado: un fragmento pequeño coincide con una pregunta específica con precisión, mientras uno grande cubre muchos temas y su embedding no apunta en particular a ninguna parte.
- **Nivel 2:** ¿Por qué un producto de matriz simple y no un coseno? Esperado: los vectores se normalizan en tiempo de codificación, así que el producto escalar iguala al coseno.
- **Nivel 3:** ¿Qué hace esta función en cada llamada que el código de producción no debe? Esperado: vuelve a codificar todos los hijos; almacena los vectores de hijo una vez en tiempo de indexación y embeddea solo la consulta.
- **Nivel 3:** Dos padres tienen cada uno un hijo que coincide, y un tercer padre tiene tres hijos que coinciden por debajo del corte. ¿Qué se pierde? Esperado: ordena solo por el mejor hijo; un padre con varios hijos buenos no recibe crédito extra a menos que agregues las puntuaciones de hijos por padre.

## Respuestas incorrectas

- "Devuelve el padre de cada hijo del top, duplicados incluidos." Varios hijos apuntan a un padre, y el texto repetido desperdicia el presupuesto de contexto.
- "Haz que el hijo sea tan grande como el padre." Entonces no hay ganancia de precisión; el punto es una unidad de coincidencia pequeña y una unidad de contexto grande.
- "La función siempre devuelve exactamente top_k padres." Devuelve menos cuando los hijos comparten un padre.

## Enseñado en

La lección de [chunking strategies](../../../phases/05-nlp-foundations-to-advanced/23-chunking-strategies-rag/) da esta función y la idea clave de la deduplicación, y la lección de [RAG avanzado](../../../phases/11-llm-engineering/07-advanced-rag/) dibuja el diseño de padre e hijo.
