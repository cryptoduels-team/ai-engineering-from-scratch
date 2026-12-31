# Entrena razonamiento matemático en GSM8K

> GSM8K con un reward binario es la receta más pequeña que muestra aprendizaje de GRPO, y su tamaño de grupo decide cuánto enseña cada paso.

Al terminar esta sección puedes entrenar un modelo pequeño en GSM8K y elegir cuántas respuestas muestrear para cada prompt.

**Nuestro resultado:** en 24 pasos, 4, 8 y 16 respuestas por prompt dieron ganancias de reward dentro de un solo rango. Más respuestas hicieron cada rollout más largo.

## Ejecuta la receta

El lanzador de [la sección 1.1](#s-run-grpo-on-one-gpu) es esta receta. Estas flags dan forma a cada paso:

```bash
--rollout-batch-size 32 --n-samples-per-prompt 8 --global-batch-size 256 --rm-type math
```

**Group:** las respuestas que el motor escribe para un prompt. GRPO compara cada respuesta con las otras de su grupo. Un grupo donde todas las respuestas obtienen el mismo reward no enseña nada.

Mantén `--global-batch-size` igual a los prompts por las respuestas, aquí 32 por 8. Entonces cada rollout da exactamente un paso del optimizer.

## Elige el tamaño del grupo

Cambiamos solo `--n-samples-per-prompt` y definimos `--global-batch-size` para que coincida. Con 4 respuestas, la ejecución de [la sección 1.1](#s-run-grpo-on-one-gpu) obtiene esta línea:

```bash
-e MILES_NUM_ROLLOUT=24 -e MILES_EXTRA_ARGS="--n-samples-per-prompt 4 --global-batch-size 128"
```

La tabla compara los primeros 24 pasos de cada ejecución. La ganancia es el reward medio de los pasos 16 a 23 menos la media de los pasos 0 a 7.

| Respuestas por prompt | Runs | Ganancia de reward | Longitud de respuesta, primeros 8 a últimos 8 pasos | Tiempo de rollout por paso |
|---|---|---|---|---|
| 4 | 1 semilla | +0.053 | 735 a 673 tokens | 32.5 s en 14 pasos limpios |
| 8 | 3 semillas | +0.038 a +0.098 | 712 a 734, luego 580 a 637 | 59.1 s en los mismos 14 pasos, run de 48 pasos con la semilla por defecto |
| 16 | 1 semilla | +0.097 | 728 a 591 tokens | 188.2 s, sin paso limpio |

```figure
id: fig-3-1
kind: chart
title: Más respuestas por prompt, mismo aprendizaje en 24 pasos
claim: La ganancia de reward con 4 y con 16 respuestas por prompt cayó dentro del rango de tres semillas con 8.
caption: Ganancia de reward sobre los primeros 24 pasos para cada run. Las tres barras verdes son la misma receta con tres semillas.
```

**Medimos** ningún efecto claro del tamaño del grupo sobre el reward en 24 pasos. La ejecución de 16 respuestas ganó +0.097, y una de las tres semillas de 8 respuestas ganó +0.098. La dispersión de semillas con 8 respuestas, 0.038 a 0.098, cubre todas las ejecuciones.

El costo es claro. Más respuestas significan más tokens que escribir en cada paso. El rollout de 4 respuestas tomó 32.5 s en sus 14 pasos limpios. Nuestra ejecución de 48 pasos con 8 respuestas y la semilla por defecto corrió en otro día. Corrió antes de agregar el guard de calor, así que ninguna pausa lo tocó. En los mismos 14 números de paso tomó 59.1 s.

Cada paso de la ejecución de 16 respuestas se solapó con una pausa de calor, así que no tiene tiempo limpio. Su mediana de 188.2 s incluye las pausas.

La ejecución de 16 respuestas también registró 22,357 líneas `503 Service Unavailable`, en ráfagas de hasta 60 s. El cliente reintentó cada petición, y la ejecución siguió. Con 512 peticiones abiertas, el router probablemente no encontró un motor libre por un momento. No confirmamos esa causa. [La sección 1.2](#s-add-a-watchdog) reproduce estas ráfagas a través del watchdog.

Lee este resultado con sus límites. Las ejecuciones con 4 y 16 respuestas tienen una semilla cada uno. La ejecución de 16 respuestas terminó los 24 pasos. Luego el límite de tiempo de nuestra cola de ejecuciones detuvo el contenedor mientras se apagaba, como explican [las notas de laboratorio](#s-ref-lab-notes).

## Lo que no ejecutamos

No ejecutamos la barrida del rollout batch size con 16 y 64 prompts por paso. La detuvimos para mantener el laboratorio dentro de su límite de tiempo.

```takeaways
- Empieza con 32 prompts y 8 respuestas por prompt.
- Mantén el global batch size igual a los prompts por las respuestas.
- Cambia el tamaño del grupo solo con una segunda semilla. Un run queda dentro de la dispersión de semillas.
```

Sources: capture/gpu/miles_grpo.py; capture/gpu/out-gb10/503-bursts.txt; capture/gpu/summary/miles-gb10-lab.json (runs.e2-n4, runs.e2-n16, runs.plain-48, runs.plain-48-s2, runs.plain-48-s3, partial).