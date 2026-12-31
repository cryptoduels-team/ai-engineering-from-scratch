---
id: perplexity-from-cross-entropy
title: Read a perplexity from a mean cross-entropy
card: math-classical-ml
kind: estimate
level: 2
roles: [applied-ai-engineer, ai-evaluation-reliability-engineer]
rounds: [screen, ml-breadth]
tags: [information-theory, perplexity, cross-entropy, language-model]
minutes: 6
lessons: [phases/01-math-foundations/09-information-theory]
manuals: []
practice: []
cheatsheet: [information-numerics]
related: [math-classical-ml/cross-entropy-is-kl-plus-entropy, math-classical-ml/log-probs-instead-of-products]
updated: 2026-11-03
---

Un modelo de lenguaje tiene un vocabulario de V tokens. En un texto held-out, su cross-entropy media por token, medida en nats, es igual al logaritmo natural de V. Estima la perplejidad y di qué te dice el número sobre el modelo.

## Respuesta corta

La perplejidad es el exponente de la cross-entropy media, así que aquí es igual a V. En promedio el modelo está tan incierto como una elección uniforme sobre todo el vocabulario. Un modelo entrenado debería situarse muy por debajo de V. La media sola no prueba que el modelo no haya aprendido nada, porque otras predicciones por token pueden dar el mismo promedio, así que revisa las predicciones por token y los datos.

## Respuesta completa

### La definición

```text
perplexity = e ^ H(P, Q)    when the loss is in nats
perplexity = 2 ^ H(P, Q)    when the loss is in bits
```

Los dos dan el mismo número, porque 1 nat son 1.4427 bits y la base del exponente cambia con la base del log. La perplejidad se lee como el número efectivo de opciones equiprobables entre las que el modelo duda en cada paso. Una perplejidad de 50 significa que el modelo está, en promedio, tan confundido como si tuviera que elegir uniformemente entre 50 tokens.

### La estimación

La pérdida es ln V. El exponente de ln V es V. Unos logits uniformes sobre V tokens dan exactamente esta loss y exactamente esta perplejidad. Otras predicciones por token pueden dar el mismo promedio, así que este número solo no prueba que el modelo no haya aprendido nada. Mira las predicciones por token y la distribución de los datos antes de decidir. La lección da una escala: GPT-2 alcanzó unos 30 en benchmarks comunes, y los modelos modernos están en un dígito en dominios bien representados.

### Qué comprobar antes de culpar al modelo

- El texto y el tokenizador deben coincidir con el setup de entrenamiento. Un tokenizador diferente cambia el conteo de tokens y el vocabulario, y el número por token no es comparable.
- Una perplejidad cercana a V en un texto in-domain apunta a un bug: un flujo de etiquetas barajado, un mapeo de vocabulario equivocado, o pesos que nunca cargaron.

## Seguimientos

- **Nivel 2:** La pérdida se reporta en bits en vez de nats. ¿Qué cambia? Esperado: eleva 2 a la pérdida en vez de e; la perplejidad es el mismo número.
- **Nivel 2:** ¿Qué significa en palabras una perplejidad de 50? Esperado: en promedio el modelo está tan incierto como una elección uniforme entre 50 tokens.
- **Nivel 3:** Dos modelos usan tokenizers diferentes. ¿Puedes comparar sus perplejidades? Esperado: no directamente; el conteo de tokens y el vocabulario difieren, así que los números por token miden cosas distintas.
- **Nivel 3:** Aparece una perplejidad igual a V en un texto in-domain tras el entrenamiento. ¿Qué sospechas primero? Esperado: un bug del pipeline, como etiquetas que no se alinean con las entradas o pesos que no cargaron, porque el modelo no hace mejor que el azar.

## Respuestas incorrectas

- "Perplejidad igual a V significa que el modelo es perfecto." Un modelo perfecto tiene perplejidad 1. V es lo que logra una adivinanza uniforme.
- "Divide la loss entre V para obtener la perplejidad." La perplejidad es el exponente de la pérdida, no una razón.
- "Una perplejidad más baja en cualquier texto significa un mejor modelo." Solo en el mismo texto con el mismo tokenizer. Un texto o vocabulario diferente mueve el número sin ningún cambio en el modelo.

## Enseñado en

La [lección de teoría de la información](../../../phases/01-math-foundations/09-information-theory/) define la perplejidad como el exponente de la cross-entropy y da el caso uniforme como comprobación.