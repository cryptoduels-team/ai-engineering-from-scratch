---
id: reward-model-pairwise
title: Why reward models learn from pairs, not scores
card: post-training
kind: concept
level: 2
roles: [applied-ai-engineer, ai-evaluation-reliability-engineer, ai-data-engineer]
rounds: [ml-depth, screen]
tags: [reward-model, bradley-terry, preference-data, rlhf]
minutes: 10
lessons: [phases/10-llms-from-scratch/07-rlhf, phases/09-reinforcement-learning/09-reward-modeling-rlhf]
manuals: []
practice: []
cheatsheet: [rlhf-dpo]
related: [post-training/kl-penalty-purpose, post-training/reward-up-humans-flat]
updated: 2026-11-03
---

Necesitas un reward model para un objetivo de utilidad. Un product manager sugiere pedir a los evaluadores que puntúen cada respuesta de uno a diez y hacer regresión sobre las puntuaciones. ¿Por qué la mayoría de los pipelines recolectan comparaciones por pares en vez de eso, y con qué pérdida entrenas?

## Respuesta corta

Las personas son malas en scores absolutos y buenas en juicios relativos, así que los pipelines muestran dos respuestas a un prompt y preguntan cuál es mejor. El reward model es el modelo SFT con su cabeza de vocabulario reemplazada por una cabeza escalar. Entrena con la pérdida de Bradley-Terry, el log negativo de la sigmoid de la diferencia de reward entre la respuesta preferida y la rechazada. La diferencia de reward se convierte en un log-odds de preferencia, lo que transforma muchos juicios relativos en una escala consistente.

## Respuesta completa

### La pérdida

```text
loss = -log( sigmoid( r(x, y_preferred) - r(x, y_rejected) ) )
```

La sigmoid de la diferencia es la probabilidad de que gane la respuesta preferida. El entrenamiento empuja la reward preferida hacia arriba y la rechazada hacia abajo. El modelo lee el estado oculto en la última posición, porque la atención causal allí ha visto todo el prompt y la respuesta, y lo proyecta a un número.

### Qué precisión esperar

Un reward model aleatorio ordena la mitad de los pares bien. El pipeline de referencia en la lección de RLHF entrenó su reward model con 33,000 comparaciones de 40 evaluadores, unos 5 minutos cada uno, y alcanzó cerca de 72 por ciento de precisión en pares reservados. Eso suena bajo, pero los evaluadores coincidieron entre sí cerca del 73 por ciento del tiempo. Esa concordancia estima el ruido en las etiquetas. No es una cota dura, pero un score muy por encima de ella es una razón para buscar una fuga.

### Ruido en las etiquetas

Aproximadamente 30 por ciento de las etiquetas humanas son ruidosas o ambiguas. Filtra pares por concordancia de evaluadores, o añade una temperatura a la sigmoid. Los pares donde ambas respuestas son malas aún enseñan al modelo cuál es menos mala.

### Tamaño

Un reward model demasiado pequeño no puede puntuar fielmente las salidas de la política. La tabla de la lección lista un reward model de 6B para una política de 175B en un pipeline, y un reward model de 52B entrenado con 22,000 comparaciones en otro. Los reward models más grandes dieron señales más estables a la etapa de RL.

### Dónde se utiliza después el modelo de recompensa

La misma cabeza escalar impulsa el muestreo best-of-N en tiempo de decode y el lado de reward de los pipelines de razonamiento. Es la entrada a todo el stack de alignment.

## Preguntas de seguimiento

- **Nivel 2:** ¿Por qué leer el estado oculto del último token y no una media sobre posiciones? Esperado: con una máscara causal la última posición ha atendido a toda la secuencia, así que sostiene el resumen más completo; el mean pooling es una alternativa que vale un test.
- **Nivel 2:** Tu reward model ordena el 90 por ciento de los pares de test bien. ¿Buena noticia? Esperado: sospechosa; con concordancia de evaluadores cerca de 73 por ciento, ese score sugiere una fuga o un atajo como la longitud, así que revisa en qué se fija el modelo.
- **Nivel 3:** ¿Cómo conviertes comparaciones en una reward para varios criterios a la vez? Esperado: un reward model por criterio, como utilidad y seguridad, combinado con pesos; un modelo único aprende una mezcla borrosa de los criterios.
- **Nivel 4:** ¿Por qué el reward model necesita protección contra la política después? Esperado: solo vio respuestas in-distribution; una política bajo optimización se sale de esa distribución y encuentra respuestas que puntúan alto por las razones equivocadas, y por eso la etapa de RL lleva una penalización KL.

## Respuestas incorrectas

- "Haz regresión sobre un score de uno a diez; es más información por etiqueta." Los scores absolutos derivan entre evaluadores y sesiones; un juicio por pares es barato y consistente, y el ajuste Bradley-Terry recupera una escala de él.
- "Una precisión de 72 por ciento significa que el reward model está roto." Los evaluadores coincidieron solo cerca del 73 por ciento del tiempo; el modelo está cerca de la concordancia de sus etiquetas.
- "Usa un reward model pequeño para ahorrar compute." Un reward model que no puede representar las salidas de la política da una señal ruidosa, y la política explota sus puntos ciegos.

## Enseñado en

La [lección de RLHF](../../../phases/10-llms-from-scratch/07-rlhf/) construye el reward model y su pérdida por pares, y la [lección de reward modeling](../../../phases/09-reinforcement-learning/09-reward-modeling-rlhf/) lo sitúa en el pipeline completo.