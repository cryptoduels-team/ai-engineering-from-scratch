# Ejecuta la evaluación sin detener el entrenamiento

> La evaluación sobre los motores de entrenamiento pausa el rollout, y una flota separada evita la pausa al costo de sus propias GPUs.

Quieres una puntuación de eval cada pocos pasos, como la exactitud sobre un conjunto de matemáticas reservado. Esa eval necesita generación, y la generación necesita motores. La pregunta es cuáles motores.

Al terminar esta sección puedes elegir dónde corre la evaluación, y configurarla.

No podemos medir la flota dedicada en nuestro GB10 único, porque necesita GPUs propias. Esta página viene del código fuente y la documentación de Miles.

## Tres lugares para ejecutar la evaluación

| Where | How to select it | Cost |
|---|---|---|
| The training engines | the default | rollout production stops while the eval runs |
| A dedicated fleet | `--eval-num-gpus N` | N GPUs of the job go to eval, and training never stops for it |
| Your own service | `--eval-function-path` set to a checkpoint eval function | only the checkpoint export |

You cannot select the fleet together with a checkpoint eval function for your own service. Rollout fault tolerance from [section 6.3](#s-survive-failures) also does not work with a fleet.

## Evalúa en los motores de entrenamiento

Define el intervalo y los datos:

```bash
-e MILES_EXTRA_ARGS="--eval-interval 10 --eval-prompt-data gsm8k_test /root/lab/datasets/gsm8k/test.parquet"
```

El lanzador de [la sección 1.1](#s-run-grpo-on-one-gpu) ya descarga el split de test de GSM8K a la carpeta de laboratorio.

Rollout stops while the eval runs, and requests that are already running finish first. The engines already hold the current weights, so no extra weight transfer happens. Use this mode on one GPU, and for small eval sets.

This command did not work on our GB10. We ran it twice on a 2-step run with `--eval-interval 1`. Both times the first eval sent the 1,319 test questions, the router answered with `503 Service Unavailable`, and the job stopped before step 0. We did not find the cause. Test the eval on a 2-step run before you add it to a long run.

## Evalúa en una flota dedicada

```bash
--eval-num-gpus 1 --eval-interval 10 --eval-hf-dir /dev/shm/miles_eval_hf --eval-prompt-data aime /root/lab/datasets/aime/aime.jsonl
```

Pon tu propio archivo de eval en la carpeta de laboratorio primero. El lanzador no descarga AIME. Una flota también necesita una GPU propia, así que nuestro lanzador de una GPU no puede iniciarla.

La flota ejecuta sus propios motores detrás de su propio router. En cada paso de eval, el entrenador escribe una instantánea de checkpoint en `--eval-hf-dir`, se la entrega a la flota, y sigue entrenando. La flota carga la instantánea. No toma parte en las actualizaciones de pesos del entrenamiento.

El punto de eval aún aparece en el paso al que pertenece, incluso cuando termina unos pasos después. `eval/lag_steps` reporta cuántos pasos de retraso tuvo.

Los motores de la flota copian toda la configuración `--sglang-*` de los motores de rollout. Cambia una con la flag `--eval-sglang-*` correspondiente, por ejemplo `--eval-sglang-mem-fraction-static 0.9`, porque la flota no comparte sus GPUs con el entrenamiento.

## Elige por el costo de la pausa

Empieza con los motores de entrenamiento. Muévete a una flota cuando la pausa de eval sea una porción grande del tiempo de paso, y cuando puedas destinar GPUs enteras. Una carpeta de staging en `/dev/shm` mantiene la instantánea fuera del disco.

```takeaways
- Prueba la eval en los motores de entrenamiento con un run de 2 pasos primero, porque falló en nuestro GB10.
- Usa una flota dedicada cuando puedas destinar GPUs, y vigila eval/lag_steps.
- Cambia las configuraciones de los motores de la flota con las flags --eval-sglang-*.
```

Sources: capture/gpu/miles_grpo.py; Miles main 08752a12 files docs/user-guide/fully-async.md, miles/utils/arguments.py, miles/backends/sglang_utils/arguments.py, miles/backends/sglang_utils/sglang_config.py, miles/ray/rollout/eval_fleet.py, miles/ray/rollout/eval_dispatch.py, miles/ray/rollout/rollout_executor.py, miles/rollout/checkpoint_eval.py; capture/gpu/out-gb10/tracker-eval-checks.txt (live check, 2026-10-23).