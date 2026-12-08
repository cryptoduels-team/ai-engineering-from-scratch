---
id: shared-prefix-first
title: Why the shared part of the prompt goes first
card: inference-serving
kind: concept
level: 2
roles: [inference-engineer, applied-ai-engineer, forward-deployed-ai-engineer]
rounds: [screen, ml-depth]
tags: [prefix-cache, radix-cache, kv-cache, ttft, prompt-order]
minutes: 8
lessons: [phases/17-infrastructure-and-production/06-sglang-radixattention]
manuals: [vllm-101#s-make-repeated-prompts-hit-the-prefix-cache, sglang-101#s-prefix-friendly-prompts, sglang-101#s-radixcache]
practice: []
cheatsheet: []
related: [inference-serving/prefix-cache-order, inference-serving/low-hit-rate-with-a-stable-template]
updated: 2026-11-03
---

Cada request a tu servicio de chat repite el mismo system prompt largo, y el engine tiene el prefix caching encendido por defecto. ¿Qué decide si el siguiente request reusa el trabajo del último? ¿Cómo ordenarías el prompt, y cómo demuestras un hit con un número en vez de una suposición?

## Respuesta corta

La caché matchea tokens desde el primero en adelante y se detiene en la primera diferencia, así que un hit necesita los mismos tokens en el mismo orden al inicio del prompt. Pon primero las partes que nunca cambian, después las partes que cambian por sesión, y al final la pregunta, la hora y cualquier request ID. Prueba el hit desde el servidor: el campo `cached_tokens` en el bloque de usage, el conteo `#cached-token` en la línea del log de prefill, o los contadores del prefix cache en `/metrics`.

## Respuesta completa

### Lo que ahorra un hit

En nuestra L4 con Qwen/Qwen3-8B, vLLM 0.31.0 corrió 4 grupos de 16 prompts a 8 usuarios. Los prompts de un grupo compartían un system prompt de la longitud en la tabla, luego agregaban una pregunta de 128 tokens y pedían 64 tokens de vuelta.

| Tokens de prompt compartido | TTFT mediano, caché encendida | TTFT mediano, caché apagada |
|---|---|---|
| ninguno | 408 ms | 392 ms |
| 256 | 488 ms | 753 ms |
| 1,024 | 396 ms | 1,213 ms |
| 2,048 | 410 ms | 2,550 ms |
| 4,096 | 375 ms | 13,353 ms |

Con la caché encendida, el primer token tomó unos 400 ms en cada longitud. Sin ella, el primer token creció con la parte compartida, porque cada request computaba el prompt entero de nuevo. La fila de 1,024 es la comparación más limpia, porque ambas corridas sostuvieron 1,410 MHz o más; ahí la caché recortó el primer token unas 3 veces y dio 50 por ciento más de output. SGLang en la misma tarjeta dio la misma forma: 479 ms contra 14,706 ms con 4,096 tokens compartidos, con la corrida sin caché throttleada a 930 MHz.

### Por qué el orden decide

Los valores de atención de cada token dependen de cada token anterior. Una caché que reusara tokens después de un cambio regresaría respuestas equivocadas, así que el prefix caching es exacto por diseño y poco indulgente por el mismo diseño. En vLLM el match corre un block de 16 tokens a la vez y solo los bloques llenos se cachean: una parte compartida de 20 tokens da un block cacheado, y los últimos 4 tokens se computan cada vez. En SGLang el árbol radix matchea token por token, y el último token del prompt siempre pasa por prefill, porque el modelo necesita sus logits para muestrear el primer token de output. Un prompt de 2,999 tokens reportó 2,998 tokens cacheados.

### El orden

1. Las partes que nunca cambian: el system prompt, las definiciones de tools en un orden fijo, las instrucciones fijas.
2. Las partes que cambian rara vez: los documentos de una sesión, los turnos anteriores, enviados sin cambio.
3. Las partes que cambian en cada request: la pregunta del usuario, la hora, el request ID.

Revisa también el chat template. Algunos templates ponen la fecha dentro del system prompt. Un objeto JSON cuyas keys cambian de orden es una secuencia de tokens diferente.

### Prueba el hit

- vLLM: `vllm:prefix_cache_hits_total` dividido entre `vllm:prefix_cache_queries_total` desde `/metrics`, y la línea del log que imprime `Prefix cache hit rate`, que leyó 87.2 por ciento en medio de la corrida de prefijo compartido.
- SGLang: arranca con `--enable-cache-report` y lee `cached_tokens` en el bloque de usage, lee `#cached-token` y `#new-token` en cada línea `Prefill batch`, o lee el gauge `sglang:cache_hit_rate`, que leyó 0.94 tras el benchmark de prefijo compartido y 0.0 con la caché apagada.

Si la tasa de hit es baja, el orden del prompt casi siempre es la causa. Un pool lleno es la siguiente causa, porque la caché conserva los bloques viejos solo hasta que un request en corrida necesita la memoria. El routing es la tercera: con varios servidores, un request que aterriza en un servidor sin su prefijo falla pase lo que parezca el prompt, y un reporte movió su tasa de hit de 64.7 a 92.1 por ciento rutando cada conversación al mismo servidor.

### Mantén a los tenants separados

Dos usuarios con el mismo prefijo comparten bloques, y el timing de uno puede revelar lo que envió el otro. Un campo `cache_salt` por tenant entra al block key, de modo que diferentes salts nunca comparten. El adaptador LoRA también es parte de la llave.

## Seguimientos

- **Nivel 2:** En vLLM cada request empieza con los mismos 20 tokens. ¿Cuántos vienen de la caché? Esperado: 16, un block lleno; los últimos 4 se computan cada vez porque solo los bloques llenos se cachean.
- **Nivel 3:** El prompt es estable, un servidor hiterea bien, y la flota aun falla. Nombra dos causas fuera del prompt. Esperado: un pool lleno que suelta bloques antes de que llegue el siguiente request, y un router que manda una sesión a un servidor que nunca vio su prefijo; el routing pegajoso movió un reporte de 64.7 a 92.1 por ciento.
- **Nivel 3:** ¿Por qué SGLang reporta 2,998 tokens cacheados para un prompt de 2,999 tokens y nunca 2,999? Esperado: el último token del prompt siempre pasa por prefill, porque el modelo necesita sus logits para muestrear el primer token de output.
- **Nivel 4:** Un cliente escribe un snapshot de su lista de tareas al final del system prompt y lo actualiza en cada turno. ¿Qué hace el árbol? Esperado: cada actualización cambia el system prompt, así que cada token después de él falla, incluyendo todo el historial detrás de él; en el incidente del manual eso invalidó más de 100,000 tokens por turno, y el arreglo es mover el snapshot detrás del historial o a los metadatos del request.

## Respuestas incorrectas

- "La caché está encendida, así que los prompts repetidos la hiterean." El match es exacto desde el primer token; un timestamp, un request ID o una lista de tools reordenada cerca del inicio hace que cada block posterior falle, y un ID aleatorio al inicio solo matcheó 5 tokens de un prompt de 3,034 tokens.
- "Pon la pregunta del usuario primero para que el modelo la lea primero." La pregunta cambia en cada request, así que el system prompt compartido detrás de ella nunca matchea; pon la parte fija primero y la pregunta al final.
- "Apaga la caché para un benchmark justo." La caché está encendida en producción, así que la prueba debe resetearla entre corridas, no quitarla; con ella apagada el primer token con 4,096 tokens compartidos tomó 13,353 ms en vLLM y 14,706 ms en SGLang.
- "Mide la tasa de hit desde el tiempo de respuesta del cliente." Léela desde el servidor, en el bloque de usage, la línea de prefill o los contadores; una segunda respuesta más rápida también puede venir de una GPU más caliente.

## Enseñado en

[Make repeated prompts hit the prefix cache](../../../manuals/vllm-101/sections/3-2-make-repeated-prompts-hit-the-prefix-cache.md), [Prefix-friendly prompts](../../../manuals/sglang-101/sections/3-4-prefix-friendly-prompts.md) y [RadixCache](../../../manuals/sglang-101/sections/3-3-radixcache.md) miden la caché en ambos engines, y [la lección de RadixAttention](../../../phases/17-infrastructure-and-production/06-sglang-radixattention/docs/en.md) da la regla de orden.