---
id: cross-entropy-is-kl-plus-entropy
title: Why minimizing cross-entropy also minimizes KL
card: math-classical-ml
kind: concept
level: 2
roles: [applied-ai-engineer, ai-evaluation-reliability-engineer, ai-data-engineer]
rounds: [ml-depth, screen]
tags: [information-theory, cross-entropy, kl-divergence, entropy]
minutes: 8
lessons: [phases/01-math-foundations/09-information-theory]
manuals: []
practice: [softmax-cross-entropy]
cheatsheet: [information-numerics]
related: [math-classical-ml/perplexity-from-cross-entropy, math-classical-ml/softmax-inf-at-large-logits]
updated: 2026-11-03
---

Tu clasificador entrena con una pérdida de cross-entropy. Un revisor pregunta por qué no entrenas con la divergencia KL entre las etiquetas y las predicciones en vez de eso. Explica cómo se relacionan las dos cantidades y qué cambiaría, si es que algo, en el entrenamiento.

## Respuesta corta

La cross-entropy de P y Q es igual a la entropía de P más la divergencia KL de P a Q. Las etiquetas fijan P, así que su entropía es una constante durante el entrenamiento, y los dos objetivos tienen el mismo gradiente. Con etiquetas one-hot la entropía es cero y los dos números son iguales: menos el registro de la probabilidad predicha de la clase verdadera.

## Respuesta completa

### Las tres cantidades

```text
H(P)     = - sum_x p(x) log p(x)             entropy of the true distribution
H(P, Q)  = - sum_x p(x) log q(x)             cross-entropy, P true, Q predicted
KL(P||Q) =   sum_x p(x) log (p(x) / q(x))    = H(P, Q) - H(P)
```

La entropía es la sorpresa promedio de P bajo su propio código. La cross-entropy es la sorpresa promedio cuando los eventos de P se codifican con Q. KL es la sorpresa extra, los bits desperdiciados al codificar con Q en vez de P.

### Por qué el optimizador no puede distinguirlas

El modelo controla Q. Las etiquetas fijan P, así que H(P) es una constante para cada muestra. El gradiente de una constante es cero, así que el gradiente de H(P, Q) y el gradiente de KL(P||Q) con respecto al modelo son el mismo. Con una etiqueta one-hot la suma tiene un término distinto de cero, H(P) vale 0, y la pérdida es menos el registro de la probabilidad predicha de la clase verdadera.

### Cuando los dos números difieren

Los valores difieren cuando el target tiene entropía positiva. El label smoothing convierte un target duro en uno blando, y el softmax de un teacher en destilación es blando desde el inicio. Entonces la cross-entropy no puede bajar de H(P), mientras que KL alcanza 0 en un match perfecto. Los gradientes aun son iguales, así que la elección cambia el número que registras en el log, no el modelo que obtienes.

### Dos hechos que hay que decir en voz alta

- KL no es simétrica. KL(P||Q) y KL(Q||P) ponderan el log-ratio con distribuciones distintas, así que no es una distancia.
- El gradiente de la cross-entropy con respecto a los logits es la probabilidad predicha menos el target. Esa forma limpia es por la que empareja con softmax.

## Seguimientos

- **Nivel 2:** ¿Por qué KL no es una distancia? Esperado: no es simétrica; cada dirección pondera el log-ratio con una distribución distinta.
- **Nivel 3:** Con label smoothing la pérdida nunca llega a cero. ¿Por qué? Esperado: el target blando tiene entropía positiva, y la cross-entropy es al menos la entropía del target; KL llegaría a cero en un match perfecto.
- **Nivel 3:** Diferencia la pérdida con respecto a cada logit. ¿Qué forma obtienes? Esperado: la probabilidad predicha menos el target, para cada clase.
- **Nivel 4:** En destilación el target es el softmax de un teacher. ¿Cuál de los dos números registras? Esperado: KL, porque la entropía del teacher es un offset constante por muestra que esconde qué tan cerca está el student; el gradiente es el mismo en cualquier caso.

## Respuestas incorrectas

- "Son objetivos distintos y dan modelos distintos." Difieren en la entropía de las etiquetas, que no depende del modelo, así que los gradientes son iguales.
- "Cross-entropy es una distancia entre dos distribuciones." No es simétrica, y no es cero cuando las distribuciones coinciden; vale la entropía de P en un match.
- "KL es más pequeña, así que es la mejor loss." KL es cross-entropy menos una constante. El optimizador ve la misma pendiente.

## Enseñado en

La [lección de teoría de la información](../../../phases/01-math-foundations/09-information-theory/) deriva entropía, cross-entropy y KL desde cero y muestra las tres vistas de la loss de clasificación.