# Mantén un run largo en marcha después de una falla

> Los runs largos en muchas máquinas pierden motores y nodos, y Miles tiene tolerancia a fallas y checkpoints para eso.

Un run en una GPU falla de formas simples, y lo reinicias. Un run en cientos de GPUs durante días perderá un motor o un nodo en el camino. La pregunta es cuánto del run pierdes con él.

Al terminar esta sección puedes configurar checkpoints y tolerancia a fallas para un run largo, y probarlos antes de depender de ellos.

No podemos probar la tolerancia a fallas en nuestro GB10 único. En una GPU, un motor muerto significa un run muerto, como muestra [la sección 1.2](#s-add-a-watchdog). Esta página viene del código fuente y las release notes de Miles.

## Guarda checkpoints primero

Los checkpoints limitan el trabajo que pierdes cuando reinicias después de una falla. No ayudan cuando el almacenamiento falla, cuando un checkpoint está dañado, o para los pasos después del último checkpoint. Configúralos antes que nada.

El contenedor inicia con `--rm`, así que una carpeta dentro de él se va con él. Monta una carpeta del host para los checkpoints, y agrega dos líneas al run de [la sección 1.1](#s-run-grpo-on-one-gpu):

```bash
-v "$HOME/miles-lab/ckpt:/ckpt" -e MILES_EXTRA_ARGS="--save /ckpt/run-a --save-interval 20 --load /ckpt/run-a"
```

`--save-interval` cuenta pasos. Elígelo a partir del tiempo de paso, para que un crash pierda menos trabajo del que puedes aceptar. Con un paso de cinco minutos, un intervalo de 12 pierde como máximo una hora.

## Reanuda desde un checkpoint

Start the same command again after a failure, with a new log file, such as `> runs/plain-resume.log`. The redirect of [section 1.1](#s-run-grpo-on-one-gpu) empties the old log, and you need it to find the cause of the failure. `--load` names the parent folder, never one `iter_` folder inside it. Miles reads its tracker file to find the last saved step. On the first run, the folder is empty, and Miles starts fresh.

Con el entrenador FSDP de este manual, una reanudación restaura estas partes del run:

- los pesos del modelo y el estado del optimizer
- la programación de la learning rate y el estado aleatorio
- el conteo de pasos, así que el run continúa en el siguiente paso
- la posición en los datos de prompts, que el lado de rollout guarda junto al estado del entrenador

The log of a resumed run should show `[FSDP] Loaded model from` and `[FSDP] Loaded optimizer from`, each with the folder of the step. If these lines are missing, the run started fresh. Our first run with an empty folder printed no message about the missing checkpoint. In our resume check, the first trainer line after the load was `step 2`.

Test a restart on a short run before the long run starts. Miles always saves after the last step, so run the command above with `MILES_NUM_ROLLOUT=2`. Then run it again with `MILES_NUM_ROLLOUT=4`. The first step line of the second run should be `step 2`, not `step 0`. We ran this test on our GB10 with Qwen3-0.6B, and it passed. We also ran the converter below on the step 2 checkpoint, and it wrote a model folder with the weights and the tokenizer files.

## Convierte un checkpoint para serving

El entrenador FSDP escribe checkpoints distribuidos de PyTorch, y otras herramientas no pueden cargarlos tal cual. Miles tiene un conversor a una carpeta de modelo de Hugging Face. Ejecútalo dentro del contenedor:

```bash
python3 /root/miles/tools/convert_fsdp_to_hf.py --input-dir /ckpt/run-a/iter_0000020 --output-dir /root/lab/models/run-a-step-20 --origin-hf-dir /root/lab/models/Qwen3-0.6B
```

`--origin-hf-dir` le da al conversor la configuración y el tokenizer del modelo base. El entrenador Megatron escribe su propio formato, y [la sección 6.1](#s-split-rollout-and-training-choose-the-trainer) nombra sus conversores.

## Activa la tolerancia a fallas

```bash
--use-fault-tolerance --ft-components rollout
```

`--ft-components` elige qué vigila y reemplaza Miles: `rollout`, `train`, o ambos. Sin la flag, Miles vigila `rollout`. Cada parte tiene límites en la versión de Miles que ejecutamos:

- La tolerancia a fallas de rollout no funciona con una flota de eval dedicada, ni con `--fully-async --colocate`.
- La tolerancia a fallas de entrenamiento activa grupos de paralelismo de datos independientes, y esos necesitan el entrenador Megatron.

El main de Miles de 2026-10-20 cambia esto. Agrega `weight_update` como una tercera parte. También permite la tolerancia a fallas de rollout solo con transferencia de pesos `p2p` en un layout separado. Lee la ayuda de la flag en tu imagen antes de copiar un comando.

## Lo que reporta el equipo de Miles

El equipo de Miles construyó un inyectador de fallas para sus tests. Sus release notes reportan un run donde un motor de rollout falló. Su curva de loss coincidió con un run sin falla, bit a bit. Esa es su prueba en su hardware. Repite una prueba de falla en tu propia configuración antes de confiar en ella.

## Problemas conocidos

- Un reporte en el rastreador de issues de Miles cubre seis lanzadores de ejemplo de agente. Cada uno inicia con una limpieza que detiene todo proceso con `sglang` en su línea de comando. Con `MILES_SCRIPT_EXTERNAL_RAY=1`, esa limpieza también detiene el cluster de Ray que iniciaste. Con esos lanzadores, quita la limpieza o dale a Miles su propio cluster de Ray.
- Después de que un motor muere sin tolerancia a fallas, el entrenador le sigue enviando peticiones y nunca falla. Agrega un watchdog a cada run.

```takeaways
- Monta una carpeta del host para los checkpoints, y prueba un reinicio en un run corto.
- Lee los límites de la tolerancia a fallas en la ayuda de la flag de tu imagen antes de un run largo.
- Prueba una falla de motor en tu propia configuración antes de un run largo.
```

Sources: Miles main 08752a12 files miles/backends/fsdp_utils/checkpoint.py, miles/ray/rollout/rollout_executor.py, miles/rollout/data_source.py, tools/convert_fsdp_to_hf.py, docs/user-guide/training-backend.md, miles/utils/arguments.py, docs/advanced/fault-tolerance.md, miles/ray/placement_group.py, miles/backends/training_utils/checkpoint/io.py, miles/utils/test_utils/fault_injector.py, compared with miles/utils/arguments.py at main ee36bb2a of 2026-10-20; Miles release notes v0.1.2; Miles issue 3649; capture/gpu/out-gb10/engine-died-503.log; capture/gpu/out-gb10/resume-check.txt (live check, 2026-10-23).