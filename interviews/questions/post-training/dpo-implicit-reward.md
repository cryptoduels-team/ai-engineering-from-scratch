---
id: dpo-implicit-reward
title: Where the reward model went in DPO
card: post-training
kind: concept
level: 2
roles: [applied-ai-engineer, ai-evaluation-reliability-engineer]
rounds: [ml-depth]
tags: [dpo, implicit-reward, preference-tuning, beta]
minutes: 12
lessons: [phases/10-llms-from-scratch/08-dpo, phases/19-capstone-projects/40-dpo-from-scratch, phases/18-ethics-safety-alignment/03-direct-preference-optimization-family]
manuals: []
practice: [dpo-loss]
cheatsheet: [rlhf-dpo, alignment-training]
related: [post-training/kl-penalty-purpose]
updated: 2026-11-03
---

DPO a menudo se describe como RLHF sin reward model. Recórreme por dónde se fue la reward. Empieza desde el objetivo de RLHF con su término KL y termina en la pérdida que implementarías.

## Respuesta corta

El objetivo penalizado tiene un óptimo en forma cerrada: la política óptima es igual a la política de referencia por la exponencial de la reward sobre beta, normalizada por prompt. Inviértelo y la reward es igual a beta por el log ratio de la política sobre la referencia, más un término que depende solo del prompt. Pon esa reward en la probabilidad de preferencia Bradley-Terry y el término de solo prompt se cancela, porque ambas respuestas comparten el prompt. Lo que queda es una pérdida en las log-probabilidades propias de la política: menos el log sigmoid de beta por la diferencia de los dos log ratios.

## Respuesta completa

### La derivación en cuatro líneas

```text
optimum:  pi*(y|x) = pi_ref(y|x) * exp( r(x,y) / beta ) / Z(x)
invert:   r(x,y) = beta * log( pi*(y|x) / pi_ref(y|x) ) + beta * log Z(x)
BT:       P(y_w > y_l | x) = sigmoid( r(x,y_w) - r(x,y_l) )
loss:     -log sigmoid( beta * [ log pi(y_w|x)/pi_ref(y_w|x) - log pi(y_l|x)/pi_ref(y_l|x) ] )
```

El término de log Z depende solo del prompt, así que es el mismo para la respuesta chosen y para la rejected, y sale de la diferencia.

### Qué computas por par

Cuatro log-probabilidades de secuencia: la política y la referencia sobre la respuesta chosen, y ambas sobre la respuesta rejected. Cada una es la suma de log-probabilidades next-token solo sobre los tokens de la respuesta, con las posiciones del prompt enmascaradas. La referencia corre sin gradiente.

### La reward implícita

`beta * (log pi(y|x) - log pi_ref(y|x))` es la reward que DPO asigna a una respuesta. Registra el margen entre las rewards implícitas del chosen y del rejected; debería crecer durante el entrenamiento. El gradiente sobre la log-probabilidad del chosen es `-beta * (1 - sigmoid(z))`, negativo para todo z, así que el entrenamiento empuja arriba la respuesta chosen y abajo la rejected.

### A dónde se fue el KL

Ningún término KL aparece en la pérdida. La restricción es estructural: un movimiento grande desde la referencia hace grande el log ratio, la sigmoid satura, y el gradiente se apaga. Beta fija qué tan lejos puede moverse la política. La lección de DPO da 0.1 a 0.5 como rango y 0.1 a 0.3 como punto dulce usual. Un beta pequeño permite movimientos grandes y arriesga respuestas degeneradas; un valor cerca de 1.0 fija la política a la referencia.

### Qué ahorra

Dos modelos en memoria en vez de tres o cuatro, y un bucle supervisado en vez de PPO. Para un modelo de 70B cada copia toma 140GB en FP16, así que el reward model que nunca cargas es un ahorro grande.

## Preguntas de seguimiento

- **Nivel 2:** ¿Por qué la política debe empezar como una copia de la referencia? Esperado: la derivación trata el óptimo como la referencia más un desplazamiento aprendido, y una copia hace que cada reward implícita empiece en cero.
- **Nivel 2:** ¿Qué significa un log ratio positivo? Esperado: la política ahora da a esa respuesta una probabilidad más alta que la referencia.
- **Nivel 3:** ¿Por qué la derivación necesita que ambas respuestas compartan un prompt? Esperado: el término de partición depende solo del prompt; con prompts distintos no se cancelaría, y las rewards implícitas no serían comparables.
- **Nivel 4:** ¿Qué supuestos de la derivación fallan en la práctica? Esperado: que el óptimo es alcanzable, que los pares son in-distribution para la referencia, y que la referencia es el ancla verdadera; cada método posterior de la familia repara uno de ellos.

## Respuestas incorrectas

- "DPO no tiene modelo de referencia, esa es la idea." Remueve el reward model y PPO; la referencia congelada se queda en la pérdida, y los métodos que la eliminan son una variante posterior.
- "DPO maximiza la probabilidad de la respuesta chosen." Maximiza el margen de dos log ratios; la probabilidad absoluta del chosen puede caer mientras la rejected cae más rápido.
- "Beta es un learning rate." Beta escala la reward implícita y fija qué tan lejos puede moverse la política de la referencia; el tamaño de paso del optimizer es una setting aparte.

## Enseñado en

La [lección de DPO](../../../phases/10-llms-from-scratch/08-dpo/) deriva la pérdida y barre beta, el [capstone de DPO](../../../phases/19-capstone-projects/40-dpo-from-scratch/) revisa el signo del gradiente y la invariancia de la referencia, y la [lección de la familia DPO](../../../phases/18-ethics-safety-alignment/03-direct-preference-optimization-family/) nombra los supuestos.