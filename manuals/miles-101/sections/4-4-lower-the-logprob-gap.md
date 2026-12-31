# Baja la brecha de log probabilidades con top-p y top-k

> Cuando muestreas con top-p o top-k, Miles reproduce el conjunto de tokens muestreado en el entrenador, y la brecha entre los dos lados se hace más pequeña.

Cuando usas top-p o top-k, el motor muestrea cada token desde un conjunto recortado del vocabulario. El entrenador puntúa ese mismo token sobre el vocabulario completo. Así que los dos lados dan probabilidades distintas por razones ajenas a los kernels.

Al terminar esta sección puedes activar el sampling replay y comprobar que baja la brecha.

**Nuestro resultado:** el replay de top-p y top-k bajó la brecha mediana de 0.0153 a 0.0135, un 11.5 por ciento, en una semilla.

## Por qué el número del motor es más alto

Top-p recorta el vocabulario al conjunto de tokens cuya suma de probabilidades alcanza el valor de top-p. El motor escala esas probabilidades para sumar 1. La masa conservada decide cuánto. La puntuación no cubre lo recortado.

Para un token conservado, la log probabilidad del motor es entonces más alta que la puntuación de vocabulario completo. El log de la masa conservada se resta de esa puntuación. Si los tokens conservados guardan 0.9 de la masa, la diferencia es de unos 0.105. Top-k recorta el conjunto del mismo modo, y encima se suma la brecha de los kernels.

Esa diferencia no es ruido. Es distinta para cada token, y siempre empuja la razón entre el entrenador y el motor en el mismo sentido. Un reporte de issue de 2026 de otra biblioteca de RL describe este sesgo en su razón de importance sampling. El sampling replay lo elimina, porque el entrenador pasa a puntuar sobre el mismo conjunto conservado.

Comprobamos la fórmula en una GPU L4 el 2026-10-23, fuera de Miles. Usamos `Qwen/Qwen3-0.6B` en BF16, 16 prompts de 48 tokens, temperatura 1 y top-p 0.9. Una pasada de Transformers en float32 sobre el vocabulario completo dio la referencia. La GPU era compartida y no tenía clock bloqueado, lo que no cambia estos valores.

```listing
title: la logprob devuelta menos la referencia de vocabulario completo
source: capture/gpu/out-l4/logprobs-top-p.txt
lang: text
note: Tres filas del resumen. La segunda fila de SGLang, con la variable en 1, dio el mismo valor.
---
engine and mode                                  returned minus reference, median   median absolute
vLLM --logprobs-mode raw_logprobs                0.0000                             0.005
vLLM --logprobs-mode processed_logprobs          +0.0527
SGLang return_logprob, ORIGINAL_LOGPROB=0        0.0000                             0.0066
```

- vLLM puede devolver el valor después de top-p, con `--logprobs-mode processed_logprobs`. Ese valor era más alto que la referencia en menos el log de la masa conservada, con un residuo de 8e-9. Esta es la fórmula de arriba.
- Con top-p 0.9 el desplazamiento mediano fue de unos 0.053. La masa conservada estaba por debajo de 0.99 para la mayoría de los tokens muestreados.
- SGLang 0.5.22 devolvió el valor de antes de top-p. Ajustar `SGLANG_RETURN_ORIGINAL_LOGPROB` no lo cambió con temperatura 1. Nuestra imagen de Miles ejecuta una compilación de desarrollo de la misma versión, y no repetimos la comprobación en ella.

Así que el tamaño de esta brecha depende del valor que devuelva el motor. Compruébalo en tu versión de motor antes de leer la brecha.

## Activarlo

Agrega las configuraciones del sampler a la ejecución de [la sección 1.1](#s-run-grpo-on-one-gpu) con `MILES_EXTRA_ARGS`:

```bash
-e MILES_EXTRA_ARGS="--rollout-top-p 0.95 --rollout-top-k 64"
```

Miles activa el sampling replay solo cuando `--rollout-top-p` está por debajo de 1 o `--rollout-top-k` por encima de 0. El motor devuelve entonces el conjunto de tokens desde el que cada paso puede muestrear. El entrenador puntúa cada token solo sobre ese conjunto.

Define un top-k positivo cada vez que definas un top-p por debajo de 1, porque Miles exige ambos para el replay. Miles se niega a iniciar cuando el replay está activo junto con una loss KL o destilación on-policy. También rechaza el replay con `--recompute-logprobs-via-prefill`.

## Comprueba la brecha

Lee `train/train_rollout_logprob_abs_diff` en cada paso. Es la diferencia absoluta media entre las log probabilidades del entrenador y del motor.

```listing
title: las configuraciones de motor de los dos runs
source: capture/gpu/out-gb10/engine-settings.txt
lang: text
note: Los dos runs usaron el mismo attention backend y el mismo sampler. Solo difieren las flags de top-p y top-k.
---
run                    attention_backend  enable_deterministic_inference  sampling_backend  --rollout-top-p  --rollout-top-k
e6a-base               flashinfer         False                           flashinfer        not set          not set
e11-topp-topk          flashinfer         False                           flashinfer        0.95             64
```

| Run, 12 pasos, semilla 1 | Brecha mediana | Paso más bajo y más alto | Reward mediano |
|---|---|---|---|
| Sin top-p ni top-k | 0.0153 | 0.0150 a 0.0159 | 0.66 |
| Top-p 0.95, top-k 64 | 0.0135 | 0.0128 a 0.0141 | 0.68 |

**Medimos** una brecha 11.5 por ciento más baja con replay. Ningún paso de la ejecución con replay alcanzó el paso más bajo de la ejecución sin él. El reward se mantuvo en el mismo rango.

Esta es una semilla de 12 pasos en Qwen3-0.6B. Los rangos de pasos no se solaparon, así que reportamos la dirección. Ejecuta una segunda semilla antes de reportar el tamaño para tu propio modelo.

```figure
id: fig-4-4
kind: chart
title: Reproducir los tokens muestreados baja la brecha
claim: Con replay de top-p y top-k, la brecha fue más baja en cada uno de los 12 pasos.
caption: La brecha de logprob por paso para dos runs de 12 pasos con la semilla 1.
```

## Lo que el replay no arregla

El replay elimina la parte de la brecha que viene del sampler. El resto viene con alta probabilidad de los kernels, porque el motor y el entrenador suman los mismos números en distinto orden. [La sección 4.5](#s-use-deterministic-inference) muestra que la inferencia determinista no elimina esa parte. [La sección 8.3](#s-why-true-on-policy-is-a-contract) explica qué sí la elimina.

```takeaways
- Define top-p y top-k juntos, y Miles reproduce el conjunto muestreado en el entrenador.
- Compara train/train_rollout_logprob_abs_diff antes y después, sobre los mismos pasos y la misma semilla.
- Espera que el replay baje la brecha, no que la cierre.
```

Sources: capture/gpu/summary/miles-gb10-lab.json (runs.e6a-base, runs.e11-topp-topk); capture/gpu/out-gb10/engine-settings.txt; capture/gpu/out-l4/logprobs-top-p.txt; Miles sampling-support replay documentation and arguments at main 08752a12; TRL issue 6789.