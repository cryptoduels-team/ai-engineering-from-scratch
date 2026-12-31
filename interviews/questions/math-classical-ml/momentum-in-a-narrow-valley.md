---
id: momentum-in-a-narrow-valley
title: Why plain gradient descent zigzags and momentum does not
card: math-classical-ml
kind: concept
level: 2
roles: [applied-ai-engineer, ai-data-engineer, inference-engineer]
rounds: [ml-depth, screen]
tags: [optimization, gradient-descent, momentum, learning-rate]
minutes: 8
lessons: [phases/01-math-foundations/08-optimization]
manuals: []
practice: [sgd-momentum]
cheatsheet: [calculus-optimization]
related: [math-classical-ml/reverse-mode-one-pass]
updated: 2026-11-03
---

Minimizas la función de Rosenbrock desde el punto (-1, 1). El gradient descent plano se arrastra por el valle curvo y necesita miles de pasos. La misma corrida con momentum llega mucho antes. Explica qué le hace el valle al descenso plano y qué cambia el momentum.

## Respuesta corta

En un valle estrecho el gradiente apunta a través del valle, no a lo largo de él, así que cada paso plano salta de una pared a la otra y hace poco progreso hacia el mínimo. El momentum mantiene una velocidad que suma gradientes pasados. Las componentes a través del valle cambian de signo y se cancelan, la componente a lo largo del valle mantiene su signo y se acumula, así que el camino es suave y rápido.

## Respuesta completa

### La función

La función es (1 - x)^2 + 100 (y - x^2)^2. Su mínimo está en (1, 1), al fondo de un valle curvo. El factor 100 hace que las paredes del valle sean empinadas y el piso casi plano, así que el gradiente es grande a través del valle y pequeño a lo largo de él.

### El descenso plano

El update es w = w - lr por gradiente. El tamaño del paso lo fija la tasa de aprendizaje sola. Una learning rate lo bastante grande para moverse a lo largo del piso sobrepasa las paredes, y una learning rate lo bastante pequeña para quedarse dentro de las paredes se arrastra por el piso. La lección corre esto con una tasa de aprendizaje de 0.0005 durante 5000 pasos y aun ve progreso lento.

### El momentum

```text
v = beta * v + gradient
w = w - lr * v
```

La velocidad es una suma exponencial de gradientes pasados. Las componentes que cambian de signo en cada paso se cancelan dentro de la suma. Las componentes con signo estable se suman y la bola rueda más rápido a lo largo del piso. La lección usa beta igual a 0.9, que mantiene en juego unos diez gradientes hacia atrás. Un beta más grande da más suavizado y una respuesta más lenta cuando el valle gira.

### A dónde lleva esto

Adam va un paso más allá y también divide el paso de cada peso entre el tamaño en corrida de sus gradientes, así que cada peso recibe su propio tamaño de paso. En la ejecución de Rosenbrock de la lección, Adam con una tasa de aprendizaje de 0.01 converge más rápido, momentum sigue un camino más suave, y el descenso plano va atrás.

## Seguimientos

- **Nivel 2:** ¿Qué controla beta? Esperado: cuánto de la velocidad pasada sobrevive cada paso; 0.9 conserva aproximadamente los últimos diez gradientes.
- **Nivel 3:** El momentum sobrepasa el mínimo y regresa. ¿Por qué? Esperado: la velocidad lleva el punto pasado el fondo cuando el gradiente ya cambió de signo; un beta más pequeño o una learning rate decaiciente lo amortigua.
- **Nivel 3:** ¿Cómo se ve este zigzag en una ejecución de entrenamiento real? Esperado: la pérdida cae rápido y luego se aplana mientras los pesos oscilan; una tasa de aprendizaje más pequeña o el momentum lo suaviza.
- **Nivel 4:** ¿Por qué Adam ayuda en el mismo valle más allá de lo que hace el momentum? Esperado: escala el paso de cada peso por el inverso del tamaño en corrida de su gradiente, así que la dirección empinada toma pasos pequeños y la dirección plana toma pasos grandes.

## Respuestas incorrectas

- "Sube la learning rate hasta que el descenso plano se mueva más rápido." Un paso más grande salta más lejos a través del valle y diverge antes de acelerar la dirección a lo largo.
- "El momentum es una learning rate más grande." La velocidad solo crece donde los gradientes mantienen su signo y se cancela donde cambian, lo cual una learning rate escalar no puede hacer.
- "El valle es un mínimo local, así que el optimizador está atascado." El gradiente no es cero en el piso del valle. El punto se mueve en cada paso, lentamente.

## Enseñado en

La [lección de optimización](../../../phases/01-math-foundations/08-optimization/) construye el descenso plano, el momentum y Adam, y los corre sobre la función de Rosenbrock.