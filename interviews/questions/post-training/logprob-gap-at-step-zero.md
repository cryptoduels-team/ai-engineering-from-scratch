---
id: logprob-gap-at-step-zero
title: A step-0 gap several times the healthy range
card: post-training
kind: debug
level: 3
roles: [inference-engineer, ai-evaluation-reliability-engineer]
rounds: [debugging, ml-depth]
tags: [grpo, logprob-gap, deterministic-inference, trainer-engine, miles]
minutes: 12
lessons: []
manuals: [miles-101#s-check-the-first-step, miles-101#s-use-deterministic-inference, miles-101#s-troubleshoot-by-symptom, miles-101#s-read-the-run, miles-101#s-why-true-on-policy-is-a-contract]
practice: []
cheatsheet: [miles-rl]
related: [post-training/grpo-groups-teach-nothing]
updated: 2026-11-03
---

Empiezas una ejecución de GRPO con un checkpoint nuevo de modelo. En el paso 0, la métrica que compara las log-probabilidades del trainer con las del rollout engine lee varias veces más alta que en tus ejecuciones anteriores con la misma familia de modelos. Un colega sugiere activar el modo determinista del engine para cerrarla. ¿Qué haces?

## Respuesta corta

Para la ejecución antes de que entrene con números incorrectos. En el paso 0 ambos lados sostienen los mismos pesos, así que un valor muy por encima de tu rango saludable significa que los dos lados no computan el mismo modelo: una ruta de checkpoint equivocada en un lado, o un formato que un lado lee distinto. La inferencia determinista no ayuda; en las ejecuciones del manual dejó la brecha sin cambio en cerca de 0.015 e hizo que el engine se repitiera a sí mismo, que es una propiedad distinta. Arregla el setup, luego compara el valor del paso 0 con el rango de tus ejecuciones saludables.

## Respuesta completa

### Qué prueba el paso 0

Aún no ha ocurrido entrenamiento alguno. El trainer puntúa los tokens muestreados con los pesos que usó el engine, así que toda diferencia viene del setup. Dos valores deben ser exactamente 0 en el paso 0: `train/ppo_kl`, el KL entre las probabilidades viejas y nuevas del trainer, y `train/pg_clipfrac`, la proporción de tokens clipeados. La brecha misma, `train/train_rollout_logprob_abs_diff`, nunca es 0 fuera del modo bit-exact, porque los dos lados corren kernels distintos. Aun así debe situarse dentro de tu rango.

### Los rangos en el manual

| Setup | Brecha en el paso 0 |
|---|---|
| Qwen3-0.6B, sampling simple, 17 ejecuciones | 0.0148 a 0.0157 |
| Qwen3-0.6B, top-p 0.95 y top-k 64 | 0.0136 |
| Qwen3-1.7B | 0.0109 |

La brecha depende del modelo y del sampler, así que construye el rango desde tus propias semillas. Un valor varias veces el rango apunta al modelo, no a los kernels.

### Por qué el modo determinista es la herramienta equivocada

La inferencia determinista hace que el engine dé el mismo resultado para una solicitud, sea cual sea el batch alrededor. En cuatro ejecuciones de 12 pasos con una semilla, la mediana de la brecha fue 0.01526 con el engine default y 0.01518, 0.01520 y 0.01515 con kernels deterministas en dos backends de atención. Dos ejecuciones deterministas repitieron la brecha del paso 0 a seis decimales, 0.015404. Así que el modo compra repetibilidad, no concordancia, y costó 40 a 45 por ciento más de tiempo de rollout en pasos limpios.

### Las verificaciones, en orden

1. Las rutas de checkpoint de ambos lados. Con el trainer que usa el manual, ambos lados cargan desde un solo argumento; un layout separado o un engine de baja precisión carga dos archivos, y deben sostener el mismo modelo.
2. El formato del modelo: un paso de conversión que un lado aplica y el otro no.
3. La verificación de igualdad de pesos en una ejecución de dos pasos después del primer update, con la tolerancia de cuantización activada cuando el engine corre en baja precisión.
4. El sampler. Una setting de top-p o top-k en una ejecución y no en el otro mueve la brecha, como muestra la tabla.

### Qué hace una brecha saludable a lo largo de una ejecución

Se queda plana. En las tres semillas baseline del manual, cada paso sobre 48 pasos se mantuvo entre 0.0136 y 0.0164, y el KL entre los dos lados se mantuvo entre 0.00063 y 0.00076. Una brecha que salta y se queda alta después de un update de pesos significa que los dos lados ya no sostienen los mismos pesos.

## Preguntas de seguimiento

- **Nivel 3:** ¿Por qué la brecha nunca es cero en una ejecución normal? Esperado: los dos lados suman los mismos números en un orden distinto, con kernels distintos; a través de muchas capas y un vocabulario grande el redondeo se acumula.
- **Nivel 3:** ¿Qué compra entonces el modo determinista? Esperado: el mismo rollout para la misma semilla, que es lo que necesitas para probar una función de reward sobre samples idénticos.
- **Nivel 4:** ¿Qué palancas mueven el piso de la brecha misma? Esperado: la precisión en ambos lados, el tamaño de tensor-parallel del engine, y kernels que suman en un orden fijo; cada una cuesta velocidad o trabajo.
- **Nivel 4:** La brecha está bien en el paso 0 y crece paso tras paso. ¿Qué es distinto de la falla del paso 0? Esperado: los pesos divergen después de los updates, así que el sospechoso es el path de update de pesos, no el checkpoint; lee los registros de update y corre la verificación de igualdad de pesos.

## Respuestas incorrectas

- "Activa la inferencia determinista para cerrar la brecha." Las cuatro ejecuciones del manual muestran la misma brecha con y sin ella; hace que el engine se repita a sí mismo y cuesta tiempo de rollout.
- "Una brecha es normal; sigue entrenando y mira la reward." Un valor del paso 0 varias veces el rango saludable significa que el trainer puntúa un modelo distinto del que sampleó, así que la ejecución entrena con números incorrectos desde el primer update.
- "Añade una corrección de importance sampling." Un reweighting oculta una brecha que viene de un error de setup; remueve la causa primero.

## Enseñado en

La [sección 5.2 de Miles 101](../../../manuals/miles-101/sections/5-2-check-the-first-step.md) da las verificaciones y rangos del paso 0, la [sección 4.5](../../../manuals/miles-101/sections/4-5-use-deterministic-inference.md) mide lo que el modo determinista arregla y lo que no, y la [sección 7.1](../../../manuals/miles-101/sections/7-1-troubleshoot-by-symptom.md) lista el síntoma.