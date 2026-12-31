---
id: residual-stream-and-dropout
title: What the skip path does and where dropout may go
card: transformers
kind: concept
level: 2
roles: [applied-ai-engineer, inference-engineer, ai-data-engineer]
rounds: [ml-depth, screen]
tags: [residual-stream, dropout, feed-forward, swiglu, block]
minutes: 8
lessons: [phases/07-transformers-deep-dive/05-full-transformer, phases/19-capstone-projects/34-transformer-block]
manuals: []
practice: []
cheatsheet: [transformers-attention]
related: [transformers/pre-norm-vs-post-norm]
updated: 2026-11-03
---

Un bloque transformer tiene dos rutas de atajo, una alrededor de la atención y otra alrededor de la red feed-forward. ¿Qué hacen para el entrenamiento, cuál de las dos subcapas mueve información entre tokens, y por qué una capa de dropout colocada en la ruta de atajo misma rompe algo?

## Respuesta corta

La ruta de atajo hace que el gradiente sea aditivo a través de la profundidad, de modo que su norma se mantiene en escala a través de una pila de doce capas en vez de encogerse en cada capa, y deja que cada bloque aprenda una actualización pequeña a una representación en marcha en vez de un reemplazo completo. Solo la atención mezcla tokens; el MLP aplica las mismas dos capas a cada posición por su cuenta. El dropout pertenece después del softmax de la atención, en la salida de la atención antes de la suma residual, y después del segundo lineal del MLP; en la ruta de atajo rompe la identidad que porta el gradiente, y las pilas tempranas que hicieron esto entrenaban con fragilidad.

## Respuesta completa

### El bloque como función

Un bloque de decodificador recibe un tensor de forma `(batch, sequence, embedding)` y devuelve la misma forma. Adentro, dos subcapas hacen el trabajo:

```text
x = x + attention(norm(x))
x = x + mlp(norm(x))
```

Cada línea es una actualización aditiva al flujo que atraviesa cada bloque de arriba a abajo. La lección llama a ese tensor el residual stream.

### Por qué importa la ruta aditiva

Sin la ruta de atajo, los gradientes se desvanecen pasadas unas seis capas. Con ella, el gradiente de la pérdida con respecto a una capa temprana tiene un término directo que no pasa por las subcapas, así que la profundidad suma términos en vez de multiplicar atenuaciones. El segundo efecto es representacional: un bloque no tiene que reproducir su entrada; agrega lo que aprendió.

### Quién le habla a quién

La atención es el único lugar donde los tokens intercambian información. El MLP es position-wise: los mismos pesos se aplican a cada token independientemente, con un ancho oculto de cuatro veces el ancho del embedding y una GELU en el bloque clásico. El bloque moderno usa SwiGLU, tres matrices a unas 2.6 veces el ancho para que el conteo de parámetros iguale al del MLP viejo de cuatro veces, y suelta los términos de sesgo.

### Dropout en las ramas, nunca en la identidad

Dropout de la atención después del softmax, dropout residual en la salida de la atención, y dropout residual después del segundo lineal del MLP. El dropout aplicado al término de identidad remueve parte de él al azar, y la ruta de gradiente que hacía tractable la profundidad deja de ser confiable.

## Seguimientos

- **Nivel 2:** ¿Qué subcapa removerías si el modelo solo necesitara transformaciones por token? Esperado: la atención; el MLP nunca mira a través de las posiciones.
- **Nivel 3:** ¿Por qué la FFN moderna usa una expansión de ~2.6 en vez de 4? Esperado: SwiGLU tiene tres matrices de peso, así que 2.6 veces el ancho iguala el conteo de parámetros del MLP de dos matrices a 4 veces.
- **Nivel 3:** ¿Por qué las pilas modernas sueltan los términos de sesgo en las capas lineales? Esperado: la lección reporta una ligera mejora de perplejidad y un modelo más pequeño.
- **Nivel 4:** Un revisor quiere regularizar un modelo pequeño haciendo dropout del término de identidad. ¿Tu respuesta? Esperado: no; mantén el dropout en las salidas de las ramas, porque la identidad aditiva es lo que deja que el gradiente alcance las capas tempranas.

## Respuestas equivocadas

- "La ruta de atajo existe para mantener la salida igual a la forma de la entrada." La forma coincidiría de todos modos; la ruta de atajo trata sobre el flujo del gradiente y las actualizaciones aditivas.
- "Dropout en cualquier parte del bloque es equivalente." El dropout en el término de identidad daña la ruta del gradiente; el dropout en las salidas de las ramas no.
- "La red feed-forward mezcla información entre tokens." Aplica el mismo MLP a cada posición sola; el mezclado pasa solo en la atención.

## Enseñado en

La [lección del transformer completo](../../../phases/07-transformers-deep-dive/05-full-transformer/) nombra las seis piezas del bloque, y el [capstone del bloque](../../../phases/19-capstone-projects/34-transformer-block/) explica el flujo residual y la ubicación del dropout.