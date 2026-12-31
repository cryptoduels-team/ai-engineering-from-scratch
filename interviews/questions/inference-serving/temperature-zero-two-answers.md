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

Corres la misma eval dos veces en temperatura 0 en un motor de servicio y los scores difieren. Envías el prompt que falla solo y obtienes una respuesta, luego lo envías dentro de un lote ocupado y obtienes otra. Nada cambió en la solicitud. Explica qué sí cambió, y qué puede y qué no puede arreglar una semilla.

## Respuesta corta

El lote cambió la aritmética. La suma en coma flotante no es asociativa, y los kernels parten sus sumas por el tamaño del lote, de modo que la misma solicitud suma sus números en un orden diferente en un lote de 3 que en un lote de 30; un cambio en el último bit puede voltear el logit top, y cada token posterior entonces sigue un texto diferente. La caché de prefijos hace lo mismo, porque una solicitud que reusa bloques almacenados en caché corre un path de precarga diferente, y lo mismo hace el dtype. Una semilla solo fija los sorteos aleatorios del muestreo, así que no basta: offline, corre el motor en un proceso con el mismo orden; online, usa el modo batch-invariant y paga su costo de velocidad.

## Respuesta completa

### Cuatro cosas que cambian una solicitud

- **El lote.** Las multiplicaciones de matriz, el softmax y las normas parten sus sumas en tiles, y muchos kernels escogen la partición desde el tamaño del lote.
- **El schedule.** En un servidor multiproceso, el timing de las solicitudes decide a qué lote se une cada una.
- **La caché de prefijos.** Una solicitud que reusa bloques almacenados en caché computa su prompt de una manera diferente que una solicitud sin acierto.
- **El dtype.** BF16 y FP16 redondean cada número diferente, así que el mismo modelo escribe texto diferente en los dos.

La semilla de vLLM usa por defecto 0 y no se puede desactivar, porque el speculative decoding necesita que cada proceso de trabajo muestree los mismos tokens. Así que una semilla siempre está ahí, y no basta por sí sola.

### Lo que contó el manual

Salidas greedy de Qwen3-0.6B, 32 preguntas de ShareGPT después de un prompt del sistema compartido de unos 170 tokens, 128 tokens de salida, comparados token por token entre dos ejecuciones. El número entre corchetes es la posición mediana del primer token que difiere:

| Comparación | SGLang | vLLM |
|---|---|---|
| repetición con flush contra corrida fresca | 0 de 32 | 0 de 32 |
| caché apagada contra caché apagada | 0 de 32 | 0 de 32 |
| fresca contra caché caliente | 21 de 32 (45) | 11 de 32 (57) |
| caché encendida contra caché apagada | 25 de 32 (26) | 21 de 32 (48) |

Con un usuario y el mismo estado de caché, el texto se repitió exactamente. Una caché caliente cambió 21 de 32 salidas en SGLang y 11 de 32 en vLLM. A 64 usuarios enviados a la vez, dos ejecuciones con la caché apagada aun diferían, en 27 de 64 salidas en SGLang y 50 de 64 en vLLM: el lote solo cambió la mayoría de las salidas. BF16 contra FP16 con un usuario cambió 48 de 64 salidas en vLLM y 51 de 64 en SGLang para el modelo 0.6B, y 56 y 57 de 64 para Qwen3-1.7B.

La sonda de SGLang en la GB10 hace el punto en un prompt. Enviada cinco veces sola y cinco veces dentro de un lote de 16 en temperatura 0, el servidor por defecto escribió dos textos, que se partieron después de 238 caracteres. La primera solicitud solo había computado su prompt desde cero; las cuatro posteriores lo encontraron en el caché del árbol radix. Con el modo determinista encendido, las diez solicitudes escribieron el mismo texto.

### Qué lo arregla

