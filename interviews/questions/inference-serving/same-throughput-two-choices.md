---
id: same-throughput-two-choices
title: Same throughput, two choices at a full pool
card: inference-serving
kind: tradeoff
level: 4
roles: [inference-engineer]
rounds: [design-review, system-design]
tags: [engine-choice, p99-itl, ttft, full-pool, benchmark]
minutes: 12
lessons: []
manuals: [sglang-101#s-reading-other-peoples-benchmarks, vllm-101#s-tune-chat-for-many-users]
practice: []
cheatsheet: []
related: []
updated: 2026-11-03
---

En una L4 con Qwen/Qwen3-8B y el mismo espacio de caché de 24,096 tokens, un barrido de loop cerrado a 64 usuarios le da a vLLM 241 tokens de salida por segundo y a SGLang 257, de modo que los engines empatan en rendimiento. Aun así el equipo de chat dice que uno de ellos es inutilizable a esa carga y el otro está bien. ¿Qué están viendo, y qué engine eliges para chat?

## Respuesta corta

Están viendo dos elecciones diferentes con el espacio de caché lleno. A 64 usuarios vLLM corrió 40 solicitudes y mantuvo 11 esperando con su espacio de caché 99.5 por ciento lleno, así que su primer token llegó 1.7 veces antes, 10,953 contra 18,356 ms, pero cada precarga nuevo compartió el paso con los decodes en corrida y la brecha P99 entre tokens fue de 1,363 ms contra 114 en SGLang, que corrió 37 solicitudes y mantuvo 27 esperando. Para chat, lee el P99 ITL junto al primer token en tu carga real y forma de tráfico, porque los dos engines eligen lados diferentes de ese trade por defecto, y una opción en SGLang movió su lado.

## Respuesta completa

### Pools igualados, relojes igualados

El manual hizo tres elecciones para que solo difiriera el motor. El servidor vLLM recibió `--num-gpu-blocks-override 1506`, 1,506 bloques de 16 tokens, que son 24,096 tokens, mientras SGLang dimensionó 24,094 tokens para sí mismo. Ambos corrieron en una sesión en una GPU, cada ejecución empezó a 72 C o menos, y una ejecución con un reloj SM mediano por debajo de 1,000 MHz se apartó y se repitió, hasta tres veces. El servidor vLLM recibió `--max-model-len 8192`, en el que cabe cada solicitud, y se sorteó su problema de build del sampler; el ensayo de rendimiento es greedy, así que el sampler no cambia la salida.

### El bucle cerrado

| Concurrencia | Salida tok/s, SGLang / vLLM | TTFT mediano, SGLang / vLLM | P99 ITL, SGLang / vLLM | Reloj SM mediano, SGLang / vLLM |
|---|---|---|---|---|
| 1 | 13.84 / 13.51 | 185 / 192 ms | 104 / 105 ms | 1,290 / 1,290 MHz |
| 8 | 112.46 / 112.79 | 170 / 253 ms | 71 / 68 ms | 1,485 / 1,470 MHz |
| 16 | 201.13 / 200.90 | 212 / 289 ms | 81 / 80 ms | 1,470 / 1,425 MHz |
| 32 | 271.28 / 273.93 | 2,871 / 1,813 ms | 102 / 619 ms | 1,320 / 1,275 MHz |
| 64 | 256.62 / 241.39 | 18,356 / 10,953 ms | 114 / 1,363 ms | 1,215 / 1,013 MHz |

Hasta 32 usuarios los engines estuvieron dentro del 3 por ciento en rendimiento y dentro del 6 por ciento en el tiempo por token. Por debajo del punto donde el espacio de caché se llena, SGLang dio el primer token antes, 170 contra 253 ms a 8 usuarios.

### Lo que muestran las líneas de stats

Pasado ese punto los engines hicieron elecciones diferentes. SGLang corrió 37 solicitudes y mantuvo 27 esperando, con el espacio de caché 92 por ciento lleno. vLLM corrió 40 solicitudes y mantuvo 11 esperando, llenó 99.5 por ciento de su espacio de caché, y prefilleó prompts nuevos a 460 tokens por segundo mientras lo hacía. Arrancaron más solicitudes, así que sus primeros tokens llegaron antes. Cada precarga nuevo luego compartió el paso con los decodes en corrida, así que los flujos se estancaron. La salvedad del reloj pertenece a la última fila: incluso tras tres intentos las ejecuciones de vLLM a 64 usuarios tuvieron un reloj mediano de 1,013 MHz contra 1,215, así que parte de la brecha de rendimiento es la tarjeta. La brecha de 12 veces en la cola inter-token es demasiado grande para una diferencia de reloj de 17 por ciento.

### Una tasa de llegada fija

Hasta 2 solicitudes por segundo los engines empataron en rendimiento, SGLang dio el primer token antes, 284 contra 317 ms a 0.5 por segundo, y vLLM tuvo el tiempo por token más corto, 68 contra 74 ms a 1 por segundo. A 2 por segundo vLLM sirvió una mediana de 1.36 solicitudes por segundo dentro del objetivo de latencia y SGLang 0.88, con rangos de semillas superpuestos. Desde 4 por segundo ambos quedaron atrás de las llegadas, y apareció la misma elección de admisión: vLLM dio 286.6 contra 257.5 tokens por segundo, 11 por ciento más, y su P99 tiempo por token fue de 187 contra 127 ms.

### Olas y longitudes mixtas

Con longitudes de prompt fijas a 16 usuarios, las solicitudes llegan en olas, y los engines empataron en rendimiento mientras vLLM dio el primer token antes, 1,499 contra 1,775 ms, y SGLang mantuvo el flujo suave, con un P99 ITL de 81 contra 502 ms. Con longitudes mixtas vLLM lideró por defecto: 169.6 contra 159.6 tokens por segundo y un P99 ITL de 191 contra 363 ms. Luego `--enable-mixed-chunk` en SGLang, que pone los decodes en corrida dentro del procesamiento inicial del prompt batch, cerró esa brecha a 193 contra 191 ms, al costo de un P99 ITL peor con longitudes fijas, de 81 a 203 ms.

### Prompts compartidos

Con un prompt del sistema compartido ambas cachés acertaron, y ambos engines mantuvieron el primer token mediano bajo 500 ms en cada longitud compartida. Con la caché apagada SGLang tomó 14,706 ms y vLLM 13,353 con 4,096 tokens compartidos. La caché es el resultado, no el motor.

### La GB10

En la GB10 los dos engines dieron la misma salida a 32 y 64 usuarios, y el P99 ITL de vLLM fue cerca del doble de alto, 478 contra 220 ms a 32 usuarios.

### Cómo elegir

En esta tarjeta con prompts únicos la elección fue mayormente una decisión de latencia, y la forma del tráfico escogió al ganador. Cuando las solicitudes llegaban juntas, con el espacio de caché lleno o en olas, SGLang protegía el flujo y vLLM el primer token. Con longitudes mixtas vLLM lideró por defecto y una opción quitó el liderazgo. Decide por soporte del modelo, tiempo de arranque y el hardware que tienes, luego mide tu propia mezcla de longitudes, y lee el P99 ITL junto al primer token. Compara engines con pools igualados y relojes igualados, o no los compares.

## Seguimientos

- **Nivel 3:** ¿Por qué vLLM dio el primer token más rápido y el flujo peor al mismo rendimiento? Esperado: admitió más solicitudes, 40 contra 37, y llenó 99.5 por ciento de su espacio de caché mientras prefilleaba prompts nuevos a 460 tokens por segundo; cada precarga nuevo compartió el paso con los decodes en corrida, así que los flujos se estancaron mientras los primeros tokens llegaban antes.
- **Nivel 4:** Con longitudes de prompt mixtas vLLM lideró el flujo, y luego SGLang lo empató. ¿Qué cambió? Esperado: la opción de mixed-chunk puso los decodes en corrida dentro del procesamiento inicial del prompt batch, así que un prompt nuevo ya no detenía el flujo; el P99 ITL cayó de 363 a 193 ms con longitudes mixtas, y el costo fue un P99 ITL peor con longitudes fijas, de 81 a 203 ms, porque las olas enteras luego compartieron pasos con decodes.
- **Nivel 4:** Una comparación publicada muestra un motor 29 por ciento adelante. ¿Qué preguntas antes de creerla? Esperado: las versiones y la fecha, si el workload calza con el tuyo incluyendo la proporción de prefijo repetido, si los presupuestos de memoria y los flags de contexto se igualaron, si la concurrencia pasó el límite de la decodificación graph, si los flags se mapearon correctamente, y quién pagó la prueba.

## Respuestas incorrectas

- "Empatan en throughput, así que escoge cualquiera." A 64 usuarios la brecha P99 entre tokens fue de 1,363 ms en uno y 114 en el otro al mismo nivel de salida; para chat ese es el número que sienten los usuarios.
- "El engine con el primer token más rápido es mejor para chat." Compró el primer token con pausas en el flujo; el P99 ITL fue 12 veces más alto, y ningún tope lo arregló; lee ambos números.
- "El engine más rápido en el benchmark es más rápido." Compara solo con pools y relojes igualados; una prueba publicada dejó un motor en su fracción de memoria automática y el otro en 0.9 de la memoria de GPU, así que los dos pools diferían.
- "El resultado transfiere a nuestro tráfico mixto." El ganador cambió con la forma del tráfico: con el espacio de caché lleno y en olas un motor protegía el flujo, con longitudes mixtas el otro lideró por defecto, y una opción quitó ese liderazgo; mide tu propia mezcla de longitudes.

## Enseñado en

[Reading other people's SGLang benchmarks](../../../manuals/sglang-101/sections/5-3-reading-other-peoples-benchmarks.md) tiene la comparación con pools igualados, y [Tune chat for many users](../../../manuals/vllm-101/sections/3-1-tune-chat-for-many-users.md) agrega el P99 ITL de la GB10.