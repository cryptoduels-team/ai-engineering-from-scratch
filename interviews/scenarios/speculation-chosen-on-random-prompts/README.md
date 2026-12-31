---
id: speculation-chosen-on-random-prompts
title: Speculation chosen on random prompts
card: scenarios
kind: incident
level: 3
roles: [inference-engineer, applied-ai-engineer]
rounds: [debugging, ml-depth, design-review]
tags: [speculative-decoding, eagle3, ngram, acceptance-length, dataset, ttft]
minutes: 25
lessons: []
manuals: [sglang-101#s-speculative-decoding, vllm-101#s-speed-up-decode-with-eagle3, vllm-101#s-use-n-gram-speculation-for-copy-heavy-work]
practice: []
cheatsheet: [speculative-decoding]
related: [scenarios/speculation-depth-vs-batch]
updated: 2026-11-03
system:
  version: SGLang 0.5.22
  model: Qwen/Qwen3-8B with an EAGLE3 draft of 3 tokens, and NGRAM with its defaults
  hardware: una L4 con 24 GB de memoria, reloj SM fijado en 900 MHz
source:
  - manuals/sglang-101/capture/gpu/out-l4/spec-real-prompts.txt
  - manuals/sglang-101/sections/4-4-speculative-decoding.md
  - manuals/vllm-101/sections/4-1-speed-up-decode-with-eagle3.md
  - manuals/vllm-101/sections/4-2-use-n-gram-speculation-for-copy-heavy-work.md
---

## Situación

Un equipo de inference sirve `Qwen/Qwen3-8B` en tarjetas L4 a tres productos internos: un chat de soporte, un tutor de matemáticas y un assistant de código. Para escoger una setting de decode para los tres, benchmarkean el engine en el dataset random del benchmark client con 8 usuarios. EAGLE3 reduce aproximadamente a la mitad el tiempo entre tokens, y el método n-gram no cambia nada. Encienden EAGLE3 para cada producto y cierran el ticket de n-gram como "no gain".

Dos semanas después el chat de soporte reporta que en horas ocupadas el primer token llega segundos más tarde que antes del cambio, sin más respuestas por minuto. El tutor de matemáticas reporta lo contrario: el servicio se puso mucho más rápido bajo carga. El equipo del assistant de código, que nunca recibió n-gram, lee un paper que dice que n-gram paga en código y pregunta por qué fue rechazado. Te preguntan si una setting puede servir a los tres.

## Evidencia

- [la máquina, el modelo, los dos drafts y los cuatro datasets](evidence/the-test.txt)
- [tiempo mediano por token de output con 8 usuarios, por dataset y método](evidence/time-per-token-at-8-users.txt)
- [acceptance length media con 8 usuarios, por dataset](evidence/acceptance-by-dataset.txt)
- [tokens de output por segundo con 32 usuarios, por dataset y método](evidence/output-at-32-users.txt)
- [el primer token con EAGLE3 y el peor gap con NGRAM con 32 usuarios](evidence/first-token-and-tail-at-32.txt)
- [de qué está hecho el dataset random, y qué encontraron otros estudios en prompts reales](evidence/what-random-means.txt)
- [los cuatro números a comparar en tu propio tráfico](evidence/the-check-on-your-traffic.txt)

## Preguntas

1. Antes de las tablas, di por qué un dataset de benchmark no puede decidir una setting de speculation para tres productos diferentes.
2. De la tabla de acceptance, ¿qué dataset le da al draft los menos tokens aceptados, y qué en ese tráfico lo explica?
3. Con 32 usuarios, ¿dónde pierde EAGLE3 output, y qué cuesta ahí además de la salida?
4. El método n-gram no tuvo gain en el set random. ¿En qué tráfico pagó, y qué le hizo a la cola?
5. ¿De qué está hecho el dataset random, y por qué escondió tanto la pérdida como el gain?
6. Da una setting por producto, y la medición en tráfico de producción que confirma cada una.

## Recorrido

1. **Comprueba el método antes del resultado.** El test corrió en una L4 con el clock locked a 900 MHz, la caché flushada antes de cada ejecución, dos semillas, y 128 tokens de salida con ignore-eos. Solo corridas con un clock mediano de 900 MHz cuentan. Cuatro datasets: el set random, ShareGPT, GSM8K y código. Así que una diferencia entre filas es el dataset y nada más.
2. **Lee el tiempo por token con 8 usuarios.** EAGLE3 cortó el TPOT mediano en cada dataset: 67.6 a 68.2 ms cayó a 33.8 a 39.4 en random, 66.4 a 68.6 cayó a 39.5 a 43.1 en ShareGPT, 65.5 cayó a 33.3 a 34.3 en GSM8K, y 65.9 a 66.4 cayó a 36.8 en código. A esta carga el gain sostiene para todos. N-gram es otra historia. En random y ShareGPT fue un poco más lento que el valor predeterminado, 68.2 a 71.4 y 69.5 a 72.4 ms. En GSM8K dio 54.6 a 55.0 y en código 58.2 a 58.8. El resultado del set random para n-gram fue el único resultado que no transfirió.
3. **Lee la acceptance.** EAGLE3 cometió 2.69 a 2.78 tokens por paso en GSM8K y 2.35 a 2.43 en ShareGPT. N-gram cometió 1.44 a 1.46 en GSM8K y solo 1.22 a 1.25 en ShareGPT. Las respuestas de chat repiten poco del prompt, así que un método que copia del prompt casi no encuentra nada ahí, y un draft aprendido adivina peor también. Matemáticas y código repiten estructura, así que ambos métodos adivinan mejor. La columna de acceptance predice cada columna posterior.
4. **Lee la salida con 32 usuarios.** En random, EAGLE3 dio 239 a 242 tokens por segundo contra 250 a 254 para el valor predeterminado. En ShareGPT, 277 a 283 contra 281 a 288. En ambos sets tipo chat perdió output bajo carga. En GSM8K dio 648 a 660 contra 397, y en código 566 a 581 contra 365 a 366. El manual llama a eso 1.6 veces la salida en GSM8K y código, y no más output en los otros dos. A un lote completo cada token de draft rechazado es compute tomado de otro usuario, así que el gain sobrevive solo donde la acceptance es alta.
5. **Lee el primer token y la cola.** Con 32 usuarios EAGLE3 movió el primer token mediano en random de 3.2 a 3.5 s hasta 8.6 a 8.7 s, y en ShareGPT de 2.7 a 3.0 s hasta 5.7 a 7.0 s. La lectura del manual es que el draft tomó espacio de pool que la cola necesitaba, así que los requests esperaron más por un slot. Esa es la queja del chat de soporte. N-gram con 32 usuarios subió el P99 ITL a 244 a 779 ms contra 83 a 106 ms para el valor predeterminado: una mediana más suave escondió un flujo más áspero. Los valores predeterminados de un usuario corrieron throttled bajo 300 MHz y fueron dejados fuera, que es la llamada correcta.
6. **Pregunta qué es random.** El dataset random toma el primer turno de conversaciones ShareGPT y lo corta o repite a 512 tokens. Es texto real, pero no es el tráfico de ningún producto, y la repetición dentro de un prompt cortado-y-repetido no es la repetición de una respuesta matemática. Los estudios que el manual cita coinciden: los prompts sintéticos exageraron el rendimiento de speculation en un 23 percent en promedio, la mejor longitud de draft cayó a 1 a medida que el batch creció, y en respuestas largas la acceptance cayó de unos 3.7 a unos 1.5.
7. **Usa el chequeo del manual.** Corre una muestra de tu propio tráfico con y sin speculation, con longitudes de salida reales y `--disable-ignore-eos`. Compara la acceptance length desde `sglang:spec_accept_length`, la salida y el tiempo mediano por token, el P99 ITL y el P99 TTFT, y la acceptance de tus respuestas más largas solo, que cada respuesta `/generate` da en `meta_info`.

## Resolución

Una setting no puede servir a los tres productos, porque el gain de speculation es una propiedad del tráfico, no del engine. Para el tutor de matemáticas, EAGLE3 se queda encendido: 648 a 660 tokens por segundo contra 397 con 32 usuarios, y 33.3 a 34.3 ms por token contra 65.5 con 8 usuarios. Para el assistant de código, EAGLE3 es la primera opción, 566 a 581 contra 365 a 366 con 32 usuarios, y n-gram es un segundo más barato que paga en código con 8 usuarios, 58.2 a 58.8 contra 65.9 a 66.4, si su P99 ITL se queda dentro del target del producto. Para el chat de soporte, EAGLE3 se apaga en horas ocupadas: en ShareGPT con 32 usuarios no dio más output y movió el primer token mediano de 2.7 a 3.0 s hasta 5.7 a 7.0 s. Si el chat quiere el gain de 8 usuarios, necesita un límite de usuarios por réplica lo bastante bajo para que el pool nunca sea el límite.

Cada producto confirma su setting en su propio tráfico: la acceptance desde el counter, el ITL mediano y el P99, el P99 TTFT, y la acceptance de las respuestas más largas, con el clock registrado. El set random se retira como herramienta de decisión y se mantiene como smoke test.

## Desvíos

- "EAGLE3 redujo a la mitad el tiempo por token, así que ayuda a todos." Con 8 usuarios sí, en cada dataset. Con 32 usuarios en ShareGPT dio 277 a 283 tokens por segundo contra 281 a 288 y un primer token de 5.7 a 7.0 s contra 2.7 a 3.0 s. El gain es una función de la carga y la acceptance.
- "N-gram no mostró gain, cierra el ticket." No mostró gain en un dataset que no copia nada. En código cortó el tiempo por token de 65.9 a 66.4 ms hasta 58.2 a 58.8 con 8 usuarios, y en GSM8K hasta 54.6 a 55.0.
- "El set random es texto real, así que es representativo." Es el primer turno de conversaciones ShareGPT, cortado o repetido a 512 tokens. Se comportó como ShareGPT para el draft y como nada en particular para n-gram.
- "Arregla el primer token del chat con un draft más profundo." El primer token creció porque el draft tomó espacio de pool que la cola necesitaba. Un draft más profundo toma más espacio de pool, no menos.
- "Compara medianas, la cola se encarga sola." N-gram subió el P99 ITL con 32 usuarios a 244 a 779 ms contra 83 a 106 ms mientras su mediana lucía bien en dos datasets.

## Generaliza

Una optimización de decode que depende de adivinar bien tiene un valor que depende de sobre qué adivina, así que su benchmark debe usar el tráfico que va a servir, a la carga que va a servir, y reportar la cola y el primer token al lado de la mediana. Un dataset sintético da un punto en ese espacio, y una decisión para varios productos necesita una medición por producto.

## Enseñado en

El manual de SGLang corre los cuatro datasets en [la página de speculative decoding](../../../manuals/sglang-101/sections/4-4-speculative-decoding.md#prompts-reales-en-la-l4), y el manual de vLLM da los límites de un gain de prompt random en [la página de EAGLE3](../../../manuals/vllm-101/sections/4-1-speed-up-decode-with-eagle3.md) y el caso copy-heavy en [la página de n-gram](../../../manuals/vllm-101/sections/4-2-use-n-gram-speculation-for-copy-heavy-work.md).