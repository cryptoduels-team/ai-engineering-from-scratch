# Memoria y actualización de pesos en memoria unificada

> En un GB10 la CPU y la GPU comparten una memoria: el offload mueve bytes dentro de un solo pool y la actualización de pesos nunca sale del chip.

En una GPU, el entrenador y el motor de rollout no pueden sostener toda su memoria a la vez. Miles los hace turnarse. Esta página explica qué devuelve cada turno, qué hace la actualización de pesos, y por qué un GB10 cambia ambas historias.

Al terminar esta sección puedes explicar qué hacen el offload y la actualización de pesos en una máquina con memoria compartida.

## Los dos lados se turnan

Con `--colocate`, el entrenador y el motor comparten la misma GPU. Cada paso tiene el mismo orden:

1. El motor genera las respuestas del paso.
2. El motor libera su memoria.
3. El entrenador carga su estado, calcula las log probabilidades, y entrena.
4. El entrenador libera su estado.
5. El motor carga de nuevo y recibe los pesos nuevos.

La flag `--colocate` también activa el offload en los dos lados. `--offload-rollout-level` decide qué devuelve el motor. El defecto son ambas etiquetas de su memoria: `kv_cache`, la caché de claves y valores de la atención, y `weight`, los pesos del modelo.

```figure
id: fig-8-4
kind: timeline
title: El motor y el entrenador se turnan sobre una memoria
claim: Solo un lado sostiene la memoria GPU a la vez, y los traspasos cronometrados toman unos 2 s de cada paso.
caption: Medianas de fase de 48 pasos de un run hecho antes de agregar el guard de calor, dibujadas a escala.
```

## Offload en una máquina normal y en un GB10

En una máquina con una GPU separada, el offload copia bytes de la memoria GPU a la memoria CPU por el bus. La copia es el costo.

En un GB10 no hay una segunda memoria. La memoria GPU y la memoria CPU son los mismos 128 GB. Así que el offload libera la asignación de la GPU, y los bytes se quedan en el mismo pool. Para Qwen3-0.6B, el entrenador movió su estado a la memoria del host en una mediana de 0.76 s. De vuelta tardó 0.87 s, sobre 48 pasos. Eso es poco junto a un paso de más de dos minutos.

La liberación del motor antes del entrenamiento no tiene timer. La reanudación del motor después de la actualización de pesos está en `perf/finalize_and_resume_engines_time`.

Nuestra visión: en un GB10, parte del tiempo de offload y de carga del entrenador probablemente es trabajo de configuración, no copia. No hemos medido esa división.

## La actualización de pesos se queda dentro de la GPU

Después de entrenar, el motor necesita los pesos nuevos. Bajo `--colocate`, el entrenador comparte handles a sus tensores de GPU con el motor, y el motor copia desde ellos. Los bytes nunca viajan por una red.

El entrenador envía los pesos en buckets. `--update-weight-buffer-size` define el tamaño del bucket, y nuestras ejecuciones usaron 512 MiB. La actualización tomó 0.64 s para Qwen3-0.6B y 0.91 s para Qwen3-1.7B, en menos de un por ciento de un paso. [La sección 2.4](#s-size-the-weight-update) tiene la tabla.

## Un solo pool cambia lo que Ray ve

La memoria compartida también cambia lo que ven otras herramientas. Ray lee la memoria de todo el nodo. En un GB10 ese número incluye los pesos del modelo, el estado del optimizer y la caché KV. Así que Ray puede detener el entrenador antes de que falle cualquier asignación de GPU sola. En un GB10 esa parada es una advertencia real, porque el nodo está cerca de llenarse para todo proceso. [La sección 2.3](#s-stop-ray-killing-the-job) muestra el kill y cómo bajar la memoria que necesita la ejecución.

## Lo que aún no sabemos

Mantener el motor cargado entre fases ahorró poco tiempo de rollout en nuestro GB10. Ejecutamos un par del mismo día con una semilla. En los pasos que fueron limpios en ambas ejecuciones, ahorró 0.6 a 1.8 s de un rollout de alrededor de un minuto. [La sección 2.2](#s-choose-what-to-offload) tiene las ejecuciones.

```takeaways
- Con --colocate, el motor y el entrenador se turnan, y el offload decide qué devuelve cada lado.
- En un GB10, el offload libera memoria dentro de un solo pool. La actualización de pesos copia dentro de la GPU.
- Cuenta las asignaciones de GPU como memoria del nodo. Trata un kill de memoria de Ray como una escasez real.
```

Sources: Miles placement, offload, and weight update code at main 08752a12; capture/gpu/miles_grpo.py; capture/gpu/summary/miles-gb10-lab.json (runs.e4-0.6b, runs.e4-1.7b, runs.plain-48); capture/gpu/out-gb10/ray-oom-4b.log.