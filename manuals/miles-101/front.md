# Cómo leer este manual

> Este manual pone un run de GRPO en una GPU primero, y luego muestra cómo dimensionarlo, comprobarlo, y arreglarlo.

## Lo que ejecutas en los primeros 30 minutos

Cinco comandos inician un run de reinforcement learning en una GPU. Son los mismos comandos de [la sección 1.1](#s-run-grpo-on-one-gpu), que explica cada uno. Un modelo pequeño aprende matemáticas de primaria, y el log muestra su reward subir. El cuarto comando mantiene su terminal ocupada hasta que el run termina. Mientras corre, inicia el watchdog de [la sección 1.2](#s-add-a-watchdog) en una segunda terminal, porque un run cuyo engine muere no se detiene solo.

```bash
docker pull radixark/miles:latest
mkdir -p ~/miles-lab/runs ~/.cache/huggingface && curl -fsSL -o ~/miles-lab/miles_grpo.py https://raw.githubusercontent.com/rohitg00/ai-engineering-from-scratch/main/manuals/miles-101/capture/gpu/miles_grpo.py
cd ~/miles-lab
docker run --rm --name miles-plain --gpus all --ipc=host --shm-size 32g --ulimit memlock=-1 -v "$HOME/miles-lab:/root/lab" -v "$HOME/.cache/huggingface:/root/.cache/huggingface" -e MILES_NUM_ROLLOUT=12 -e MILES_RUN=plain radixark/miles:latest python /root/lab/miles_grpo.py > runs/plain.log 2>&1
grep -o "'rollout/raw_reward': [0-9.]*" runs/plain.log
```

## Lo que puedes hacer después de este manual

Puedes servir un modelo y sabes qué es un reward. Quieres entrenar un modelo con reinforcement learning, y quieres saber qué ajustes importan antes de rentar un cluster.

Después del manual, puedes:

- Ejecutar GRPO en una GPU y leer los primeros diez steps.
- Detener un run que sigue corriendo después de que su rollout engine murió.
- Elegir un tamaño de modelo que le quepa al training y al rollout en una GPU.
- Comprobar que un run es correcto, y no solo que corre.
- Encontrar la causa de un run fallido desde su primer síntoma.

## Lo que encontramos

Cada resultado en este manual viene de runs en una máquina, así que cada página dice hasta dónde llega el resultado. Cinco resultados cambian lo que haces:

- Un run cuyo engine muere sigue corriendo y nunca falla. En nuestra máquina registró 200,533 errores en 63 minutos. Inicia cada run con un watchdog ([la sección 1.2](#s-add-a-watchdog)).
- En una máquina de 128 GB, un modelo 1.7B cabe para steps cortos de 256 tokens. Un modelo 4B no ([la sección 2.1](#s-pick-a-model-size)).
- La weight update entre el trainer y el engine toma menos de un percent de un step. Ajusta training y rollout primero ([la sección 2.4](#s-size-the-weight-update)).
- La inference determinista hace que el engine se repita. No baja la brecha entre el trainer y el engine ([la sección 4.5](#s-use-deterministic-inference)).
- Una máquina que pausa por calor agrega tiempo que no es trabajo. Compara runs en los mismos números de step, y deja fuera los steps que una pausa tocó ([la sección 5.3](#s-repeat-a-run)).

## Cómo lo probamos {#s-front-how-we-tested-it}

Ejecutamos cada comando en un NVIDIA DGX Spark, con un chip GB10 y 128 GB de memoria que el CPU y la GPU comparten. El modelo fue Qwen3-0.6B, y los datos fueron GSM8K. Las notas del lab en la parte de referencia dan la imagen, las versiones, las seeds, y las tablas completas.

Nuestro GB10 se calentó bajo horas de carga, así que un script pequeño lo cuidó. Tres términos vienen de ese script, y muchos números de tiempo en este manual dependen de ellos:

**Heat guard:** un script que pausa el container de Miles cuando la GPU llega a 84 C, y lo reanuda al enfriarse. [La sección 1.2](#s-add-a-watchdog-guard-the-gpu-heat) muestra cómo ejecutarlo.

**Pause:** el tiempo que el heat guard mantiene el container quieto. Una pausa agrega wall-clock time a la fase en la que cae.

**Clean step:** un step cuya ventana de tiempo medida no se solapó con ninguna pausa. Reportamos tiempos de clean steps, o de runs hechos antes de agregar el heat guard. [Las notas del lab](#s-ref-lab-notes) dan la regla exacta.

Miles está hecho para runs grandes de mixture-of-experts en muchas GPUs. Una GPU no puede mostrar todo eso. Cada página dice qué medimos y qué solo pudimos leer en el fuente.

La visión general de un step de Miles está en [la guía Inside Miles](https://rohitghumare.com/guides/inside-miles). El loop colocated está en [SGLang 101, sección 7.2](https://aiengineeringfromscratch.com/manual-sglang-101.html#s-sglang-as-an-rl-rollout-engine). Este manual no los repite.

## Cómo se ordenan las partes

```parts
```

Sources: manual.json; capture/gpu/heat-guard.sh; capture/gpu/out-gb10/image-identity.txt; capture/gpu/out-gb10/engine-died-count.txt; capture/gpu/out-gb10/ray-oom-4b-lowmem.log; capture/gpu/miles_grpo.py; capture/gpu/summary/miles-gb10-lab.json.