# Índice de incidentes

> Esta página lista cada issue que cita el manual, con su estado en 0.31.0.

Usa esta página para comprobar si un problema que ves es conocido.

Los estados son al 2026-10-22. Los números son de issues en el repositorio de vLLM.

## Issues

| Issue | Qué reporta | Estado | Página |
|---|---|---|---|
| 44740 | una estimación negativa de memoria de CUDA graphs con especulación MTP en el GB10, que hace la caché KV demasiado grande | abierto | [DGX Spark](#s-size-memory-on-a-dgx-spark) |
| 46307 | uso de memoria por encima de la parte de `--gpu-memory-utilization` durante el profile de arranque en el GB10, que detuvo el host | cerrado como obsoleto el 2026-10-22, sin arreglo | [DGX Spark](#s-size-memory-on-a-dgx-spark) |
| 52479 | un wake de nivel 2 desde sleep que no recarga el draft especulativo, así que no se acepta ningún token de draft | abierto | [rollouts de RL](#s-use-vllm-as-an-rl-rollout-engine) |
| 54623 | la familia Qwen3.5 nunca carga los KV scales del checkpoint, así que una caché KV FP8 corre con scale 1.0 | abierto | [caché KV FP8](#s-fit-more-users-with-an-fp8-kv-cache) |
| 57853 | una actualización de pesos enviada mientras el engine duerme provoca un segfault en el engine core | abierto | [rollouts de RL](#s-use-vllm-as-an-rl-rollout-engine) |
| 60333 | un loader de draft MTP descarta los KV scales FP8, y las capas de draft usan scale 1.0 | abierto | [caché KV FP8](#s-fit-more-users-with-an-fp8-kv-cache) |
| 58726 | carga lenta de pesos en el GB10, por copias por tensor desde el file map | abierto | [DGX Spark](#s-size-memory-on-a-dgx-spark) |
| 59770 | decode NVFP4 más lento para un modelo en el GB10 desde 0.29.0 | abierto | [troubleshooting](#s-troubleshoot-by-symptom) |
| 60174 | un token repetido después de un acierto de la caché de prefijos con especulación DFlash2 o DSpark en 0.30 y 0.31 | cerrado el 2026-10-22 | [troubleshooting](#s-troubleshoot-by-symptom) |
| 60262 | un fallo al arrancar cuando una caché KV FP8 escoge FlashInfer sin una compilación de kernels funcional | abierto | [troubleshooting](#s-troubleshoot-by-symptom) |
| 60830 | JSON inválido con especulación MTP y un schema JSON en un modelo | cerrado | [troubleshooting](#s-troubleshoot-by-symptom) |
| 60838 | `--mamba-block-size` no tiene efecto después de la eliminación del modo de caché Mamba `all` | abierto | [contextos largos](#s-serve-long-contexts-and-hybrid-models) |
| 61024 | el roadmap del proyecto para el Q4 2026, que lista la eliminación del model runner anterior | abierto | [Model Runner V2](#s-what-model-runner-v2-changed) |
| 61886 | offloading de KV que no depende del tamaño de paralelismo de tensores | abierto | [KV connectors](#s-how-kv-connectors-move-the-cache) |
| 59538 | una capa de compresión para transferencia y almacenamiento de KV | abierto | [KV connectors](#s-how-kv-connectors-move-the-cache) |
| 61229 | bloques KV liberados durante una lectura remota en el connector NIXL | abierto | [KV connectors](#s-how-kv-connectors-move-the-cache) |
| 58253 | una petición de un rol de reviewer, para aumentar la capacidad de revisión | abierto | [historia](#s-where-vllm-came-from) |
| 61698 | una petición de evals y benchmarks reproducibles que los contribuidores corren en sus propias GPUs | abierto | [historia](#s-where-vllm-came-from) |

## Nuestros propios incidentes

| Fecha | Máquina | Qué pasó | Página |
|---|---|---|---|
| 2026-10-22 | L4, GPU compartida | el arranque falló, porque una petición con una longitud máxima de 2,928 tokens necesitó ligeramente más caché KV de la que estaba libre | [arranque](#s-fix-out-of-memory-at-startup) |
| 2026-10-21 | GB10 | la primera carga de pesos de 56.93 GiB tomó 330 segundos | [DGX Spark](#s-size-memory-on-a-dgx-spark) |

Sources: vLLM issues 44740, 46307, 52479, 54623, 57853, 58253, 58726, 59538, 59770, 60174, 60262, 60333, 60830, 60838, 61024, 61229, 61698, and 61886 (fetched 2026-10-21, and the state of each again on 2026-10-22); capture/gpu/out-gb10/server-load-vllm.log.
