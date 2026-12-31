# Métricas

> Esta página lista las métricas de vLLM que usa el manual y la página que usa cada una.

Usa esta página para encontrar una métrica que nombre una sección.

vLLM exporta las métricas en `/metrics` en el formato de Prometheus. Cada nombre empieza con `vllm:`.

Cada contador aparece en `/metrics` con el sufijo `_total`, como las lista estas tablas.

## Carga y memoria

| Métrica | Tipo | Qué cuenta | Página |
|---|---|---|---|
| `vllm:num_requests_running` | gauge | las peticiones en las que el engine trabaja ahora | [salud](#s-check-that-the-server-is-healthy) |
| `vllm:num_requests_waiting` | gauge | las peticiones en la cola | [salud](#s-check-that-the-server-is-healthy) |
| `vllm:kv_cache_usage_perc` | gauge | la parte de la caché KV en uso, de 0 a 1 | [salud](#s-check-that-the-server-is-healthy) |
| `vllm:num_preemptions_total` | counter | peticiones detenidas para liberar bloques | [troubleshooting](#s-troubleshoot-by-symptom) |

## Latencia

| Métrica | Tipo | Qué cuenta |
|---|---|---|
| `vllm:time_to_first_token_seconds` | histograma | el tiempo desde la llegada hasta el primer token |
| `vllm:inter_token_latency_seconds` | histograma | el tiempo entre dos tokens de una petición |
| `vllm:request_time_per_output_token_seconds` | histograma | el tiempo medio por cada token de salida de una petición |
| `vllm:request_queue_time_seconds` | histograma | el tiempo que esperó una petición antes de correr |

## Caché y tokens

| Métrica | Tipo | Qué cuenta | Página |
|---|---|---|---|
| `vllm:prefix_cache_queries_total` | counter | tokens de prompt buscados en la caché de prefijos | [troubleshooting](#s-troubleshoot-by-symptom) |
| `vllm:prefix_cache_hits_total` | counter | tokens de prompt encontrados en la caché de prefijos | [troubleshooting](#s-troubleshoot-by-symptom) |
| `vllm:prompt_tokens_total` | counter | tokens de prompt procesados | |
| `vllm:generation_tokens_total` | counter | tokens de salida generados | |

## Decodificación especulativa

| Métrica | Tipo | Qué cuenta | Página |
|---|---|---|---|
| `vllm:spec_decode_num_draft_tokens_total` | counter | los tokens que adivinó el proponente | [decodificación especulativa](#s-how-speculative-decoding-checks-drafts) |
| `vllm:spec_decode_num_accepted_tokens_total` | counter | los tokens adivinados que el modelo objetivo conservó | [decodificación especulativa](#s-how-speculative-decoding-checks-drafts) |

## Lo que registraron nuestras ejecuciones

Nuestro cliente de benchmark registró TTFT, TPOT, ITL, y rendimiento para cada petición. Un muestreador registró el clock y la temperatura de la GPU cada segundo. No hicimos scrape de `/metrics` durante las barridas.

Sources: vLLM documentation at v0.31.0 (docs/design/metrics.md), the vLLM source at v0.31.0 (vllm/v1/metrics/loggers.py).