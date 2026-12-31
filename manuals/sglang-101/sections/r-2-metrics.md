# Métricas

> Estas son las series de Prometheus que lee este manual, qué mide cada una, y la pregunta que cada una responde en producción.

`--enable-metrics` activa `/metrics`. Sin el flag, el endpoint no existe, y el valor por defecto es off. Nuestro servidor por defecto exportó 81 familias de métricas con el prefijo `sglang:` ([la captura de métricas](manuals/sglang-101/capture/out/metrics.txt)). [La sección 5.2](#s-the-metrics-endpoint) explica sobre cuáles alertar. Esta tabla conserva las que usa el manual.

## Latencia

| Serie | Tipo | Mide | La pregunta que responde |
|---|---|---|---|
| `sglang:time_to_first_token_seconds` | histograma | el tiempo desde la llegada hasta el primer token de salida | ¿esperan los usuarios antes de ver algo? |
| `sglang:inter_token_latency_seconds` | histograma | el tiempo entre dos tokens de salida | ¿hay tirones en el stream? |
| `sglang:request_time_per_output_token_seconds` | histograma | por petición, el tiempo de decode dividido entre los tokens de salida después del primero | ¿decode es lento para cada usuario? |
| `sglang:e2e_request_latency_seconds` | histograma | el tiempo desde la llegada hasta el último token | ¿cuánto toma una respuesta completa? |
| `sglang:queue_time_seconds` | histograma | el tiempo que espera una petición antes de su primer prefill | ¿el scheduler está reteniendo peticiones? |

## Carga y memoria

| Serie | Tipo | Mide | La pregunta que responde |
|---|---|---|---|
| `sglang:num_running_reqs` | gauge | peticiones en el lote corriendo | cuánto trabajo hay en la GPU ahora |
| `sglang:num_queue_reqs` | gauge | peticiones en la cola de espera | ¿la admisión es el cuello de botella? |
| `sglang:token_usage` | gauge | la fracción de slots del pool en uso | qué tan cerca está el pool de llenarse |
| `sglang:num_retracted_reqs` | gauge | peticiones que el scheduler movió de vuelta a la cola en el último intervalo de log | ¿falló la previsión de admisión hace momento? |
| `sglang:num_retracted_requests_total` | counter | peticiones que el scheduler movió de vuelta a la cola desde el inicio | ¿cada cuánto falla la previsión de admisión? |
| `sglang:max_total_num_tokens` | gauge | el tamaño del pool KV en tokens | qué decidió el dimensionamiento de arranque |
| `sglang:kv_cache_memory_usage_gb` | gauge | memoria usada por los pools KV | cuánta memoria guarda la caché |
| `sglang:gen_throughput` | gauge | tokens de salida por segundo en el último intervalo | ¿el servidor está produciendo tokens? |
| `sglang:scheduler_idle_seconds_total` | counter | tiempo sin trabajo ejecutable o en cola | ¿el servidor está subutilizado? |

## Caché y tokens

| Serie | Tipo | Mide | La pregunta que responde |
|---|---|---|---|
| `sglang:cache_hit_rate` | gauge | la tasa de aciertos de la caché de prefijos | ¿los prompts están reutilizando la caché? |
| `sglang:cached_tokens_total` | counter | tokens de prompt en caché, por fuente: device, host, o storage | qué nivel de caché sirvió los aciertos |
| `sglang:prompt_tokens_total` | counter | tokens de prefill procesados | cuánto trabajo de prompt llegó |
| `sglang:uncached_prompt_tokens_histogram` | histograma | tokens de prompt que necesitaron cómputo | cuánto trabajo de prompt fue nuevo |
| `sglang:generation_tokens_total` | counter | tokens de salida producidos | cuánto trabajo de decode se hizo |
| `sglang:num_requests_total` | counter | peticiones terminadas | cuántas peticiones fueron servidas |
| `sglang:num_paused_reqs` | gauge | peticiones pausadas por una actualización de pesos | ¿un entrenador de RL está pausando el servidor? |

## Lo que registraron nuestras ejecuciones

Después del benchmark de prefijo compartido, [el servidor por defecto](manuals/sglang-101/capture/out/metrics.txt) reportó `sglang:cache_hit_rate` 0.94. [El servidor con `--disable-radix-cache`](manuals/sglang-101/capture/out/no-radix-cache-metrics.txt) reportó 0.0 para el mismo benchmark. El gauge cubre una ventana reciente.

Los contadores cubren toda la vida de cada servidor, y los dos servidores corrieron conjuntos distintos de benchmarks antes del scrape. El servidor por defecto contó 286,134 tokens de prompt, 286,102 en streaming más 32. De esos, 182,079 vinieron de la caché, una razón de por vida de 0.64. Cada contador aparece una vez por conjunto de labels, así que suma las filas antes de dividir.

Sources: python/sglang/srt/observability/ at v0.5.22; capture/out/metrics.txt, no-radix-cache-metrics.txt, small-pool-metrics.txt.