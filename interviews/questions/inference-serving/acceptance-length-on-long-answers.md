---
id: acceptance-length-on-long-answers
title: Acceptance by draft position, tokens per pass
card: inference-serving
kind: estimate
level: 3
roles: [inference-engineer]
rounds: [ml-depth, debugging]
tags: [speculative-decoding, eagle3, acceptance-length, long-outputs]
minutes: 8
lessons: []
manuals: [vllm-101#s-speed-up-decode-with-eagle3, sglang-101#s-speculative-decoding]
practice: []
cheatsheet: []
related: []
updated: 2026-11-03
---

Un servidor vLLM corre Qwen/Qwen3-8B con un modelo proponente EAGLE3 de profundidad 3. A lo largo de una ejecución de respuestas de cerca de 2,000 tokens a 8 usuarios, los contadores muestran que el modelo proponente en la posición uno fue aceptado con probabilidad 0.77, la posición dos con 0.54, y la posición tres con 0.38. Estima el número medio de tokens que confirma una pasada de verificación, y di qué comprobarías antes de depender de esa ganancia en respuestas largas.

## Respuesta corta

Cada pasada de verificación confirma los tokens propuestos que se aceptan más un token adicional del modelo objetivo, así que la longitud de aceptación media es uno más la suma de las tasas de aceptación por posición. Con 0.77, 0.54 y 0.38 eso es unos 2.69 tokens por pase, el valor que vLLM reportó en GSM8K en esa corrida. Antes de confiar en eso en respuestas largas leería la aceptación de las respuestas más largas solas, con largos de salida reales y sin ignore-eos, porque otro estudio vio la aceptación caer de unos 3.7 a unos 1.5 en respuestas que corrían hacia 20,000 tokens.

## Respuesta completa

### La aritmética

Las tasas por posición ya incluyen el orden de la cadena: la posición dos solo puede aceptarse si la posición uno lo fue, y 0.54 es la proporción de todos los pases en los que la posición dos fue aceptada. El número esperado de tokens propuestos que se aceptan es la suma de las tasas, y el modelo objetivo siempre agrega un token propio, así que:

```text
mean acceptance length = 1 + 0.77 + 0.54 + 0.38 = 2.69
```

En ShareGPT la misma corrida dio 0.67, 0.42 y 0.26, que es 2.35. Ambos coinciden con la longitud de aceptación media que vLLM reportó desde sus contadores.

### Lo que el manual midió en respuestas largas

Qwen/Qwen3-8B en BF16 a 8 usuarios, respuestas hasta 2,048 tokens, sin ignore-eos, respuesta mediana de 1,800 a 2,000 tokens:

| Engine | Dataset | Longitud de aceptación media | Aceptados por posición de propuesta 1 / 2 / 3 |
|---|---|---|---|
| SGLang EAGLE3 | GSM8K | 2.68 | |
| SGLang EAGLE3 | ShareGPT | 2.32 | |
| vLLM EAGLE3 | GSM8K | 2.69 | 0.77 / 0.54 / 0.38 |
| vLLM EAGLE3 | ShareGPT | 2.35 | 0.67 / 0.42 / 0.26 |

En respuestas cortas de 128 tokens en la misma sesión, SGLang dio 2.69 a 2.78 en GSM8K y 2.33 a 2.43 en ShareGPT. Sus respuestas largas se quedaron dentro de 0.01 de esos rangos.

### Por posición dentro de la respuesta

Una segunda prueba corrió 8 prompts con thinking encendido, greedy, a un usuario, hasta 4,096 tokens, y leyó la aceptación en segmentos:

| Segmento de la salida | SGLang | vLLM |
|---|---|---|
| 0 a 256 | 2.05 a 2.64 (8) | 2.14 a 2.51 (8) |
| 256 a 512 | 1.95 a 2.64 (8) | 2.09 a 2.55 (8) |
| 512 a 1,024 | 2.11 a 2.77 (8) | 2.12 a 2.79 (8) |
| 1,024 a 2,048 | 2.09 a 2.47 (5) | 1.72 a 2.66 (5) |
| 2,048 a 4,096 | 2.33 y 2.48 (2) | 2.35 y 2.60 (2) |

Hasta 4,096 tokens la aceptación no cayó de forma constante. Solo 2 de los 8 prompts corrieron pasado 2,048 tokens, así que el último segmento descansa en dos respuestas, y el límite de 4,096 vino de la memoria en esa GPU. Así que la prueba no alcanzó el rango del estudio que vio la caída.

### Cuando la aceptación sí cae

Un incidente muestra una causa diferente. Una configuración de propuesta con 2,048 posiciones y sin rope scaling aceptó 3.2 tokens con 1k tokens de entrada, 1.6 con 3k y 1.2 con 10k. A 10k el servidor produjo 63.9 tokens por segundo contra 102.7 sin especulación. El modelo proponente no podía leer pasado su límite de posición. Agregar el rope scaling y 131,072 posiciones a la configuración del modelo proponente lo arregló. La variable de override que salta la comprobación de contexto quita la comprobación y no le enseña al modelo proponente a leer prompts largos.

### Qué leer

- vLLM: `spec_decode_num_draft_tokens` y `spec_decode_num_accepted_tokens` desde `/metrics`, y la línea `SpecDecoding metrics` en el registro.
- SGLang: `accept len` y `accept rate` en cada línea del registro de decodificación, `sglang:spec_accept_length` desde `/metrics`, y `spec_accept_length` en el `meta_info` de cada respuesta `/generate`, lo cual te da el valor por respuesta.
- Compara el P99 ITL y el P99 TTFT con y sin el modelo proponente, y compara `max_position_embeddings` del modelo proponente con tus prompts más largos.

## Seguimientos

- **Nivel 3:** ¿Por qué el token adicional siempre está ahí? Esperado: el modelo objetivo computa una distribución una posición pasado el último draft aceptado, así que aun cuando cada draft es rechazado el pase escribe un token propio, como lo haría la decodificación simple.
- **Nivel 3:** Las tasas de ShareGPT eran 0.67, 0.42 y 0.26. ¿Qué longitud obtienes, y por qué está por debajo de GSM8K? Esperado: 2.35; el chat abierto es más difícil de predecir para el modelo proponente que los pasos de matemática y el código, así que menos drafts calzan con el modelo objetivo.
- **Nivel 4:** La aceptación era 3.2 con 1k tokens de entrada y 1.2 con 10k en un modelo proponente con 2,048 posiciones. ¿Causa y arreglo? Esperado: el modelo proponente no podía leer pasado su límite de posición, así que sus predicciones degradan con la longitud del prompt; el rope scaling y el conteo de posiciones más largo en la configuración del modelo proponente lo arreglaron, y la variable de override solo quita la comprobación.

## Respuestas incorrectas

- "La longitud de aceptación media es la media de las tres tasas." Es el conteo esperado de tokens propuestos que se aceptan, la suma de las tasas, más el token adicional; 0.77 más 0.54 más 0.38 más uno es 2.69, no un valor por debajo de uno.
- "Una longitud de aceptación de 2.69 significa 2.69 veces la velocidad." Cada pase también paga los pasos del modelo proponente y la comprobación; en la L4 el modelo dense dio cada token 1.6 a 2.3 veces más rápido y nada más de salida desde 32 usuarios, porque el modelo proponente tomaba espacio del espacio de caché.
- "Una respuesta larga mantiene la aceptación de una corta." En la prueba del propio manual hasta 4,096 tokens sí, pero otro estudio vio caer de unos 3.7 a unos 1.5 hacia 20,000 tokens, y un modelo proponente con posiciones de menos cayó de 3.2 a 1.2 con la longitud del prompt; lee tus propias respuestas largas.

## Enseñado en

[Speed up decode with EAGLE3](../../../manuals/vllm-101/sections/4-1-speed-up-decode-with-eagle3.md) y [la sección de speculative decoding de SGLang](../../../manuals/sglang-101/sections/4-4-speculative-decoding.md) guardan las tablas de aceptación por posición y por longitud de respuesta.