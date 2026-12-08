---
id: count-attention-ops-with-cache
title: Count the attention work for 100 generated tokens
card: transformers
kind: estimate
level: 1
roles: [inference-engineer, applied-ai-engineer]
rounds: [screen, ml-depth]
tags: [kv-cache, autoregressive, complexity, decoding]
minutes: 6
lessons: [phases/07-transformers-deep-dive/12-kv-cache-flash-attention, phases/07-transformers-deep-dive/07-gpt-causal-language-modeling]
manuals: []
practice: [kv-cache-append]
cheatsheet: [inference-optimization]
related: [transformers/causal-mask-minus-infinity, inference-serving/kv-pool-users-fit]
updated: 2026-11-03
---

Un decoder genera 100 tokens uno a la vez desde un prompt vacío. Cuenta los estados de token que cada loop computa para el prefijo: un loop ingenuo, y un loop que cachea los vectores de key y value de los tokens anteriores. Luego cuenta las comparaciones query-key que quedan con el almacén, y nombra lo que el almacén deja fuera a propósito.

## Respuesta corta

El loop ingenuo pasa cada token del prefijo por la capa de nuevo en cada paso, así que computa 1 más 2 más 3 y así hasta 100 estados de token, que son 5050 y crece con el cuadrado de la longitud. Con las keys y values almacenadas, cada paso computa el estado del token nuevo solo, 100 en total. La query nueva aún se encuentra con cada key almacenada, así que el loop cacheado aún hace 5050 comparaciones query-key: el almacén remueve los vectores de key y value recomputados, no las comparaciones. El almacén no guarda queries, porque un token pasado nunca vuelve a preguntar; solo el token más nuevo lo hace.

## Respuesta completa

### Por qué se puede reusar el prefijo

Cada estado hidden de un token del prefijo es determinista una vez computado, y la máscara causal significa que nunca depende de un token posterior. Así que la key y el value del token t son los mismos en el paso t más uno que en el paso t. Recomputarlos es desperdicio puro.

### Los dos loops

```text
naive:   step t recomputes t token states       -> 1 + 2 + ... + N = N (N + 1) / 2
cached:  step t computes one new token state    -> N
cached:  its one query meets t stored keys      -> N (N + 1) / 2 comparisons
```

Para N igual a 100 el conteo ingenuo son 5050 estados de token y el conteo cacheado son 100. El código de la lección corre un ejemplo de diez tokens y cuenta comparaciones query-key en su lugar: imprime el mismo conteo para ambos loops y confirma que las salidas hacen match. A 100 tokens esas comparaciones totalizan 5050 en ambos loops, así que el paso de atención mismo aún crece con la longitud en cada paso. Para una respuesta de unos pocos miles de tokens el conteo ingenuo de estados de token está en los millones, la mayoría redundantes.

### Qué se almacena

Por capa y por head, dos listas crecientes: las keys y los values de cada token hasta ahora.

```python
class KVCache:
    def append(self, layer, head, k, v):
        self.K[layer][head].append(k)
        self.V[layer][head].append(v)
```

La memoria crece linealmente con la longitud generada; ese es el precio por no recomputar el prefijo.

### Por qué no se almacenan queries

La query de un token se usa una vez, en el paso donde ese token es el más nuevo. Después, el token solo se busca de arriba, nunca busca. Almacenar queries costaría memoria y no compraría nada.

### Lo que no se va

La generación sigue siendo serial: el paso t necesita el token del paso t menos uno. La lección llama a esto el impuesto autoregresivo. El entrenamiento lo evita procesando toda la secuencia en una pasada enmascarada; la inferencia no puede.

## Seguimientos

- **Nivel 1:** ¿Qué crece en memoria a medida que procede la generación? Esperado: las keys y values almacenadas, por capa y por head, una entrada por token generado.
- **Nivel 2:** ¿Por qué la key de un token del prefijo sigue siendo válida después de que llegan tokens nuevos? Esperado: la máscara causal significa que su estado hidden solo dependió de tokens anteriores, así que los tokens posteriores no pueden cambiarlo.
- **Nivel 2:** Editas una palabra en medio del prompt. ¿Qué le pasa al almacén? Esperado: todo desde esa posición en adelante es inválido y debe recomputarse; la parte antes de él sigue válida.
- **Nivel 3:** ¿Cuándo la atención queda limitada por el tráfico de memoria en vez de la aritmética? Esperado: cuando la matriz de scores N por N es lo bastante grande como para que moverla por la memoria domine; la lección lo sitúa en unos 2K tokens y más allá.

## Respuestas equivocadas

- "El almacén guarda las attention weights." Guarda keys y values; las weights se recomputan desde la query nueva en cada paso.
- "El almacén ahorra memoria." Cuesta memoria y ahorra cómputo; el trade es memoria por los vectores de key y value recomputados.
- "Las queries también deben almacenarse." La query de un token pasado nunca se vuelve a usar.

## Enseñado en

La [lección del KV cache](../../../phases/07-transformers-deep-dive/12-kv-cache-flash-attention/) cuenta ambos loops y la [lección de modelado causal de lenguaje](../../../phases/07-transformers-deep-dive/07-gpt-causal-language-modeling/) explica por qué la generación es serial.