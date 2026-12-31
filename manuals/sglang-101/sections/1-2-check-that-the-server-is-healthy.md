# Comprueba que el servidor está sano

> Antes de enviar tráfico, confirma que el servidor responde, que puede producir un token, y que eligió los tamaños de memoria que esperas.

La línea de listo en el log dice que el servidor arrancó. No dice que el servidor pueda servir tu tráfico. Una caché demasiado pequeña, o un servidor que no puede producir un token, imprime la misma línea.

Al terminar esta sección puedes elegir el endpoint de salud correcto para un script o una sonda. También puedes leer las tres líneas de arranque que dimensionan el servidor, lo calientan, y leen sus primeras métricas.

## Espera hasta que /health devuelva 200

Para esperar al servidor en un script, pregunta `/health` hasta que devuelva 200:

```bash
until curl -sf -o /dev/null http://127.0.0.1:30000/health; do sleep 2; done
```

Nuestro kit de captura hizo lo mismo, cada 2 segundos. El log del servidor muestra el cambio de la respuesta de 503 a 200:

```listing
title: /health durante el arranque de nuestro servidor L4
source: capture/gpu/out-l4/server-default.log
lang: text
note: Líneas 36 a 43 del log. La petición /model_info y las dos primeras líneas de prefill están recortadas.
---
[2026-10-17 14:43:37] INFO:     127.0.0.1:58250 - "GET /health HTTP/1.1" 503 Service Unavailable
…
[2026-10-17 14:43:38] INFO:     127.0.0.1:58272 - "POST /generate HTTP/1.1" 200 OK
[2026-10-17 14:43:38] INFO:     127.0.0.1:58288 - "POST /freeze_gc HTTP/1.1" 200 OK
[2026-10-17 14:43:38] The server is fired up and ready to roll!
[2026-10-17 14:43:40] Prefill batch, #new-seq: 1, #new-token: 1, #cached-token: 0, token usage: 0.00, #running-req: 0, #queue-req: 0, #pending-token: 0, cuda graph: False, input throughput (token/s): 0.58
[2026-10-17 14:43:40] INFO:     127.0.0.1:58298 - "GET /health HTTP/1.1" 200 OK
```

Mira la línea anterior al 200. El scheduler ejecutó un prefill de un token para la prueba de salud. Por defecto, `/health` no solo responde. Envía una petición de un token por el modelo y espera el resultado.

## Elige el endpoint para el trabajo

SGLang tiene tres endpoints de salud {{code}}. Elige uno por la pregunta que haces:

- **¿El servidor está arriba y acepta peticiones?** Usa `/ready`. Devuelve 200 cuando el gestor del tokenizador está listo, y no envía ninguna petición al modelo.
- **¿Puede el servidor producir un token ahora?** Usa `/health_generate`. Envía una petición de un token y devuelve 503 cuando no llega salida en 20 s.
- **`/health`** comparte el handler de `/health_generate`. Con los ajustes por defecto, también genera un token.

