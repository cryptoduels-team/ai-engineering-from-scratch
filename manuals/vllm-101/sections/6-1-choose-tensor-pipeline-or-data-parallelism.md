# Elige paralelismo de tensores, de pipeline, o de datos

> El paralelismo de tensores divide un modelo que no cabe, y el paralelismo de datos copia un modelo que sí cabe.

Una GPU no basta. Al terminar esta sección puedes elegir el layout de paralelismo a partir de un árbol de decisiones corto.

## Responde tres preguntas

| Pregunta | Si sí | Si no |
|---|---|---|
| ¿El modelo cabe en una GPU, con espacio para la caché KV que necesitas? | Usa paralelismo de datos: una copia completa por cada GPU, `--data-parallel-size N`. La salida crece con el conteo de copias. | Divide el modelo entre GPUs. La siguiente pregunta decide dónde. |
| ¿El modelo dividido cabe dentro de una máquina? | Mantén la división dentro de la máquina. La siguiente pregunta elige el layout. | Agrega paralelismo de pipeline entre máquinas, como dice la lista debajo de la tabla. |
| ¿Las GPUs tienen NVLink, y el conteo de GPUs divide el modelo de forma pareja? | Usa paralelismo de tensores, `--tensor-parallel-size N`. | Usa paralelismo de pipeline dentro de la máquina, `--pipeline-parallel-size N`. |

Cuando el modelo necesita más de una máquina:

- Fija `--pipeline-parallel-size` al número de máquinas, y `--tensor-parallel-size` a las GPUs de cada máquina.
- El tamaño de paralelismo de tensores debe dividir el conteo de cabezas de atención del modelo.
- Si las GPUs de cada máquina no lo dividen, usa `--tensor-parallel-size 1` y fija el tamaño de pipeline al conteo total de GPUs.

```figure
id: fig-6-1
kind: decision
title: tres preguntas
claim: Tres preguntas eligen el layout, y dentro de una máquina el enlace entre GPUs y la división eligen paralelismo de tensores o de pipeline.
caption: Empieza arriba y sigue la respuesta. De la documentación de vLLM en v0.31.0.
```

## Sepa cuánto cuesta cada layout

