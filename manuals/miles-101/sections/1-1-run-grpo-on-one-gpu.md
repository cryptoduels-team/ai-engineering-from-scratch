# Ejecuta GRPO en una GPU con la imagen radixark/miles

> Un contenedor, un modelo pequeño y un script lanzador te dan un paso GRPO registrado en una sola GPU en unos diez minutos.

Empezamos desde una carpeta vacía y terminamos con un paso GRPO completado, registrado en un archivo. El modelo es Qwen3-0.6B y los datos son GSM8K, así que la ejecución cabe en una GPU y cada paso toma unos minutos.

Al terminar esta sección puedes iniciar una ejecución de GRPO en una GPU. También puedes encontrar las líneas del log que prueban que el primer paso terminó.

**Nuestro resultado:** ejecutamos 12 pasos de Qwen3-0.6B en un GB10. El primer paso tardó 233 s y la mediana fue de 167 s.

```figure
id: fig-1-1
kind: flow
title: Un paso GRPO en una GPU
claim: Cada paso ejecuta rollout, puntuación, log probabilidades, entrenamiento y una actualización de pesos, en ese orden, en una GPU.
caption: Medianas de nuestro run de 48 pasos, hecho antes de agregar el guard de calor, así que no pudo ocurrir ninguna pausa. Qwen3-0.6B en un GB10. Los números siguen el orden de las flechas.
```

## Qué necesitas

Necesitas una GPU NVIDIA, Docker y el NVIDIA container toolkit. Ejecuta esta comprobación primero:

```bash
docker run --rm --gpus all radixark/miles:latest nvidia-smi --query-gpu=name,memory.total --format=csv
```

Deberías ver el nombre de tu GPU. Si Docker dice que no puede seleccionar un device driver, instala el NVIDIA container toolkit y reinicia Docker.

```listing
title: la comprobación de GPU en nuestra máquina
source: capture/gpu/out-gb10/gpu-check.txt
lang: text
note: El GB10 comparte un solo pool de memoria entre la CPU y la GPU, así que reporta sin memoria GPU separada.
---
name, memory.total [MiB]
NVIDIA GB10, [N/A]
```

