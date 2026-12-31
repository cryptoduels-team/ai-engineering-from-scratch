---
id: logprobs-after-top-p
title: The logprob gap that jumped when the engine changed
card: scenarios
kind: incident
level: 3
roles: [inference-engineer, ai-evaluation-reliability-engineer]
rounds: [debugging, ml-depth]
tags: [rl, logprobs, top-p, importance-ratio, sampling-replay, miles]
minutes: 25
lessons: []
manuals: [miles-101#s-lower-the-logprob-gap, miles-101#s-check-the-first-step, vllm-101#s-use-vllm-as-an-rl-rollout-engine, sglang-101#s-deterministic-inference-and-logprobs]
practice: []
cheatsheet: []
related: [scenarios/rl-experiment-hygiene, scenarios/temperature-zero-two-answers]
updated: 2026-11-03
system:
  version: SGLang 0.5.22 and vLLM 0.31.0 as rollout engines, with Miles main 08752a12
  model: Qwen/Qwen3-0.6B in BF16
  hardware: la segunda L4 compartida de un nodo de dos GPU, sin bloqueo de reloj
source:
  - manuals/miles-101/capture/gpu/out-l4/logprobs-top-p.txt
  - manuals/miles-101/capture/gpu/out-gb10/engine-settings.txt
  - manuals/miles-101/sections/4-4-lower-the-logprob-gap.md
---

## Situación

Un equipo de RL muestrea sus rollouts a temperatura 1 con top-p 0.9. El trainer puntúa cada token muestreado contra el vocabulario completo y compara esa puntuación con la log probability que el engine devolvió. El gap entre los dos, `train/train_rollout_logprob_abs_diff`, se ha sentado entre 0.0148 y 0.0157 en el paso 0 en todas las ejecuciones saludables.

El equipo mueve los rollouts a un segundo engine. Ese engine tiene una opción para qué log probability devuelve, y el ingeniero escoge el valor procesado, "porque esa es la distribución de la que muestreamos". El gap del paso 0 de la nueva corrida aterriza unos 0.053 arriba del rango viejo. Un compañero dice que los kernels del nuevo engine son peores y quiere volver. Otro quiere cambiar el engine a su modo determinista. Un tercero dice que el gap es una constante y que el trainer puede restarla. Tienes una probe que un compañero corrió en la L4 del lab.

## Evidencia

- [la probe: dos engines, un modelo, una referencia float32](evidence/probe-setup.txt)
- [logprob devuelto menos la referencia, por engine y modo](evidence/four-rows.txt)
- [lo que es el valor shiftado](evidence/formula-check.txt)
- [cuánta masa tiró top-p en estos tokens](evidence/how-often-the-cut-bites.txt)
- [las configuraciones de engine de cinco corridas de Miles](evidence/engine-settings.txt)
- [el gap con y sin sampling replay, 12 pasos, una semilla](evidence/replay-result.txt)

## Preguntas

1. Tres de las cuatro filas concuerdan con la referencia y una no. ¿Qué número es el kernel gap, y qué es otro?
2. Deriva el valor shiftado. ¿En qué dirección se mueve del valor de vocabulario completo, y cuánto para un token cuya masa conservada es 0.9?
3. El compañero llama al gap una constante a restar. ¿Es constante entre tokens, y en qué dirección empuja la importance ratio?
4. ¿Qué valor debe devolver el engine para un trainer que puntúa el vocabulario completo, y qué configuración va emparejada con un trainer que puntúa el set conservado?
5. ¿Por qué la ejecución de Miles con top-p 0.95 y top-k 64 terminó con un gap más bajo que la ejecución sin ellos?
6. ¿Qué cambia el modo determinista sobre este gap, y qué cambia la temperatura sobre el valor que devuelve el primer engine?

## Recorrido

1. **Lee la probe.** Ambos engines corrieron el mismo modelo en BF16 en la misma GPU. El client envió 16 prompts y muestreó 48 tokens por cada uno, a temperatura 1 y top-p 0.9. La referencia es un forward pass float32 sobre los mismos tokens con un `log_softmax` de vocabulario completo. La GPU era compartida y no tenía clock lock, lo que cambia la velocidad y no estos valores.
2. **Lee las cuatro filas.** El segundo engine en modo raw devolvió el valor de referencia, con una diferencia mediana de 0.0000 y una diferencia absoluta mediana de 0.005. El primer engine también devolvió el valor de referencia, con una diferencia absoluta mediana de 0.0066, con su variable de environment en 0 y en 1. El segundo engine en modo processed devolvió un valor más alto que la referencia por una mediana de 0.0527. El 0.005 y el 0.0066 son el kernel gap. El 0.0527 es una definición.
3. **Comprueba la fórmula.** Top-p conserva el set más pequeño de tokens cuyas probabilidades suman al menos 0.9, luego escala las probabilidades conservadas para que sumen 1 de nuevo. La log probability de un token conservado después de esa escalada es la puntuación sobre el vocabulario completo menos el logaritmo de la masa conservada. La probe le restó esa fórmula al valor processed y obtuvo un residuo mediano de 8e-9. Así que el valor processed es la log probability dentro del núcleo renormalizado, y el valor raw es el de vocabulario completo.
4. **Lee con qué frecuencia el corte muerde.** La masa conservada estuvo debajo de 0.99 para el 74 al 79 percent de los tokens muestreados, y la mediana de menos el logaritmo de la masa conservada fue de 0.055 a 0.067. Ese es el tamaño del shift, y difiere de token a token. Como la masa conservada nunca está arriba de 1, el shift nunca es negativo. Empuja la ratio trainer-a-engine en la misma dirección en cada token, así que es un bias y no ruido.
5. **Lee las ejecuciones de Miles.** La tabla de configuraciones de engine muestra una ejecución que pasó `--rollout-top-p 0.95` y `--rollout-top-k 64`, y una ejecución base que no pasó ninguna. Miles enciende sampling replay cuando top-p está debajo de 1 o top-k está arriba de 0: el engine devuelve el set de tokens del que cada paso puede muestrear, y el trainer luego puntúa cada token solo sobre ese set. La ejecución con replay tuvo un gap mediano de 0.0135 contra 0.0153 para la ejecución base sobre 12 pasos, sin overlap entre sus rangos de pasos. Ambos lados significaban la misma log probability, así que la parte del sampler del gap se fue y la parte del kernel se quedó.
6. **Sitúa las otras dos propuestas.** El deterministic inference hace que el engine se repita a sí mismo y no cambia nada sobre qué valor reporta el sampler. El primer engine computa su valor devuelto como `log_softmax(logits / temperature)` a menos que su variable de original-logprob esté setada, así que a una temperatura distinta de 1 ese engine devuelve un valor escalado, mientras que a temperatura 1 la variable no hace diferencia, como muestran las dos filas.

## Resolución

El gap saltó porque el engine y el trainer ya no significaban la misma log probability. El trainer puntuaba cada token sobre el vocabulario completo, y el engine devolvía el valor después de que top-p renormalizaba el set conservado, que es más alto por menos el logaritmo de la masa conservada, 0.0527 en la mediana en estos tokens. Nada cambió en los kernels: el modo raw del segundo engine coincidió con la referencia con una diferencia absoluta mediana de 0.005.

Elige uno de dos pares consistentes. O configura el engine a su modo raw, para que ambos lados usen el vocabulario completo, o enciende replay en Miles con `--rollout-top-p` y `--rollout-top-k` ambos, para que ambos lados usen el set conservado. La prueba es el gap del paso 0: de vuelta dentro de 0.0148 a 0.0157 con el modo raw, o cerca de 0.0136 con replay, que es el valor del paso 0 que el manual registró para la ejecución con top-p. Luego sigue leyendo el gap en cada paso, porque un gap que crece después significa que los pesos no llegaron al engine, que es una falla diferente.

## Desvíos

- "Los kernels del nuevo engine son peores, vuelve." En modo raw el nuevo engine coincidió con la referencia float32 con una diferencia absoluta mediana de 0.005, casi lo mismo que el 0.0066 del engine viejo. El salto vino del valor que la opción seleccionó.
- "Enciende deterministic inference." Hace que el engine repita su propio output y cuesta tiempo de rollout. No cambia la definición del valor devuelto, así que el shift se queda.
- "El gap es una constante, réstalo en el trainer." El shift es menos el logaritmo de la masa conservada de cada token, que se repartió entre los tokens y se sentó debajo de 0.99 para el 74 al 79 percent de ellos. Una corrección constante deja un bias en cada token, en la misma dirección.
- "Baja top-p para que el muestreo se aguce y el gap se siente." Una masa conservada más pequeña hace más grande menos su logaritmo. El shift crece.
- "Setea la variable de original-logprob en el primer engine y el problema está resuelto en todas partes." A temperatura 1 esa variable no cambió nada en la probe. Importa cuando muestreas a otra temperatura y el trainer puntúa a 1, que es un mismatch diferente.

## Generaliza

Dos sistemas que comparan un número deben acordar su definición antes de comparar su valor. Un sampler que trunca y renormaliza cambia la definición de una log probability, y el cambio es un bias de un solo lado por token, no ruido. Antes de leer un gap entre dos lados, probea cada lado contra una referencia que computes tú mismo, y mantén los dos lados del mismo lado del sampler, ambos antes del corte o ambos después.

## Enseñado en

El manual de Miles deriva el shift y mide replay en [la página del logprob gap](../../../manuals/miles-101/sections/4-4-lower-the-logprob-gap.md) y da los rangos del paso 0 en [la página del primer paso](../../../manuals/miles-101/sections/5-2-check-the-first-step.md), el manual de vLLM explica los dos modos en [su página de RL rollout](../../../manuals/vllm-101/sections/3-9-use-vllm-as-an-rl-rollout-engine.md), y el manual de SGLang explica el valor escalado por temperatura en [su página de logprobs](../../../manuals/sglang-101/sections/4-6-deterministic-inference-and-logprobs.md).