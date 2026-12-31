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

Un decodificador genera 100 tokens uno a la vez desde un prompt vacío. Cuenta los estados de token que cada bucle computa para el prefijo: un bucle ingenuo, y un bucle que almacena en caché los vectores de clave y valor de los tokens anteriores. Luego cuenta las comparaciones consulta-clave que quedan con el almacén, y nombra lo que el almacén deja fuera a propósito.

## Respuesta corta

El bucle ingenuo pasa cada token del prefijo por la capa de nuevo en cada paso, así que computa 1 más 2 más 3 y así hasta 100 estados de token, que son 5050 y crece con el cuadrado de la longitud. Con las claves y los valores almacenados, cada paso computa el estado del token nuevo solo, 100 en total. La consulta nueva aún se encuentra con cada clave almacenada, así que el bucle con caché aún hace 5050 comparaciones consulta-clave: el almacén elimina los vectores de clave y valor recomputados, no las comparaciones. El almacén no guarda consultas, porque un token pasado nunca vuelve a preguntar; solo el token más nuevo lo hace.

## Respuesta completa

### Por qué se puede reusar el prefijo

Cada estado oculto de un token del prefijo es determinista una vez computado, y la máscara causal significa que nunca depende de un token posterior. Así que la clave y el valor del token t son los mismos en el paso t más uno que en el paso t. Recomputarlos es desperdicio puro.

### Los dos bucles

```text
ingenuo:   el paso t recomputa t estados de token   -> 1 + 2 + ... + N = N (N + 1) / 2
con caché: el paso t computa un estado nuevo       -> N
con caché: su consulta ve t claves almacenadas     -> N (N + 1) / 2 comparaciones
```

Para N igual a 100 el conteo ingenuo son 5050 estados de token y el conteo con caché son 100. El código de la lección corre un ejemplo de diez tokens y cuenta comparaciones consulta-clave en su lugar: imprime el mismo conteo para ambos bucles y confirma que las salidas coinciden. A 100 tokens esas comparaciones totalizan 5050 en ambos bucles, así que el paso de atención mismo aún crece con la longitud en cada paso. Para una respuesta de unos pocos miles de tokens el conteo ingenuo de estados de token está en los millones, la mayoría redundantes.

### Qué se almacena

Por capa y por cabeza, dos listas crecientes: las claves y los valores de cada token hasta ahora.

```python
class KVCache:
    def append(self, layer, head, k, v):
        self.K[layer][head].append(k)
        self.V[layer][head].append(v)
```

La memoria crece linealmente con la longitud generada; ese es el precio por no recomputar el prefijo.

### Por qué no se almacenan consultas

La consulta de un token se usa una vez, en el paso donde ese token es el más nuevo. Después, el token solo se busca de arriba, nunca busca. Almacenar consultas costaría memoria y no compraría nada.

### Lo que no se va

La generación sigue siendo serial: el paso t necesita el token del paso t menos uno. La lección llama a esto el impuesto autoregresivo. El entrenamiento lo evita procesando toda la secuencia en una pasada enmascarada; la inferencia no puede.

## Seguimientos

- **Nivel 1:** ¿Qué crece en memoria a medida que procede la generación? Esperado: las claves y los valores almacenados, por capa y por cabeza, una entrada por token generado.
- **Nivel 2:** ¿Por qué la clave de un token del prefijo sigue siendo válida después de que llegan tokens nuevos? Esperado: la máscara causal significa que su estado oculto solo dependió de tokens anteriores, así que los tokens posteriores no pueden cambiarlo.
- **Nivel 2:** Editas una palabra en medio del prompt. ¿Qué le pasa al almacén? Esperado: todo desde esa posición en adelante es inválido y debe recomputarse; la parte anterior sigue válida.
- **Nivel 3:** ¿Cuándo la atención queda limitada por el tráfico de memoria en vez de la aritmética? Esperado: cuando la matriz de puntuaciones de N por N es lo bastante grande como para que moverla por la memoria domine; la lección lo sitúa en unos 2K tokens y más allá.

## Respuestas equivocadas

- "El almacén guarda los pesos de atención." Guarda claves y valores; los pesos se recomputan desde la consulta nueva en cada paso.
- "El almacén ahorra memoria." Cuesta memoria y ahorra cómputo; el intercambio es memoria por los vectores de clave y valor recomputados.
- "Las consultas también deben almacenarse." La consulta de un token pasado nunca se vuelve a usar.

## Enseñado en

La [lección de la caché KV](../../../phases/07-transformers-deep-dive/12-kv-cache-flash-attention/) cuenta ambos bucles y la [lección de modelado causal de lenguaje](../../../phases/07-transformers-deep-dive/07-gpt-causal-language-modeling/) explica por qué la generación es serial.