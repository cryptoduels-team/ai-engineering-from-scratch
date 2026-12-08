---
id: missing-zero-grad
title: A training loop whose loss swings after a few steps
card: deep-learning
kind: code-reading
level: 3
roles: [applied-ai-engineer, inference-engineer, ai-data-engineer]
rounds: [coding, debugging]
tags: [training-loop, zero-grad, gradient-accumulation, debugging]
minutes: 10
lessons: [phases/03-deep-learning-core/13-debugging-neural-networks, phases/03-deep-learning-core/10-mini-framework]
manuals: []
practice: []
cheatsheet: [nn-debugging]
related: [deep-learning/overfit-one-batch-first, deep-learning/weight-matrix-rows-and-columns]
updated: 2026-11-03
---

Este loop entrena una red pequeña con SGD simple a una learning rate pequeña sobre un batch fijo.

```python
for step in range(50):
    out = model(x)
    loss = criterion(out, y)
    loss.backward()
    optimizer.step()
```

La loss baja durante unos pasos y luego oscila hacia arriba y hacia abajo. Lee el loop, nombra el bug, explica el mecanismo, y di dónde va la corrección.

## Respuesta corta

El loop nunca pone los gradientes en cero, así que cada llamada de backward suma el gradiente nuevo encima de todos los anteriores. El paso aplica una suma creciente, que actúa como una learning rate que sube en cada paso, y la loss oscila. Agrega la llamada zero_grad del optimizador antes del backward, que es donde el loop correcto de la lección lo pone.

## Respuesta completa

### Por qué el gradiente crece

El almacenamiento de gradientes es un acumulador por diseño. Un parámetro usado en varios lugares suma sus contribuciones, y una llamada de backward agrega al gradiente almacenado en vez de reemplazarlo. En el mini framework el backward de la capa Linear hace exactamente eso, con un plus-equals en los gradientes de los pesos, y el zero_grad del optimizador pone cada contenedor de gradiente de vuelta a 0.0. Un framework hace lo mismo. Sin el reset, el paso uno aplica g1, el paso dos aplica g1 más g2, el paso tres aplica la suma de tres, y así. La dirección se mantiene más o menos correcta por un rato y la magnitud sube hasta que los updates se pasan.

### El orden de la lección

```text
zero_grad, forward, loss, backward, (clip), step, (schedule)
```

La lección de debugging lista un zero_grad olvidado primero entre los bugs que más horas desperdician, con este síntoma: los gradientes se acumulan a través de los batches y la loss oscila. Su demo reproduce el loop exacto de arriba y lo reporta. La lección de optimizers agrega la regla de orden para las dos llamadas finales: el scheduler hace step después del optimizador, y cambiarlos de lugar es un bug sutil.

### Cómo verlo en los logs

Sobre un batch fijo la norma del gradiente debería caer o mantenerse a medida que cae la loss. Con este bug crece paso tras paso mientras la loss primero mejora y luego oscila con amplitud creciente. El test de overfit a un batch, al que se parece este loop, fallaría en alcanzar una loss cercana a cero.

### Cuándo la acumulación es a propósito

La acumulación de gradientes a través de varios batches pequeños emula un batch grande: corre backward en cada micro batch sin poner en cero, luego da un paso y un zero_grad para el grupo, con la loss escalada por el tamaño del grupo. Eso es un ejercicio en la lección del framework. La diferencia con el bug es el paso único por grupo y la división.

## Preguntas de seguimiento

- **Nivel 3:** ¿Por qué los frameworks acumulan gradientes en vez de sobrescribirlos? Expected: un parámetro usado en varios lugares suma sus contribuciones, y la acumulación a través de micro batches emula un batch más grande; el reset queda a cargo del caller.
- **Nivel 3:** ¿Dónde van el clipping y el schedule en el orden? Expected: zero_grad, forward, loss, backward, clip, step, schedule; el scheduler hace step después del optimizador.
- **Nivel 4:** ¿Cómo detectarías este bug desde los logs sin leer el código? Expected: la norma del gradiente crece paso tras paso en un batch fijo donde debería encogerse o mantenerse, y la loss oscila con amplitud creciente.
- **Nivel 4:** ¿Cuándo es correcto omitir zero_grad en algunos pasos? Expected: acumulación deliberada sobre varios micro batches, con un paso y un zero_grad después del grupo y la loss escalada por el tamaño del grupo.

## Respuestas equivocadas

- "La learning rate es demasiado alta." La rate es pequeña; lo que crece es el gradiente acumulado.
- "Resetea los gradientes solo cada varios pasos para suavizarlos." Eso es acumulación sin la división; el tamaño de paso escala con el tamaño del grupo y la loss oscila.
- "Desconecta la loss cada paso para detener la acumulación." Desconectar detiene el grafo, no los gradientes almacenados; los buffers de gradiente aún sostienen la suma.

## Enseñado en

La [lección de debugging](../../../phases/03-deep-learning-core/13-debugging-neural-networks/) reproduce este bug y lo lista primero entre los errores comunes de loop de entrenamiento, y la [lección del mini framework](../../../phases/03-deep-learning-core/10-mini-framework/) muestra por qué los gradientes se acumulan y qué resetea zero_grad.