# Prompts amigos del prefijo

> La caché de prefijos compara tokens desde el primero, así que un token cambiante cerca del inicio de un prompt puede costar más de lo que recupera el ajuste del servidor.

Un equipo corre DeepSeek-V4 para sesiones largas de agente en ocho GPUs, con caché jerárquica encendida. Sus paneles muestran `#cached-token: 0` en peticiones que repiten 100,000 tokens de historial. Ajustan los niveles de caché y la política de escritura. El hit rate apenas se mueve. Luego encuentran un hash aleatorio que su relay metió en el system prompt de cada petición.

Al terminar esta sección puedes predecir qué prompts aciertan la caché de prefijos antes de enviarlos. También puedes probar el hit rate con `cached_tokens`, el log del scheduler, y `/metrics`.

## El experimento: un identificador, tres lugares

El kit de captura envía un system prompt de 2,999 tokens y una pregunta corta, cinco veces en cada una de tres formas. El servidor corre con `--enable-cache-report`, así que cada respuesta reporta sus tokens en caché al cliente. El kit envía dos peticiones de calentamiento primero.

- **Estable:** el mismo system prompt cada vez.
- **ID al inicio:** el system prompt empieza con `Request id <random hex>.`, un valor nuevo en cada petición.
- **ID al final:** el mismo ID aleatorio va al final del system prompt.

```listing
title: el resumen del experimento de caché
source: capture/out/cache-experiment.txt
lang: json
note: Las tres líneas de resumen. Las quince líneas por petición de arriba están recortadas. El caso estable descarta su primera ronda, que llenó la caché.
---
…
{"summary": "stable-system-prompt", "median_ttft_ms": 45.1, "min_ttft_ms": 34.0, "max_ttft_ms": 62.5, "median_cached_tokens": 2998.0, "prompt_tokens": 2999}
{"summary": "id-at-start", "median_ttft_ms": 1255.3, "min_ttft_ms": 1102.6, "max_ttft_ms": 2197.3, "median_cached_tokens": 5, "prompt_tokens": 3034}
{"summary": "id-at-end", "median_ttft_ms": 88.2, "min_ttft_ms": 83.7, "max_ttft_ms": 118.1, "median_cached_tokens": 2985, "prompt_tokens": 3028}
```

Medimos una espera 28 veces más larga hasta el primer token cuando el ID va al inicio: 1,255 ms contra 45 ms. El run usó nuestro Mac con Qwen3-0.6B en 4-bit MLX. El factor depende de la velocidad de prefill de la tarjeta. El número de tokens perdidos no.

El mismo ID al final costó 43 ms más que el prompt estable. Los tokens son casi los mismos en los tres casos. Solo cambia su orden.

