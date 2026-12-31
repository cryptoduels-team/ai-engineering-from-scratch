---
id: dropout-off-at-eval
title: Dropout that still acts during evaluation
card: coding
kind: code-reading
level: 2
roles: [applied-ai-engineer, ai-evaluation-reliability-engineer, ai-data-engineer]
rounds: [coding, debugging]
tags: [dropout, evaluation, training-loop]
minutes: 8
lessons: [phases/19-capstone-projects/36-training-loop-eval, phases/19-capstone-projects/35-gpt-model-assembly]
manuals: []
practice: [inverted-dropout]
cheatsheet: [deep-learning-training]
related: [coding/loss-shift-flatten]
updated: 2026-11-03
---

Dos ejecuciones de evaluación sobre el mismo checkpoint y los mismos lotes de validación fijos reportan pérdidas distintas. La capa de dropout es:

```python
def dropout_forward(x, p, rng, training):
    mask = rng.random(x.shape) >= p
    if training:
        return x * mask / (1 - p), mask
    return x * (1 - p), mask
```

Encuentra todos los problemas de la ruta de inferencia y explica qué espera la función de evaluación.

## Respuesta corta

El inverted dropout escala las unidades conservadas durante el entrenamiento para que la inferencia sea la identidad, pero esta ruta de inferencia multiplica la entrada por uno menos p, lo que pertenece a la forma no invertida y encoge cada activación. También dibuja del generador en modo inferencia, lo que cambia cada número aleatorio posterior de la ejecución, como el siguiente mask de entrenamiento y la siguiente muestra del probe. La inferencia debe devolver la entrada sin cambios y no debe tocar el generador.

## Respuesta completa

### Los dos bugs

1. Escalar en inferencia. Con inverted dropout la división por uno menos p ocurre en entrenamiento, así que la activación esperada ya coincide con el valor sin dropout. Escalar de nuevo en inferencia reduce la señal a la mitad y daña cada capa que sigue.
2. Dibujar en inferencia. El mask se muestrea antes de la rama. La evaluación consume números aleatorios, así que la muestra de generación después del probe, y cualquier paso de entrenamiento posterior, ve un flujo distinto al de una ejecución sin el probe.

### La corrección

```python
def dropout_forward(x, p, rng, training):
    if not training:
        return x.copy(), np.ones(x.shape, dtype=bool)
    mask = rng.random(x.shape) >= p
    return x * mask / (1 - p), mask
```

En inferencia la capa devuelve una copia de la entrada y un mask que es verdadero en todas partes, y no dibuja. Conserva una entrada cuando el número aleatorio está en p o por encima, para que la regla del complemento sea correcta, y divide las entradas conservadas por uno menos p. El backward multiplica el gradiente entrante por el mismo mask y divide por el mismo factor.

### Qué espera la evaluación

La función de evaluación del training loop corre un número fijo de lotes de validación sin gradiente y sin dropout, y el número debe ser reproducible entre corridas dado la misma semilla y el mismo split. Cualquier aleatoriedad dentro del modelo durante ese pase rompe la comparación entre dos ejecuciones, porque la diferencia mide el flujo aleatorio en vez del modelo. El modelo de la lección de ensamblaje tiene un embedding dropout de 0.1, así que esta capa está en la ruta de toda evaluación.

## Preguntas de seguimiento

- **Nivel 2:** ¿Por qué dividir por uno menos p durante el entrenamiento en absoluto? Esperado: para que el valor esperado de cada activación sea el mismo con y sin el mask, lo que hace que la inferencia sea la identidad.
- **Nivel 2:** ¿Por qué el backward debe usar el mismo mask? Esperado: el gradiente debe fluir solo por las unidades que se conservaron, con la misma escala, de lo contrario el gradiente no coincide con el cálculo forward.
- **Nivel 3:** La evaluación es reproducible pero aún difiere de una ejecución que saltó el probe. ¿Qué más dibuja? Esperado: la generación muestreada en el paso del probe consume draws del generador compartido; dale al probe su propio generador.

## Respuestas equivocadas

- "Escala hacia abajo en inferencia como hizo el paper original de dropout." Esa forma omite el escalado en entrenamiento; mezclar las dos formas encoge las activaciones.
- "Re-siembra el generador antes de cada evaluación." Esconde los draws extra pero aún cambia el flujo de entrenamiento después; la ruta de inferencia no debería dibujar en absoluto.
- "Conserva una entrada cuando el número aleatorio está por debajo de p." Eso conserva la fracción p y descarta el resto, el complemento del mask previsto.

## Enseñado en

La [lección del training loop](../../../phases/19-capstone-projects/36-training-loop-eval/) requiere que la evaluación omita gradientes y dropout, la [lección de ensamblaje del GPT](../../../phases/19-capstone-projects/35-gpt-model-assembly/) coloca el embedding dropout, y la [práctica de inverted dropout](../../../practice/inverted-dropout/) revisa la identidad en inferencia.