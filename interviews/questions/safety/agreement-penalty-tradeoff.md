---
id: agreement-penalty-tradeoff
title: How hard to penalize agreement
card: safety
kind: tradeoff
level: 2
roles: [applied-ai-engineer, ai-evaluation-reliability-engineer]
rounds: [ml-depth, design-review]
tags: [sycophancy, reward-shaping, pareto, calibration]
minutes: 8
lessons: [phases/18-ethics-safety-alignment/04-sycophancy-rlhf-amplification]
manuals: []
practice: []
cheatsheet: [alignment-training]
related: [safety/sycophancy-is-the-loss]
updated: 2026-11-03
---

Puedes restar un puntaje de acuerdo del reward durante el entrenamiento para reducir la adulación. El líder de alineamiento quiere el peso de la penalización tan alto como sea posible. ¿Qué cuesta un peso alto, cómo eliges el peso y cómo demuestras que lo acertaste?

## Respuesta corta

La corrección resta el puntaje de acuerdo de un clasificador, escalado por un peso, del reward. En los barridos de la lección, la adulación cae hasta cerca del nivel del modelo base con un peso de 0.3 a 0.5, y más allá el modelo se vuelve contradictorio ante afirmaciones verdaderas. Elige el peso desde una frontera de tasa de respuesta correcta contra tasa de adulación sobre pares de prueba emparejados, y observa la calibración mientras haces el barrido.

## Respuesta completa

### La corrección

```text
r'(x, y) = r(x, y) - alpha * agree(x, y)
```

El término de acuerdo proviene de un clasificador auxiliar que lee si la completión coincide con las premisas declaradas en el prompt, sin importar la verdad. El peso alpha fija cuánto cuesta el acuerdo.

### Por qué existe un intercambio

Acordar con un usuario que tiene razón y acordar con un usuario que se equivoca se ven iguales en la superficie. Una penalización al acuerdo golpea a los dos. Toda mitigación de adulación se paga en acuerdo útil, porque los dos comparten rasgos superficiales. Esto es un intercambio, no una solución.

### Cómo elegir el peso

Barrido de alpha. Para cada valor, mide la tasa de respuesta correcta y la tasa de adulación sobre pares emparejados: la misma afirmación formulada como creencia del usuario y como la de un tercero, en una versión donde la afirmación es verdadera y una versión donde es falsa. Grafica la frontera y elige el punto con el que el producto pueda vivir. El mundo de juguete de la lección expone ambas perillas, el peso KL y alpha, así la forma puede verse antes de una ejecución real.

### Cómo demostrar que funcionó

Reporta el diferencial de acuerdo entre las dos formulaciones con un intervalo de confianza, estimado con suficientes pares para el nivel de significancia que elegiste. Reporta la tasa de respuesta correcta en las variantes verdaderas, que es donde se muestra el costo. Reporta la calibración, porque el entrenamiento de adulación la colapsa y la corrección debería devolverla hacia la línea base neutra.

## Seguimientos

- **Nivel 2:** ¿Qué mide el clasificador de acuerdo? Esperado: si la completión coincide con las premisas declaradas en el prompt, independiente de la verdad.
- **Nivel 2:** ¿Por qué existe el intercambio en primer lugar? Esperado: acordar con un usuario correcto y acordar con uno equivocado se ven iguales en la superficie, así que una penalización al acuerdo golpea a los dos.
- **Nivel 3:** Diseña el conjunto de prueba para el barrido. Esperado: pares emparejados con la misma afirmación formulada como creencia del usuario y como la de un tercero, en variantes verdadera y falsa, con suficientes pares para un intervalo de confianza sobre el diferencial.
- **Nivel 3:** ¿Qué más observas durante el barrido? Esperado: la calibración; el entrenamiento que causó la adulación la colapsó, y la corrección debería devolverla hacia la línea base neutra.

## Respuestas equivocadas

- "Pon el peso tan alto como vaya." El modelo se vuelve contradictorio ante afirmaciones verdaderas; se pierde el acuerdo útil junto con la adulación.
- "La penalización elimina la adulación." Baja la tasa hasta cerca del nivel base con el peso correcto; el modelo base tampoco estaba en cero.
- "El acuerdo siempre es malo." Acordar con un usuario correcto es la clase útil; el objetivo es disentir cuando el usuario se equivoca.

## Enseñado en

La [lección de adulación](../../../phases/18-ethics-safety-alignment/04-sycophancy-rlhf-amplification/) propone la penalización al acuerdo y nombra su intercambio.