Los conteos de tokens en caché explican los tiempos. El prompt estable reutilizó 2,998 de 2,999 tokens, el máximo de [la sección 3.3](#s-radixcache). El ID al inicio coincidió solo con los primeros 5 tokens, los que vienen antes de los dígitos hexadecimales aleatorios. Cada token después de un cambio es una rama distinta del árbol, aun cuando el resto del prompt sea idéntico.

```figure
id: fig-3-4
kind: comparison
title: los mismos tokens en tres órdenes
claim: Un ID aleatorio al inicio del prompt hizo que unos 3,027 tokens fallaran la caché, y el mismo ID al final costó unos 45 tokens.
caption: Lee cada cinta de izquierda a derecha como los tokens del prompt. El verde es reutilizado de la caché, y el ciruelo se computa en prefill. De capture/out/cache-experiment.txt.
```

## Por qué importa el orden

El radix tree compara tokens desde el primero en adelante, y se detiene en la primera diferencia. Nada después de una diferencia puede coincidir, porque los valores de atención de cada token posterior dependen de todos los tokens anteriores. Una caché que reutilizara los tokens posteriores devolvería respuestas incorrectas. Así que el prefix caching es exacto por diseño, y es implacable por el mismo diseño.

La misma regla aplica a cada parte de una petición de chat. El chat template convierte los mensajes en una secuencia de tokens en un orden fijo: system prompt, lista de herramientas, turnos anteriores, mensaje nuevo. Un cambio en el system prompt invalida todo. Un cambio en el mensaje más nuevo invalida solo ese mensaje.

## El incidente

El issue #35129 es la historia del inicio de esta sección {{issue #35129}}. Quien reportó encontró tres causas apiladas una sobre otra.

1. El relay ponía un hash `cch=` aleatorio por sesión y un mensaje de sistema rotativo en cada petición. Quitarlos movió el hit rate del motor de 66.8 a 94.4 por ciento.
2. El cliente escribía la instantánea de su lista de tareas al final del system prompt. Cada actualización de tarea cambiaba el system prompt, así que invalidaba más de 100,000 tokens de historial después de ella.
3. La carga de vuelta de la caché jerárquica, cuando no encontraba espacio, desalojaba los prefijos de otras sesiones. Quien reportó contó 250,000 llamadas de desalojo contra 376 cargas de vuelta completadas.

La primera solución fue una edición del prompt. Ningún flag del servidor en [la sección 3.5](#s-eviction-policies-and-hicache) podía recuperar los 27.6 puntos que costó el hash.

## Nuestra posición: arregla los prompts antes de ajustar el servidor

Trata la estructura del prompt como parte del sistema de serving. Antes de cambiar cualquier flag de caché, comprueba estas reglas contra tus peticiones reales.

- Pon primero el contenido que nunca cambia: el system prompt, luego la lista de herramientas en un orden fijo.
- Pon después el contenido que cambia por sesión, y al final el contenido que cambia por petición.
- Nunca pongas timestamps, IDs de petición, hashes de sesión, ni seeds de muestreo aleatorio en el system prompt. Envíalos como metadata de la petición, o al final.
- Mantén las definiciones de herramientas y funciones en un orden estable. Un objeto JSON cuyas claves cambian de orden es una secuencia de tokens distinta.
- Agrega a la conversación. No reescribas turnos anteriores, por ejemplo para resumirlos, a menos que aceptes un prefill completo.

Dos ajustes del lado del servidor rompen la reutilización de maneras que parecen problemas del prompt. Una petición de log probabilities del prompt desde la posición `k` puede reutilizar solo los primeros `k` tokens {{code}}. Adaptadores LoRA distintos nunca comparten nodos del árbol, ni siquiera con tokens idénticos, porque el adaptador es parte de la clave del árbol {{code}}.

El ruteo también puede romper la reutilización. Con varios servidores, una petición que va a un servidor sin su prefijo falla la caché, sin importar cómo se vea el prompt. Jarvislabs reportó que rutear cada conversación al mismo servidor movió su hit rate de 64.7 a 92.1 por ciento {{field Jarvislabs 2026-08}}. [La sección 6.4](#s-sgl-model-gateway) muestra cómo el gateway rutea por prefijo.

## Cómo probar un acierto

Usa tres mediciones, desde la más cercana a la petición hasta la más general.

1. **En la respuesta.** Inicia el servidor con `--enable-cache-report`, que está apagado por defecto {{code}}. El bloque de usage entonces reporta `cached_tokens`. La API nativa `/generate` devuelve `cached_tokens` en `meta_info` sin el flag.
2. **En el log del scheduler.** Cada línea `Prefill batch` reporta `#new-token` y `#cached-token`.
3. **En las métricas.** `/metrics` exporta `sglang:cache_hit_rate`, un gauge de los lotes de prefill recientes. Después del benchmark de prefijo compartido en [la sección 3.3](#s-radixcache), nuestro servidor reportó 0.94. El servidor con `--disable-radix-cache` reportó 0.0.

```listing
title: la vista del scheduler de las tres formas de prompt
source: capture/out/server-default.log
lang: text
note: Una línea por cada forma, en el orden en que el kit las envió. Las otras doce líneas están recortadas.
---
[2026-10-16 13:58:12] Prefill batch, #new-seq: 1, #new-token: 1, #cached-token: 2998, token usage: 0.02, #running-req: 0, #queue-req: 0, #pending-token: 0, cuda graph: False, input throughput (token/s): 7.09
…
[2026-10-16 13:58:14] Prefill batch, #new-seq: 1, #new-token: 3031, #cached-token: 3, token usage: 0.02, #running-req: 0, #queue-req: 0, #pending-token: 0, cuda graph: False, input throughput (token/s): 1937.91
…
[2026-10-16 13:58:20] Prefill batch, #new-seq: 1, #new-token: 45, #cached-token: 2983, token usage: 0.02, #running-req: 0, #queue-req: 0, #pending-token: 0, cuda graph: False, input throughput (token/s): 225.19
```

Las lecciones sobre [prompt caching](phases/11-llm-engineering/15-prompt-caching) y sobre [caching and cost](phases/11-llm-engineering/11-caching-cost) muestran la misma regla para las API de modelos alojados. Esas API cobran los tokens de entrada en caché a un precio menor.

```takeaways
- Pon el contenido fijo primero y el contenido por petición al final en cada prompt.
- Mantén IDs, timestamps, y hashes fuera del system prompt.
- Mantén las definiciones de herramientas y las claves JSON en un orden fijo.
- Enciende --enable-cache-report y lee cached_tokens en las respuestas.
- Revisa el ruteo cuando el prompt es estable y el hit rate sigue bajo.
```

Sources: python/sglang/srt/mem_cache/radix_cache.py (RadixKey, match_prefix), python/sglang/srt/managers/schedule_batch.py (_compute_max_prefix_len), python/sglang/srt/arg_groups/fields/serving.py (enable_cache_report), python/sglang/srt/entrypoints/openai/serving_chat.py at v0.5.22, capture/out/cache-experiment.txt, capture/out/server-default.log, capture/out/generate.txt, capture/out/metrics.txt, capture/out/no-radix-cache-metrics.txt, issue #35129, the Jarvislabs report of 2026-08-26.
