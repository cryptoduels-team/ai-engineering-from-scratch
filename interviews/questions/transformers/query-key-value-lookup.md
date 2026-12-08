---
id: query-key-value-lookup
title: Explain query, key and value in one minute
card: transformers
kind: concept
level: 1
roles: [applied-ai-engineer, ai-data-engineer, ai-developer-relations-engineer, inference-engineer]
rounds: [screen, ml-breadth]
tags: [attention, query-key-value, encoder-decoder, self-attention]
minutes: 6
lessons: [phases/05-nlp-foundations-to-advanced/10-attention-mechanism, phases/07-transformers-deep-dive/02-self-attention-from-scratch]
manuals: []
practice: [scaled-dot-product-attention]
cheatsheet: [transformers-attention]
related: []
updated: 2026-11-03
---

Un compañero nuevo ha leído la palabra "attention" cien veces y aun no puede decir qué es una query, una key o un value. Explícale las tres en un minuto. Luego dime qué cambió entre la versión encoder-decoder de 2014 y la versión dentro de un transformer.

## Respuesta corta

La atención es una búsqueda blanda. Cada token produce una query que pide información, una key que dice qué porta el token, y un value que el token entrega cuando es escogido. La query se scorea contra cada key, los scores pasan por un softmax, y la salida es la suma ponderada de los values. En la versión de 2014 la query era el estado del decoder y las keys y los values eran los mismos estados del encoder; un transformer toma los tres desde una secuencia a través de tres proyecciones aprendidas.

## Respuesta completa

### Las tres proyecciones

Para una secuencia X de n tokens con d dimensiones cada uno:

```text
Q = X @ Wq    (n, dk)   what each token looks for
K = X @ Wk    (n, dk)   what each token contains
V = X @ Wv    (n, dv)   what each token returns when picked
scores = Q @ K.T        (n, n)
```

La fila i de la matriz de score es la vista de un token sobre toda la secuencia. El softmax convierte la fila en weights que suman uno. La salida para el token i es la suma ponderada de todos los vectores de value.

### La imagen de la base de datos

Una base de datos real matchea una query con una key y devuelve un value. La atención matchea una query con cada key con un score de similitud y devuelve una mezcla de cada value. La mezcla es lo que deja al modelo combinar información de varias posiciones en un paso.

### Qué tenía la versión de 2014

La atención encoder-decoder de 2014 usaba el estado previo del decoder como query y lo scoreaba contra cada estado hidden del encoder. El vector de contexto era el promedio ponderado de esos mismos estados del encoder. En ese diseño las keys y los values eran la misma cosa. Dos funciones de score eran comunes: un score aditivo que pasa el par por una tanh y un vector aprendido, y un score multiplicativo que toma un producto punto. La corrección de tres líneas rompió el cuello de botella de tamaño fijo del encoder-decoder.

### Qué cambió un transformer

La self-attention consulta una secuencia contra sí misma, y separa keys de values con proyecciones aprendidas distintas. La multi-head attention corre varias de estas en paralelo. La suma ponderada de values es la misma idea. La función de score cambia: el score aditivo con tanh y el producto punto simple ceden ante un producto punto dividido por la raíz cuadrada del ancho de la key.

## Seguimientos

- **Nivel 1:** ¿Qué forma tiene la salida para un token? Esperado: la dimensión de value, porque la salida es una suma ponderada de vectores de value.
- **Nivel 2:** ¿Por qué dar proyecciones separadas a keys y values? Esperado: un token puede ser matcheado por un tipo de información y devolver otro tipo.
- **Nivel 2:** ¿Por qué el score de producto punto simple necesita que la query y la key tengan la misma dimensión? Esperado: un producto punto solo está definido para vectores de igual longitud; la forma general inserta una matriz W para remover esa restricción.
- **Nivel 3:** Nombra la trampa de convención entre las dos funciones de score clásicas. Esperado: una usa el estado del decoder antes del paso corriente y la otra usa el estado después; mezclarlas produce gradientes sutilmente equivocados.

## Respuestas equivocadas

- "La key y el value deben ser el mismo vector." Lo eran en la versión clásica, pero un transformer aprende proyecciones separadas para ellos.
- "La atención escoge el único token mejor matcheado." El softmax da una weight a cada posición, y la salida mezcla todos los values.
- "La query viene del encoder." En la atención encoder-decoder la query viene del decoder y las keys y los values vienen del encoder.

## Enseñado en

La [lección del mecanismo de atención](../../../phases/05-nlp-foundations-to-advanced/10-attention-mechanism/) construye la versión clásica y la [lección de self-attention](../../../phases/07-transformers-deep-dive/02-self-attention-from-scratch/) construye las proyecciones.