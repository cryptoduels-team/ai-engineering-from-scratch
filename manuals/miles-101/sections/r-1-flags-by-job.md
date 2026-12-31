# Flags por job

> Las flags de Miles que usa este manual, agrupadas por el trabajo que hacen.

La columna de valor da la configuración de nuestras ejecuciones de laboratorio donde la definimos. Un guion significa que nuestras ejecuciones no definieron la flag.

## Modelo y datos

| Flag | Nuestro valor | Qué define |
|---|---|---|
| `--hf-checkpoint` | la carpeta de Qwen3-0.6B | el modelo que carga el motor y el entrenador FSDP |
| `--prompt-data` | el archivo de entrenamiento de GSM8K | los prompts |
| `--input-key`, `--label-key` | `messages`, `label` | los campos de cada fila de datos |
| `--apply-chat-template` | on | envuelve cada prompt en el chat template del modelo |
| `--rollout-shuffle` | on | mezcla los prompts |

## Rollout

| Flag | Nuestro valor | Qué define |
|---|---|---|
| `--num-rollout` | 12, 24 o 48, y 4 en las ejecuciones de tamaño de modelo | el número de pasos |
| `--rollout-batch-size` | 32 | prompts por paso |
| `--n-samples-per-prompt` | 8 | respuestas por prompt |
| `--rollout-max-response-len` | 1024, y 256 en las ejecuciones de tamaño de modelo | el límite de respuestas en tokens |
| `--rollout-temperature` | 1 | la temperatura de muestreo |
| `--rollout-top-p`, `--rollout-top-k` | 0.95, 64 en una ejecución | el sampler, y sampling replay cuando se definen |
| `--rollout-num-gpus-per-engine` | 1 | GPU por motor |
| `--rollout-seed` | la semilla de la ejecución | la semilla de muestreo |
| `--partial-rollout` | - | continúa respuestas largas en un paso posterior |
| `--over-sampling-batch-size` | - | el batch de prompts nuevos cuando se acaban los grupos terminados |
| `--dynamic-sampling-filter-path` | - | el group filter |

## Reward y loss

| Flag | Nuestro valor | Qué define |
|---|---|---|
| `--rm-type` | `math` | el reward integrado |
| `--custom-rm-path` | - | tu propia función de reward |
| `--advantage-estimator` | `grpo` | el método de advantage |
| `--global-batch-size` | 256 | muestras por paso del optimizer |
| `--eps-clip`, `--eps-clip-high` | 0.2, 0.28 | el rango de clip de la actualización |
| `--kl-loss-coef`, `--kl-coef`, `--entropy-coef` | 0 | los términos de KL y entropía |
| `--lr` | 1e-6 | la learning rate, constante |
| `--use-tis`, `--tis-clip` | - | importance sampling truncado |
| `--use-rollout-routing-replay` | - | routing replay para modelos MoE |

## Placement y memoria

| Flag | Nuestro valor | Qué define |
|---|---|---|
| `--colocate` | on | entrenador y motor en la misma GPU, con offload |
| `--train-backend` | `fsdp` | el entrenador |
| `--actor-num-nodes`, `--actor-num-gpus-per-node` | 1, 1 | GPU del entrenador |
| `--sglang-mem-fraction-static` | 0.4, 0.25 en tres ejecuciones, 0.2 en una ejecución 4B | la porción del motor de la memoria GPU |
| `--offload-rollout-level` | el por defecto, `kv_cache` en una ejecución | lo que el motor devuelve entre fases |
| `--no-offload-rollout`, `--no-offload-train` | en dos ejecuciones y en una ejecución | mantener un lado cargado |
| `--update-weight-buffer-size` | 536870912 | el bucket de actualización de pesos, en bytes |
| `--update-weight-transfer-mode` | - | el método de transferencia de pesos en un layout split |

## Motor

| Flag | Nuestro valor | Qué define |
|---|---|---|
| `--sglang-attention-backend` | el por defecto, o `triton` o `flashinfer` | el kernel de atención del motor |
| `--sglang-enable-deterministic-inference` | en tres ejecuciones | kernels deterministas del motor |
| `--sglang-enable-metrics` | on | las métricas del motor |
| `--use-session-server` | - | sesiones token-in, token-out para agentes |
| `--use-miles-router` | - | el router de Python en vez del por defecto |

## Revisiones y depuración

| Flag | Nuestro valor | Qué define |
|---|---|---|
| `--seed` | la semilla de la ejecución | la semilla del entrenador |
| `--save-debug-event-data` | una carpeta por ejecución | los eventos de cada paso |
| `--save-debug-rollout-data`, `--load-debug-rollout-data` | - | guarda y reproduce muestras de rollout |
| `--debug-train-only`, `--debug-rollout-only` | - | corre un lado solo |
| `--check-weight-update-equal` | - | compara los pesos del motor y del entrenador tras la primera actualización |
| `--use-fault-tolerance`, `--ft-components` | - | tolerancia a fallas |
| `--save`, `--save-interval`, `--load` | - | checkpoints |

Sources: capture/gpu/miles_grpo.py; capture/gpu/out-gb10/engine-settings.txt; Miles arguments at main 08752a12.