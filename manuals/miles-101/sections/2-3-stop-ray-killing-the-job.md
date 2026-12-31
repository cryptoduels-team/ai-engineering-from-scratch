# Evita que Ray mate el trabajo en memoria unificada

> En un GB10, la GPU y el host comparten una sola memoria, así que un kill de memoria de Ray ahí avisa de una máquina cerca de llenarse.

Nuestra ejecución de Qwen3-4B terminó su primer rollout. Luego se detuvo en la fase de entrenamiento de ese paso, 15 minutos después de iniciar. El log no tiene ningún error de CUDA out-of-memory. Ray había detenido el entrenador porque el nodo estaba casi lleno.

Al terminar esta sección puedes reconocer un kill de memoria de Ray y reducir la memoria que necesita la ejecución.

**Nuestro resultado:** Ray detuvo nuestro entrenador 4B dos veces, con el nodo en 115.86 y luego 119.18 de 121.69 GB. Las dos paradas fueron presión de memoria real.

## Lee el mensaje del kill

Busca `OutOfMemoryError` en el log antes de cambiar nada. Un kill de memoria de Ray nombra el nodo, no una GPU:

```listing
title: Ray detiene el entrenador de un run de Qwen3-4B
source: capture/gpu/out-gb10/ray-oom-4b.log
lang: text
note: La primera línea da la porción de memoria del nodo en uso. La tabla lista los procesos más grandes. La última línea nombra las dos configuraciones que controlan el kill.
---
(TrainerController pid=2656) ray.exceptions.OutOfMemoryError: 1 worker(s) were killed due to the node running low on memory. Memory on the node (IP: 172.17.0.3, ID: 08904870a17c5413c623abfc21db2e7fcfdc39d5be90e997b2391f37) was 115.86GB / 121.69GB (0.952127)
(TrainerController pid=2656) Top 10 memory users: PID	MEM(GB)	COMMAND
(TrainerController pid=2656) 2657	36.77	ray::FSDPTrainRayActor.train
(TrainerController pid=2656) 3402	2.73	sglang::scheduler
(TrainerController pid=2656) 2650	1.33	ray::RolloutExecutor
To adjust the kill threshold, set the environment variable `RAY_memory_usage_threshold` when starting Ray. To disable worker killing, set the environment variable `RAY_memory_monitor_refresh_ms` to zero.
```

El nodo tenía 115.86 GB de 121.69 GB, es decir, 95.2 por ciento. El proceso del entrenador, por sí solo, tenía 36.77 GB. El resto de la memoria usada no aparecía en la lista de procesos.

## Por qué esto pasa en un GB10

En un GB10, la CPU y la GPU usan un solo pool de memoria. Ray lee la memoria de todo el nodo, así que las asignaciones de la GPU cuentan en el número que Ray vigila. Esas asignaciones son los pesos del modelo, el estado del optimizer y la caché KV. Esa es nuestra explicación de la memoria que la lista de procesos no muestra. No medimos cómo se divide.

Ese número es real. Cuando llega a 100 por ciento, la máquina se queda sin memoria para nadie. Por eso un kill de Ray a 95 por ciento es una advertencia de que la ejecución no cabe, y no una falsa alarma.

```figure
id: fig-2-3
kind: layers
title: Ray lee una sola memoria para todo el GB10
claim: En un GB10, Ray lee una memoria para todo el nodo, así que su kill significa que la máquina está cerca de llenarse.
caption: La memoria que Ray leyó al detener el primer run de 4B, dibujada como una barra.
```

## Baja la memoria que necesita la ejecución

Cambia la ejecución, no al vigilante:

1. Usa un modelo más pequeño. En nuestro GB10, solo un modelo más pequeño pasó del kill.
2. Baja el trabajo por paso. Usa menos prompts, menos respuestas por prompt o respuestas más cortas. No probamos esto en 4B.
3. Baja la memoria del motor. `--sglang-mem-fraction-static` define la porción de memoria GPU que toma el motor de rollout. En nuestra prueba de 4B, 0.2 en lugar de 0.4 no evitó el kill.

El log también nombra `RAY_memory_usage_threshold`. No lo subas en memoria unificada. Un umbral más alto deja que el nodo se acerque más a llenarse. Y si el nodo se queda sin memoria, el sistema operativo puede detener cualquier proceso de la máquina. No queda ningún mensaje de Ray que leer.

Ejecutamos el mismo trabajo de Qwen3-4B otra vez, con `--sglang-mem-fraction-static 0.2` y el umbral por defecto de Ray. Ray lo detuvo de nuevo, a 119.18 GB. El proceso del entrenador tenía 36.75 GB, casi lo mismo que en la primera ejecución. Así que la porción menor del motor no hizo espacio. [La sección 2.1](#s-pick-a-model-size) muestra cómo elegir un tamaño de modelo que cabe.

```takeaways
- Lee la línea de OutOfMemoryError de Ray antes de cambiar nada.
- En memoria unificada, trata un kill de memoria de Ray como una escasez real.
- Usa un modelo más pequeño o menos trabajo por paso. Deja el umbral de Ray en su defecto.
```

Sources: capture/gpu/out-gb10/ray-oom-4b.log; capture/gpu/out-gb10/ray-oom-4b-timing.txt; capture/gpu/out-gb10/ray-oom-4b-lowmem.log; capture/gpu/summary/miles-gb10-lab.json (excluded.e4-4b); Ray memory monitor message in the e4-4b run log.