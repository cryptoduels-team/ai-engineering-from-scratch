---
id: ray-oom-unified-memory
title: Ray stops the trainer on unified memory
card: scenarios
kind: incident
level: 3
roles: [inference-engineer, ai-evaluation-reliability-engineer]
rounds: [debugging, ml-depth]
tags: [rl, ray, unified-memory, gb10, oom, miles]
minutes: 20
lessons: []
manuals: [miles-101#s-stop-ray-killing-the-job, miles-101#s-memory-on-unified-memory, miles-101#s-pick-a-model-size, vllm-101#s-size-memory-on-a-dgx-spark]
practice: []
cheatsheet: []
related: [scenarios/dead-engine-and-watchdog]
updated: 2026-11-03
system:
  version: Miles main 08752a12 with its own SGLang 0.5.22 build
  model: Qwen/Qwen3-4B
  hardware: un GB10 con 128 GB de memoria unificada
source:
  - manuals/miles-101/capture/gpu/out-gb10/ray-oom-4b-timing.txt
  - manuals/miles-101/capture/gpu/out-gb10/ray-oom-4b.log
  - manuals/miles-101/capture/gpu/out-gb10/ray-oom-4b-lowmem.log
  - manuals/miles-101/capture/gpu/out-gb10/frac-low-kv.txt
  - manuals/miles-101/sections/2-1-pick-a-model-size.md
  - manuals/miles-101/sections/2-3-stop-ray-killing-the-job.md
---

## Situación

Un equipo entrena con GRPO en una GB10. Sus corridas con un modelo 0.6B funcionan, así que se mueven a `Qwen/Qwen3-4B` para mejores rewards. La ejecución arranca, carga el trainer, carga el engine, y termina su primer rollout. Luego se para en la fase de entrenamiento de ese mismo paso, unos 15 minutos después del arranque. El log no tiene error de CUDA out-of-memory.

El ingeniero on-call encuentra un mensaje de Ray que nombra el nodo, no una GPU, y lista tres procesos. El plan en el ticket tiene dos pasos: subir el umbral de memoria de Ray, y darle al engine una fracción de memoria más pequeña para que el trainer tenga más espacio. Una segunda ejecución con la fracción en 0.2 muere igual.

## Evidencia

- [tres timestamps del log de la corrida fallida](evidence/run-timeline.txt)
- [el mensaje de Ray que detuvo al trainer](evidence/ray-kill.txt)
- [la misma corrida con la porción de memoria del engine bajada de 0.4 a 0.2](evidence/smaller-engine-share.txt)
- [la estimación del estado del trainer por tamaño de modelo, y lo que pasó en la GB10](evidence/estimate-table.txt)
- [lo que le hizo una porción de engine muy pequeña al pool y al tiempo de rollout](evidence/engine-share-cost.txt)

## Preguntas

1. El log no tiene error de CUDA out-of-memory. Lee la línea del kill: ¿qué componente detuvo al trainer, qué midió, y sobre qué?
2. Los tres procesos listados contienen mucho menos que el total del nodo. ¿Dónde está el resto, y por qué una lista de procesos no puede mostrarlo?
3. La segunda ejecución bajó la porción del engine de 0.4 a 0.2 y murió a un total de nodo más alto. ¿Qué te dice eso sobre adónde fue la memoria?
4. Subir el umbral de Ray es un fix común en una máquina con una GPU separada. ¿Por qué es el fix equivocado aquí?
5. Estima el estado del trainer de un modelo 4B con mixed precision y un optimizer Adam, y escoge el modelo más grande que cabe en esta máquina.
6. ¿Qué cuesta una porción de engine muy pequeña, y qué línea en el log del engine te lo dice antes de que la ejecución arranque?

## Recorrido

La línea de tiempo da la forma. El launcher arrancó a las 05:58, el trainer registró `rollout 0` unos seis minutos después, y la línea de tolerancia a fallos reportó `phase=fail` para la función de train después de 629.7 s. Así que el engine generó un paso completo de respuestas, y el trainer murió mientras entrenaba con ellas. Esa es la fase que contiene la mayor memoria.

El segundo listado es un memory kill de Ray, no un error de CUDA. El monitor de memoria de Ray midió todo el nodo y leyó 115.86 GB de 121.69 GB en uso, que el mensaje mismo da como 0.952127. La tabla debajo da 36.77 GB para el trainer, 2.73 GB para el planificador del engine y 1.33 GB para el rollout executor. El resto de la memoria en uso no está en la lista de procesos. En una GB10 la CPU y la GPU usan un solo pool de memoria, así que las asignaciones de GPU, los pesos del modelo, el estado del optimizer y la cache KV, cuentan en el número que Ray vigila. Una lista de procesos muestra el lado host de cada proceso y no puede mostrar esa parte.

El tercer listado es la segunda ejecución. Con la porción del engine en 0.2 el nodo alcanzó 119.18 GB antes del kill, más alto que antes, y el proceso del trainer contenía 36.75 GB, casi lo mismo que los 36.77 GB de la primera ejecución. Una porción de engine más pequeña no hizo espacio, porque el lado del trainer es lo que no cabe.

La tabla de estimación dice por qué. El fine-tuning completo con Adam y mixed precision mantiene unos 16 bytes por cada parámetro. Eso da unos 10 GB para el modelo 0.6B, unos 27 GB para 1.7B y unos 64 GB para 4B. La estimación de 4B sola es la mitad de la máquina, y las activaciones, el engine y el overhead del proceso vienen encima. En esta GB10 el modelo 1.7B cabió para 4 pasos con respuestas cortadas a 256 tokens, y el modelo 4B fue detenido por Ray en el primer paso, dos veces.

El último listado muestra el costo de la otra dirección. Con la porción del engine en 0.02 el pool contenía 3,082 tokens contra 211,813 a 0.25, y el rollout de un paso tomó unas seis veces más. Una porción de engine diminuta hambrienta al rollout y no compra nada para un trainer que aún no cabe.

## Resolución

El kill fue presión de memoria real, no una falsa alarma. En unified memory el número que lee Ray incluye las asignaciones de GPU, así que un kill a 95.2 percent significa que la máquina está cerca de llena para cada proceso en ella.

Cambia la ejecución, no al vigilante. Usa un modelo más pequeño: en esta máquina la receta cabe 1.7B como máximo, y el equipo debería probarlo a su longitud de respuesta real por 4 pasos mientras lee la memoria del nodo con `free -g`. Si deben entrenar el modelo 4B, necesitan más GPUs o una receta que mantenga menos estado del optimizer, como LoRA en el trainer Megatron, que no probamos. Deja `RAY_memory_usage_threshold` en su valor predeterminado. Mantén la porción del engine en el valor predeterminado del launcher o cerca de 0.25, porque 0.2 no previno el kill y una porción muy pequeña puso el rollout varios veces más lento.

## Desvíos

- "Sube el threshold de Ray." El umbral deja que el nodo se acerque más a estar lleno. Si se acaba la memoria de verdad, el sistema operativo detiene cualquier proceso en la máquina, y esa parada no deja mensaje de Ray que leer.
- "Baja la fracción del engine para hacer espacio para el trainer." La segunda ejecución hizo eso y murió a 119.18 GB con el trainer en 36.75 GB. El engine no era la parte que no cabía.
- "Es un CUDA out of memory, así que baja el batch del engine." El log no tiene error de CUDA, y el planificador del engine contenía 2.73 GB. El kill vino de la memoria del nodo.
- "Setea el refresh de Ray en cero para que el monitor deje de matar." El log nombra esa variable, y solo remueve el warning. El sistema operativo entonces detiene el proceso que escoge, sin mensaje.

## Generaliza

En una máquina donde la CPU y la GPU comparten una memoria, cada herramienta que lee memoria del host también lee las asignaciones de GPU, y cada herramienta que lee memoria de GPU lee un número sin un límite duro. Lee un memory kill de tal herramienta como una escasez verdadera, estima al mayor consumidor desde primeros principios antes de arrancar, y haz la ejecución más pequeña en vez del monitor más callado.

## Enseñado en

El manual de Miles lee el kill en [la página de Ray](../../../manuals/miles-101/sections/2-3-stop-ray-killing-the-job.md), explica el pool único en [la página de unified memory](../../../manuals/miles-101/sections/8-4-memory-on-unified-memory.md) y dimensiona el modelo en [la página del tamaño de modelo](../../../manuals/miles-101/sections/2-1-pick-a-model-size.md), y el manual de vLLM muestra la misma regla de memoria para serving en [su página de DGX Spark](../../../manuals/vllm-101/sections/2-3-size-memory-on-a-dgx-spark.md).