# Vigila vLLM en producción

> Cinco métricas muestran la mayoría de los problemas antes de que los usuarios los reporten.

Tu servidor está en producción y debes saber cuándo tiene problemas. Al terminar esta sección puedes elegir las métricas sobre las que alertar.

## Haz scrape del endpoint

vLLM exporta métricas de Prometheus en `/metrics` en el mismo puerto que la API. No se necesita ningún flag. Agrega un job como este a la lista `scrape_configs` de tu configuración de Prometheus, y cambia el target por tu servidor:

```yaml
scrape_configs:
  - job_name: vllm
    scrape_interval: 15s
    metrics_path: /metrics
    static_configs:
      - targets: ["vllm-host:8000"]
```

No corrimos Prometheus contra nuestros servidores.

## Alerta sobre cinco métricas

| Métrica | Alerta cuando | Normalmente significa |
|---|---|---|
| `vllm:num_requests_waiting` | por encima de 0 por más de un minuto | el servidor no puede admitir todo el tráfico |
| `vllm:kv_cache_usage_perc` | por encima de 0.95 por más de un minuto | el pool está lleno, así que las peticiones nuevas esperan o hacen preempt |
| `vllm:num_preemptions_total` | la tasa está por encima de 0 | las peticiones se detienen y se calculan de nuevo |
| `vllm:time_to_first_token_seconds` | el percentil 99 pasa tu meta | los usuarios esperan la primera palabra |
| `vllm:inter_token_latency_seconds` | el percentil 99 pasa tu meta | el stream tiene intervalos largos entre tokens |

Fija las metas de latencia desde tu producto, no desde los valores por defecto de un dashboard. Nuestras barridas usaron 1,000 ms para el primer token y 100 ms por cada token de salida.

Las dos métricas de latencia son histogramas, así que el percentil 99 viene de una consulta PromQL. Esta expresión está por encima de 0 cuando el P99 del tiempo hasta el primer token supera 1 segundo en los últimos cinco minutos:

```text
histogram_quantile(0.99, sum by (le) (rate(vllm:time_to_first_token_seconds_bucket[5m]))) > 1
```

Usa la misma forma con `vllm:inter_token_latency_seconds_bucket` y una meta de 0.1 para los intervalos entre tokens.

## Léelas juntas

Una métrica sola engaña. Léelas en pares:

- **Waiting por encima de 0 con el uso de caché por debajo de 0.9.** El pool tiene espacio, pero el lote está lleno. `--max-num-seqs` o `--max-num-batched-tokens` limita la admisión.
- **Waiting por encima de 0 con el uso de caché cerca de 1.** El pool limita la admisión. Agrega memoria, o sirve menos usuarios en esta GPU.
- **Un primer token lento sin peticiones en espera.** Los prompts son largos, o el tokenizador en el API server es lento. Compara el tiempo de cola, `vllm:request_queue_time_seconds`, con el tiempo hasta el primer token.
- **Preemptions con respuestas largas.** Las peticiones activas crecen hasta que el pool se queda sin espacio. Baja la concurrencia, o usa una caché KV en FP8.

## Vigila la caché y la especulación

Dos pares más de contadores te dicen si una función paga:

- Los aciertos de la caché de prefijos divididos entre las consultas dan la tasa de aciertos. Una tasa que cae tras un release de tu aplicación suele significar un cambio al inicio del prompt.
- Con decodificación especulativa, los tokens aceptados divididos entre los tokens draft dan la tasa de aceptación. Una tasa que cae significa que el proponente adivina mal sobre el tráfico actual.

## Vigila también la GPU

Las métricas de vLLM no muestran el clock ni la temperatura de la GPU. Una GPU caliente o compartida corre más lento, y toda latencia sube sin ningún cambio en las métricas de vLLM. Exporta datos de `nvidia-smi` o usa el exporter de NVIDIA DCGM junto a las métricas de vLLM.

Sin medir en nuestro hardware. Nuestras barridas no hicieron scrape de `/metrics`. Nuestra ejecución con un pool pequeño hizo que las peticiones esperaran en la cola, pero no guardamos su log ni sus métricas. [La página de chat](#s-tune-chat-for-many-users) muestra esa ejecución.

```takeaways
- Alerta sobre el conteo de en espera, el uso de caché y las preemptions. Vigila también el percentil 99 de TTFT e ITL.
- Lee el conteo de en espera junto con el uso de caché para encontrar el límite.
- Exporta el clock y la temperatura de la GPU junto a las métricas de vLLM.
```

Sources: vLLM documentation at v0.31.0 (docs/design/metrics.md), the vLLM source at v0.31.0 (vllm/v1/metrics/loggers.py), capture/gpu/summary/l4.json (slo).