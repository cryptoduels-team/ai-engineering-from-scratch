---
id: temperature-zero-two-answers
title: Temperature 0 still gave two answers
card: scenarios
kind: incident
level: 3
roles: [ai-evaluation-reliability-engineer, inference-engineer, applied-ai-engineer]
rounds: [debugging, ml-depth]
tags: [determinism, greedy, batch-invariance, prefix-cache, dtype, evals]
minutes: 25
lessons: []
manuals: [sglang-101#s-deterministic-inference-and-logprobs, vllm-101#s-get-reproducible-outputs, sglang-101#s-sglang-benchmark-serving]
practice: []
cheatsheet: []
related: [scenarios/prefix-cache-inflated-benchmark]
updated: 2026-11-03
system:
  version: SGLang 0.5.22 and vLLM 0.31.0
  model: Qwen/Qwen3-30B-A3B-Instruct-2507 on the GB10, and Qwen/Qwen3-8B-FP8 and Qwen/Qwen3-0.6B on the L4
  hardware: un GB10 con 128 GB de memoria unificada, y la segunda L4 compartida de un nodo de dos GPU
source:
  - manuals/sglang-101/capture/gpu/out-gb10/determinism.txt
  - manuals/sglang-101/capture/gpu/out-gb10/deterministic-determinism.txt
  - manuals/sglang-101/capture/gpu/out-gb10/server-deterministic.log
  - manuals/sglang-101/capture/gpu/out-l4/livecheck-2026-10-23.txt
  - manuals/vllm-101/capture/gpu/out-l4/greedy-output-cache-batch-dtype.txt
  - manuals/vllm-101/capture/gpu/out-l4/batch-invariant-cost.txt
  - manuals/vllm-101/capture/gpu/out-l4/livecheck-2026-10-22.txt
---

## Situación

Un equipo de evaluación corre su benchmark dos veces contra el punto de acceso de serving del equipo, a temperature 0, con una lista de prompts idéntica en un orden idéntico. Los dos scores difieren en unos punto. Toman una pregunta cuya respuesta cambió y la envían sola, dos veces. Los dos textos son idénticos. Luego la envían sola cinco veces y dentro de un lote de 16 cinco veces, contra un servidor GB10 que corre un modelo con capas mixture-of-experts. El primero de los cinco requests singles da un texto. Los siguientes cuatro dan otro texto, que abandona el primero después de unos cientos de caracteres. Los cinco requests batched dan el primer texto de nuevo.

El ticket dice que los pesos o el tokenizador deben estar corruptos, porque temperature 0 es determinista por definición.

## Evidencia

- [el summary de la probe en el servidor GB10 default](evidence/probe-summary-default.txt)
- [la misma probe en la L4, servidor default contra la flag determinista](evidence/probe-on-the-l4.txt)
- [tres líneas de arranque del servidor GB10 con la flag determinista](evidence/what-the-flag-switched.txt)
- [el summary de la probe con la flag determinista en la GB10](evidence/probe-summary-deterministic.txt)
- [cuántos greedy outputs cambiaron con el estado de la cache y con el batch, ambos motores](evidence/cache-and-batch.txt)
- [cuántos greedy outputs cambiaron entre BF16 y FP16](evidence/dtype.txt)
- [el costo de velocidad del modo batch-invariant en vLLM, clock locked](evidence/batch-invariant-cost.txt)

## Preguntas

1. Temperature 0 toma el token con el logit más alto. ¿Qué puede cambiar los logits de un prompt entre dos solicitudes en un motor de serving, cuando nada en el request cambia?
2. En la probe de la GB10 el primero de los cinco requests singles difería de los siguientes cuatro, y las solicitudes agrupadas en lotes coincidieron con el primero. Explica ambos hechos con un mecanismo.
3. En la L4 el servidor default dio tres textos: A, B, B, B, B, luego C, B, B, B, B. ¿Qué agregó el lote?
4. La opción determinista hizo que los diez requests matchearan. Lista lo que switchó, y qué cuesta cada switch.
5. La tabla de conteos separa tres causas. ¿Cuál arregla un cache reset, cuál necesita kernels batch-invariant, y cuál no es un bug ni arreglable por una opción?
6. Escribe el protocolo para una evaluación que debe repetirse exactamente, y di qué sacrificas por eso.

## Recorrido

La suma de punto flotante no es asociativa. Una multiplicación de matriz, un softmax o una norm parten sus sumas en tiles, y muchos kernels escogen el split desde el tamaño del lote y desde el path que toma el prompt. Una diferencia en el último bit puede cambiar qué token tiene el logit más alto, y después de un token diferente cada token posterior está condicionado a un texto diferente. Así que la solicitud no cambió, la aritmética alrededor de él sí.

El primer summary tiene tres conteos. Cinco requests solos dieron dos textos distintos, cinco requests en un lote dieron uno, y los cinco textos batched coincidieron con la primera solicitud solo. Nuestra lectura, desde el manual: la primera solicitud computó su prompt desde cero, y los cuatro posteriores encontraron el prompt en la radix cache y corrieron un path de prefill diferente. Los 238 caracteres que los dos textos comparten son los tokens antes de que el primer bit volteara. La probe de la L4 agrega el lote. En el servidor default el patrón fue A, B, B, B, B, C, B, B, B, B: la primera solicitud solo difería de los cuatro posteriores, y un request batched aterrizó en un tercer texto. El batch cambió el split de tiles una vez más.

El tercer listado muestra lo que hizo la opción al arranque en la GB10. El backend de sampling se movió al PyTorch sampler. Sin un attention backend dado, el servidor cayó a FlashInfer y listó los seis backends que el modo acepta. Y la radix cache se fue off, porque en esta versión la caché no es compatible con FlashInfer en modo determinista. En la L4 la misma flag cayó a `fa3`, que mantiene la radix cache encendida. El cuarto summary es el resultado en la GB10: un texto distinto solo, uno en el lote, y los cinco batched matcheando solo. El precio en la GB10 fue 18 percent del rendimiento con una concurrencia de 8, de 78.92 a 64.83 tokens por segundo, con el tiempo mediano por token subiendo de 97.30 a 117.43 ms, y el workload pagó de nuevo por cada prefijo repetido.

El quinto listado separa las causas con un usuario. Un repeat después de un cache flush cambió 0 de 32 outputs, y también un repeat con la caché off, en ambos motores. Los mismos prompts contra una caché caliente cambiaron 21 de 32 outputs en un motor y 11 de 32 en el otro. Con 64 requests enviados a la vez, dos ejecuciones con la caché off aún diferían en 27 de 64 y 50 de 64 outputs, así que el batch solo cambió la mayoría de las salidas y el efecto de la caché no podía separarse a esa carga. El listado de dtype es la tercera causa: BF16 contra FP16 cambió 51 de 64 y 48 de 64 outputs para el modelo pequeño, y un repeat en el mismo dtype cambió ninguno. El último listado es el costo del fix del otro motor. Con el clock locked, el modo batch-invariant hizo el tiempo por token 2.4 veces más largo con un usuario en el modelo pequeño y 1.4 veces con 8 usuarios en el modelo 8B, con 58 y 27 percent menos output. La probe en ese motor dio texto idéntico solo y en un lote de 32 con el modo encendido, y texto diferente con él off.

## Resolución

Los pesos y el tokenizador estaban bien. Un repeat después de un cache flush dio texto idéntico para cada prompt. Tres causas cambiaron las puntuaciones: la prefix cache, que corrió un path de prefill diferente para un prompt caliente, el lote en el que cayó cada solicitud, y el dtype, que el equipo no había mantenido fijo entre los dos endpoints.

Cuando una evaluación debe repetirse exactamente, haz flush a la caché o reinicia el servidor entre las dos ejecuciones, mantén el dtype, la versión del engine y el hardware iguales, y corre una solicitud a la vez. Eso da un repeat exacto sin ninguna flag. Bajo carga, enciende el modo determinista o el modo batch-invariant y paga por él: 18 percent del rendimiento en la GB10 con una concurrencia de 8, y 1.4 a 2.4 veces el tiempo por token en el otro motor. Configura una semilla de sampling en cada solicitud que samples. Compara outputs token por token, no solo scores, y corre el test de determinismo del motor en tu modelo, tu backend y tu layout de paralelismo antes de confiar en él. Deja el modo off para tráfico de producción, donde la caché y los kernels más rápidos valen más que bits idénticos.

## Desvíos

- "Los pesos o el tokenizer están corruptos." Un repeat después de un cache flush cambió 0 de 32 outputs en ambos motores, así que cada texto coincidió. Los pesos corruptos no sanan con un flush.
- "Setea una semilla y el problema se va." El greedy decoding no samples nada, y el engine ya fija una semilla. El orden de las sumas cambió, y una semilla no lo toca.
- "Enciende la flag determinista en producción." Costó 18 percent del rendimiento con una concurrencia de 8 y apagó la radix cache en el backend default. Paga eso por evaluaciones y rollouts, no por usuarios.
- "Los scores están dentro de un punto, así que las corridas concuerdan." Dos ejecuciones pueden aterrizar en el mismo score con salidas diferentes, y la siguiente corrida puede aterrizar en otro lado. Compara los tokens.
- "Temperature 0 es determinista por definición." Escoge el logit más grande, y los logits cambiaron con el estado de la caché, el lote y el dtype. La GB10 dio dos textos desde un prompt sin nada cambiado en la solicitud.

## Generaliza

El determinismo es una propiedad de toda la ejecución, no de la regla de sampling. Cualquier cambio en el lote, el estado de la caché, el tipo de dato, el kernel o el hardware puede mover un logit por un bit y el texto por un párrafo. Decide cuáles de esos mantienes fijos, mide lo que cuesta el fix, y escribe la setting de caché y los tokens en caché al lado de cada resultado de evaluación.

## Enseñado en

El manual de SGLang corre la probe y lista los switches en [la página de deterministic inference](../../../manuals/sglang-101/sections/4-6-deterministic-inference-and-logprobs.md) y da la ruta de flush en [su página de benchmark](../../../manuals/sglang-101/sections/5-1-sglang-benchmark-serving.md), y el manual de vLLM cuenta las tres causas y precio su propio fix en [la página de reproducibilidad](../../../manuals/vllm-101/sections/3-8-get-reproducible-outputs.md).