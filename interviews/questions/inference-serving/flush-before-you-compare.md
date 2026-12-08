---
id: flush-before-you-compare
title: The knee that the prefix cache hid
card: inference-serving
kind: debug
level: 2
roles: [inference-engineer, ai-evaluation-reliability-engineer]
rounds: [debugging, screen]
tags: [benchmark, prefix-cache, flush, knee, ttft]
minutes: 8
lessons: []
manuals: [vllm-101#s-benchmark-your-server-in-15-minutes, sglang-101#s-sglang-benchmark-serving]
practice: []
cheatsheet: []
related: []
updated: 2026-11-03
---

Tu primer sweep de concurrencia en una L4 muestra un primer token mediano de 0.3 s hasta 16 usuarios y 1.8 s a 32, así que fijas el límite de producción en 20 usuarios por réplica. Un segundo sweep con un reset antes de cada corrida pone el primer token en 1.6 s ya a 16 usuarios. ¿A cuál sweep le confías, y por qué discrepan los dos?

## Respuesta corta

Confía en el sweep con el reset. El primer sweep mantuvo un servidor para todos los conteos de usuarios y envió los mismos prompts primeros en cada conteo con una seed fija, de modo que por debajo de 32 usuarios muchos requests encontraron su prompt en el prefix cache y se saltaron el prefill. Con el reset el primer token mediano subió en cada paso, unos 0.65 s a 4 usuarios, 1.0 s a 8 y 1.6 s a 16, y el P99 ITL saltó de unos 70 ms a 8 usuarios a 522 ms a 16, así que la rodilla en esta tarjeta está entre 8 y 16 usuarios, no entre 16 y 32.

## Respuesta completa

### Cómo la caché infló el primer sweep

El dataset aleatorio con una seed fija envía los mismos prompts en cada corrida. El primer sweep corrió todos los conteos de usuarios contra un servidor, así que cada corrida encontró los prompts de las corridas anteriores en la caché. Esta fue la tabla que produjo, Qwen/Qwen3-8B en vLLM 0.31.0, tres seeds por punto:

| Usuarios | Output tok/s | TTFT mediano | TPOT mediano | P99 ITL |
|---|---|---|---|---|
| 1 | 13.5 | 191 ms | 60.4 ms | 105 ms |
| 8 | 112.8 | 253 ms | 65.8 ms | 67 ms |
| 16 | 201.3 | 288 ms | 69.5 ms | 85 ms |
| 32 | 275.1 | 1,800 ms | 101.8 ms | 613 ms |
| 64 | 242.3 | 11,181 ms | 129.2 ms | 1,233 ms |

El salto entre 16 y 32 usuarios parecía la rodilla. Era el pico de throughput. Un prompt cacheado se salta su prefill, así que su primer token llega rápido, y la mayoría de los requests por debajo de 32 usuarios tenía esa ventaja.

### La comparación con flush

El mismo sweep a 900 MHz, con la caché reseteada antes de cada corrida, contra una corrida sin flush de la misma sesión:

| Usuarios | vLLM, con flush contra sin flush | SGLang, con flush contra sin flush |
|---|---|---|
| 4 | 650 / 145 ms | 532 a 645 / 141 ms |
| 8 | 951 a 978 / 264 a 274 ms | 1,174 a 1,273 / 173 a 178 ms |
| 16 | 1,550 a 1,587 / 294 a 295 ms | 1,804 a 1,944 / 218 ms |
| 32 | 1,982 a 2,084 / 2,012 a 3,091 ms | 3,216 a 3,228 / 2,710 a 2,917 ms |

Desde 32 usuarios la cola dominaba y el reset cambiaba poco. Por debajo de ella, la caché hacía la mayor parte de los primeros tokens rápidos.

### El tamaño del efecto en una carga

Los mismos 64 prompts a 16 usuarios, cuatro veces seguidas, TTFT mediano en ms: vLLM leyó 925 fresco, 148 en una repetición sin flush, 1,163 en una repetición tras un flush, y 184 en otra repetición sin uno. SGLang leyó 394, 82.5, 289 y 77. La repetición sin flush leyó un primer token unas 6 veces más bajo en vLLM y 4.8 veces más bajo en SGLang. El tiempo por token cambió menos de 15 por ciento, porque un hit quita trabajo de prefill y deja el trabajo de decode igual.

En la GB10 el efecto invirtió un sweep. Una sola corrida del kit leyó 677.61 ms como el tiempo mediano al primer token con un tope de 8 y 390.38 ms con un tope de 32: más carga, un primer token más rápido. Las líneas de prefill mostraron por qué. Con un tope de 8, 16 de los 64 prompts estaban en la caché antes de que empezara la corrida; a 32, 64 de 128; a 64, 128 de 256. Tres seeds con servidores frescos pusieron el primer token en orden otra vez, 209.98 ms a 8 y 416.37 a 32.

### El protocolo

1. Arranca cada corrida con la caché vacía. Reinicia el servidor, o llama la ruta de reset: `POST /reset_prefix_cache` en vLLM, que solo existe con `VLLM_SERVER_DEV_MODE=1` y nunca debe exponerse, o `--flush-cache` en el cliente de SGLang, que llama `/flush_cache` tras el warm-up. SGLang hace flush solo cuando ningún request corre o espera; de lo contrario la ruta responde HTTP 400 y el log lo dice.
2. Usa una seed nueva para cada corrida, para que el dataset aleatorio envíe prompts nuevos.
3. Registra los tokens cacheados. Lee los contadores del prefix cache antes y después de la corrida, o enciende el conteo por respuesta, `--enable-prompt-tokens-details` en vLLM y `--enable-cache-report` en SGLang.
4. Escribe el setting de caché y los tokens cacheados junto al resultado.

La herramienta de sweep de vLLM resetea las cachés del servidor entre sus corridas por ti.

## Seguimientos

- **Nivel 2:** ¿Por qué el tiempo por token apenas se movió entre las corridas con y sin flush? Esperado: un hit de caché quita trabajo de prefill y deja el trabajo de decode igual, así que el TTFT cae y el TPOT se mueve menos de 15 por ciento.
- **Nivel 3:** En la GB10 una sola corrida leyó un primer token más rápido con un tope de 32 que con un tope de 8. ¿Cómo es eso posible? Esperado: las corridas compartían un servidor y una seed, así que la corrida a 32 encontró 64 de sus 128 prompts en la caché de las corridas anteriores y la mitad de sus requests se saltaron el prefill; tres seeds en servidores frescos pusieron el primer token en orden otra vez.
- **Nivel 3:** La ruta de flush en SGLang respondió HTTP 400. ¿Qué pasó? Esperado: el servidor hace flush solo cuando ningún request corre o espera; aún había un request pendiente, así que el flush no corrió y el log lo dice, y la corrida debe esperar o reiniciar el servidor.
- **Nivel 4:** ¿Cómo harías del efecto de caché caliente parte de un benchmark a propósito? Esperado: mídelo como su propio eje; registra los tokens cacheados por corrida desde los contadores o el campo por respuesta, y reporta una fila de caché caliente junto a una fila fría, cada una con su tasa de hit, en vez de dejar que una mezcla desconocida de las dos fije la rodilla.

## Respuestas incorrectas

- "El salto de 0.3 a 1.8 s entre 16 y 32 usuarios es la rodilla." Ese sweep corrió sin un reset, así que la mayoría de los requests por debajo de 32 usuarios se saltó su prefill; con un reset el P99 ITL saltó de unos 70 a 522 ms entre 8 y 16 usuarios, y esa es la rodilla.
- "Apaga el prefix cache para los benchmarks." Producción corre con él encendido; resétealo entre corridas, usa una seed nueva por corrida y registra los tokens cacheados en su lugar.
- "El tiempo por token también está inflado, así que tira el sweep entero." Un hit quita solo trabajo de prefill; el tiempo por token cambió menos de 15 por ciento entre corridas con y sin flush, así que la columna TPOT se sostiene y la columna TTFT no.
- "El dataset aleatorio da prompts nuevos en cada corrida." Con la misma seed el cliente envía los mismos prompts; el dataset es aleatorio solo a través de seeds, así que usa una seed nueva por corrida.

## Enseñado en

[Benchmark your server in 15 minutes](../../../manuals/vllm-101/sections/5-1-benchmark-your-server-in-15-minutes.md) y [la sección de benchmark de SGLang](../../../manuals/sglang-101/sections/5-1-sglang-benchmark-serving.md) muestran las corridas con y sin flush y el protocolo de reset.