# Lee tus primeros diez pasos

> Diez pasos bastan para distinguir una ejecución de GRPO sano de uno roto, si lees cinco números y no solo el reward.

En los primeros pasos el reward sube y baja, y es fácil interpretar demasiado un solo paso. Cinco números del log dicen más. Cada uno tiene un rango sano en esta configuración, y cada uno se rompe de una manera distinta.

Al terminar esta sección puedes extraer cinco números de un log de ejecución. Luego puedes compararlos con nuestros rangos y decidir si la ejecución está sano.

**Nuestro resultado:** en los primeros diez pasos de tres semillas, el reward por paso fue de 0.53 a 0.74. La brecha de log probabilidades fue de 0.0141 a 0.0164.

## Saca los números del log

Cada paso escribe sus números en dos líneas. Una línea `rollout N` tiene las muestras, y una línea `step N` tiene la actualización de entrenamiento. Ve a la carpeta del log de [la sección 1.1](#s-run-grpo-on-one-gpu) con `cd ~/miles-lab/runs`. Luego usa `grep` para leer un número a lo largo de los pasos:

```listing
title: dos números sobre los primeros diez pasos
source: capture/gpu/out-gb10/read-steps.txt
lang: text
note: El reward y la brecha de log probabilidades de nuestro run de 12 pasos. Una línea es un paso.
---
$ grep -o "'rollout/raw_reward': [0-9.]*" plain.log | head -10
'rollout/raw_reward': 0.62890625
'rollout/raw_reward': 0.59375
'rollout/raw_reward': 0.7578125
…
$ grep -o "'train/train_rollout_logprob_abs_diff': [0-9.]*" plain.log | head -10
'train/train_rollout_logprob_abs_diff': 0.015336457639932632
'train/train_rollout_logprob_abs_diff': 0.01610221341252327
'train/train_rollout_logprob_abs_diff': 0.014312651939690113
…
```

Cambia el nombre de la métrica del patrón para leer cualquier otro número.

## Compara con los rangos sanos

**KL:** la divergencia de Kullback-Leibler, una distancia entre dos distribuciones de probabilidad. Vale 0 cuando las dos distribuciones son iguales.

Ejecutamos el mismo trabajo de 48 pasos con tres semillas. Estos son los valores de los primeros diez pasos en las tres:

| Métrica | Nombre en el log | Rango sano en los pasos 0 a 9 | Qué te dice |
|---|---|---|---|
| reward | `rollout/raw_reward` | 0.53 a 0.74, media de 0.62 a 0.65 por semilla | la parte de respuestas correctas |
| longitud de respuesta | `rollout/response_lengths` | 626 a 787 tokens | cuánto habla el modelo |
| parte cortada | `rollout/truncated` | 0.19 a 0.43 | la parte de respuestas que golpean el límite de 1,024 tokens |
| brecha de log probabilidad | `train/train_rollout_logprob_abs_diff` | 0.0141 a 0.0164 | cuánto discrepan el entrenador y el engine sobre los mismos tokens |
| KL entre entrenador y engine | `train/train_rollout_kl` | 0.00063 a 0.00075 | la misma discrepancia, como una distancia entre dos distribuciones de probabilidad |

**Brecha de log probabilidades:** la diferencia absoluta media entre la log probabilidad del motor para cada token muestreado y la del entrenador. Nunca es cero, porque los dos lados ejecutan kernels distintos.

De un paso al siguiente, el reward se movió hasta 0.14 en los primeros diez pasos. En 48 pasos se movió hasta 0.21. Lee la media de cinco o más pasos, no la de uno solo.

## Lee la tendencia de la ejecución completa

En 48 pasos, las tres semillas se movieron igual: el reward subió y las respuestas se hicieron más cortas. Menos respuestas golpearon el límite de longitud, y la brecha de log probabilidades se mantuvo plana. [La sección 5.3](#s-repeat-a-run) da los números de cada semilla.

```figure
id: fig-1-3
kind: chart
title: Reward en 48 pasos, tres semillas
claim: El reward de un paso salta, pero la tendencia en 48 pasos sube en las tres semillas.
caption: Reward medio por paso para tres semillas del mismo run.
```

```figure
id: fig-1-3b
kind: chart
title: Las respuestas se acortan a medida que el modelo aprende
claim: La longitud media de respuesta cae de unos 720 a unos 460 tokens, así que menos respuestas golpean el límite de 1,024 tokens.
caption: Longitud media de respuesta por paso para las mismas tres semillas.
```

## Conoce las señales de una ejecución fallida

| Qué ves | Qué significa | A dónde ir |
|---|---|---|
| ninguna línea de paso después de diez minutos | el engine o el entrenador no arrancaron | [la sección 7.1](#s-troubleshoot-by-symptom) |
| líneas `503 Service Unavailable` que no paran en minutos | el motor de rollout murió. Ráfagas cortas de un minuto o menos pueden venir de un engine sano | [la sección 1.2](#s-add-a-watchdog) |
| la brecha de log probabilidad crece paso tras paso | el entrenador y el engine tienen pesos distintos | [la sección 5.2](#s-check-the-first-step) |
| el reward se queda plano y muchos grupos puntúan igual | la mayoría de los grupos no dan señal de aprendizaje | [la sección 3.1](#s-train-math-on-gsm8k) |

La última fila necesita un número más. El lado de rollout escribe una línea `perf N` por paso, y cuenta los grupos en los que todas las respuestas recibieron el mismo reward. En nuestro primer paso, `rollout/zero_std/count_1` fue 7 y `rollout/zero_std/count_0` fue 3. Así, 10 de los 32 grupos tenían todas las respuestas correctas o todas incorrectas, y GRPO no aprende nada de ellos.

```takeaways
- Lee el reward como una media de cinco o más pasos.
- Revisa la brecha de log probabilidades y la KL en cada run, junto con el reward.
- Cuenta los grupos con un solo reward para todas las respuestas, porque no enseñan nada.
- Compara cada run nuevo con los rangos de tus propias semillas.
```

Sources: capture/gpu/out-gb10/read-steps.txt; capture/gpu/out-gb10/plain-first-step.log; capture/gpu/summary/miles-gb10-lab.json (runs.plain-48, runs.plain-48-s2, runs.plain-48-s3); Miles rollout metrics at main 08752a12.