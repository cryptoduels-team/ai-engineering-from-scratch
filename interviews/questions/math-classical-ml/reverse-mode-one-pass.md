---
id: reverse-mode-one-pass
title: Why backpropagation runs the chain rule in reverse
card: math-classical-ml
kind: concept
level: 2
roles: [applied-ai-engineer, ai-data-engineer, inference-engineer]
rounds: [ml-depth, screen]
tags: [autodiff, chain-rule, reverse-mode, backpropagation]
minutes: 8
lessons: [phases/01-math-foundations/05-chain-rule-and-autodiff]
manuals: []
practice: []
cheatsheet: [calculus-optimization]
related: [math-classical-ml/grad-accumulate-plus-equals]
updated: 2026-11-03
---

La diferenciación automática puede empujar derivadas hacia adelante desde las entradas o jalarlas hacia atrás desde la salida. Los frameworks de entrenamiento eligen la dirección hacia atrás. ¿Por qué, y en qué situación sería la dirección hacia adelante la mejor elección?

## Respuesta corta

Una red tiene millones de parámetros y una pérdida escalar. El modo reverse siembra la salida con un gradiente de 1 y obtiene el gradiente de cada parámetro en una sola pasada hacia atrás. El modo forward necesita una pasada por cada variable de entrada, así que gana solo cuando las entradas son pocos y las salidas son muchos.

## Respuesta completa

### Los dos modos

Ambos modos aplican la regla de la cadena en cada nodo del grafo de cómputo. Difieren en dónde va la siembra.

| Modo | Siembra | Dirección | Mejor cuando |
|---|---|---|---|
| Forward | la derivada de una entrada con respecto a sí mismo, fijada en 1 | de entrada a output | pocos inputs, muchos outputs |
| Reverse | la derivada de la salida con respecto a sí misma, fijada en 1 | de salida a input | muchos inputs, pocos outputs |

El modo forward lleva una derivada a través del grafo. Para obtener el gradiente de una pérdida con respecto a un millón de pesos, lo correrías un millón de veces. El modo reverse lleva el gradiente de la pérdida única de vuelta a cada nodo, y cada nodo multiplica por su derivada local y pasa el resultado a sus hijos.

### Lo que cuesta el modo reverse

La pasada hacia atrás visita cada nodo una sola vez, así que el tiempo es proporcional a un forward pass. El motor debe ordenar los nodos primero. Una ordenación topológica garantiza que un nodo haya recibido el gradiente de cada consumidor antes de pasar gradiente adelante. Cuando un valor alimenta varias operaciones, las contribuciones se suman.

### Cuándo el modo forward es la elección correcta

El modo forward le calza a una función con uno o dos entradas y una salida grande, porque una sola pasada da la derivada de toda la salida a lo largo de una dirección de entrada. Los números duales lo implementan con casi ningún código: un par de valor y derivada, con la regla de que el cuadrado de la parte de derivada es cero, así que la regla del producto sale de la aritmética.

## Seguimientos

- **Nivel 2:** ¿Por qué la pasada hacia atrás necesita un orden topológico? Esperado: un nodo debe recibir el gradiente completo de cada consumidor antes de pasar gradiente a sus hijos.
- **Nivel 3:** ¿Cuántas pasadas de modo forward necesita un modelo con un millón de pesos para un gradiente? Esperado: un millón, una por variable de entrada, y por eso nadie entrena así.
- **Nivel 3:** ¿Qué es un número dual y cómo lleva una derivada? Esperado: un par de un valor y una derivada, donde la parte de derivada se eleva al cuadrado a cero, así que cada regla aritmética lleva la derivada consigo.
- **Nivel 4:** Nombra un caso en un sistema ML donde elegirías el modo forward. Esperado: una función con uno o dos entradas y una salida vectorial grande, donde una sola pasada da la derivada de toda la salida a lo largo de una dirección de entrada.

## Respuestas incorrectas

- "El modo reverse es más exacto que el modo forward." Ambos son exactos salvo el redondeo de punto flotante. La diferencia es el costo, no el resultado.
- "El modo forward no puede manejar una composición de funciones." Ambos modos aplican la regla de la cadena a través de cada enlace. El modo forward empuja la derivada desde el lado de la entrada.
- "Backpropagation es un algoritmo distinto del autodiff modo reverse." Backpropagation es autodiff modo reverse aplicado al grafo de la red, con la pérdida como la salida única.

## Enseñado en

La [lección de regla de la cadena y autodiff](../../../phases/01-math-foundations/05-chain-rule-and-autodiff/) compara los dos modos y construye un motor modo reverse.