# Ejecuta la evaluación sin detener el entrenamiento

> La evaluación sobre los motores de entrenamiento pausa el rollout, y una flota separada evita la pausa al costo de sus propias GPUs.

Quieres una puntuación de eval cada pocos pasos, como la exactitud sobre un conjunto de matemáticas reservado. Esa eval necesita generación, y la generación necesita motores. La pregunta es cuáles motores.

Al terminar esta sección puedes elegir dónde corre la evaluación, y configurarla.

No podemos medir la flota dedicada en nuestro GB10 único, porque necesita GPUs propias. Esta página viene del código fuente y la documentación de Miles.

## Tres lugares para ejecutar la evaluación

| Dónde | Cómo seleccionarlo | Costo |
|---|---|---|
| Los motores de entrenamiento | el valor por defecto | la producción de rollout se detiene mientras corre el eval |
| Una flota dedicada | `--eval-num-gpus N` | N GPUs del trabajo van al eval, y el entrenamiento nunca se detiene por ello |
| Tu propio servicio | `--eval-function-path` fijado a una función de eval de checkpoint | solo la exportación del checkpoint |

No puedes seleccionar la flota junto con una función de eval de checkpoint para tu propio servicio. La tolerancia a fallas de rollout de [la sección 6.3](#s-survive-failures) tampoco funciona con una flota.

## Evalúa en los motores de entrenamiento

Define el intervalo y los datos:

```bash
-e MILES_EXTRA_ARGS="--eval-interval 10 --eval-prompt-data gsm8k_test /root/lab/datasets/gsm8k/test.parquet"
```

El lanzador de [la sección 1.1](#s-run-grpo-on-one-gpu) ya descarga el split de test de GSM8K a la carpeta de laboratorio.

El rollout se detiene mientras corre el eval, y las peticiones que ya están corriendo terminan primero. Los motores ya tienen los pesos actuales, así que no ocurre una transferencia de pesos extra. Usa este modo en una GPU, y para conjuntos de eval pequeños.

Este comando no funcionó en nuestro GB10. Lo corrimos dos veces en una ejecución de 2 pasos con `--eval-interval 1`. Ambas veces el primer eval envió las 1,319 preguntas de test, el router respondió `503 Service Unavailable`, y el trabajo se detuvo antes del paso 0. No encontramos la causa. Prueba el eval en una ejecución de 2 pasos antes de agregarlo a una ejecución larga.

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