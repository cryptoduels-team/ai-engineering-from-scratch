---
id: causal-mask-minus-infinity
title: Where the triangle of minus infinity comes from
card: transformers
kind: concept
level: 2
roles: [inference-engineer, applied-ai-engineer, ai-data-engineer]
rounds: [ml-depth, coding]
tags: [causal-mask, softmax, decoder, prefix-average]
minutes: 8
lessons: [phases/07-transformers-deep-dive/07-gpt-causal-language-modeling, phases/19-capstone-projects/33-multihead-self-attention, phases/19-capstone-projects/34-transformer-block]
manuals: []
practice: []
cheatsheet: [transformers-attention, gpt-from-scratch-training]
related: []
updated: 2026-11-03
---

Un decodificador no debe leer tokens que vienen después de la posición corriente. Un compañero propone correr el softmax primero y luego poner a cero los pesos de las posiciones posteriores. ¿Por qué eso está mal, y de dónde viene realmente el triángulo habitual de infinito negativo?

## Respuesta corta

Poner a cero los pesos después del softmax deja filas que ya no suman uno, y los tokens posteriores ya moldearon la normalización. La máscara suma menos infinito a las puntuaciones antes del softmax, de modo que la exponencial da un cero exacto ahí y cada fila es una distribución solo sobre el pasado. El triángulo no es un parche sobre la atención: un promedio causal corriente es una matriz triangular inferior normalizada por fila, y la máscara es ese mismo patrón de ceros escrito en el dominio de entrada del softmax.

## Respuesta completa

### Tres etapas, un invariante

Empieza con el resumen causal más simple: la posición i se vuelve la media de las posiciones 0 a i. Como matriz:

```python
A = np.tril(np.ones((n, n)))
A = A / A.sum(axis=1, keepdims=True)
out = A @ X
```

Los ceros arriba de la diagonal son la causalidad. Nada fue enmascarado; el futuro nunca estuvo en la suma.

Ahora reemplaza los unos con puntuaciones aprendidas S. Las filas ya no suman uno, así que normaliza cada fila con un softmax. Un softmax nunca devuelve un cero exacto, así que las entradas del futuro deben entrar como menos infinito, porque `exp(-inf) = 0`:

```python
S = S + np.triu(np.full((n, n), -np.inf), k=1)
A = softmax(S, axis=1)
```

Finalmente deja que las puntuaciones dependan de los tokens: `S = Q @ K.T / sqrt(d_k)`. Máscara, softmax, matmul. La máscara sobrevivió del promedio; nunca se le agregó a la atención.

### Por qué menos infinito y no cero

Una puntuación de cero aún recibe un peso de `exp(0) = 1` antes de la normalización. Solo menos infinito da peso cero.

### Qué compra en tiempo de entrenamiento

Con la máscara en su lugar una pasada forward sobre una secuencia de N tokens da N predicciones de siguiente token, cada una de las cuales vio solo su pasado. Por eso el entrenamiento es paralelo a lo largo de la secuencia. Sin la máscara el modelo lee su propio objetivo y la pérdida colapsa mientras el modelo no aprende nada útil.

### Cómo lo almacena un bloque de producción

Registra la máscara como un búfer en la construcción, dimensionada al máximo contexto, y rebanza la esquina superior izquierda (T, T) en tiempo de forward. Luego vive en el mismo dispositivo que los pesos y nunca entra al grafo de gradiente. Reconstruirla en cada llamada convierte la máscara en un punto caliente del asignador en contexto largo.

## Seguimientos

- **Nivel 2:** ¿Por qué no multiplicar las puntuaciones del futuro por cero? Esperado: una puntuación de cero aún recibe peso `exp(0)` antes de la normalización, así que el futuro aún contribuye.
- **Nivel 2:** ¿Dónde vive la máscara en un bloque real y por qué? Esperado: un búfer registrado a la máxima longitud de contexto, rebanzado por pasada forward, para que se siente en el dispositivo correcto y no se aloje en cada llamada.
- **Nivel 3:** ¿Necesita un codificador este triángulo? Esperado: no, un codificador es bidireccional; necesita una máscara de padding, que también usa menos infinito pero sigue al lote, no a la diagonal.
- **Nivel 3:** ¿Qué tiene que ver la máscara con el entrenamiento paralelo? Esperado: deja que una pasada produzca cada predicción de siguiente token a la vez mientras cada predicción ve solo su pasado, de modo que las N pérdidas son válidas juntas.

## Respuestas equivocadas

- "Pon los scores del futuro a cero." Cero es un score legal y aún gana peso después de la exponencial; solo menos infinito da un peso cero.
- "La máscara es un truco solo de entrenamiento, así que el servicio puede soltarla." El prompt se procesa en una pasada en tiempo de servicio, y sin la máscara los tokens del prompt leerían su propio futuro.
- "Los codificadores también necesitan el triángulo." El codificador ve ambos lados por diseño; el triángulo es lo que hace que un decodificador sea un decodificador.

## Enseñado en

La [lección de modelado causal de lenguaje](../../../phases/07-transformers-deep-dive/07-gpt-causal-language-modeling/) deriva el triángulo del promedio de prefijo, y el [capstone de atención](../../../phases/19-capstone-projects/33-multihead-self-attention/) y el [capstone de bloque](../../../phases/19-capstone-projects/34-transformer-block/) la registran como un búfer.