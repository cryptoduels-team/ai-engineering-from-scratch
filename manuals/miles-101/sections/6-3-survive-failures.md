# Mantén una ejecución larga en marcha después de una falla

> Las ejecuciones largas en muchas máquinas pierden motores y nodos, y Miles tiene tolerancia a fallas y checkpoints para eso.

Una ejecución en una GPU falla de formas simples, y lo reinicias. Una ejecución en cientos de GPUs durante días perderá un motor o un nodo en el camino. La pregunta es cuánto de la ejecución pierdes con él.

Al terminar esta sección puedes configurar checkpoints y tolerancia a fallas para una ejecución larga, y probarlos antes de depender de ellos.

No podemos probar la tolerancia a fallas en nuestro GB10 único. En una GPU, un motor muerto significa una ejecución muerta, como muestra [la sección 1.2](#s-add-a-watchdog). Esta página viene del código fuente y las release notes de Miles.

## Guarda checkpoints primero

Los checkpoints limitan el trabajo que pierdes cuando reinicias después de una falla. No ayudan cuando el almacenamiento falla, cuando un checkpoint está dañado, o para los pasos después del último checkpoint. Configúralos antes que nada.

El contenedor inicia con `--rm`, así que una carpeta dentro de él se va con él. Monta una carpeta del host para los checkpoints, y agrega dos líneas a la ejecución de [la sección 1.1](#s-run-grpo-on-one-gpu):

```bash
-v "$HOME/miles-lab/ckpt:/ckpt" -e MILES_EXTRA_ARGS="--save /ckpt/run-a --save-interval 20 --load /ckpt/run-a"
```

`--save-interval` cuenta pasos. Elígelo a partir del tiempo de paso, para que un crash pierda menos trabajo del que puedes aceptar. Con un paso de cinco minutos, un intervalo de 12 pierde como máximo una hora.

## Reanuda desde un checkpoint

Vuelve a arrancar el mismo comando después de una falla, con un archivo de log nuevo, como `> runs/plain-resume.log`. La redirección de [la sección 1.1](#s-run-grpo-on-one-gpu) vacía el log viejo, y lo necesitas para encontrar la causa de la falla. `--load` nombra la carpeta padre, nunca una carpeta `iter_` dentro de ella. Miles lee su archivo de seguimiento para encontrar el último paso guardado. En la primera ejecución, la carpeta está vacía, y Miles empieza de cero.

Con el entrenador FSDP de este manual, una reanudación restaura estas partes de la ejecución:

- los pesos del modelo y el estado del optimizer
- la programación de la learning rate y el estado aleatorio
- el conteo de pasos, así que la ejecución continúa en el siguiente paso
- la posición en los datos de prompts, que el lado de rollout guarda junto al estado del entrenador

Al reanudar el entrenamiento, busca `[FSDP] Loaded model from` y `[FSDP] Loaded optimizer from` en el registro. Ambos mensajes deben indicar la carpeta del paso. Si faltan, el entrenamiento empezó desde cero. En la primera prueba usamos una carpeta vacía y no recibimos ningún aviso de que faltaba el punto de control. Al reanudar correctamente, la primera línea del entrenador tras la carga fue `step 2`.

Prueba el reinicio antes de una ejecución larga. Miles siempre guarda el estado tras el último paso. Ejecuta el comando anterior con `MILES_NUM_ROLLOUT=2` y repítelo con `MILES_NUM_ROLLOUT=4`. La segunda ejecución debe comenzar en `step 2`, no en `step 0`. La prueba con Qwen3-0.6B en nuestra GB10 dio el resultado esperado. El siguiente conversor guardó en una carpeta los pesos y el tokenizador del punto de control del paso 2.

## Convierte un checkpoint para serving

El entrenador FSDP escribe checkpoints distribuidos de PyTorch, y otras herramientas no pueden cargarlos tal cual. Miles tiene un conversor a una carpeta de modelo de Hugging Face. Ejecútalo dentro del contenedor:

```bash
python3 /root/miles/tools/convert_fsdp_to_hf.py --input-dir /ckpt/run-a/iter_0000020 --output-dir /root/lab/models/run-a-step-20 --origin-hf-dir /root/lab/models/Qwen3-0.6B
```

`--origin-hf-dir` le da al conversor la configuración y el tokenizador del modelo base. El entrenador Megatron escribe su propio formato, y [la sección 6.1](#s-split-rollout-and-training-choose-the-trainer) nombra sus conversores.

## Activa la tolerancia a fallas

```bash
--use-fault-tolerance --ft-components rollout
```

`--ft-components` elige qué vigila y reemplaza Miles: `rollout`, `train`, o ambos. Sin la flag, Miles vigila `rollout`. Cada parte tiene límites en la versión de Miles que ejecutamos:

- La tolerancia a fallas de rollout no funciona con una flota de eval dedicada, ni con `--fully-async --colocate`.
- La tolerancia a fallas de entrenamiento activa grupos de paralelismo de datos independientes, y esos necesitan el entrenador Megatron.

El main de Miles de 2026-10-20 cambia esto. Agrega `weight_update` como una tercera parte. También permite la tolerancia a fallas de rollout solo con transferencia de pesos `p2p` en un layout separado. Lee la ayuda de la flag en tu imagen antes de copiar un comando.

## Lo que reporta el equipo de Miles

El equipo de Miles construyó un inyectador de fallas para sus tests. Sus release notes reportan una ejecución donde un motor de rollout falló. Su curva de loss coincidió con una ejecución sin falla, bit a bit. Esa es su prueba en su hardware. Repite una prueba de falla en tu propia configuración antes de confiar en ella.

## Problemas conocidos

- Un reporte en el rastreador de issues de Miles cubre seis lanzadores de ejemplo de agente. Cada uno inicia con una limpieza que detiene todo proceso con `sglang` en su línea de comando. Con `MILES_SCRIPT_EXTERNAL_RAY=1`, esa limpieza también detiene el cluster de Ray que iniciaste. Con esos lanzadores, quita la limpieza o dale a Miles su propio cluster de Ray.
- Después de que un motor muere sin tolerancia a fallas, el entrenador le sigue enviando peticiones y nunca falla. Agrega un watchdog a cada ejecución.

```takeaways
- Monta una carpeta del host para los checkpoints, y prueba un reinicio en un run corto.
- Lee los límites de la tolerancia a fallas en la ayuda de la flag de tu imagen. Hazlo antes de un run largo.
- Prueba una falla de motor en tu propia configuración antes de un run largo.
```

Sources: Miles main 08752a12 files miles/backends/fsdp_utils/checkpoint.py, miles/ray/rollout/rollout_executor.py, miles/rollout/data_source.py, tools/convert_fsdp_to_hf.py, docs/user-guide/training-backend.md, miles/utils/arguments.py, docs/advanced/fault-tolerance.md, miles/ray/placement_group.py, miles/backends/training_utils/checkpoint/io.py, miles/utils/test_utils/fault_injector.py, compared with miles/utils/arguments.py at main ee36bb2a of 2026-10-20; Miles release notes v0.1.2; Miles issue 3649; capture/gpu/out-gb10/engine-died-503.log; capture/gpu/out-gb10/resume-check.txt (live check, 2026-10-23).