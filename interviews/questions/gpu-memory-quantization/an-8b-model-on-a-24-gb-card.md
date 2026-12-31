---
id: an-8b-model-on-a-24-gb-card
title: Why an 8B model fails to start on a 24 GB card
card: gpu-memory-quantization
kind: estimate
level: 2
roles: [inference-engineer, applied-ai-engineer]
rounds: [screen, debugging]
tags: [max-model-len, kv-pool, startup, l4, fp8]
minutes: 8
lessons: []
manuals: [vllm-101#s-serve-long-contexts-and-hybrid-models, vllm-101#s-count-the-memory-before-you-pick-a-gpu, sglang-101#s-quantization]
practice: []
cheatsheet: []
related: []
updated: 2026-11-03
---

Tu compañero arranca Qwen/Qwen3-8B en BF16 sobre una L4 sin opciones, y el arranque falla con un error sobre el KV cache y --max-model-len. El mismo comando funciona en una tarjeta más grande. Explica el fallo con números y di qué configuras.

## Respuesta corta

La configuración del modelo da un contexto de 40,960 tokens, y vLLM lo toma como longitud máxima cuando no estableces ninguna. A 144 KiB por token, una sola request a esa longitud necesita 5.6 GiB de KV cache, y en una tarjeta de 24 GB los 16.4 GB de pesos pueden dejar menos que eso, así que la comprobación del arranque falla antes de que se imprima la línea del pool. Ajusta `--max-model-len` al prompt más largo más la respuesta que manden tus usuarios; el pool se queda igual de tamaño, y el límite solo evita que una solicitud se lo quede todo.

## Respuesta completa

### La aritmética

Los pesos de Qwen3-8B en BF16 ocupan 16.4 GB. SGLang midió la carga en la misma tarjeta en 15.28 GB y quedaron 6.59 GB libres, con los que dimensionó un pool de 24,094 tokens, 1.65 GB para las claves y 1.65 GB para los valores, con una memory fraction de 0.85. Un pool de ese tamaño sostiene unos 3.31 GiB. Una solicitud a la longitud por defecto de 40,960 tokens necesita 40,960 por 144 KiB, que es 5.6 GiB, más que todo el pool. vLLM comprueba que al menos una solicitud a la longitud máxima quepa, así que el arranque se detiene.

### Ajusta la longitud a propósito

Ajusta `--max-model-len` al prompt más largo más la respuesta que manden tus usuarios. El tamaño del pool no cambia. Un límite más corto solo evita que una solicitud se quede el pool entero, y deja pasar la comprobación del arranque. La línea del pool entonces imprime la concurrencia máxima a esa longitud: en la L4 leí `GPU KV cache size: 24,096 tokens, Maximum concurrency for 8,192 tokens per request: 2.94x`. Las solicitudes reales ocupan menos que el límite, así que caben más: unos 37 usuarios con 512 tokens de prompt y 128 de salida cada uno.

### Comprueba la longitud tras una actualización

Algunos modelos extienden su contexto con un método de escalado. En la release 0.30.0 vLLM cambió cómo lee ese método, y en algunos modelos la longitud que vLLM derivaba de la configuración se hizo más corta; las release notes dan un modelo que pasó de 131,072 a 32,768 tokens. Tras una actualización, lee la longitud derivada en el registro de arranque, y ajusta la longitud tú mismo si cambió.

### Otras formas de hacer espacio

El checkpoint FP8 del mismo modelo cargó 8.81 GB de pesos en la L4 y dejó 13.06 GB. Con una caché FP8 también, el pool pasó de 24,094 a 142,369 tokens. Una memory fraction ajustada demasiado bajo tiene el efecto contrario: con 0.74 el pool BF16 era de 6,559 tokens, y cuatro prompts compartidos de 2,048 tokens ya no cabían juntos.

### Revisa la configuración

La línea del pool solo se imprime cuando el arranque tiene éxito. Si el arranque se detiene con el error sobre la caché y la longitud máxima, baja `--max-model-len` hasta que se imprima la línea del pool, lee su concurrencia y compárala con los usuarios que planeas servir a longitud completa.

## Seguimientos

- **Nivel 2:** ¿Bajar la longitud máxima del modelo te da más usuarios? Esperado: no; el pool se queda igual de tamaño, y el límite solo evita que una solicitud se lo quede todo y deja pasar la comprobación del arranque; para más usuarios necesitas un pool más grande, con una caché FP8, pesos FP8 o una tarjeta más grande.
- **Nivel 3:** El mismo modelo arrancaba el mes pasado y falla tras una actualización con los mismos flags. ¿Qué revisas? Esperado: la longitud de contexto derivada en el registro de arranque; una release cambió cómo se lee el método de escalado y acortó la longitud de un modelo de 131,072 a 32,768, y un cambio en la otra dirección puede hacer fallar la comprobación, así que ajusta la longitud tú mismo.
- **Nivel 4:** Estima el pool cuando el checkpoint FP8 reemplaza al BF16 en la misma tarjeta y la caché también es FP8. Esperado: los pesos bajan a 8.81 GB y dejan 13.06 GB, y cada token ocupa la mitad de bytes, así que el pool subió de 24,094 a 142,369 tokens en la ejecución del manual.

## Respuestas incorrectas

- "La tarjeta es demasiado pequeña para un modelo de 8B." Los pesos caben y sobran unos 6.59 GB; la comprobación falla porque una solicitud a la longitud por defecto de 40,960 tokens necesita 5.6 GiB de caché, así que ajusta la longitud a lo que mandan tus usuarios.
- "Sube la memory fraction para que arranque." La distancia entre 5.6 GiB y el espacio disponible es mayor de lo que un paso de fraction puede cerrar en esta tarjeta; la palanca es la longitud, y una fraction demasiado alta no deja nada para las activaciones.
- "Baja la longitud máxima para que caben más usuarios." Hace que quepa el arranque, no más usuarios; el tamaño del pool no cambia con el límite.
- "El pool de KV se dimensiona a partir de los pesos." Se dimensiona a partir de lo que queda tras los pesos y el perfil de arranque, así que lee la línea de memoria KV disponible, no el conteo de parámetros.

## Enseñado en

[Serve long contexts and hybrid models](../../../manuals/vllm-101/sections/2-6-serve-long-contexts-and-hybrid-models.md) explica la comprobación de longitud, [Count the memory before you pick a GPU](../../../manuals/vllm-101/sections/2-1-count-the-memory-before-you-pick-a-gpu.md) dimensiona el pool, y [la sección de cuantización de SGLang](../../../manuals/sglang-101/sections/4-3-quantization.md) muestra las líneas de arranque de la misma tarjeta.