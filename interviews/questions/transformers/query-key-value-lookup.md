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

Un compañero nuevo ha leído la palabra «atención» cien veces y aún no sabe distinguir entre consulta (query), clave (key) y valor (value). Explícale los tres conceptos en un minuto. ¿Qué cambió entre el modelo de codificador y decodificador de 2014 y la autoatención de un transformer?

## Respuesta corta

La consulta expresa qué información busca un token; la clave indica qué información ofrece cada token y el valor aporta el contenido. Al comparar la consulta con cada clave obtenemos puntuaciones que la función softmax convierte en pesos, y la salida es la suma ponderada de los valores. En 2014, el estado del decodificador servía de consulta y los estados del codificador servían tanto de claves como de valores. En la autoatención de un transformer, tres proyecciones aprendidas generan consultas, claves y valores a partir de la misma secuencia.

## Respuesta completa

### Las tres proyecciones

Para una secuencia X de n tokens con d dimensiones cada uno:

```text
Q = X @ Wq    (n, dk)   qué busca cada token
K = X @ Wk    (n, dk)   qué contiene cada token
V = X @ Wv    (n, dv)   qué aporta cada token a la salida
scores = Q @ K.T        (n, n)
```

La fila i de la matriz de puntuaciones indica en qué medida coincide la consulta del token i con cada clave de la secuencia. Tras aplicar el factor de escala, softmax convierte esa fila en pesos que suman uno. La salida del token i es la suma de los vectores de valor ponderados por esos pesos.

### Analogía con una base de datos

Una consulta por clave exacta devuelve el valor asociado a esa clave. La atención, en cambio, compara la consulta con todas las claves y combina los valores según sus puntuaciones de similitud. Así, el modelo puede integrar información de varias posiciones en un solo paso.

### Cómo funcionaba la atención en 2014

El estado anterior del decodificador servía de consulta y se comparaba con cada estado oculto del codificador. El vector de contexto era un promedio ponderado de esos mismos estados, que actuaban como claves y valores. La atención evitaba comprimir toda la entrada en un único vector de tamaño fijo. Entre las funciones de puntuación clásicas están la aditiva, que combina ambos estados mediante una transformación, una tangente hiperbólica y un vector aprendido, y la multiplicativa, que en su forma más sencilla usa el producto escalar.

### Qué cambia en un transformer

En la autoatención, las consultas, claves y valores proceden de una sola secuencia, pero cada grupo tiene su propia proyección aprendida. La atención multicabeza realiza varias operaciones de este tipo en paralelo. Se mantiene la suma ponderada de valores. Para calcular la puntuación se divide el producto escalar de la consulta y la clave entre la raíz cuadrada de la dimensión de la clave.

## Seguimientos

- **Nivel 1:** ¿Qué dimensión tiene la salida de una cabeza para un token? Esperado: la del vector de valor, porque la salida es una suma ponderada de esos vectores.
- **Nivel 2:** ¿Por qué se usan proyecciones distintas para las claves y los valores? Esperado: las características que permiten encontrar un token pueden ser distintas de la información que aporta.
- **Nivel 2:** ¿Por qué la consulta y la clave deben tener la misma dimensión para calcular su producto escalar? Esperado: el producto escalar exige vectores de igual longitud. La forma general introduce una matriz W entre ellos para eliminar esa restricción.
- **Nivel 3:** ¿En qué se diferencian las convenciones de las dos formulaciones clásicas? Esperado: una usa el estado del decodificador antes del paso actual y la otra, después. Confundirlas introduce errores difíciles de detectar en los gradientes.

## Respuestas equivocadas

- "La clave y el valor deben ser el mismo vector." Lo eran en la versión clásica, pero el transformer aprende proyecciones distintas.
- "La atención elige únicamente el token que mejor coincide." Softmax asigna un peso a cada posición y la salida combina los valores.
- "La consulta proviene del codificador." En la atención entre codificador y decodificador, el decodificador aporta la consulta y el codificador aporta las claves y los valores.

## Enseñado en

La [lección sobre el mecanismo de atención](../../../phases/05-nlp-foundations-to-advanced/10-attention-mechanism/) desarrolla la versión clásica y la [lección de autoatención](../../../phases/07-transformers-deep-dive/02-self-attention-from-scratch/) muestra cómo construir las proyecciones.