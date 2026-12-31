---
id: causal-mask-off-by-one
title: A causal mask that blocks the token itself
card: coding
kind: code-reading
level: 2
roles: [applied-ai-engineer, inference-engineer, ai-data-engineer]
rounds: [coding, debugging]
tags: [attention, causal-mask, decoder]
minutes: 8
lessons: [phases/07-transformers-deep-dive/02-self-attention-from-scratch]
manuals: []
practice: [scaled-dot-product-attention]
cheatsheet: [transformers-attention]
related: [coding/scale-by-sqrt-dk, coding/loss-shift-flatten]
updated: 2026-11-03
---

La atención de un decoder devuelve un vector cero en la primera fila de cada secuencia. El código del mask es:

```python
def causal_mask(T):
    return np.triu(np.ones((T, T), dtype=bool), k=0)

weights = softmax(scores)
weights[mask] = 0
out = weights @ V
```

Hay dos cosas mal. Encuentra ambas y explica qué le hace cada una a la salida.

## Respuesta corta

El mask usa un offset de diagonal cero, así que cada token se bloquea a sí mismo y el primer token no tiene ninguna key permitida, lo que deja una fila vacía. El mask también se aplica después del softmax, así que las filas ya no suman uno. Construye el mask con offset de uno, y pon los scores bloqueados en un valor muy negativo antes del softmax.

## Respuesta completa

### Bug uno: la diagonal

Un causal mask deja que la posición `i` vea las posiciones cero hasta `i`, incluida ella misma. `np.triu` con `k=0` mantiene la diagonal dentro del conjunto bloqueado. Para el primer query todas las claves están bloqueadas, así que este código pone toda la primera fila de pesos en cero y la primera fila de salida es cero. Si solo mueves el mask antes del softmax y rellenas con infinito negativo, esa fila no tiene nada que normalizar y la división produce NaN. Usa `k=1` para que la diagonal permanezca visible.

### Bug dos: masking después del softmax

Poner pesos en cero después de la normalización deja cada fila sumando menos de uno, exactamente en la masa que recibieron las claves futuras. La salida entonces se encoge y el modelo entrena contra una escala móvil. El mask debe actuar sobre las puntuaciones antes del softmax, poniendo las entradas bloqueadas en un valor muy negativo, para que sus exponenciales sean cero y las entradas restantes se renormalicen.

### El código corregido

```python
def causal_mask(T):
    return np.triu(np.ones((T, T), dtype=bool), k=1)

scores = np.where(mask, -1e9, scores)
weights = softmax(scores)
out = weights @ V
```

### Por qué una prueba de dimensiones puede pasar por alto ambos errores

Ningún bug cambia una forma. Solo una comprobación de los pesos, o una comprobación de que la primera fila de salida no es cero, los expone. La tarea de práctica revisa los pesos causales contra una referencia e incluye la primera fila.

## Preguntas de seguimiento

- **Nivel 2:** ¿Por qué un número muy negativo y no infinito negativo? Esperado: el infinito funciona en la mayoría de frameworks, pero una fila completamente bloqueada entonces produce NaN, mientras que un valor finito mantiene la aritmética definida.
- **Nivel 2:** ¿Cómo interactúa el mask con la dimensión de lote? Esperado: el mask es tokens por tokens y se propaga sobre batches y heads; se construye una vez por longitud de secuencia.
- **Nivel 3:** El mismo modelo se usa para prefill y luego un token a la vez. ¿Cambia el mask? Esperado: en decode el query único ve cada key almacenada en caché, así que no se necesita mask para ese paso; la regla causal ya se aplicó cuando esas keys se produjeron.
- **Nivel 3:** Un padding mask y un causal mask deben aplicarse ambos. ¿Cómo los combinas? Esperado: combina los masks booleanos con un or lógico antes de que se bloqueen las puntuaciones, para que una clave de padding esté bloqueada para cada consulta.

## Respuestas equivocadas

- "Pon los pesos bloqueados en cero y renormaliza las filas." Funciona numéricamente pero duplica el trabajo; bloquear las puntuaciones antes del softmax hace la renormalización gratis.
- "El primer token no debe atender a nada." El primer token debe atenderse a sí mismo; una fila vacía no tiene distribución válida.
- "Usa una matriz de unos triangular inferior como mask." Una matriz de unos marca las entradas permitidas, así que debe invertirse antes de usarse como mask de entradas bloqueadas.

## Enseñado en

La [lección de self-attention](../../../phases/07-transformers-deep-dive/02-self-attention-from-scratch/) pide el mask como su primer ejercicio, y la [práctica de atención](../../../practice/scaled-dot-product-attention/) testea la primera fila de los pesos enmascarados.