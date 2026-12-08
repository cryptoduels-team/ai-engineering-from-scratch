# El endpoint /metrics

> Los gauges reportan un instante, y el gauge de tasa de aciertos de caché reporta un intervalo de log, así que alertas con contadores y histogramas a lo largo de una ventana de tiempo.

Tu dashboard dice que la tasa de aciertos de la caché de prefijos es 94 por ciento. A lo largo del mismo run, el servidor calculó 104,057 tokens de prompt y tomó 182,079 de la caché, una tasa de aciertos real de 64 por ciento. Ambos números vinieron de un solo scrape del servidor en nuestra captura. Uno es un gauge que recuerda el último lote de prefill que registró. El otro es un par de contadores que recuerdan todo.

Al terminar esta sección puedes activar el endpoint y distinguir un gauge de un contador y de un histograma. Puedes calcular una tasa de aciertos que signifique algo, y escribir seis alertas para un servidor que ya pasó su rodilla.

## Actívalo primero

El endpoint viene desactivado por defecto. El campo `enable_metrics` vale `False` por defecto en v0.5.22 {{code}}, y sin `--enable-metrics` el servidor no monta la ruta `/metrics` en absoluto. Nuestro servidor de captura arrancó con el flag, como muestra [la sección 5.1](#s-sglang-benchmark-serving). Después de los experimentos por defecto, exportó 81 familias de métricas en 603 líneas de muestra que empiezan con `sglang:`.

**Nuestra posición:** inicia cada servidor con `--enable-metrics`, incluido el que está en tu laptop. No medimos su costo, y esperamos que sea pequeño junto a un paso de decode. El costo de un incidente sin historia es toda la investigación.

## Tres tipos de series

**Gauge:** un valor que el scheduler sobrescribe en cada intervalo de log, como el número de peticiones corriendo. Un scrape ve solo el último valor. **Counter:** un total que solo crece, como el número de tokens de prompt procesados. Lo lees con una tasa sobre una ventana. **Histograma:** un conjunto de contadores, uno por bucket, que cuenta cuántas peticiones cayeron bajo cada límite. Lees percentiles de él con una tasa sobre una ventana.

La instantánea de abajo se tomó cuando el servidor estaba inactivo, después de todos los experimentos por defecto.

```listing
title: gauges en reposo
source: capture/out/metrics.txt
lang: text
note: Las labels están recortadas. Las líneas completas llevan las labels engine_type, model_name, y rank.
---
sglang:num_running_reqs{…} 0.0
sglang:num_queue_reqs{…} 0.0
sglang:gen_throughput{…} 0.0
sglang:token_usage{…} 0.0
sglang:cache_hit_rate{…} 0.9418739997090062
sglang:num_retracted_reqs{…} 0.0
```

Cinco gauges muestran un servidor inactivo. Uno no. La tasa de aciertos de caché todavía guarda el valor del último lote de prefill que corrió, que fue el benchmark de prefijo compartido. Un gauge responde "qué pasó en el último intervalo", y cuando no pasa nada, algunos gauges decaen y algunos guardan su último valor.

## La tasa de aciertos de caché, dos formas

El scheduler calcula el gauge a partir de los tokens de prefill de un intervalo de log. El valor son tokens acertados dividido entre tokens acertados más tokens calculados. Los contadores de abajo suman las mismas dos cantidades desde que el servidor arrancó.

```listing
title: los contadores detrás de la tasa de aciertos
source: capture/out/metrics.txt
lang: text
note: Las labels están recortadas excepto mode. La línea HELP se muestra completa.
---
# HELP sglang:prefill_effective_tokens_total Effective prefill tokens with retracted-request re-counts excluded, updated on each log interval. mode: device_hit, host_hit, storage_hit, input. Windowed prefix cache hit rate = rate(sum of *_hit) / rate(sum of all modes); per-tier rate uses a single *_hit mode in the numerator.
sglang:prefill_effective_tokens_total{…mode="input"…} 104057.0
sglang:prefill_effective_tokens_total{…mode="device_hit"…} 182079.0
sglang:prefill_effective_tokens_total{…mode="host_hit"…} 0.0
sglang:prefill_effective_tokens_total{…mode="storage_hit"…} 0.0
```

El texto HELP dice que los tokens recountados están excluidos. En el código, eso es verdad solo para el modo `input`. Los tres modos de acierto suman los conteos crudos de aciertos, así que después de una retracción pueden contar los mismos tokens dos veces {{code}}. Nuestro run no tuvo retracciones, así que los números de abajo son exactos.

A partir de los contadores, la tasa de aciertos a lo largo de todo el run es 182,079 dividido entre 286,136, que es 0.636. El gauge dice 0.942. Ambos son correctos, y responden preguntas distintas. El gauge describe el benchmark de prefijo compartido al final del run. Los contadores describen todo él, incluidos los benchmarks de prompt aleatorio que podían no acertar nada.

```figure
id: fig-5-2
kind: comparison
title: un servidor, dos tasas de aciertos de caché
claim: El gauge reportó el último intervalo de prefill en 0.942, mientras que los contadores a lo largo de todo el run dieron 0.636.
caption: Izquierda, el gauge y el intervalo que recuerda. Derecha, los dos contadores y su razón. Verde son tokens en caché, ciruela son tokens de prefill calculados. De capture/out/metrics.txt después de los experimentos por defecto.
```

El texto HELP del contador da la fórmula para una tasa por ventana. En PromQL se lee así:

```promql
sum(rate(sglang:prefill_effective_tokens_total{mode=~".*_hit"}[5m]))
  / sum(rate(sglang:prefill_effective_tokens_total[5m]))
```

El servidor con `--disable-radix-cache` reportó un gauge de 0.0 en su propia instantánea, así que el gauge sí llega a cero cuando nada puede acertar. Un valor bajo de los contadores es la señal sobre la que [la sección 3.4](#s-prefix-friendly-prompts) te enseña a actuar.

## Sobre qué alertar

Estas seis series cubren las fallas de este manual. Cada nombre de abajo aparece en nuestra captura.

| Serie | Tipo | Alerta cuando | Por qué |
|---|---|---|---|
| `time_to_first_token_seconds` | histograma | el p99 de 5 min está arriba de tu meta | los usuarios esperan el primer token antes que nada |
| `inter_token_latency_seconds` | histograma | el p99 de 5 min está arriba de tu meta | los lotes de prefill detienen los decodes corriendo, como mostró el hueco de 1,948 ms en la sección 5.1 |
| `num_queue_reqs` | gauge | por arriba de 0 durante varios minutos | el servidor ya pasó su rodilla, y las peticiones nuevas solo esperan |
| `token_usage` | gauge | cerca de 1.0 durante varios minutos | el pool KV está lleno, y la retracción viene después |
| `num_retracted_requests_total` | counter | tasa de más de ~1 por minuto | el scheduler desechó peticiones y las calcula de nuevo, mira [la sección 2.3](#s-admission-and-retraction) |
| `prefill_effective_tokens_total` | counter | la tasa de aciertos por ventana cae después de un despliegue | un cambio de prompt rompió el prefijo, mira la sección 3.4 |

El p99 de un histograma viene de sus buckets:

```promql
histogram_quantile(0.99,
  sum by (le) (rate(sglang:time_to_first_token_seconds_bucket[5m])))
```

**Medimos** ambos histogramas en la misma instantánea. El histograma del tiempo en cola tiene una suma de 251.7 s sobre 266 peticiones, una media de 0.95 s. El histograma del TTFT en streaming tiene una suma de 612.7 s sobre 261 peticiones, una media de 2.35 s. Las dos series cuentan peticiones distintas, así que su razón es una estimación, no una participación medida. Sugiere que la cola fue una gran parte del tiempo al primer token en este Mac. Para una participación exacta, compara el tiempo en cola y el TTFT de las mismas peticiones.

```listing
title: tiempo en cola contra tiempo al primer token
source: capture/out/metrics.txt
lang: text
note: Las labels están recortadas excepto is_streaming.
---
sglang:queue_time_seconds_sum{…} 251.74525608913973
sglang:queue_time_seconds_count{…} 266.0
sglang:time_to_first_token_seconds_sum{…is_streaming="true"…} 612.7282021734864
sglang:time_to_first_token_seconds_count{…is_streaming="true"…} 261.0
```

## Nuestra posición

Alerta sobre latencia y actividad con percentiles de histograma y tasas de contadores a lo largo de una ventana. Alerta sobre estado con un gauge solo cuando la condición dura, como `num_queue_reqs` por arriba de 0 o `token_usage` cerca de 1.0 durante varios minutos. Un solo scrape de gauge describe los últimos segundos. Cuando un gauge y un contador discrepan, como hizo la tasa de aciertos aquí, el contador es al que hay que confiar.

Lee cada métrica nueva en su texto HELP y en el código antes de construir sobre ella. No todos los gauges funcionan.

## Los incidentes

**Un gauge que nunca se mueve.** El código del scheduler en v0.5.22 trae un comentario de que `sglang:utilization` se queda en 0 desde una regresión que enlaza a #22713 {{code}}. Nuestra captura coincide: el gauge lee 0.0 después de un run que mantuvo el servidor ocupado por minutos. Un panel de dashboard construido sobre él mostraría una flota inactiva durante una caída.

**Una health probe que apiló trabajo.** [El issue #35884](https://github.com/sgl-project/sglang/issues/35884) reportó que una llamada `/health` con timeout no cancelaba su petición en el scheduler {{issue #35884}}. Cada probe fallida dejaba una petición huérfana más atrás, y bajo carga las probes sumaban a la carga que intentaban detectar. Un reporte relacionado, [el issue #22511](https://github.com/sgl-project/sglang/issues/22511), muestra el mensaje "health check failed" bajo carga alta en un modelo grande {{issue #22511}}. Observa las series de cola y latencia, y trata una probe fallida como un síntoma más.

```takeaways
- Inicia cada servidor con `--enable-metrics`, porque el endpoint viene desactivado por defecto.
- Alerta con percentiles de histograma y tasas de contadores a lo largo de una ventana, nunca con un solo scrape de gauge.
- Calcula la tasa de aciertos de caché con `prefill_effective_tokens_total`, no con el gauge `cache_hit_rate`.
- Activa la alerta crítica con `num_queue_reqs` por arriba de 0 sostenido y con `token_usage` cerca de 1.0.
- Ignora `sglang:utilization` en v0.5.22, porque se queda en 0.
- Compara el tiempo en cola y el TTFT de las mismas peticiones para ver cuánto de la latencia es espera.
```

Sources: python/sglang/srt/arg_groups/fields/observability.py (enable_metrics), python/sglang/srt/managers/scheduler_components/metrics_reporter.py (cache hit rate and utilization), python/sglang/srt/observability/metrics_collector.py, all at v0.5.22 (baa9befa); capture/out/metrics.txt, capture/out/no-radix-cache-metrics.txt, capture/out/server-default.command.txt; issues #35884 and #22511.