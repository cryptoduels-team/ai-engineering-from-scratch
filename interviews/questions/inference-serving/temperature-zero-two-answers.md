---
id: temperature-zero-two-answers
title: Temperature zero gave two different answers
card: inference-serving
kind: concept
level: 2
roles: [inference-engineer, ai-evaluation-reliability-engineer, applied-ai-engineer]
rounds: [ml-depth, debugging]
tags: [determinism, batch-invariance, prefix-cache, greedy, seed]
minutes: 8
lessons: []
manuals: [vllm-101#s-get-reproducible-outputs, sglang-101#s-deterministic-inference-and-logprobs]
practice: []
cheatsheet: []
related: []
updated: 2026-11-03
---

Corres la misma eval dos veces en temperatura 0 en un engine de servicio y los scores difieran. Envías el prompt que falla solo y obtienes una respuesta, luego lo envías dentro de un batch ocupado y obtienes otra. Nada cambió en el request. Explica qué sí cambió, y qué puede y qué no puede arreglar una seed.

## Respuesta corta

El batch cambió la aritmética. La suma de punto flotante no es asociativa, y los kernels parten sus sumas por el tamaño del batch, de modo que el mismo request suma sus números en un orden diferente en un batch de 3 que en un batch de 30; un cambio en el último bit puede voltear el logit top, y cada token posterior entonces sigue un texto diferente. El prefix cache hace lo mismo, porque un request que reusa bloques cacheados corre un path de prefill diferente, y lo mismo hace el dtype. Una seed solo fija los sorteos aleatorios del muestreo, así que no basta: offline, corre el engine en un proceso con el mismo orden; online, usa el modo batch-invariant y paga su costo de velocidad.

## Respuesta completa

### Cuatro cosas que cambian un request

- **El batch.** Las multiplicaciones de matriz, el softmax y las normas parten sus sumas en tiles, y muchos kernels escogen la partición desde el tamaño del batch.
- **El schedule.** En un servidor multiproceso, el timing de los requests decide a qué batch se une cada uno.
- **El prefix cache.** Un request que reusa bloques cacheados computa su prompt de una manera diferente que un request sin hit.
- **El dtype.** BF16 y FP16 redondean cada número diferente, así que el mismo modelo escribe texto diferente en los dos.

La seed de vLLM usa por defecto 0 y no se puede desactivar, porque el speculative decoding necesita que cada worker muestree los mismos tokens. Así que una seed siempre está ahí, y no basta por sí sola.

### Lo que contó el manual

Outputs greedy de Qwen3-0.6B, 32 preguntas de ShareGPT después de un system prompt compartido de unos 170 tokens, 128 tokens de output, comparados token por token entre dos corridas. El número entre corchetes es la posición mediana del primer token que difiera:

| Comparación | SGLang | vLLM |
|---|---|---|
| repetición con flush contra corrida fresca | 0 de 32 | 0 de 32 |
| caché apagada contra caché apagada | 0 de 32 | 0 de 32 |
| fresca contra caché caliente | 21 de 32 (45) | 11 de 32 (57) |
| caché encendida contra caché apagada | 25 de 32 (26) | 21 de 32 (48) |

Con un usuario y el mismo estado de caché, el texto se repitió exactamente. Una caché caliente cambió 21 de 32 outputs en SGLang y 11 de 32 en vLLM. A 64 usuarios enviados a la vez, dos corridas con la caché apagada aun diferían, en 27 de 64 outputs en SGLang y 50 de 64 en vLLM: el batch solo cambió la mayoría de los outputs. BF16 contra FP16 con un usuario cambió 48 de 64 outputs en vLLM y 51 de 64 en SGLang para el modelo 0.6B, y 56 y 57 de 64 para Qwen3-1.7B.

La sonda de SGLang en la GB10 hace el punto en un prompt. Enviada cinco veces sola y cinco veces dentro de un batch de 16 en temperatura 0, el servidor default escribió dos textos, que se partieron después de 238 caracteres. El primer request solo había computado su prompt desde cero; los cuatro posteriores lo encontraron en el radix cache. Con el modo determinista encendido, los diez requests escribieron el mismo texto.

### Qué lo arregla

| Caso | Arreglo | Costo |
|---|---|---|
| Evals offline con la clase `LLM` | `VLLM_ENABLE_V1_MULTIPROCESSING=0`, la misma seed, los mismos prompts en el mismo orden | el engine corre en tu proceso, así que el schedule se repite |
| Un servidor en vivo | `VLLM_BATCH_INVARIANT=1`, o `--enable-deterministic-inference` en SGLang | kernels más lentos para cada request |
| Evals greedy que deben coincidir exactamente | muestreo greedy más una de las dos anteriores | como arriba |

Cada arreglo también necesita el mismo hardware, la misma versión de engine y los mismos settings. En SGLang el flag reemplaza los operadores de matriz, softmax, norma y multiplicación batched con kernels batch-invariant, fuerza al sampler plano, fija el orden del all-reduce bajo paralelismo de tensor, acepta solo algunos attention backends, apaga el radix cache a menos que el backend lo soporte, y le da a cada request sin un `sampling_seed` la seed 42.

### Cómo probarlo

Corre la misma eval dos veces y compara los outputs token por token, no solo el score. Haz flush del prefix cache o reinicia el servidor antes de cada sonda. Si los outputs difieran, toma un prompt que difiera y córrelo solo dos veces. Si las dos respuestas coinciden cuando va solo, y la sonda batched empezó desde el mismo estado de caché, el batch causa la diferencia. SGLang trae un test que envía un prompt en tamaños de batch aleatorios y cuenta los outputs distintos, con modos para un prompt único, prefijos compartidos y prefill cacheado contra no cacheado.

## Seguimientos

- **Nivel 2:** ¿Qué comparaciones en la tabla del manual dieron el mismo texto cada vez? Esperado: una repetición tras un flush de caché contra una corrida fresca, y una repetición con la caché apagada contra la caché apagada, ambas 0 de 32 cambiadas en ambos engines.
- **Nivel 3:** ¿Por qué una caché de prefijo caliente puede cambiar una respuesta greedy cuando el modelo y el prompt son los mismos? Esperado: un request que reusa bloques cacheados computa su prompt en un path diferente que un prefill completo, de modo que los logits difieran en sus últimos bits, y un token cambiado cambia el resto; cambió 21 de 32 outputs en SGLang y 11 de 32 en vLLM.
- **Nivel 4:** Bajo carga, correr dos veces sin cache sigue dando salidas distintas. ¿Qué dice eso del arreglo? Esperado: el batch solo cambió la mayoría de los outputs, 50 de 64 en vLLM, así que un reset de caché basta solo con un usuario; un servidor en vivo necesita kernels batch-invariant, y el manual no probó ese modo a esa carga.

## Respuestas incorrectas

- "Temperatura 0 hace que el output sea determinista." Greedy escoge el logit top, y el batch cambia los logits en sus últimos bits; el servidor de la GB10 dio dos textos para un prompt en temperatura 0 sin que nada cambiara en el request.
- "Fija una seed y los outputs coinciden." La seed solo fija los sorteos aleatorios; la seed de vLLM usa por defecto 0 y no se puede desactivar, y los outputs aun cambiaron con el batch y la caché.
- "Haz flush de la caché antes de cada corrida y ya está." Con un usuario eso bastaba, 0 de 32 cambiaron; a 64 usuarios dos corridas con la caché apagada aun diferían en 50 de 64 outputs, porque el batch cambió las sumas.
- "Cámbiate a FP16 para resultados exactos." BF16 y FP16 redondean diferente, así que el mismo modelo escribe texto diferente en los dos dtypes, 48 de 64 outputs para el modelo 0.6B; mantén un dtype entre las corridas que comparas.

## Enseñado en

[Get reproducible outputs](../../../manuals/vllm-101/sections/3-8-get-reproducible-outputs.md) y [la sección de inferencia determinista de SGLang](../../../manuals/sglang-101/sections/4-6-deterministic-inference-and-logprobs.md) cuentan los outputs cambiados y listan los arreglos.