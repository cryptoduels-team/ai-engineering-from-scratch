---
id: attention-weights-as-proof
title: A heatmap is not an explanation
card: transformers
kind: concept
level: 3
roles: [ai-evaluation-reliability-engineer, applied-ai-engineer, inference-engineer]
rounds: [ml-depth, design-review]
tags: [interpretability, attention-weights, ablation, induction-heads, probing]
minutes: 10
lessons: [phases/05-nlp-foundations-to-advanced/10-attention-mechanism, phases/07-transformers-deep-dive/03-multi-head-attention, phases/19-capstone-projects/33-multihead-self-attention]
manuals: []
practice: []
cheatsheet: [transformers-attention]
related: [transformers/heads-are-nearly-free]
updated: 2026-11-03
---

Un borrador de paper muestra mapas de calor de atención como prueba de que el modelo "razona sobre los tokens correctos". Tú eres el revisor. ¿Qué dices sobre los mapas de calor, y qué te convencería de que una cabeza dada hace algo específico?

## Respuesta corta

Los pesos de atención son una distribución sobre posiciones, y por sí solos no son una explicación: para algunas tareas pueden permutarse o reemplazarse por alternativas arbitrarias sin cambiar la predicción, así que un mapa de calor muestra a dónde fue la masa, no que importara. Pide una ablación o un contrafactual: pon a cero o baraja la cabeza y muestra que la predicción se mueve. Los roles de cabeza que han sobrevivido al probing son específicos y comprobables: cabezas que atienden al token anterior, cabezas de copia, e induction heads, las cabezas que encuentran una ocurrencia anterior del token corriente y copian lo que lo siguió.

## Respuesta completa

### La advertencia de la literatura

Un estudio de 2019 mostró que en algunas tareas la distribución de atención puede permutarse, o intercambiarse por una alternativa adversarial, mientras la salida se queda igual. La regla de la lección sigue: nunca reportes los pesos de atención como evidencia de razonamiento sin una ablación o una comprobación contrafactual. Los revisores gustan de los mapas de calor porque son fáciles de leer; esa es una razón para tener cuidado, no para aceptarlos.

### Lo que una cabeza puede mostrarte

El hook de inspección en el bloque de la lección devuelve los pesos por cabeza de forma `(B, H, T, T)`. En un modelo entrenado los patrones difieren por cabeza: algunas atienden al token justo antes, algunas al inicio de la secuencia, algunas se dispersan casi uniformemente. Esas son descripciones. Convertir una descripción en una afirmación necesita una intervención.

### La evidencia que convence

1. **Ablación.** Pon a cero la salida de la cabeza o reemplaza sus pesos por una fila uniforme y mide el cambio en la pérdida o en la predicción específica. Una cabeza que importa mueve el número.
2. **Entrada contrafactual.** Cambia el token al que apunta el mapa de calor y muestra que la salida cambia en la dirección que predice la historia.
3. **Una prueba de comportamiento del rol reclamado.** Para una induction head, alimenta una secuencia de tokens aleatoria repetida dos veces y muestra que la cabeza atiende desde cada token al token que siguió a su primera ocurrencia, y que ablacionar la cabeza elimina la copia.
4. **Replicación a través de seeds y prompts.** Un mapa de calor en un ejemplo es una anécdota.

### Qué escribir en la revisión

Pide a los autores que mantengan los mapas de calor como ilustración y agreguen los resultados de la intervención como la evidencia. Si la ablación no mueve la predicción, el mapa de calor era decoración.

## Seguimientos

- **Nivel 3:** Una cabeza atiende casi uniformemente a través de las posiciones. ¿Qué te dice eso? Esperado: poco por sí solo; puede portar un promedio o nada, y solo una ablación dice cuál.
- **Nivel 3:** Describe una prueba para una induction head en una oración. Esperado: repite una secuencia de tokens aleatoria y comprueba que la cabeza atiende desde cada token al token después de su ocurrencia anterior, y que la ablación elimina la conducta de copia.
- **Nivel 4:** ¿Por qué los pesos pueden permutarse sin cambiar la salida? Esperado: los valores en las posiciones atendidas pueden portar información casi idéntica, otras cabezas pueden ser redundantes, y las capas posteriores pueden compensar.
- **Nivel 4:** ¿Qué reemplaza al mapa de calor como la figura de titular? Esperado: el cambio en la pérdida o en la probabilidad objetivo bajo ablación y ediciones contrafactuales, con una banda a través de seeds.

## Respuestas equivocadas

- "Un peso alto significa que el token causó la salida." El peso muestra a dónde fue la búsqueda; la causalidad necesita una intervención.
- "Promedia las cabezas para obtener la atención del modelo." Las cabezas hacen cosas distintas; el promedio esconde los roles y sigue sin ser evidencia.
- "Si el mapa de calor coincide con la intuición humana, el modelo razona como un humano." El acuerdo con la intuición no es una prueba; el resultado de la permutación muestra que los mapas intuitivos pueden ser irrelevantes para la salida.

## Enseñado en

La [lección del mecanismo de atención](../../../phases/05-nlp-foundations-to-advanced/10-attention-mechanism/) enuncia la trampa de la explicación, la [lección de multi-cabeza](../../../phases/07-transformers-deep-dive/03-multi-head-attention/) lista los roles de cabeza sondeados, y el [capstone de atención](../../../phases/19-capstone-projects/33-multihead-self-attention/) expone los pesos para inspección.