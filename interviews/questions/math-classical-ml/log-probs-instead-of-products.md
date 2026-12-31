---
id: log-probs-instead-of-products
title: A sentence score that comes out as exactly zero
card: math-classical-ml
kind: concept
level: 1
roles: [applied-ai-engineer, ai-data-engineer, ai-evaluation-reliability-engineer]
rounds: [screen, ml-breadth]
tags: [probability, log-probability, underflow, cross-entropy]
minutes: 5
lessons: [phases/01-math-foundations/06-probability-and-distributions]
manuals: []
practice: []
cheatsheet: [probability-statistics]
related: [math-classical-ml/softmax-inf-at-large-logits]
updated: 2026-11-03
---

Un modelo de lenguaje puntúa una oración como el producto de la probabilidad de cada palabra. Para oraciones largas el puntaje es exactamente cero, y ya no se pueden comparar dos oraciones largas. ¿Qué salió mal, y qué computas en su lugar?

## Respuesta corta

El producto de muchas probabilidades pequeñas hace underflow a cero en punto flotante. Suma las log-probabilidades en su lugar, y la suma se queda como un número negativo finito. Una suma más negativa significa una oración menos probable, y el orden de las oraciones no cambia.

## Respuesta completa

### Por qué muere el producto

Cada palabra tiene una probabilidad por debajo de 1, a menudo muy por debajo. La lección muestra el producto cayendo a 0.0 tras unos 30 términos. Una vez que el producto es cero, toda oración más larga recibe el mismo puntaje, y una comparación entre ellas es insensata.

### Qué hace el log

El log convierte un producto en una suma: log(a por b) es igual a log(a) más log(b). Cada término es a lo más 0, porque cada probabilidad es a lo más 1, así que la suma es un número negativo que crece en tamaño con la longitud de la oración pero nunca hace underflow. La lección da el caso extremo: 50 palabras con probabilidad 0.01 cada una tienen una probabilidad cruda de 10 a la menos 100, y una log-probabilidad de menos 230.26 aproximadamente.

### Dónde ya lo usas

La pérdida de cross-entropy es la log-probabilidad negativa de la clase correcta. Entrenar un clasificador o un modelo de lenguaje ya trabaja en espacio de registros. Log-softmax computa las log-probabilidades directamente desde los logits, así que las probabilidades diminutas nunca se forman.

### Comparar oraciones

Una oración más larga tiene una suma más negativa aun cuando cada palabra sea probable. Para comparar una oración corta con una larga, divide entre el conteo de tokens, o reporta la perplejidad, que es el exponente de la log-probabilidad negativa media.

## Seguimientos

- **Nivel 1:** ¿Por qué toda log-probabilidad es cero o negativa? Esperado: una probabilidad está entre 0 y 1, y el log de un número así es a lo más 0.
- **Nivel 2:** ¿Cómo comparas dos oraciones de longitud diferente? Esperado: compara la log-probabilidad media por token, o la perplejidad, no la suma cruda.
- **Nivel 2:** ¿Dónde aparece esto en una función de loss? Esperado: cross-entropy es la log-probabilidad negativa de la clase correcta, así que el entrenamiento ya corre en espacio de registros.
- **Nivel 3:** ¿Cómo obtienes log-probabilidades desde los logits sin formar primero las probabilidades? Esperado: log-softmax, que resta el log-sum-exp de los logits a cada logit.

## Respuestas incorrectas

- "Usa un tipo float más ancho y el producto estará bien." Un formato más ancho solo mueve el punto de underflow. Cincuenta palabras con probabilidad 0.01 dan 10 a la menos 100, y una oración más larga lo empuja más abajo.
- "Multiplica las probabilidades y toma el log al final." El producto ya es cero antes del log, y el log de cero es menos infinito.
- "Recorta cada probabilidad a un valor mínimo." Eso cambia el puntaje de cada palabra rara y aun hace underflow para una oración lo bastante larga.

## Enseñado en

La [lección de probabilidad](../../../phases/01-math-foundations/06-probability-and-distributions/) muestra el underflow, las reglas del log, y la función log-softmax.