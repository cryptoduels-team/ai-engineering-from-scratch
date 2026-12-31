---
id: kl-penalty-purpose
title: What the KL penalty in RLHF protects
card: post-training
kind: concept
level: 2
roles: [applied-ai-engineer, ai-evaluation-reliability-engineer]
rounds: [ml-depth]
tags: [rlhf, kl-penalty, reward-hacking, ppo, alignment-tax]
minutes: 10
lessons: [phases/09-reinforcement-learning/09-reward-modeling-rlhf, phases/10-llms-from-scratch/07-rlhf, phases/18-ethics-safety-alignment/01-instruction-following-alignment-signal]
manuals: []
practice: [ppo-clip-loss]
cheatsheet: [rlhf-dpo, alignment-training]
related: [post-training/reward-model-pairwise]
updated: 2026-11-03
---

En la etapa de PPO de RLHF, el objetivo resta un término KL entre la política y una copia congelada del modelo SFT. Un nuevo integrante pregunta por qué el pipeline mantiene una segunda copia del modelo en memoria por ese único término. Explica la falla que previene y cómo ajustas su coeficiente.

## Respuesta corta

El reward model fue entrenado con respuestas que parecen salida de SFT. Sin el término, PPO mueve la política a regiones que el reward model nunca vio y encuentra cadenas que puntúan alto pero que a la gente no le gustan. El término cobra a la política por salir de la distribución SFT, así que es un regularizador, no una restricción dura. Ajusta beta desde el KL medido: demasiado bajo y la reward sube junto con el KL, demasiado alto y la política apenas se mueve de SFT.

## Respuesta completa

### El objetivo

```text
maximize  E[ R(x, y) ]  -  beta * KL( policy(. | x) || reference(. | x) )
```

La referencia es el checkpoint SFT, congelado. El reward model puntúa respuestas completas; el KL se suma sobre los tokens de cada respuesta y se resta de la reward.

### Sin el término KL

El reward model es un ajuste finito a las preferencias humanas y tiene puntos ciegos. Frases repetidas que señalan utilidad, texto formal verboso sin contenido, viñetas en todas partes: cada una puntuó alto en pipelines reales. Sin ancla la política colapsa hacia unos pocos modos de reward alta. El pipeline de juguete de tres etapas en la lección de InstructGPT muestra esto dentro de 50 pasos de update cuando beta es 0.

### Leyendo el KL

Rastrea el KL medio por respuesta en cada update. La lección de reward modeling da de 5 a 10 nats, sumados sobre tokens, como el punto donde la política ha derivado lejos de SFT: o beta es demasiado bajo, o el reward hacking ha comenzado.

### Ajustando beta

Valores de referencia: de 0.01 a 0.05 en la lección de reward modeling, 0.02 en el pipeline que describe la lección de RLHF. El truco común es un beta adaptativo con un KL objetivo. Cuando el KL observado pasa el objetivo, beta se duplica; cuando cae bajo la mitad del objetivo, beta se divide a la mitad. La librería que muestra la lección usa un objetivo de 6.0 con el controlador adaptativo activado.

### La segunda ancla

El KL protege el estilo y la distribución. No protege la habilidad de benchmark que la reward nunca pide. Esa caída es el alignment tax, y el arreglo mezcla gradientes de preentrenamiento en el objetivo de RL.

## Preguntas de seguimiento

- **Nivel 2:** ¿Por qué el término es un regularizador y no una región de confianza? Esperado: añade un costo que crece con la distancia; nada impide que la política lo pague, así que una reward grande aún puede comprar un movimiento grande.
- **Nivel 2:** ¿Qué dos cosas deben ser ciertas del modelo de referencia en código? Esperado: sus pesos nunca reciben gradientes, y nunca comparte parámetros con la política; un módulo compartido remueve el ancla silenciosamente.
- **Nivel 3:** La reward sube, el KL sube, y las evaluaciones humanas se quedan planas. ¿Qué perilla primero? Esperado: sube beta o para temprano; luego ensancha los datos de entrenamiento del reward model para que la región explotada quede cubierta.
- **Nivel 3:** Después de RLHF el modelo puntúa más bajo en benchmarks de comprensión lectora. ¿Es eso trabajo del KL? Esperado: no; eso es el alignment tax, que se atiende con un término de log-verosimilitud de preentrenamiento en el objetivo, como hace la variante PPO-ptx.

## Respuestas incorrectas

- "Suelta el modelo de referencia para ahorrar memoria y clipea la razón de PPO más fuerte." El clip acota un update; no acota la deriva a través de muchos updates, que es lo que hace el KL.
- "Pon beta alto por seguridad." Un beta alto fija la política a SFT, y la ejecución no compra nada por su compute.
- "KL es un filtro de seguridad para texto dañino." Mide distancia desde la distribución SFT y no sabe nada de contenido; una referencia segura es lo que lo hace útil.

## Enseñado en

La [lección de reward modeling](../../../phases/09-reinforcement-learning/09-reward-modeling-rlhf/) explica el KL como la perilla anti-reward-hacking, la [lección de RLHF](../../../phases/10-llms-from-scratch/07-rlhf/) construye el objetivo penalizado, y la [lección de la señal de alignment](../../../phases/18-ethics-safety-alignment/01-instruction-following-alignment-signal/) cubre el alignment tax.