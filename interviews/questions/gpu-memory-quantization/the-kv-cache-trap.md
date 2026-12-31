---
id: the-kv-cache-trap
title: The model is 35 GB now, so it fits
card: gpu-memory-quantization
kind: concept
level: 1
roles: [inference-engineer, applied-ai-engineer, forward-deployed-ai-engineer]
rounds: [screen, ml-breadth]
tags: [kv-cache, gpu-memory, quantization, capacity]
minutes: 5
lessons: [phases/17-infrastructure-and-production/09-production-quantization]
manuals: [vllm-101#s-count-the-memory-before-you-pick-a-gpu, sglang-101#s-kv-bytes-per-token-and-the-kv-pool]
practice: []
cheatsheet: []
related: []
updated: 2026-11-03
---

Un compañero dice: cuantizamos el modelo de 70B a 4 bits, así que ahora pesa 35 GB y cabe en una tarjeta de 80 GB con espacio de sobra. ¿Qué le falta a esa frase?

## Respuesta corta

La KV cache. La cuantización de pesos encoge los pesos, y la caché de las solicitudes en curso es un presupuesto separado que se queda en BF16 o FP8 y crece con cada token en vuelo; con 128 solicitudes simultáneas y un contexto de 2k la lección la pone cerca de 20 GB para un modelo de 70B, más unos 5 GB de activaciones, así que el total ronda los 60 GB sobre la tarjeta de 80 GB. Esos 20 GB son la cifra aproximada de la lección, así que compruébala contra la configuración: Llama-3.1-70B mantiene 320 KiB por token en BF16, y 128 requests completas de 2k tokens necesitan entonces unas cuatro veces la cifra de la lección, lo cual no cabe junto a los pesos en una sola tarjeta de 80 GB. Cuenta los pesos, la caché a tu concurrencia y contexto pico, y las activaciones juntos, y lee el tamaño del pool en el registro de arranque tras el start.

## Respuesta completa

### El presupuesto tiene tres partes

El conteo de la propia lección para un modelo de 70B con pesos de 4 bits:

| Parte | Tamaño |
|---|---|
| Pesos, 4 bits desde 140 GB en FP16 | unos 35 GB |
| KV cache con 128 solicitudes simultáneas y un contexto de 2k | unos 20 GB |
| Activaciones | unos 5 GB |
| Total | unos 60 GB |

La frase "ahora pesa 35 GB" olvida la caché y las activaciones. Presupuesta la tarjeta entera, y cuenta la caché desde la configuración de tu modelo: Llama-3.1-70B mantiene 320 KiB por token en BF16, así que con contextos completos de 2k su cache sola es unas cuatro veces los 20 GB de la tabla.

### A dónde va la caché

Cada token de una solicitud en curso guarda sus claves y sus valores en memoria de GPU hasta que la solicitud termina. Los bytes por token salen de cuatro números de la configuración del modelo: capas por KV heads por head size por 2 para la clave y el valor, por los bytes por valor. Qwen3-8B mantiene 144 KiB por token en BF16 y Qwen3-30B-A3B mantiene 96 KiB, porque las KV heads deciden el número y el conteo de parámetros no. El motor da a la caché lo que queda tras los pesos y el perfil de arranque, y los usuarios que caben son el pool dividido entre el contexto que sostiene un usuario, prompt más salida. En la GB10 los pesos del modelo de 30B ocuparon 56.93 GiB, quedaron 31.32 GiB para la caché, y a 96 KiB por token eso son unos 342,000 tokens.

### La cuantización de KV es su propia decisión

Una caché FP8 reduce a la mitad los bytes por token, lo cual duplica los usuarios a la misma longitud. Es una elección separada del formato de pesos, con sus propias escalas y su propio efecto sobre los valores de attention, así que necesita su propia comprobación de precisión. Cuantizar los pesos no encoge la caché.

### Cómo caber más, en orden de costo

1. Baja la longitud máxima del modelo a la solicitud real más larga. Esto no hace crecer el pool, pero evita que una solicitud se lo quede todo.
2. Usa una KV cache FP8.
3. Usa pesos FP8 o de 4 bits, que liberan memoria para la caché.
4. Usa una GPU con más memoria, o divide el modelo.

### Lee el registro

Lee dos líneas tras cada arranque: la línea de carga de pesos y la línea de memoria de KV cache disponible. La línea del pool luego da los tokens y la concurrencia máxima a la longitud completa, lo cual asume que cada usuario llena el máximo; los usuarios reales sostienen menos, así que caben más.

## Seguimientos

- **Nivel 1:** ¿Qué tres cosas ocupan memoria en una GPU de servicio de inferencia? Esperado: los pesos, la KV cache de los tokens en vuelo, y las activaciones con la memoria de trabajo del arranque; el motor da a la caché lo que queda tras las otras dos.
- **Nivel 2:** ¿Con qué crece la KV cache? Esperado: con el número de solicitudes en curso y el contexto que sostiene cada una, prompt más salida, así que crece con la concurrencia y con la longitud, no con los pesos.
- **Nivel 3:** Cuantizar los pesos a 4 bits y cuantizar la caché a FP8 son decisiones distintas. ¿Por qué? Esperado: los pesos son un costo fijo y su cuantización cambia la matemática de matrices; la caché es por token y su cuantización cambia los valores de attention directamente, así que necesita su propia comprobación de precisión y sus propias escalas.
- **Nivel 4:** ¿Dónde en el registro de arranque confirmas que el presupuesto aguantó? Esperado: en la línea de carga de pesos, la línea de memoria de KV cache disponible y la línea del tamaño del pool con su concurrencia máxima; divide el pool entre prompt más salida por usuario en vez de entre la longitud máxima.

## Respuestas incorrectas

- "El modelo pesa 35 GB, así que el resto es libre para usuarios." La KV cache y las activaciones toman su parte primero; con 128 solicitudes simultáneas y un contexto de 2k la lección pone la caché cerca de 20 GB y el total cerca de 60 GB.
- "Cuantizar los pesos también encoge la cache." La caché se queda en su propio dtype; solo se reduce a la mitad si cuantizas la caché, lo cual es una elección separada con su propio efecto de precisión.
- "La cache es pequeña porque el modelo es pequeño." Los bytes por token dependen de las capas y de las KV heads; un modelo experto de 30B mantiene 96 KiB por token y un modelo denso de 8B, 144 KiB.

## Enseñado en

[La lección de cuantización en producción](../../../phases/17-infrastructure-and-production/09-production-quantization/docs/en.md) nombra la trampa, y [Count the memory before you pick a GPU](../../../manuals/vllm-101/sections/2-1-count-the-memory-before-you-pick-a-gpu.md) cuenta la cache.