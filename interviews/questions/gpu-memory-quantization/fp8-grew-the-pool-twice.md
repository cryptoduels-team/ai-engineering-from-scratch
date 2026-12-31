---
id: fp8-grew-the-pool-twice
title: Why FP8 grew the pool 4.77 times and not 2
card: gpu-memory-quantization
kind: estimate
level: 3
roles: [inference-engineer]
rounds: [ml-depth, system-design]
tags: [fp8, kv-pool, gb10, weights, capacity]
minutes: 8
lessons: []
manuals: [sglang-101#s-quantization]
practice: []
cheatsheet: []
related: []
updated: 2026-11-03
---

En una GB10, un servidor BF16 de Qwen/Qwen3-30B-A3B-Instruct-2507 carga 57.75 GB de pesos y dimensiona un pool de KV de 227,243 tokens. Te pasas al checkpoint FP8 y agregas `--kv-cache-dtype fp8_e4m3` con la misma memory fraction. Estima el nuevo pool, y explica por qué no es simplemente el doble del viejo.

## Respuesta corta

Dos efectos se multiplican. Los pesos FP8 cayeron a 29.75 GB y liberaron 28.00 GB, que la fraction entregó al pool, así que el pool creció de 20.80 GB a 49.58 GB en las unidades del log; y cada token pasó a ocupar la mitad de bytes, 49,152 en vez de 98,304 para 48 capas con 4 KV heads de tamaño 128. El pool pasó de 227,243 a 1,083,008 tokens, 4.77 veces más, y el tiempo de carga bajó de 323.61 s a 152.29 s.

## Respuesta completa

### Los dos registros de arranque

El servidor BF16 cargó los pesos en 323.61 s con un uso de memoria de 57.75 GB y asignó una caché de 227,243 tokens, 20.80 GB en las unidades del log. El servidor FP8 registró `Detected fp8 checkpoint`, luego `Using FP8 KV cache but no scaling factors provided. Defaulting to scaling factors of 1.0`, cargó en 152.29 s con 29.75 GB, y asignó 1,083,008 tokens, 24.79 GB para las claves y 24.79 GB para los valores. Ambos usaron `--mem-fraction-static 0.7`, y ninguno recibió un flag `--quantization`, porque SGLang lee el método desde el checkpoint.

### La aritmética

La fraction fija la porción para los pesos y el pool juntos. Pesos más pequeños dejan más de esa porción para el pool: los pesos liberaron 28.00 GB y el pool creció en 28.78 GB. Al mismo tiempo cada token necesita la mitad de bytes con una caché FP8. Los dos factores se multiplican, y así es como 227,243 tokens se volvieron 1,083,008. La GB10 tiene 121.7 GiB de memoria, así que al pool BF16 nunca le faltó espacio en el sweep cerrado; en la L4, donde los pesos ocupaban la mayor parte de la tarjeta, el mismo par creció el pool de 24,094 a 142,369 tokens, 5.91 veces.

### La velocidad también se movió

| Concurrency | BF16 output tok/s | FP8 output tok/s | BF16 median TPOT | FP8 median TPOT |
|---|---|---|---|---|
| 1 | 29.14 | 51.50 | 32.52 ms | 18.41 ms |
| 8 | 74.11 | 137.00 | 102.21 ms | 54.96 ms |
| 32 | 150.66 | 283.19 | 201.91 ms | 104.12 ms |
| 64 | 235.38 | 440.86 | 254.06 ms | 131.78 ms |

FP8 dio de 1.73 a 1.88 veces el rendimiento en toda concurrencia. El decode en esta máquina lee los pesos de una memoria con bandwidth modesto, así que la mitad de bytes de pesos dio casi el doble de velocidad. Ese es un resultado distinto al de un reporte de campo de una caché FP8 sola, que era unos cuantos por ciento más lenta por token y ganaba en capacidad.

### Las escalas

La segunda línea del registro es la advertencia. No se dio ningún archivo de escala, así que toda KV scale es 1.0. El índice de pesos de este checkpoint FP8 lista weight scales y ninguna KV scale, así que las escalas de pesos no implican escalas de caché. Ambos servidores escribieron los mismos 12 tokens para un prompt greedy, lo cual no es una comprobación de precisión. La comprobación GSM8K sobre 500 preguntas, corrida en la L4 con el modelo de 8B, dio intervalos que se solapaban para toda configuración FP8, y esa es la forma de comprobación que hay que correr en tu propio modelo.

## Seguimientos

- **Nivel 3:** ¿Por qué el pool creció 4.77 veces y no 2 veces? Esperado: reducir a la mitad los bytes por token duplica los tokens en la misma memoria, y los pesos más pequeños además le dieron al pool 28.78 GB más de memoria; los dos factores se multiplican.
- **Nivel 3:** ¿Por qué la ratio fue 5.91 en la L4 y 4.77 en la GB10 para el mismo cambio? Esperado: en la tarjeta de 24 GB los pesos ocupaban la mayor parte de la memoria, así que reducirlos a la mitad más que duplicó los bytes del pool; en la GB10 los pesos eran una porción menor, así que la memoria liberada importó menos.
- **Nivel 4:** Ambos servidores devolvieron una respuesta idéntica de 12 tokens a la primera request con temperature 0. ¿Eso es una comprobación de precisión? Esperado: no, un prompt no prueba nada; corre un benchmark como el set GSM8K de 500 preguntas y compara los intervalos, y lee la advertencia de escala, porque este checkpoint tiene weight scales y ninguna KV scale, así que la caché corrió con una escala de 1.0.

## Respuestas incorrectas

- "FP8 reduce los bytes a la mitad, así que el pool se duplica." Los pesos también se encogieron de 57.75 a 29.75 GB y esa memoria fue al pool, así que el pool creció 4.77 veces en la GB10 y 5.91 veces en la L4.
- "El checkpoint FP8 trae escalas, así que la KV cache está calibrada." Su índice de pesos lista weight scales y ninguna KV scale; el servidor registró que usó una escala de 1.0 para la caché.
- "Pasa --quantization fp8 para que el servidor lo sepa." SGLang detectó el checkpoint por sí solo, y un flag que no coincide con el checkpoint lanza un error al arranque; para un checkpoint publicado no pases ningún flag.
- "La velocidad extra viene del pool más grande." Al pool BF16 en la GB10 nunca le faltó espacio; la velocidad vino de la mitad de bytes de pesos por paso de decode en una memoria con bandwidth modesto, de 1.73 a 1.88 veces en toda concurrencia.

## Enseñado en

[La sección de cuantización de SGLang](../../../manuals/sglang-101/sections/4-3-quantization.md) tiene los dos logs de arranque y el sweep.