| Caso | Arreglo | Costo |
|---|---|---|
| Evals offline con la clase `LLM` | `VLLM_ENABLE_V1_MULTIPROCESSING=0`, la misma semilla, los mismos prompts en el mismo orden | el motor corre en tu proceso, así que el schedule se repite |
| Un servidor en vivo | `VLLM_BATCH_INVARIANT=1`, o `--enable-deterministic-inference` en SGLang | kernels más lentos para cada solicitud |
| Evals greedy que deben coincidir exactamente | muestreo greedy más una de las dos anteriores | como arriba |

Cada arreglo también necesita el mismo hardware, la misma versión de engine y los mismos settings. En SGLang la opción reemplaza los operadores de matriz, softmax, norma y multiplicación agrupada con kernels batch-invariant, fuerza al sampler plano, fija el orden del all-reduce bajo paralelismo de tensor, acepta solo algunos attention backends, apaga el caché del árbol radix a menos que el backend lo soporte, y le da a cada solicitud sin un `sampling_seed` la semilla 42.

### Cómo probarlo

Corre la misma eval dos veces y compara las salidas token por token, no solo la puntuación. Haz flush de la caché de prefijos o reinicia el servidor antes de cada sonda. Si las salidas difieren, toma un prompt que difiera y córrelo solo dos veces. Si las dos respuestas coinciden cuando va solo, y la sonda por lotes empezó desde el mismo estado de caché, el lote causa la diferencia. SGLang trae un test que envía un prompt en tamaños de lote aleatorios y cuenta las salidas distintas, con modos para un prompt único, prefijos compartidos y precarga almacenado en caché contra no almacenado en caché.

## Seguimientos

- **Nivel 2:** ¿Qué comparaciones en la tabla del manual dieron el mismo texto cada vez? Esperado: una repetición tras un flush de caché contra una ejecución fresca, y una repetición con la caché apagada contra la caché apagada, ambas 0 de 32 cambiadas en ambos engines.
- **Nivel 3:** ¿Por qué una caché de prefijo caliente puede cambiar una respuesta greedy cuando el modelo y el prompt son los mismos? Esperado: una solicitud que reusa bloques almacenados en caché computa su prompt en un path diferente que un paso de precarga completo, de modo que los logits difieren en sus últimos bits, y un token cambiado cambia el resto; cambió 21 de 32 salidas en SGLang y 11 de 32 en vLLM.
- **Nivel 4:** Bajo carga, correr dos veces sin cache sigue dando salidas distintas. ¿Qué dice eso del arreglo? Esperado: el lote solo cambió la mayoría de las salidas, 50 de 64 en vLLM, así que un reinicio de caché basta solo con un usuario; un servidor en vivo necesita kernels batch-invariant, y el manual no probó ese modo a esa carga.

## Respuestas incorrectas

- "Temperatura 0 hace que la salida sea determinista." Greedy escoge el logit top, y el lote cambia los logits en sus últimos bits; el servidor de la GB10 dio dos textos para un prompt en temperatura 0 sin que nada cambiara en la solicitud.
- "Fija una seed y las salidas coinciden." La semilla solo fija los sorteos aleatorios; la semilla de vLLM usa por defecto 0 y no se puede desactivar, y las salidas aun cambiaron con el lote y la caché.
- "Haz flush de la caché antes de cada corrida y ya está." Con un usuario eso bastaba, 0 de 32 cambiaron; a 64 usuarios dos ejecuciones con la caché apagada aun diferían en 50 de 64 salidas, porque el lote cambió las sumas.
- "Cámbiate a FP16 para resultados exactos." BF16 y FP16 redondean distinto, así que el mismo modelo escribe texto diferente en los dos dtypes, 48 de 64 salidas para el modelo 0.6B; mantén un dtype entre las ejecuciones que comparas.

## Enseñado en

[Get reproducible outputs](../../../manuals/vllm-101/sections/3-8-get-reproducible-outputs.md) y [la sección de inferencia determinista de SGLang](../../../manuals/sglang-101/sections/4-6-deterministic-inference-and-logprobs.md) cuentan las salidas cambiadas y listan los arreglos.