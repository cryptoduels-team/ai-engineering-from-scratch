---
id: prefix-cache-order
title: Why one ID at the top of a prompt kills the cache
card: inference-serving
kind: debug
level: 2
roles: [inference-engineer, applied-ai-engineer, agentic-ai-engineer]
rounds: [debugging, ml-depth]
tags: [prefix-cache, kv-cache, ttft, prompt-layout]
minutes: 8
lessons: [phases/17-infrastructure-and-production/06-sglang-radixattention]
manuals: [sglang-101#s-prefix-friendly-prompts, vllm-101#s-make-repeated-prompts-hit-the-prefix-cache]
practice: []
cheatsheet: [sglang-serving, serving-engines-compared]
related: [scenarios/prefix-cache-inflated-benchmark]
updated: 2026-11-03
---

Cada solicitud a tu servicio empieza con el mismo prompt del sistema largo, y la caché de prefijos está encendido. El servidor reporta casi ningún token almacenado en caché, y el primer token es lento. La semana pasada un compañero agregó un ID de solicitud al inicio del prompt del sistema para tracing. ¿Qué pasó, y qué cambias?

## Respuesta corta

La caché de prefijos compara un prompt desde su primer token y se detiene en el primer token que difiere. Un ID nuevo al inicio hace que cada token posterior sea un miss, así que el servidor computa el prompt entero de nuevo en cada solicitud. Mueve las partes que nunca cambian al frente y pon el ID después de ellas. Luego prueba el arreglo con los contadores de tokens almacenados en caché.

## Respuesta completa

### Por qué importa la posición

Los valores de atención de cada token dependen de cada token antes de él. Así que una caché puede reusar un token solo cuando todo el prefijo antes de él es el mismo. El árbol radix de SGLang compara tokens desde el primero y se detiene en la primera diferencia. vLLM hace lo mismo con bloques de 16 tokens. Solo almacena en caché bloques llenos y se detiene en el primer block que difiere.

### Cuánto cuesta

El manual de SGLang midió un prompt del sistema de 2,999 tokens en tres layouts:

| Layout | TTFT mediano | Tokens almacenados en caché medianos |
|---|---|---|
| El mismo prompt cada vez | 45.1 ms | 2998.0 |
| Un ID aleatorio al inicio | 1255.3 ms | 5 |
| El mismo ID al final | 88.2 ms | 2985 |

Con el ID al inicio, solo los 5 tokens antes de los dígitos aleatorios coincidieron. El primer token tomó 28 veces más. Con el ID al final, el costo fue de 43 ms.

### El arreglo

1. Pon primero las partes que nunca cambian: el prompt del sistema, las definiciones de herramientas y las instrucciones fijas.
2. Pon después las partes que cambian rara vez, como los documentos de una sesión.
3. Pon al final las partes que cambian en cada solicitud: la pregunta del usuario, la hora y el ID de solicitud.
4. Envía el trace ID en una cabecera o un campo de la solicitud, no en el texto del prompt.

Revisa también la plantilla de chat. Algunos templates ponen la fecha dentro del prompt del sistema.

### La prueba

En vLLM, lee `vllm:prefix_cache_hits` y `vllm:prefix_cache_queries` desde `/metrics`. Los aciertos divididos entre las consultas dan la tasa de aciertos. En SGLang, arranca el servidor con `--enable-cache-report` y lee `usage.prompt_tokens_details.cached_tokens` en cada respuesta. Un buen layout muestra casi todos los tokens del prompt como almacenados en caché después de la primera solicitud.

## Seguimientos

- **Nivel 2:** La tasa de aciertos sigue baja tras el arreglo. ¿Cuál es la siguiente causa a revisar? Esperado: un espacio de caché lleno, porque la caché conserva los bloques viejos solo hasta que una solicitud en corrida necesita la memoria.
- **Nivel 2:** ¿Dónde en una solicitud de chat cuesta menos un cambio? Esperado: en el mensaje más nuevo, porque la plantilla lo pone al final, de modo que solo ese mensaje se computa de nuevo.
- **Nivel 3:** Dos tenants envían el mismo prompt del sistema. ¿Cuál es el riesgo, y cuál es el control en vLLM? Esperado: un tenant puede aprender del timing lo que envió el otro. Envía una `cache_salt` diferente por tenant, para que sus solicitudes nunca compartan bloques.
- **Nivel 3:** Un equipo sintoniza los niveles de caché y la política de desalojo, y la tasa de aciertos no se mueve. ¿Qué revisas primero? Esperado: el texto del prompt, por un valor que cambia en cada solicitud cerca del inicio, como un hash aleatorio o un timestamp.

## Respuestas incorrectas

- "Dale más memoria a la caché." Un espacio de caché más grande conserva más bloques, pero un prompt que difiere en los primeros tokens no tiene block que reusar.
- "La caché matchea la parte compartida más larga en cualquier parte del prompt." La caché solo busca coincidencias desde el primer token, así que una parte compartida después de una diferencia nunca acierta.
- "Enciende el hierarchical caching." Un segundo nivel de caché almacena más prefijos. No puede haber una coincidencia si el prefijo es diferente en cada solicitud.

## Enseñado en

La [sección de prefix-friendly prompts](../../../manuals/sglang-101/sections/3-4-prefix-friendly-prompts.md) mide los tres layouts, la [sección de prefix cache de vLLM](../../../manuals/vllm-101/sections/3-2-make-repeated-prompts-hit-the-prefix-cache.md) da los contadores, y [la lección de RadixAttention](../../../phases/17-infrastructure-and-production/06-sglang-radixattention/) construye el árbol radix.