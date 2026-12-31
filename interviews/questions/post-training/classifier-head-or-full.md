---
id: classifier-head-or-full
title: Train the head only, or fine-tune the whole model
card: post-training
kind: tradeoff
level: 1
roles: [applied-ai-engineer, ai-data-engineer, ai-evaluation-reliability-engineer]
rounds: [screen, ml-breadth]
tags: [fine-tuning, classifier, frozen-body, precision-recall]
minutes: 8
lessons: [phases/19-capstone-projects/38-classifier-finetuning]
manuals: []
practice: []
cheatsheet: [llm-pipeline-capstone]
related: [post-training/lora-parameter-count]
updated: 2026-11-03
---

Tienes un transformer preentrenado pequeño y 800 mensajes de texto etiquetados, la mitad spam. Necesitas un clasificador binario para mañana. ¿Entrenas solo una nueva cabeza de clasificación, o actualizas cada peso? Defiende la elección.

## Respuesta corta

Cambia la cabeza de language-model por una capa lineal de dos clases y empieza con el cuerpo congelado. Entrenar solo la cabeza es rápido, no cuesta casi memoria, y rara vez sobreajusta con tan pocos datos. Descongela el cuerpo solo cuando la ejecución congelada deja precisión sobre la mesa y el dominio está lejos del texto de preentrenamiento.

## Respuesta completa

### Dos regímenes, un bucle

El cuerpo mapea tokens a estados ocultos y se queda como está. La cabeza mapea un estado oculto agrupado a dos logits y es nueva. Entrenar solo la cabeza pone `requires_grad=False` en el cuerpo, así que el optimizer solo ve la cabeza. El fine-tuning completo deja que el gradiente fluya por todo el stack, y el cuerpo deriva hacia el objetivo de clasificación.

### Qué compra cada uno

En el fixture de la lección del capstone, entrenar solo la cabeza alcanzó una precisión cerca de 0.9 y un recall cerca de 0.85 tras veinte épocas. El fine-tuning completo tomó unas tres veces más tiempo y cayó dentro de un par de puntos en cualquier dirección, dependiendo de la semilla. Con 800 ejemplos el cuerpo tiene poco que aprender de las etiquetas, y mucho que olvidar.

### Pooling

Un clasificador necesita un vector por secuencia. El mean pooling ponderado por la máscara de atención es la elección más simple y da una señal estable entre longitudes. Un token CLS necesita preentrenamiento de ese token. El last-token pooling es el que usan los clasificadores estilo decoder.

### Lee los números, no una precisión

Reporta precisión, recall, F1 y la matriz de confusión en un split reservado con un balance conocido. La lección divide 80/20 en 640 mensajes de entrenamiento y 160 de test, estratificado para que el set de test conserve su balance.

### Cuándo empieza a rendir el update completo

Con 80,000 ejemplos y un cuerpo más grande, el cuerpo tiene señal suficiente para moverse sin sobreajustar, y un cambio de dominio puede justificar el costo. Un camino intermedio descongela solo el último bloque.

## Preguntas de seguimiento

- **Nivel 1:** ¿Qué le hace `requires_grad=False` en el cuerpo al optimizer? Esperado: el optimizer recibe solo los parámetros de la cabeza, así que los pesos del cuerpo nunca cambian.
- **Nivel 2:** ¿Por qué mean pooling y no el último estado oculto? Esperado: el mean pooling con la máscara es estable entre longitudes y no necesita token especial; el last-token pooling conviene a los modelos decoder que vieron ese patrón.
- **Nivel 2:** ¿Por qué mantener el split de test estratificado? Esperado: un balance de clases conocido te deja leer precisión y recall como números honestos.
- **Nivel 3:** El update completo puntúa más bajo que la ejecución congelada en estos datos. ¿Qué pasó? Esperado: el cuerpo sobreajustó el set pequeño y perdió la estructura preentrenada; baja la tasa de aprendizaje del cuerpo, descongela menos bloques, o quédate con la cabeza.

## Respuestas incorrectas

- "Entrena un clasificador nuevo desde cero, el modelo es pequeño de todos modos." El cuerpo preentrenado ya codifica identidad de palabras, posición y co-ocurrencia; un modelo nuevo con 800 ejemplos tira eso a la basura.
- "Actualizar cada peso siempre es más preciso, así que hazlo." Con 800 ejemplos cae dentro de un par de puntos de la ejecución congelada y cuesta unas tres veces el tiempo de entrenamiento, con un riesgo real de sobreajuste.
- "Reporta precisión, las clases están balanceadas." La precisión y el recall te dicen qué error cometes, y la matriz de confusión muestra los conteos detrás de la puntuación.

## Enseñado en

El [capstone de fine-tuning de clasificador](../../../phases/19-capstone-projects/38-classifier-finetuning/) construye ambos regímenes sobre un loop de entrenamiento y lee precisión, recall y F1 para cada uno.