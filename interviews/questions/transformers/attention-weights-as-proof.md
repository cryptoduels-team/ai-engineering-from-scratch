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

Un borrador de paper muestra heatmaps de atención como prueba de que el modelo "razona sobre los tokens correctos". Tú eres el revisor. ¿Qué dices sobre los heatmaps, y qué te convencería de que un head dado hace algo específico?

## Respuesta corta

Las attention weights son una distribución sobre posiciones, y por sí solas no son una explicación: para algunas tareas pueden permutarse o reemplazarse por alternativas arbitrarias sin cambiar la predicción, así que un heatmap muestra a dónde fue la masa, no que importó. Pide una ablación o un contrafactual, pon a cero o baraja el head y muestra que la predicción se mueve. Los roles de head que han sobrevivido al probing son específicos y testeables: heads que atienden al token anterior, copy heads, e induction heads que encuentran una ocurrencia anterior del token corriente y copian lo que lo siguió.

## Respuesta completa

### La advertencia de la literatura

Un estudio de 2019 mostró que en algunas tareas la distribución de atención puede permutarse, o intercambiarse por una alternativa adversarial, mientras la salida se queda igual. La regla de la lección sigue: nunca reportes attention weights como evidencia de razonamiento sin una ablación o un chequeo contrafactual. Los revisores gustan de los heatmaps porque son fáciles de leer; esa es una razón para tener cuidado, no para aceptarlos.

### Lo que un head puede mostrarte

El hook de inspección en el bloque de la lección devuelve las weights por head de forma `(B, H, T, T)`. En un modelo entrenado los patrones difieren por head: algunos atienden al token justo antes, algunos al inicio de la secuencia, algunos se dispersan casi uniformemente. Esas son descripciones. Convertir una descripción en un claim necesita una intervención.

### La evidencia que convence

1. **Ablación.** Pon a cero la salida del head o reemplaza sus weights por una fila uniforme y mide el cambio en la pérdida o en la predicción específica. Un head que importa mueve el número.
2. **Input contrafactual.** Cambia el token al que apunta el heatmap y muestra que la salida cambia en la dirección que predice la historia.
3. **Un test de comportamiento para el rol reclamado.** Para un induction head, alimenta una secuencia de tokens aleatoria repetida dos veces y muestra que el head atiende desde cada token al token que siguió a su primera ocurrencia, y que ablatar el head remueve el copying.
4. **Replicación a través de seeds y prompts.** Un heatmap en un ejemplo es una anécdota.

### Qué escribir en la revisión

Pide a los autores que mantengan los heatmaps como ilustración y agreguen los resultados de la intervención como la evidencia. Si la ablación no mueve la predicción, el heatmap era decoración.

## Seguimientos

- **Nivel 3:** Un head atiende casi uniformemente a través de las posiciones. ¿Qué te dice eso? Esperado: poco por sí solo; puede portar un promedio o nada, y solo una ablación dice cuál.
- **Nivel 3:** Describe un test para un induction head en una oración. Esperado: repite una secuencia de tokens aleatoria y chequea que el head atiende desde cada token al token después de su ocurrencia anterior, con la ablación removiendo la conducta de copia.
- **Nivel 4:** ¿Por qué las weights pueden permutarse sin cambiar la salida? Esperado: los values en las posiciones atendidas pueden portar información casi idéntica, otros heads pueden ser redundantes, y las capas posteriores pueden compensar.
- **Nivel 4:** ¿Qué reemplaza al heatmap como la figura de titular? Esperado: el cambio en la pérdida o en la probabilidad objetivo bajo ablación y ediciones contrafactuales, con una banda a través de seeds.

## Respuestas equivocadas

- "Un peso alto significa que el token causó la salida." El peso muestra a dónde fue la búsqueda; la causalidad necesita una intervención.
- "Promedia los heads para obtener la atención del modelo." Los heads hacen cosas distintas; el promedio esconde los roles y sigue sin ser evidencia.
- "Si el heatmap coincide con la intuición humana, el modelo razona como un humano." El acuerdo con la intuición no es un test; el resultado de la permutación muestra que los mapas intuitivos pueden ser irrelevantes para la salida.

## Enseñado en

La [lección del mecanismo de atención](../../../phases/05-nlp-foundations-to-advanced/10-attention-mechanism/) enuncia la trampa de la explicación, la [lección de multi-head](../../../phases/07-transformers-deep-dive/03-multi-head-attention/) lista los roles de head probeados, y el [capstone de atención](../../../phases/19-capstone-projects/33-multihead-self-attention/) expone las weights para inspección.