Para un script que espera un arranque, cualquiera de los tres funciona. Para sondas de Kubernetes, la elección importa bajo carga. Una sonda que genera espera en la misma cola que tus usuarios. [La sección 7.1](#s-operating-sglang) da los ajustes de sonda que recomendamos y el incidente detrás de ellos.

## Lee las tres líneas de arranque

Tres líneas del log de arranque te dicen cuánto puede contener el servidor. Léelas en cada arranque, porque SGLang las computa por ti:

```listing
title: las líneas de dimensionado de nuestro servidor L4
source: capture/gpu/out-l4/server-default.log
lang: text
note: Tres líneas del log de arranque. Las líneas que hay entre ellas están recortadas.
---
[2026-10-17 14:42:45] KV Cache is allocated. dtype: torch.bfloat16, #tokens: 22939, K size: 1.58 GB, V size: 1.58 GB
…
[2026-10-17 14:43:36] max_total_num_tokens=22939, chunked_prefill_size=4096, max_prefill_tokens=16384, max_running_requests=2048, context_len=40960, available_gpu_mem=1.31 GB
…
[2026-10-17 14:43:36] Tree cache initialized: source=default impl=UnifiedRadixCache hybrid_swa=False hybrid_ssm=False hicache_attached=False
```

**Caché KV:** la memoria GPU que guarda las claves y los valores de cada token que el servidor conserva, para todas las peticiones junto. Nuestra caché contiene 22,939 tokens.

Compara la caché con `context_len=40960`. Una petición puede ser más larga que la caché entera, así que una sola petición larga puede llenarla. Veintitrés usuarios con 1,000 tokens cada uno también la llenan.

`max_running_requests=2048` es la cantidad máxima de peticiones que el scheduler ejecuta a la vez. El servidor computó este valor, y nosotros no lo fijamos. La caché es el límite real mucho antes de 2,048 peticiones.

La última línea nombra la caché de prefijos que usa el servidor. `UnifiedRadixCache` es la radix cache por defecto, y `hicache_attached=False` dice que HiCache está apagado. [La sección 3.5](#s-eviction-policies-and-hicache) explica cuándo encenderlo.

Si la caché es más pequeña de lo que necesita tu tráfico, ve a [la sección 3.1](#s-kv-bytes-per-token-and-the-kv-pool) para contar la memoria. [La sección 3.2](#s-mem-fraction-static-and-startup-sizing) explica cómo cambiar el tamaño.

## Calienta el servidor antes de medir

El listado de la primera parte de esta sección muestra un `POST /generate` y un `POST /freeze_gc` antes de la línea de listo. El servidor se envió a sí mismo una petición. Luego congeló el recolector de basura de Python, para que los objetos del arranque no se escaneen de nuevo.

El congelado tiene historia. Un reporte de campo de LinkedIn encontró pausas de recolección de basura de 100 a 300 ms cada pocos segundos {{field LinkedIn 2026-02}}. El modelo era uno pequeño de ranking. La solución fue este calentamiento y el recolector congelado (pull request 9241).

El calentamiento no hace que tu primera petición sea rápida en todas las máquinas. En nuestro L4, la primera petición después del arranque alcanzó su primer token en 68 ms. En nuestro Mac, la primera petición del mismo tipo tomó 889 ms. Envía unas cuantas peticiones propias antes de medir nada.

## Comprueba las primeras métricas

El servidor que iniciamos con `--enable-metrics` sirve métricas de Prometheus en `/metrics`. Lee cuatro ahora, y guarda el comando para después:

```bash
curl -s http://127.0.0.1:30000/metrics | grep -E '^sglang:(num_running_reqs|num_queue_reqs|token_usage|cache_hit_rate)\{'
```

```listing
title: cuatro métricas después de nuestros runs en el L4
source: capture/gpu/out-l4/metrics.txt
lang: text
note: Cuatro líneas de /metrics, leídas después de los runs de benchmark del servidor por defecto.
---
sglang:num_running_reqs{engine_type="unified",model_name="Qwen/Qwen3-8B",moe_ep_rank="0",pp_rank="0",tp_rank="0"} 0.0
sglang:num_queue_reqs{engine_type="unified",model_name="Qwen/Qwen3-8B",moe_ep_rank="0",pp_rank="0",tp_rank="0"} 0.0
sglang:cache_hit_rate{engine_type="unified",model_name="Qwen/Qwen3-8B",moe_ep_rank="0",pp_rank="0",tp_rank="0"} 0.956268221574344
sglang:token_usage{engine_type="unified",model_name="Qwen/Qwen3-8B",moe_ep_rank="0",pp_rank="0",tp_rank="0"} 0.0
```

- `num_running_reqs` y `num_queue_reqs` cuentan las peticiones que corren ahora y las peticiones que esperan.
- `token_usage` es la fracción de la caché KV en uso, de 0 a 1.
- `cache_hit_rate` es la fracción de tokens de prompt que encontró la caché de prefijos.

Nuestro hit rate es 0.956 porque nuestros benchmarks enviaron muchos prompts con un prefijo compartido. En un servidor inactivo, los cuatro valores están cerca de 0.

El endpoint está apagado por defecto. Si el comando no imprime nada, inicia el servidor de nuevo con `--enable-metrics`. [La sección 5.2](#s-the-metrics-endpoint) lista las métricas sobre las que alertar.

```takeaways
- Usa /ready para esperar un arranque, y /health_generate para comprobar que el modelo responde.
- Lee las líneas de la caché KV, max_running_requests, y tree cache en cada arranque.
- Envía peticiones de calentamiento antes de medir nada.
- Lee num_queue_reqs y token_usage antes de culpar al modelo por respuestas lentas.
```

Sources: capture/gpu/out-l4/server-default.log, capture/gpu/out-l4/metrics.txt, capture/gpu/out-l4/generate.txt, capture/gpu/run.py, capture/out/generate.txt; python/sglang/srt/entrypoints/http_server.py (health, health_generate, ready, _execute_server_warmup, _freeze_gc_after_server_warmup) at v0.5.22; LinkedIn Engineering, "Scaling LLM-based ranking systems with SGLang at LinkedIn" (https://www.linkedin.com/blog/engineering/ai/scaling-llm-based-ranking-systems-with-sglang-at-linkedin, 2026-02-20); pull request 9241 (https://github.com/sgl-project/sglang/pull/9241).
