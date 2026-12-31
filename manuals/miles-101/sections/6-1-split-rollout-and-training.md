# Separa rollout y entrenamiento entre GPU

> En muchas GPU, el rollout y el entrenamiento pueden correr en dispositivos separados, y un método de transferencia mueve los pesos entre ellos.

En una GPU, el entrenador y el motor se turnan, y la actualización de pesos es una copia dentro de la GPU. En muchas GPU tienes una elección. Mantén ambos lados en las mismas GPU, o dale a cada lado sus propias GPU y envía los pesos entre ellas.

Al terminar esta sección puedes elegir un placement y un método de transferencia de pesos para una ejecución en muchas GPU.

No podemos medir esto en nuestro único GB10. Esta página viene del código fuente y la documentación de Miles.

## Elige un placement

| Placement | Flag | GPU usadas | Cada lado espera al otro |
|---|---|---|---|
| Colocated | `--colocate` | la mayor entre las GPU del entrenador y las del rollout | sí, en cada paso |
| Split | sin `--colocate` | las GPU del entrenador más las del rollout | sí, salvo que corras entrenamiento async |

Define los tamaños con estas flags:

- `--actor-num-nodes` y `--actor-num-gpus-per-node` definen las GPU del entrenador.
- `--rollout-num-gpus` define las GPU del rollout en un layout split.
- `--rollout-num-gpus-per-engine` define cuántas GPU usa cada motor de rollout.

Empieza colocated. Separa solo cuando la fase de rollout tome la mayor parte del paso y tengas GPU para dársela. Un layout split deja GPU del entrenador ociosas durante el rollout, salvo que también corras entrenamiento async, como en [la sección 4.1](#s-run-rollout-and-training-at-once).

## Elige cómo se mueven los pesos

En un layout split, los pesos salen de las GPU del entrenador después de cada actualización. `--update-weight-transfer-mode` elige el método:

| Método | Qué hace | Necesita |
|---|---|---|
| `broadcast`, el por defecto | envía cada tensor por NCCL, uno por uno | nada extra |
| `broadcast_packed` | empaqueta cada bucket en un solo envío | el entrenador Megatron y un layout split |
| `p2p` | mueve los pesos por RDMA con Mooncake | Mooncake y una red RDMA |
| `disk-delta` | escribe solo los bytes cambiados a una carpeta compartida, y cada motor los carga | `--update-weight-disk-dir` |

Bajo `--colocate`, Miles usa en su lugar una copia dentro de la GPU, y el modo de transferencia no aplica.

## Elige el entrenador {#s-split-rollout-and-training-choose-the-trainer}

Este manual usa el entrenador FSDP, porque carga una carpeta de modelo de Hugging Face tal cual. Miles tiene otros dos entrenadores, y `--train-backend` elige uno:

| Entrenador | Entrada del modelo | Paralelismo de modelo | LoRA |
|---|---|---|---|
| `megatron`, el por defecto | un checkpoint Megatron `torch_dist`, convertido una vez desde la carpeta de Hugging Face | tensor, pipeline, context y expert parallel | sí |
| `fsdp` | la carpeta de Hugging Face | no. Divide los pesos y el estado del optimizer entre GPU data-parallel, y cada GPU aún corre capas enteras | no |
| `torchtitan` | la carpeta de Hugging Face, para los modelos que implementa torchtitan | tensor, pipeline, context y expert parallel | no |

Solo Megatron tiene: entrenamiento fully async con `--colocate`, tolerancia a fallas, entrenamiento MTP, y las revisiones del paso 0 de `--ci-test`. La documentación de Miles recomienda Megatron para modelos grandes y para jobs en muchos nodos.

**torch_dist:** el formato de checkpoint de Megatron. No depende del layout de paralelismo, así que puedes cambiar el layout después sin una nueva conversión.

Convierte un modelo una vez antes de la primera ejecución de Megatron. Las flags de arquitectura vienen del archivo de modelo de Miles para ese modelo, aquí `qwen3-4B`:

```bash
cd /root/miles
MODEL_ARGS=$(python3 miles/utils/external_utils/model_args_utils.py qwen3-4B)
PYTHONPATH=/root/Megatron-LM python3 tools/convert_hf_to_torch_dist.py $MODEL_ARGS --hf-checkpoint /root/lab/models/Qwen3-4B --save /root/lab/models/Qwen3-4B_torch_dist
```

Ejecuta estas líneas dentro del contenedor, con la carpeta de laboratorio montada como en [la sección 1.1](#s-run-grpo-on-one-gpu). Nuestro lanzador construye sola una ejecución FSDP. Para Megatron, empieza desde un lanzador de Miles para tu modelo, en la carpeta `scripts` del código fuente de Miles. No hemos ejecutado los entrenadores Megatron ni torchtitan en nuestro GB10. Solo ejecutamos la conversión a `torch_dist` para Qwen3-0.6B, y escribió la carpeta del checkpoint.

## Inicia una ejecución en más de un nodo

Todo nodo debe estar en un solo cluster de Ray antes de que Miles envíe el job. Los lanzadores de Miles lo hacen de una de dos formas:

- Un comando para cada rol de nodo. Un comando `worker` se une al cluster del nodo head y espera. Un comando `train` inicia el nodo head, espera todas las GPU y envía el job.
- Un comando en el nodo head, que se conecta a los otros hosts por ssh y los agrega al cluster.

Para usar un cluster de Ray que iniciaste tú mismo, define `MILES_SCRIPT_EXTERNAL_RAY=1`. El lanzador entonces omite su propio `ray start` y solo envía el job. Define `MASTER_ADDR` con la dirección del nodo head en cada nodo, para que Ray y el entrenador usen la interfaz de red correcta. Luego define el tamaño del entrenador con `--actor-num-nodes` y `--actor-num-gpus-per-node`.

[La sección 6.3](#s-survive-failures) lista un problema conocido de algunos lanzadores con un cluster de Ray propio. No hemos ejecutado Miles en más de un nodo.

## Qué medir después de la separación

- `perf/update_weights_time` contra `perf/step_time`. En muchas máquinas la transferencia ya no es una copia dentro de una GPU.
- El tiempo ocioso en cada lado, desde `perf/train_wait_time` y los timers de rollout.
- La brecha del entrenador contra el motor, como en [la sección 5.2](#s-check-the-first-step), tras la primera actualización con el nuevo método.

```takeaways
- Empieza colocated, y separa solo cuando el rollout tome la mayor parte del paso.
- Mantén broadcast hasta que la transferencia de pesos sea una porción grande del paso.
- Mide el tiempo de actualización y el tiempo ocioso en ambos lados después de una separación.
- Elige el entrenador antes de dimensionar el run, porque solo Megatron tiene paralelismo de modelo y LoRA.
```

Sources: Miles main 08752a12 files docs/user-guide/training-backend.md, docs/user-guide/launch-script.md, miles/utils/external_utils/command_utils/ray_backend/backend.py, miles/utils/lora/arguments.py, tools/convert_hf_to_torch_dist.py, scripts/models/qwen3-4B.py, miles/ray/placement_group.py, miles/utils/arguments.py, miles/backends/training_utils/weight_update/protocol.py, miles/backends/training_utils/weight_update/protocols/broadcast.py, miles/backends/training_utils/weight_update/protocols/delta.py, miles/backends/training_utils/metrics/perf.py, docs/advanced/disaggregated-rollout.md, docs/advanced/p2p-weight-transfer.md; capture/gpu/out-gb10/live-check-summary.txt (live check, 2026-10-23).