Nuestra GPU fue un DGX Spark GB10 con 128 GB de memoria compartida. No probamos una tarjeta más pequeña. [La sección 2.1](#s-pick-a-model-size) cubre el tamaño del modelo y la memoria.

## Trae la imagen y registra lo que trajiste {#s-run-grpo-on-one-gpu-pull-the-image-and-record-what-you-pulled}

La etiqueta `latest` se mueve. Registra el digest de la imagen y el commit de Miles antes de la ejecución, para poder comparar runs después.

```bash
docker pull radixark/miles:latest
docker image inspect --format "{{index .RepoDigests 0}} {{.Architecture}}" radixark/miles:latest
docker run --rm --entrypoint git radixark/miles:latest -C /root/miles log -1 --format="%h %cs %s"
docker run --rm --entrypoint /opt/sglang/bin/python3 radixark/miles:latest -c "import sglang;print(sglang.__version__)"
```

```listing
title: la imagen que ejecutamos
source: capture/gpu/out-gb10/image-identity.txt
lang: text
note: El digest, la arquitectura de CPU, el commit de Miles y la versión de SGLang dentro de la imagen.
---
radixark/miles@sha256:c64fa344e3a86715f03c0a1b6a422c474e0035355591a2f6da87bf52a74c52da arm64
08752a1283 2026-10-15 fix(ci): keep host networks out of the builder disk cleanup (#4130)
0.5.22.dev46+g7b6993a
```

La imagen está construida para `arm64` y `amd64`. Trae su propia compilación de SGLang, que es el motor de rollout. Usa esa compilación y no instales otro SGLang dentro de la imagen.

## Crea una carpeta de laboratorio

El contenedor lee el script lanzador, el modelo y los datos desde una carpeta que montas en `/root/lab`. Créala y descarga dentro de ella el script lanzador de este manual:

```bash
mkdir -p ~/miles-lab/runs ~/.cache/huggingface
curl -fsSL -o ~/miles-lab/miles_grpo.py https://raw.githubusercontent.com/rohitg00/ai-engineering-from-scratch/main/manuals/miles-101/capture/gpu/miles_grpo.py
```

Si tienes un clon de este repositorio, ejecuta `cp manuals/miles-101/capture/gpu/miles_grpo.py ~/miles-lab/` desde su raíz en su lugar. La segunda carpeta es la cache de modelos que monta la ejecución. Si no existe, Docker la crea como root, y las descargas posteriores en el host fallan.

El lanzador descarga `Qwen/Qwen3-0.6B` y el dataset `zhuzilin/gsm8k` en la carpeta en su primera ejecución. Luego construye el comando de Miles y lo inicia.

## Lee las configuraciones que usa el lanzador

El lanzador pasa 36 flags a Miles. La mayoría conserva sus valores por defecto. Estas son las que dan forma a la ejecución:

| Bandera | Valor | Qué decide |
|---|---|---|
| `--colocate` | on | el entrenador y el motor de rollout comparten la única GPU y se turnan |
| `--train-backend` | `fsdp` | el entrenador usa PyTorch FSDP. Megatron, el entrenador por defecto de Miles, necesita primero una conversión de checkpoint |
| `--rollout-batch-size` | 32 | prompts por paso |
| `--n-samples-per-prompt` | 8 | respuestas por prompt, que forman un grupo |
| `--global-batch-size` | 256 | muestras por paso del optimizer, que son 32 por 8 |
| `--rollout-max-response-len` | 1024 | la respuesta más larga, en tokens |
| `--rm-type` | `math` | el reward es 1 para una respuesta final correcta y 0 en cualquier otro caso |
| `--sglang-mem-fraction-static` | 0.4 | la porción de memoria GPU que el motor de rollout guarda para pesos y la KV cache |

**Group:** las respuestas que un prompt obtiene en un paso. GRPO puntúa cada respuesta contra el reward medio de su grupo.

El rollout batch size cuenta prompts, y el global batch size cuenta muestras. Con 32 prompts y 8 respuestas cada uno, un rollout da 256 muestras, así que cada paso hace una actualización del optimizer.

## Agrega flags a una ejecución {#s-run-grpo-on-one-gpu-add-flags-to-a-run}

El lanzador lee sus configuraciones desde variables de entorno. Define cada una con `-e` en la línea de `docker run`:

| Variable | Por defecto | Qué define |
|---|---|---|
| `MILES_NUM_ROLLOUT` | 12 | el número de pasos |
| `MILES_RUN` | `plain` | el nombre de la ejecución, que nombra la carpeta de los eventos del paso bajo `runs/` |
| `MILES_SEED` | sin definir | la semilla del entrenador y la semilla del rollout |
| `MILES_MODEL` | `Qwen3-0.6B` | el modelo Qwen que descarga el lanzador |
| `MILES_EXTRA_ARGS` | vacía | más flags de Miles, agregados después de los 36 flags del lanzador |

Cada receta de este manual agrega sus flags con `MILES_EXTRA_ARGS`. Por ejemplo, esta línea agrega las configuraciones de top-p y top-k de [la sección 4.4](#s-lower-the-logprob-gap):

```bash
-e MILES_EXTRA_ARGS="--rollout-top-p 0.95 --rollout-top-k 64"
```

Cuando un flag está en el lanzador y también en `MILES_EXTRA_ARGS`, gana el valor de `MILES_EXTRA_ARGS`, porque Miles conserva el último valor. Nuestras ejecuciones con una fracción de memoria del motor de 0.25 la definen así. Hay una excepción. Con `MILES_TRUE_ON_POLICY=1`, el lanzador agrega sus flags de true on-policy después de `MILES_EXTRA_ARGS`, así que esos flags ganan. Define los attention backends de ese modo con `MILES_SGLANG_ATTENTION` y `MILES_FSDP_ATTENTION` en su lugar.

## Inicia la ejecución

Ejecuta el contenedor con la GPU, la carpeta de laboratorio y tu cache de modelos montados:

```bash
cd ~/miles-lab
docker run --rm --name miles-plain --gpus all --ipc=host --shm-size 32g --ulimit memlock=-1 \
  -v "$HOME/miles-lab:/root/lab" -v "$HOME/.cache/huggingface:/root/.cache/huggingface" \
  -e MILES_NUM_ROLLOUT=12 -e MILES_RUN=plain \
  radixark/miles:latest python /root/lab/miles_grpo.py > runs/plain.log 2>&1
```

Nuestra ejecución de 12 pasos tomó 35 minutos en el GB10, desde la primera línea del log hasta la última. Inicia el watchdog de [la sección 1.2](#s-add-a-watchdog) en una segunda terminal antes de dejar la ejecución solo.

Para terminar una ejecución antes, detén su contenedor desde otra terminal:

```bash
docker stop miles-plain
```

Dale a cada ejecución su propio nombre de contenedor, `MILES_RUN` y archivo de log, para que dos ejecuciones nunca compartan un log.

## Lee las líneas de arranque

Abre el log en otra terminal con `tail -f runs/plain.log`. La ejecución inicia Ray, luego el motor de rollout, luego el entrenador. Estas líneas te dicen que cada parte arrancó:

```listing
title: el arranque de un run colocitado
source: capture/gpu/out-gb10/plain-first-step.log
lang: text
note: Tres líneas de nuestro run de 12 pasos. El medio de cada línea larga está cortado.
---
[2026-10-17 15:53:16.726 launcher] common.py:290 - EXEC: export PYTHONUNBUFFERED=1 && ray start --head --node-ip-address 127.0.0.1 --num-gpus 1 …
(CommandActor pid=2546) [2026-10-17 15:54:38] Load weight end. elapsed=5.85 s, type=Qwen3ForCausalLM, avail mem=94.82 GB, mem usage=1.40 GB.
(CommandActor pid=2546) [2026-10-17 15:54:40] KV Cache is allocated. dtype: torch.bfloat16, #tokens: 345645, K size: 18.46 GB, V size: 18.46 GB
```

El motor cargó 1.40 GB de pesos y guardó espacio para 345,645 tokens de KV cache. Un paso necesita hasta 256 respuestas de 1,024 tokens cada una, más sus prompts.

Si no aparece una línea `KV Cache is allocated` en cinco minutos, el motor de rollout no arrancó. Lee las líneas de arriba para buscar un `Error` o un `AssertionError`, y mira [la sección 7.1](#s-troubleshoot-by-symptom).

## Encuentra el primer paso terminado

Un paso termina cuando el entrenador registra una línea `step 0` y una línea `perf 0`. Búscalas:

```bash
grep -c " - step [0-9]*: {" runs/plain.log
```

El conteo es el número de pasos terminados. Nuestro primer paso registró estas líneas:

```listing
title: el primer paso, del rollout a los timers
source: capture/gpu/out-gb10/plain-first-step.log
lang: text
note: Cada línea está cortada a los campos que usa esta sección.
---
(FSDPTrainRayActor pid=2551) [2026-10-17 15:56:48.271 actor_cell00000_rank00000] log_utils.py:125 - rollout 0: {'rollout/response_lengths': 739.92578125, … 'rollout/raw_reward': 0.62890625, …
(FSDPTrainRayActor pid=2551) [2026-10-17 15:58:15.687 actor_cell00000_rank00000] log_utils.py:554 - step 0: { … 'train/train_rollout_logprob_abs_diff': 0.015336457639932632, …
(FSDPTrainRayActor pid=2551) [2026-10-17 15:58:15.688 actor_cell00000_rank00000] perf.py:56 - perf 0: {'perf/sleep_time': 2.1116080284118652, … 'perf/update_weights_time': 0.6647534370422363, … 'perf/step_time': 233.29494333267212, …
```

En esta ejecución de 12 pasos, el primer paso tomó 233 s y el paso mediano tomó 167 s. En un paso típico, el rollout tomó 57 s y la fase de entrenamiento tomó 105 s. De eso, 25 s computó log probabilidades. La actualización de pesos del entrenador al motor tomó 0.65 s.

Las dos figuras de esta página usan nuestra ejecución de 48 pasos con la misma configuración. Su paso mediano fue 152.6 s y su rollout mediano 47.5 s. Sus pasos posteriores escribieron respuestas más cortas, así que sus medianas son más bajas.

[La sección 1.3](#s-read-your-first-ten-steps) explica cómo leer estos números sobre los primeros diez pasos.
```figure
id: fig-1-1b
kind: chart
title: A dónde va el tiempo de un paso
claim: El entrenamiento y el rollout toman casi todo un paso, y los traspasos toman unos 2 s.
caption: Segundos medianos por fase en nuestro run de 48 pasos, hecho antes de agregar el guard de calor. La pasada de log-probabilidad y el paso de gradiente forman la fase de entrenamiento.
```


```takeaways
- Registra el digest de la imagen y el commit de Miles antes de cada run.
- Define el rollout batch en prompts y el global batch en muestras.
- Espera la línea de la KV cache antes de confiar en que el motor arrancó.
- Cuenta los pasos terminados con las líneas step del log.
```

Sources: capture/gpu/miles_grpo.py; capture/gpu/out-gb10/gpu-check.txt; capture/gpu/out-gb10/image-identity.txt; capture/gpu/out-gb10/plain-first-step.log; capture/gpu/summary/miles-gb10-lab.json (runs.plain); Miles arguments at main 08752a12.