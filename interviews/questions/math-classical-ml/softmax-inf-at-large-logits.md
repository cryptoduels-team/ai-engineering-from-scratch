---
id: softmax-inf-at-large-logits
title: A cross-entropy that returns inf on real batches
card: math-classical-ml
kind: debug
level: 2
roles: [applied-ai-engineer, inference-engineer, ai-evaluation-reliability-engineer]
rounds: [debugging, ml-depth]
tags: [numerical-stability, softmax, log-sum-exp, overflow]
minutes: 8
lessons: [phases/01-math-foundations/13-numerical-stability, phases/01-math-foundations/06-probability-and-distributions]
manuals: []
practice: [softmax-cross-entropy]
cheatsheet: [information-numerics]
related: [math-classical-ml/log-probs-instead-of-products, math-classical-ml/variance-of-large-numbers]
updated: 2026-11-03
---

Una cross-entropy hecha desde cero pasa sus tests unitarios con logits pequeños. En lotes reales la pérdida regresa como inf. Imprimes el lote y un vector de logits es [100, 101, 102]. Recórreme la causa y la solución, y di por qué la solución no es una aproximación.

## Respuesta corta

El exponente de 100 es unos 2.69 por 10 a la 43, muy pasado el máximo de float32 de unos 3.4 por 10 a la 38, así que cada término del denominador del softmax hace overflow y la razón es inf o nan. Resta el logit más grande de cada logit antes del exponente. Las probabilidades son idénticas en aritmética exacta, y el término más grande ahora es exp(0), que es 1.

## Respuesta completa

### De dónde sale el inf

Softmax divide el exp de un logit entre la suma del exp de todos los logits. La función exp es la fuente principal de overflow en código de ML: exp(88.7) está cerca del límite de float32 y exp(89.0) ya es inf. Para el vector en la pregunta cada término hace overflow, así que la suma es inf, la razón es nan, y el log de eso es nan o inf.

### El shift

Sea c el logit más grande. Multiplica numerador y denominador por exp(-c):

```text
softmax(x_i) = exp(x_i - c) / sum_j exp(x_j - c)
```

El factor exp(c) se cancela, así que el resultado es la misma función. Después del shift el exponente más grande es exp(0) = 1, así que nada puede hacer overflow, y porque un término vale 1 la suma es al menos 1, así que el registro de la suma no puede llegar a menos infinito. Para el vector en la pregunta los logits desplazados son -2, -1 y 0, los exponentes son 0.135, 0.368 y 1.000, y las probabilidades son 0.090, 0.245 y 0.665.

### Computa primero las log-probabilidades

No computes una probabilidad y luego tomes su log. Computa la log-probabilidad directamente desde los logits:

```text
log_softmax(x_i) = (x_i - c) - log(sum_j exp(x_j - c))
loss = -log_softmax(x_true)
```

Este es el truco del log-sum-exp. Una pérdida de framework que toma logits funde estos dos pasos por la misma razón. El mismo truco también salva el caso donde todos los logits son números negativos grandes: sin él, cada exp hace underflow a 0 y el log da menos infinito.

## Seguimientos

- **Nivel 2:** ¿Por qué el shift deja las probabilidades sin cambio? Esperado: el factor exp(c) aparece en el numerador y el denominador y se cancela.
- **Nivel 2:** ¿Qué se tuerce cuando cada logit es muy negativo? Esperado: cada exponencial hace underflow a 0 y el registro de la suma es menos infinito; el mismo shift lo arregla porque el término más grande se vuelve exp(0) = 1.
- **Nivel 3:** ¿Por qué computes la pérdida desde log-softmax en vez de desde el log de un softmax? Esperado: una probabilidad que hizo underflow a 0 tiene un registro de menos infinito; log-softmax resta el log-sum-exp y nunca forma la probabilidad.
- **Nivel 3:** Una función de loss de framework toma logits, no probabilidades. ¿Por qué? Esperado: funde log-softmax y la log-verosimilitud negativa en un paso estable, así que quien la llama no puede hacer overflow ni underflow en la entrada.

## Respuestas incorrectas

- "Recorta cada logit en 80 y sigue." Un clamp cambia las probabilidades cada vez que un logit lo cruza. El shift da las mismas probabilidades exactas sin cota alguna en los logits.
- "Cámbiate a float64." Un exponente más ancho solo mueve el punto de overflow. Los logits crecen durante el entrenamiento y lo pasarán.
- "Agrega un epsilon pequeño dentro del log." El inf viene del exponente, antes del log. Un epsilon no hace nada contra un denominador infinito.

## Enseñado en

La [lección de estabilidad numérica](../../../phases/01-math-foundations/13-numerical-stability/) deriva el truco del log-sum-exp, y la [lección de probabilidad](../../../phases/01-math-foundations/06-probability-and-distributions/) construye el softmax estable y log-softmax.