---
id: a-benchmark-that-counted-empty-answers
title: A split-server benchmark that counted empty answers
card: inference-serving
kind: code-reading
level: 4
roles: [inference-engineer, ai-evaluation-reliability-engineer]
rounds: [debugging, design-review]
tags: [disaggregation, benchmark, kv-transfer, retokenized-tokens, false-success]
minutes: 10
lessons: []
manuals: [sglang-101#s-prefill-decode-disaggregation]
practice: []
cheatsheet: []
related: []
updated: 2026-11-03
---

Un equipo partió Qwen/Qwen3-8B en un servidor de prefill y un servidor de decode en dos L4s sobre TCP, corrió el benchmark abierto a través del router a 8 requests por segundo, y publicó el resultado como una victoria: 751.85 tokens de output por segundo, contra 728.61 del servidor FP8 único a la misma tasa. Aquí hay líneas del log de prefill, del log de decode y del summary del benchmark. Léelas y dime qué ves.

```text
… Decode batch, #running-req: 2, #token: 1206, token usage: 0.41, pre-allocated usage: 0.00, #prealloc-req: 19, #transfer-req: 0, #retracted-req: 0
… TCP lane queue-full rejection count: 4096
… Session 151.242.195.41:15367 failed.
Prefill transfer failed lines: 2902
Successful requests:                     240
Total generated tokens (retokenized):    0
Mean TTFT (ms):                          0.00
```

## Respuesta corta

La corrida no produjo texto. Cada request contó como éxito a través del router, pero cero tokens regresaron cuando el cliente retokenizó el output, y un tiempo medio al primer token de 0.00 ms no es una medición. El log de decode muestra por qué: la copia de decode solo pudo correr 2 requests mientras 19 esperaban memoria, prefill seguía produciendo KV para ellos, la cola de transferencia TCP hacia decode se llenó y rechazó 4096 veces, la sesión falló, y 2902 transferencias posteriores fallaron con ella, así que la cifra de 751.85 es la velocidad a la que el router devolvió respuestas vacías.

## Respuesta completa

### Lee las líneas en orden

1. `#running-req: 2` con `#prealloc-req: 19` en un token usage de 0.41. El lado de decode corre dos requests y 19 más esperan memoria de decode. Ese pool es pequeño: el servidor de decode estaba en la tarjeta compartida con 2,925 tokens, contra 24,094 en la tarjeta de prefill.
2. `TCP lane queue-full rejection count: 4096`. Prefill seguía produciendo KV caches para requests que decode no podía tomar, y la cola de transferencia hacia decode se llenó.
3. `Session ... failed.` A los tres minutos del sweep murió la sesión de transferencia, y no volvió.
4. `Prefill transfer failed lines: 2902`. Cada request posterior falló su transferencia.
5. `Successful requests: 240` con `Total generated tokens (retokenized): 0` y `Mean TTFT (ms): 0.00`. Cada request fallido aun devolvió HTTP 200 a través del router, sin texto.

### Por qué el summary mintió

El cliente cuenta un éxito por el status code. La línea de throughput cuenta los tokens que el cliente pidió, 128 por request con el token final ignorado, no los tokens que recibió. Solo dos números delataron la corrida: los tokens de output retokenizados, que cuentan lo que regresó, y un tiempo al primer token de cero, que ningún request real puede tener. El manual no publicó la cifra de throughput, y su kit ahora rechaza una corrida en la que cada request tiene un TTFT de 0.

### El split intercambiado

El equipo luego puso decode en la tarjeta con el pool completo de 24,094 tokens y prefill en la tarjeta compartida con 2,925. De 1 a 8 usuarios cada request regresó con texto. A 16 usuarios solo 2,048 de 8,192 tokens generados regresaron como texto. A 32 usuarios cada request regresó vacío, y el kit detuvo el sweep. La dirección original falló antes: a 2 usuarios solo 512 de 2,048 tokens generados regresaron, y a 4 usuarios ninguno. La conclusión del manual es que no tiene un resultado medido para el split bajo carga en este par de tarjetas, y no reclama uno.

### La regla

Comprueba `Total generated tokens (retokenized)` contra `Total generated tokens` en cada benchmark disagregado antes de leer su throughput, y mira la distribución de TTFT buscando valores que no pueden ser reales. En producción, vigila los contadores bootstrap-failed y transfer-failed, la latencia y velocidad de transferencia, y los gauges de pre-asignación y cola de transferencia de decode.

## Seguimientos

- **Nivel 3:** ¿Qué dos números de un summary así debes leer antes que el throughput? Esperado: los tokens de output retokenizados contra los tokens generados, y la distribución de TTFT; una brecha entre los dos conteos de tokens o un primer token de cero significa requests que regresaron sin texto.
- **Nivel 4:** ¿Por qué se llenó el pool de decode mientras prefill seguía trabajando? Esperado: la copia de decode estaba en la tarjeta compartida con un pool de 2,925 tokens, así que corrió 2 requests y 19 esperaron memoria; prefill tenía 24,094 tokens y seguía produciendo KV para ellos, así que la cola de transferencia hacia decode se llenó y la sesión murió.
- **Nivel 4:** El split intercambiado sirvió texto hasta 8 usuarios y lo perdió a 16 y 32. ¿Qué dice eso del par? Esperado: el lado pequeño limita al par tenga el rol que tenga; con prefill en la tarjeta pequeña, 2,048 de 8,192 tokens generados regresaron a 16 usuarios y ninguno a 32, así que no hay resultado medido para este par bajo carga, y el reporte honesto lo dice.

## Respuestas incorrectas

- "240 de 240 requests tuvieron éxito, así que el sistema está sano." El router devolvió HTTP 200 sin texto por cada request fallido; cero tokens retokenizados y un primer token de 0.00 ms muestran que no se generó nada.
- "751.85 le gana a 728.61, así que la disagregación ganó." La cifra cuenta tokens que el cliente pidió, no tokens que recibió; el manual no la publicó, y su kit ahora rechaza una corrida en la que cada request tiene un TTFT de 0.
- "El backend TCP es el problema, así que usa RDMA." La cola se llenó porque decode no podía tomar el KV: corría 2 requests con 19 esperando memoria en un pool de 2,925 tokens; un enlace más rápido no agrega memoria al lado de decode.
- "Los retries habrían arreglado las transferencias fallidas." La sesión falló a los tres minutos y no volvió, así que cada transferencia posterior falló; el arreglo es un pool de decode que pueda sostener los requests y una comprobación de que el output existe.

## Enseñado en

[La sección de disagregación de SGLang](../../../manuals/sglang-101/sections/6-3-prefill-decode-disaggregation.md) tiene el listing de queue-full, el split intercambiado y la regla de comprobar los tokens retokenizados.