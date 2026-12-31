---
id: the-cost-of-batch-invariance
title: What determinism costs a live server
card: inference-serving
kind: tradeoff
level: 3
roles: [inference-engineer, ai-evaluation-reliability-engineer]
rounds: [design-review, ml-depth]
tags: [batch-invariance, determinism, throughput, prefix-cache, evaluation]
minutes: 10
lessons: []
manuals: [vllm-101#s-get-reproducible-outputs, sglang-101#s-deterministic-inference-and-logprobs]
practice: []
cheatsheet: []
related: []
updated: 2026-11-03
---

Tu equipo de evaluación quiere salidas bit a bit idénticas del servidor en vivo y te pide encender la invariancia de lote para todo el tráfico. ¿Qué cambia, qué cuesta, y qué dirías?

## Respuesta corta

El modo reemplaza los kernels que parten sus sumas por el tamaño del lote con kernels que mantienen un orden de reducción único, de modo que una solicitud da los mismos logits sola y en un lote. Cuesta velocidad, sobre todo con baja concurrencia: en nuestra L4 el modelo pequeño pagó 2.4 veces el tiempo por token con un usuario y 1.4 veces a 32, y Qwen3-8B pagó 1.4 veces a 8 usuarios con 27 por ciento menos de salida. Lo encendería para servidores de evaluación y de rollout y lo dejaría apagado para tráfico de producción, después de haber medido el costo a la concurrencia a la que servimos, porque en SGLang con el backend por defecto también apaga el prefix caching.

## Respuesta completa

### Lo que el modo cambia

En vLLM, `VLLM_BATCH_INVARIANT=1` necesita una GPU con compute capability 8.0 o superior, lo cual incluye la L4 y la GB10, y apaga features de velocidad que cambian el orden de las sumas, como el custom all-reduce con paralelismo de tensor. En 0.31.0 está en beta.

En SGLang, `--enable-deterministic-inference` reemplaza la multiplicación de matriz, el log-softmax, la media, la norma RMS y la multiplicación por lotes con kernels batch-invariant, fuerza al backend de muestreo plano, fija el all-reduce a un árbol para que las sumas de paralelismo de tensor se sumen en un orden fijo, acepta solo algunos attention backends, apaga el caché del árbol radix a menos que el backend sea uno que lo soporte, y le da a cada solicitud sin un `sampling_seed` la semilla 42. La regla de la caché importa más: con el backend por defecto en la GB10 el registro decía que el caché del árbol radix no es compatible, así que cada prefijo repetido pagó su precarga completo otra vez. En la L4 el modo escogió un backend diferente que mantiene la caché encendida.

### Lo que midió el manual

vLLM en la L4 con el reloj fijado en 900 MHz, Qwen3-0.6B, corridas en el orden por defecto, batch-invariant, por defecto otra vez, dos semillas cada una con un reinicio de caché antes de cada ejecución:

| Usuarios | TPOT mediano, por defecto / batch-invariant | Salida tok/s, por defecto / batch-invariant |
|---|---|---|
| 1 | 6.9 / 16.9 ms (2.4x) | 140.6 / 58.7 (58% menor) |
| 8 | 9.9 / 18.2 ms (1.8x) | 755 / 420 (44% menor) |
| 32 | 18.8 / 25.9 ms (1.4x) | 1,565 / 1,154 (26% menor) |

En Qwen3-8B a 8 usuarios el tiempo por token fue 1.4 veces más largo y la salida 27 por ciento menor; a 32 usuarios 1.3 veces y 23 por ciento. El costo relativo cayó a medida que más usuarios compartieron cada paso, y fue mayor en el modelo pequeño.

SGLang en la GB10 con Qwen3-30B-A3B, una ejecución por servidor a concurrencia 8: la salida cayó de 78.92 a 64.83 tokens por segundo, 18 por ciento, y el tiempo mediano por token subió de 97.30 a 117.43 ms. El caché del árbol radix estaba apagado en esa corrida, de modo que un workload con prefijos compartidos paga más de lo que este número muestra.

### Lo que midieron otros equipos

Un post sobre no determinismo corrió 1,000 solicitudes de Qwen3-8B en vLLM en 26 s por defecto, 55 s con kernels batch-invariant, y 42 s con un mejor kernel de atención. Un estudio de 2026 midió kernels batch-invariant con más del doble de latencia y hasta 74 por ciento menos rendimiento. Un estudio de verificación encontró que los modos de ambos engines daban logits diferentes bajo algunos cambios en la ejecución, como el chunking de prompts y la reutilización de la caché KV. El manual no midió esto él mismo.

### Lo que el modo no cubre

En 0.31.0 un modelo de vLLM que escoge su propio attention backend se salta la comprobación, de modo que su salida aun puede depender del lote; el siguiente release comprueba cada capa de atención, y un arreglo para modelos de expertos con paralelismo de datos, tensor y expertos bajo compile no está en él. En SGLang se reportó que un modelo híbrido de espacio de estado no es batch-invariant, algunas arquitecturas más nuevas aun no son soportadas, un kernel de sliding-window dio varias salidas greedy en modo prefijo con el issue aún abierto, y un algoritmo especulativo dio texto diferente tras un reinicio porque el autotuning de kernels escogió tácticas diferentes en cada arranque.

### Lo que diría

Usa el modo donde los bits idénticos son el producto: rollouts de reinforcement learning y evaluaciones que deben reproducirse. Mantén el tráfico de producción en los kernels por defecto, donde el prefix caching y los kernels más rápidos valen más que bits idénticos. Mide el costo a la concurrencia a la que sirves, no en un punto, y prueba el setup exacto: modelo, attention backend, layout de paralelismo, tamaño de fragmento y setting de caché. Haz flush de la caché entre dos ejecuciones que compares, y mantén el dtype igual.

## Seguimientos

- **Nivel 3:** ¿Por qué se encogió el costo relativo a mayor concurrencia? Esperado: los kernels invariantes renuncian a las particiones rápidas que una GPU ociosa usaría, y esa pérdida es una porción mayor de un paso pequeño; con más filas por paso el orden fijo cuesta una porción menor, 1.4 veces a 32 usuarios contra 2.4 a uno.
- **Nivel 3:** En SGLang el 18 por ciento subestima el costo para un workload de chat. ¿Por qué? Esperado: con el attention backend por defecto el modo determinista apaga el caché del árbol radix, así que cada prefijo repetido paga su precarga completo otra vez; escoge un backend que mantenga la caché donde la GPU lo soporte.
- **Nivel 4:** Dos servidores ambos corren el modo y aun dan texto greedy diferente para un prompt. Nombra tres causas. Esperado: hardware o versión de engine diferentes; un path de modelo que el modo no cubre, como una capa de atención que escoge su propio backend o una capa híbrida de espacio de estado; y autotuning de kernels que escogió tácticas diferentes en cada arranque.

## Respuestas incorrectas

- "El modo no tiene costo cuando la GPU está ociosa." El costo es mayor con baja concurrencia, 2.4 veces el tiempo por token con un usuario en el modelo pequeño, porque los kernels invariantes renuncian a las particiones rápidas que una GPU ociosa usaría.
- "Enciéndelo para producción, porque la corrección va primero." El tráfico de producción gana más del prefix caching y de los kernels rápidos que de bits idénticos; la posición del manual es usar el modo para rollouts y evaluaciones y medir el costo a la concurrencia a la que sirves.
- "El flag cubre cada modelo." En 0.31.0 un modelo que escoge su propio attention backend se salta la comprobación, las capas híbridas de espacio de estado no están cubiertas, y un arreglo para modelos de expertos bajo compile no está en el siguiente release; prueba el setup exacto.
- "La seed 42 hace reproducibles las solicitudes muestreadas." Hace que cada solicitud sin un sampling_seed dibuje los mismos números aleatorios, lo cual es reproducible y también idéntico entre usuarios; fija un sampling_seed por solicitud que deba reproducirse.

## Enseñado en

[Get reproducible outputs](../../../manuals/vllm-101/sections/3-8-get-reproducible-outputs.md) mide el costo en la L4, y [la sección de inferencia determinista de SGLang](../../../manuals/sglang-101/sections/4-6-deterministic-inference-and-logprobs.md) lista lo que el flag cambia.