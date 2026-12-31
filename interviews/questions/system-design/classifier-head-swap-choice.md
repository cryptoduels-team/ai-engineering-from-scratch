---
id: classifier-head-swap-choice
title: A spam classifier from 800 messages and a pretrained body
card: system-design
kind: tradeoff
level: 2
roles: [applied-ai-engineer, ai-data-engineer, ai-evaluation-reliability-engineer]
rounds: [system-design, ml-breadth]
tags: [fine-tuning, head-swap, frozen-body, precision-recall]
minutes: 12
lessons: [phases/19-capstone-projects/38-classifier-finetuning]
manuals: []
practice: []
cheatsheet: [lora-fine-tuning, ml-evaluation-metrics]
related: [system-design/finetune-pipeline-design, system-design/when-not-ml]
updated: 2026-11-03
---

Tienes un pequeño modelo de lenguaje pretrained y 800 mensajes de texto etiquetados, mitad spam y mitad no. Diseña el clasificador: qué conservas, qué reemplazas, cuál de dos regímenes de entrenamiento escoges, cómo particionas y evalúas, y cuándo ganaría el otro régimen.

## Respuesta corta

Conserva el cuerpo pretrained y reemplaza la head de vocabulario con una capa lineal a dos clases sobre un vector de secuencia con mean pooling ponderado por máscara. Con 800 ejemplos, entrena solo la head con el cuerpo congelado: es rápido, ligero en memoria y rara vez sobreajusta, y en este fixture alcanza cerca de 0.9 de precisión y 0.85 de recall después de veinte épocas. El fine-tuning completo toma unas tres veces más y aterriza dentro de un par de puntos en cualquier dirección; empieza a rendir a la escala de 80,000 ejemplos o cuando el dominio se aleja mucho del texto de preentrenamiento.

## Respuesta completa

### Qué conservar y qué reemplazar

El cuerpo ya codifica identidad de palabra, posición y co-ocurrencia. Entrenar un clasificador fresco desde cero con 800 ejemplos tira eso a la basura. La head es la parte equivocada: proyecta al vocabulario. Reemplázala con una capa lineal del ancho hidden a dos logits sobre un vector poolado, y entrena con cross-entropy contra la etiqueta.

### Pooling

Un clasificador necesita un vector por mensaje. El mean pooling ponderado por la máscara de atención es la elección más simple y estable a través de longitudes y no necesita un token especial. Las alternativas son un token de clase inicial, con el que el cuerpo tendría que estar pretrained, y el último token no-padding, que usan los clasificadores estilo decoder.

### Dos regímenes, un bucle

| Régimen | Conjunto entrenable | Costo | Riesgo |
|---|---|---|---|
| Solo head | La head lineal | Rápido, casi gratis en memoria | Subajusta cuando el dominio está lejos del preentrenamiento |
| Fine-tuning completo | Head y body | Unas tres veces más largo | Sobreajusta y olvida con datos pequeños |

Ambos corren por la misma función de entrenamiento; el toggle voltea `requires_grad` en los parámetros del cuerpo, así que el optimizador solo ve la head en el primer régimen.

### Datos y evaluación

Split 80/20, estratificado para que el conjunto de prueba mantenga el balance 50/50: 640 train, 160 test. Reporta precisión, recall y F1 para la clase spam con la matriz de confusión, para que los números se puedan leer como estimaciones honestas. El fixture está balanceado y es generado, así que los datos reales serán más ruidosos.

### La decisión

Con 800 ejemplos y un cuerpo diminuto, solo head es la llamada correcta. Con 80,000 ejemplos y un cuerpo más grande, el fine-tuning completo empieza a ganar. Un camino intermedio descongela solo el último bloque, lo cual cuesta menos que el tuning completo y aprende más que la head sola. El contrato es la API, no el ganador: una función de entrenamiento, un toggle.

## Seguimientos

- **Nivel 2:** ¿Por qué el cuerpo congelado rara vez sobreajusta aquí? Esperado: solo se mueven los pocos parámetros de la head, así que el modelo no puede memorizar 640 ejemplos a través del cuerpo.
- **Nivel 2:** ¿Por qué estratificar el split? Esperado: para que el conjunto de prueba mantenga el balance de clases y precisión y recall signifiquen lo que dicen.
- **Nivel 3:** La precisión importa más que el recall para este producto. ¿Qué cambia en el diseño? Esperado: el umbral de decisión sobre el logit de spam, elegido en un split de validación sellado aparte de los 640 mensajes de entrenamiento para intercambiar recall por precisión, de modo que los 160 mensajes de prueba queden intactos para los números finales; el régimen de entrenamiento queda igual.
- **Nivel 3:** Los mensajes están en un dominio que el cuerpo nunca vio. ¿Qué régimen y por qué? Esperado: fine-tuning completo o parcial, porque las características congeladas no portan el dominio y la head sola subajusta.

## Respuestas equivocadas

- "Entrena un clasificador pequeño desde cero; el modelo es diminuto de todos modos." Eso desperdicia el preentrenamiento y 800 ejemplos son muy pocos para aprender el lenguaje desde cero.
- "Fine-tunea siempre todo por la mejor precisión." Con datos pequeños el tuning completo sobreajusta y olvida, por un resultado dentro de un par de puntos del solo head al triple del costo.
- "Usa el estado hidden del último token sin máscara." Las secuencias con padding poolearían entonces una posición de padding; la máscara debe seleccionar el último token real o ponderar la media.

## Enseñado en

La [lección de fine-tuning de clasificadores](../../../phases/19-capstone-projects/38-classifier-finetuning/) construye ambos regímenes sobre el fixture de 800 mensajes y compara su precisión, recall y costo.