| Layout | Qué divide | Comunicación | Mejor para |
|---|---|---|---|
| Tensores | cada capa entre GPUs | después de cada capa, así que necesita un enlace rápido como NVLink | un modelo demasiado grande para una GPU, dentro de una máquina |
| Pipeline | las capas en etapas en distintas GPUs | una vez por cada frontera de etapa | un modelo demasiado grande para una máquina, o GPUs en una máquina sin NVLink |
| Datos | nada, cada GPU guarda una copia completa | ninguna entre copias | más salida de un modelo que cabe |
| Expertos | los expertos de un modelo mixture-of-experts | antes y después de las capas de expertos | modelos MoE grandes, cubierto en [la página de MoE](#s-serve-moe-models-with-expert-parallelism) |

El paralelismo de tensores también divide los pesos y la caché KV, así que cada GPU tiene más espacio para la caché. Cuando los pesos llenan la mayor parte de una GPU, dos GPUs pueden contener varias veces el pool KV de una.

## Comprueba el enlace entre GPUs

El paralelismo de tensores envía datos después de cada capa. En GPUs unidas solo por PCIe, como dos L4 en un host, ese tráfico puede costar más de lo que la división ahorra. La documentación de vLLM sugiere paralelismo de pipeline en una máquina así, porque solo envía datos en las fronteras de etapa. El paralelismo de pipeline también acepta un conteo de GPUs que no divide el modelo de forma pareja. Mide los layouts entre sí en una máquina así antes de elegir.

Sin medir en nuestro hardware. No hemos corrido vLLM en dos L4 con paralelismo de tensores ni de datos.

## Arranca una segunda máquina

vLLM corre un servidor a través de máquinas con Ray, el valor por defecto para más de una máquina, o con su propio lanzador multiproceso. No corrimos ninguno de los dos. Los pasos siguientes vienen de la documentación de vLLM 0.31.0, para dos máquinas con 8 GPUs cada una.

Primero, comprueba que las GPUs puedan hablar entre sí. La guía de troubleshooting de vLLM tiene un script de prueba corto que corre llamadas all-reduce de NCCL y Gloo. Guárdalo como `test.py` en cada máquina. Ejecútalo en ambas máquinas a la vez, con `NODE_RANK=0` en la primera máquina y `NODE_RANK=1` en la segunda:

```bash
NCCL_DEBUG=TRACE torchrun --nnodes 2 --nproc-per-node 8 \
  --rdzv_backend=static --rdzv_endpoint=<head-ip>:29400 \
  --node-rank $NODE_RANK test.py
```

 Cuando la red y los drivers funcionan, cada proceso imprime cuatro líneas de éxito, la primera de ellas `PyTorch NCCL is successful!`. El texto de la guía nombra una línea diferente, así que confía en las líneas que imprime el script.

**Con Ray.** El repositorio de vLLM tiene un script `run_cluster.sh` que arranca la imagen de vLLM y un nodo Ray en cada máquina. Dale a cada máquina su propio `VLLM_HOST_IP`, en una red privada. En la primera máquina, corre:

```bash
bash run_cluster.sh vllm/vllm-openai:v0.31.0 <head-ip> --head ~/.cache/huggingface -e VLLM_HOST_IP=<head-ip>
```

En la segunda máquina, corre:

```bash
bash run_cluster.sh vllm/vllm-openai:v0.31.0 <head-ip> --worker ~/.cache/huggingface -e VLLM_HOST_IP=<worker-ip>
```

Mantén ambas shells abiertas, porque cerrar una detiene el cluster. Luego, dentro de un contenedor, comprueba que Ray vea cada nodo y cada GPU:

```bash
ray status
```

Arranca el servidor en una sola máquina. Usa las GPUs de todas las máquinas:

```bash
vllm serve Qwen/Qwen3-30B-A3B-Instruct-2507 \
  --tensor-parallel-size 8 --pipeline-parallel-size 2 \
  --distributed-executor-backend ray
```

**Sin Ray.** Corre `vllm serve` en ambas máquinas con el mismo modelo y los mismos tamaños. Agrega `--nnodes 2 --node-rank 0 --master-addr <head-ip>` en la primera máquina. Agrega `--nnodes 2 --node-rank 1 --master-addr <head-ip> --headless` en la segunda máquina, que entonces corre workers y ningún API server.

El tráfico entre las máquinas no está cifrado, y puede correr código en el otro lado. Mantenlo en una red privada a la que las máquinas no confiables no puedan llegar.

## Cuenta los procesos

Con paralelismo de datos, vLLM arranca un engine core por cada copia, y un coordinador que los mantiene al día. Con paralelismo de tensores, arranca un worker por cada GPU bajo un solo engine core. [La página de procesos](#s-why-vllm-runs-three-kinds-of-process) da el conteo.

## Usa paralelismo de contexto para prompts muy largos

Para prompts de cientos de miles de tokens, vLLM puede dividir una secuencia entre GPUs con paralelismo de contexto de prefill y de decode. Úsalo solo cuando una petición larga sea el problema, no cuando muchas sean cortas.

```takeaways
- Usa paralelismo de datos cuando el modelo cabe, y paralelismo de tensores cuando no cabe.
- Agrega paralelismo de pipeline para pasar de una máquina, y corre la prueba de NCCL primero.
- Dentro de una máquina, usa paralelismo de pipeline cuando las GPUs no tengan NVLink.
- En GPUs sin un enlace rápido, mide paralelismo de tensores contra paralelismo de datos.
```

Sources: the vLLM source at v0.31.0 (vllm/config/parallel.py, vllm/engine/arg_utils.py, examples/ray_serving/run_cluster.sh), vLLM documentation at v0.31.0 (docs/serving/parallelism_scaling.md, docs/usage/troubleshooting.md, docs/serving/distributed_troubleshooting.md, docs/serving/data_parallel_deployment.md, docs/serving/context_parallel_deployment.md).