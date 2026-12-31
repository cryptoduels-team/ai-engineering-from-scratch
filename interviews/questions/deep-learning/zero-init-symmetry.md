---
id: zero-init-symmetry
title: A wide layer that behaves like one neuron
card: deep-learning
kind: concept
level: 2
roles: [applied-ai-engineer, ai-data-engineer, inference-engineer]
rounds: [screen, debugging]
tags: [weight-initialization, symmetry, zero-init, debugging]
minutes: 6
lessons: [phases/03-deep-learning-core/08-weight-initialization]
manuals: []
practice: []
cheatsheet: [deep-learning-training]
related: [deep-learning/kaiming-factor-of-two, deep-learning/half-the-relus-are-dead]
updated: 2026-11-03
---

Una red con una capa oculta de 512 unidades se inicializa con cada peso y cada sesgo en cero. El entrenamiento corre durante miles de epochs y la pérdida apenas se mueve. La tasa de aprendizaje y los datos están bien. ¿Qué está mal, y por qué una pequeña perturbación aleatoria de cada peso lo arregla?

## Respuesta corta

Cada neurona de la capa arranca idéntica, así que cada una computa la misma salida, recibe el mismo gradiente y toma el mismo update. Se quedan idénticas durante toda la ejecución: la capa sostiene los parámetros de 512 neuronas y la función de una. La inicialización aleatoria le da a cada neurona su propio punto de partida, así que los gradientes difieren y las neuronas aprenden features distintas. La escala de esa aleatoriedad decide entonces si la señal sobrevive la profundidad.

## Respuesta completa

### La simetría

Todas las neuronas de una capa tienen la misma estructura: una suma ponderada de los mismos inputs, un sesgo, una activación. Lo que las haga distintas debe venir de los pesos. Si los pesos son iguales, las salidas son iguales. Backpropagation luego entrega a cada neurona el mismo gradiente, porque cada una contribuyó la misma cantidad a la pérdida. El update es el mismo, y los pesos vuelven a ser iguales. Nada en el gradient descent puede separarlos. La demo de la lección construye cuatro neuronas inicializadas en cero, alimenta una entrada, imprime cuatro salidas idénticas, y cuenta un parámetro efectivo en vez de los ocho que se asignaron.

### Por qué cero es solo el caso extremo

Cualquier inicialización constante tiene la misma falla. Fijar cada peso en 0.5 produce 512 copias de una neurona igual que cero lo hace. Los valores aleatorios son la manera brusca de romper el empate, y son también por lo que dos ejecuciones con semillas distintas aprenden features distintas.

### Los sesgos pueden quedarse en cero

Las capas de la lección dibujan pesos aleatorios y fijan los sesgos en 0.0. Eso está bien: los pesos ya difieren entre neuronas, así que los sesgos no necesitan hacerlo.

### Después de que se va la simetría

Lo aleatorio no basta por sí solo. La varianza del draw debe coincidir con la activación: Xavier para sigmoid y tanh, Kaiming para ReLU y GELU. Una escala demasiado pequeña y la señal se desvanece a través de las capas; demasiado grande y explota. Una comprobación rápida es empujar inputs aleatorios por la red sin entrenar y registrar la magnitud de activación en cada capa.

## Preguntas de seguimiento

- **Nivel 2:** ¿Está bien fijar los sesgos en cero? Esperado: sí, cuando los pesos son aleatorios; las capas de la lección lo hacen.
- **Nivel 2:** ¿Arreglaría una constante no cero para cada peso? Esperado: no; las neuronas siguen idénticas y se mueven al mismo paso.
- **Nivel 3:** Después de la corrección, la pérdida se mueve pero una versión más profunda entrena mal. ¿Qué revisas ahora? Esperado: la escala del draw aleatorio contra la activación; Xavier para sigmoid y tanh, Kaiming para ReLU, verificada por magnitudes de activación por capa.
- **Nivel 3:** ¿Cómo muestra la lección la simetría en unas cuantas líneas? Esperado: cuatro neuronas inicializadas en cero con un input dan cuatro salidas idénticas, y cuenta un parámetro efectivo en vez de ocho.

## Respuestas equivocadas

- "La learning rate es demasiado baja." Cada neurona se mueve, pero todas se mueven juntas; ninguna learning rate separa gradientes idénticos.
- "Agrega más neuronas." Todas son la misma neurona; el ancho no agrega nada sin romper la simetría.
- "La inicialización en cero está bien para la primera capa porque los inputs difieren." Las neuronas de una capa comparten los mismos inputs; lo que difiere entre neuronas tienen que ser los pesos.

## Enseñado en

La [lección de inicialización de pesos](../../../phases/03-deep-learning-core/08-weight-initialization/) abre con el problema de la simetría y lo demuestra con una capa diminuta.