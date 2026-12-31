---
id: kv-bytes-per-token
title: Count the KV bytes per token from the config
card: gpu-memory-quantization
kind: estimate
level: 2
roles: [inference-engineer, applied-ai-engineer]
rounds: [screen, ml-depth]
tags: [kv-cache, bytes-per-token, grouped-query-attention, mla, capacity]
minutes: 8
lessons: []
manuals: [vllm-101#s-count-the-memory-before-you-pick-a-gpu, sglang-101#s-kv-bytes-per-token-and-the-kv-pool, sglang-101#s-quantization]
practice: []
cheatsheet: []
related: []
updated: 2026-11-03
---

Te dan dos configs de modelo. Modelo A: 36 capas, 8 KV heads, head size 128. Modelo B: 48 capas, 4 KV heads, head size 128, y casi cuatro veces los parámetros. Estima los bytes de KV cache por token de cada uno en BF16, di cuál cabe en más usuarios en un pool de KV del mismo tamaño, y explica por qué el conteo de parámetros te engañó si es que lo hizo.

## Respuesta corta

Los bytes de KV por token son 2 por capas por KV heads por head size por bytes por valor, donde el 2 cuenta la clave y el valor. El modelo A, que es Qwen/Qwen3-8B, sostiene 2 x 36 x 8 x 128 x 2 bytes, que son 144 KiB por token; el modelo B, que es Qwen/Qwen3-30B-A3B, sostiene 2 x 48 x 4 x 128 x 2 bytes, que son 98,304 bytes o 96 KiB. El modelo más grande mantiene menos bytes por token y cabe en más usuarios en el mismo pool, porque las KV heads y las capas deciden el costo y el conteo de parámetros no. En una sola tarjeta el modelo más grande además necesita espacio para pesos casi cuatro veces más grandes, así que su pool es más pequeño, y puede caber en menos usuarios en total.

## Respuesta completa

### La fórmula, contrastada con un log

```text
KV bytes per token = 2 x layers x KV heads x head size x bytes per value
```

Lee los primeros tres números de la configuración del modelo como `num_hidden_layers`, `num_key_value_heads` y `head_dim`. En BF16 un value ocupa 2 bytes; con una caché FP8 ocupa 1 byte. SGLang imprime el resultado al arranque. Para Qwen3-0.6B el log decía `bytes_per_slot=114688`, y la línea del pool daba cada término: 28 capas, 8 KV heads, una dimensión de head de 128 y bfloat16. El producto es 2 x 28 x 8 x 128 x 2, que son 114,688 bytes o 112 KiB. La fórmula y el log coinciden al byte.

### La misma aritmética sobre configs públicas

| Model | Attention | Bytes por token en BF16 | Por GPU |
|---|---|---|---|
| Qwen3-0.6B | GQA, 28 capas, 8 KV heads | 112 KiB | 112 KiB en una GPU |
| Qwen3-8B | GQA, 36 capas, 8 KV heads | 144 KiB | 144 KiB en una GPU |
| Qwen3-30B-A3B | GQA, 48 capas, 4 KV heads | 96 KiB | 96 KiB en una GPU |
| Llama-3.1-8B | GQA, 32 capas, 8 KV heads | 128 KiB | 128 KiB en una GPU |
| Llama-3.1-70B | GQA, 80 capas, 8 KV heads | 320 KiB | 40 KiB con paralelismo de tensor de 8 vías |
| DeepSeek-V3 | MLA, 61 capas, latent 512 más 64 | 68.6 KiB | 68.6 KiB en cada GPU |

Dos resultados sorprenden a la mayoría. Un modelo de 0.6B cuesta casi lo mismo por token que un modelo de 8B. Una conversación de 100,000 tokens en Llama-3.1-8B sostiene 12.2 GiB de KV, que está cerca del tamaño de los pesos.

### Por qué los parámetros engañan

Con grouped-query attention varias query heads comparten una clave y una value head, así que los modelos modernos tienen muchas menos KV heads que attention heads, y el conteo de KV heads es una decisión de diseño que no sigue el conteo de parámetros. El modelo de mixture-of-experts tiene casi cuatro veces los pesos del modelo denso de 8B y mantiene dos tercios de sus bytes por token.

Multi-head latent attention guarda un latent comprimido por token en vez de claves y values separados por head. Es pequeño por token, pero cada rank de paralelismo de tensor guarda el latent completo, así que agregar GPUs con paralelismo de tensor no agrega tokens.

### Convierte bytes en un pool

El motor da a la caché lo que queda tras los pesos y el perfil de arranque. En la GB10 con el modelo de 30B, 31.32 GiB de memoria de KV a 96 KiB por token sostienen unos 342,000 tokens. En la L4 con Qwen3-8B, un pool de 24,096 tokens a 144 KiB son 3.31 GiB. Divide el pool entre el contexto que sostiene un usuario, prompt más salida, para obtener los usuarios que caben. Una caché FP8 reduce los bytes a la mitad: para el modelo de 30B cada token ocupaba 49,152 bytes en vez de 98,304, y junto con pesos FP8 el pool de la GB10 creció de 227,243 a 1,083,008 tokens.

### Dónde leerlo

vLLM imprime `Available KV cache memory` y `GPU KV cache size` con la concurrencia máxima a la longitud completa. SGLang imprime `bytes_per_slot` o la línea `KV Cache is allocated` con el conteo de tokens, y `max_total_num_tokens` es el resultado de todo el cálculo. Comprueba que el número calculado y el log coincidan antes de planear.

## Seguimientos

- **Nivel 2:** Qwen3-0.6B tiene 28 capas y 8 KV heads con un head size de 128. ¿Cuánto cuesta un token y qué decía el log? Esperado: 2 x 28 x 8 x 128 x 2 bytes, 114,688 bytes o 112 KiB; el registro de arranque imprimió bytes_per_slot=114688, así que la fórmula y el log coinciden al byte.
- **Nivel 3:** Un modelo denso de 70B con 80 capas y 8 KV heads se divide entre 8 GPUs por paralelismo de tensor. ¿Cuánto sostiene cada GPU por token? Esperado: 320 KiB en total y 40 KiB en cada GPU, porque el paralelismo de tensor divide las KV heads entre los ranks.
- **Nivel 4:** ¿Por qué el mismo split no ayuda a un modelo de latent attention? Esperado: esa attention guarda un latent comprimido por token, unos 68.6 KiB para el modelo de 61 capas, que no se puede dividir entre heads; cada rank guarda el latent completo, así que ocho GPUs sostienen ocho copias y no agregan tokens.

## Respuestas incorrectas

- "Un modelo más grande siempre necesita más KV cache por token." El conteo de capas y las KV heads deciden el costo; el modelo experto de 30B mantiene 96 KiB por token contra 144 KiB del modelo denso de 8B.
- "Un modelo pequeño necesita una cache pequeña." Qwen3-0.6B mantiene 112 KiB por token, casi lo mismo que un modelo de 8B, porque tiene 28 capas y 8 KV heads.
- "El paralelismo de tensor siempre agrega capacidad de KV." Divide las KV heads de un modelo grouped-query, pero un modelo de latent attention guarda el latent completo en cada rank, así que más ranks no agregan tokens.
- "Cuenta los pesos y réstalalos de la tarjeta para obtener la cache." El motor también guarda un perfil de arranque y memoria de graphs; lee la memoria KV disponible y el tamaño del pool en el registro de arranque, y luego divide entre los bytes por token.

## Enseñado en

[Count the memory before you pick a GPU](../../../manuals/vllm-101/sections/2-1-count-the-memory-before-you-pick-a-gpu.md) y [The KV pool and bytes per token](../../../manuals/sglang-101/sections/3-1-kv-bytes-per-token-and-the-kv-pool.md) derivan la fórmula y la contrastan con los logs, y [la sección de cuantización de SGLang](../../../manuals/sglang-101/sections/4-3-quantization.md) la reduce a la mitad con FP8.