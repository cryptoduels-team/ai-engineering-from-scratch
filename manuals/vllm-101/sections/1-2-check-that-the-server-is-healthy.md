# Comprueba que el servidor está sano

> Tres rutas y una línea de log te dicen en un minuto si el servidor está arriba, si cargó el modelo correcto, y cuánto puede contener.

Tu servidor arrancó y quieres saber que funciona antes de enviarle tráfico real. Al terminar esta sección puedes consultar la ruta de health, la lista de modelos y las métricas. También puedes leer el tamaño de la caché KV.

## Consulta la ruta de health

Ejecuta este comando:

```bash
curl -i http://localhost:8000/health
```

Ves `HTTP/1.1 200 OK` y un cuerpo vacío. El log del servidor muestra la misma petición.

```listing
title: el primer health check y la lista de modelos, desde un DGX Spark
source: capture/gpu/out-gb10/server-load-vllm.log
lang: text
note: Tres líneas del final del arranque.
---
INFO:     Application startup complete.
INFO:     127.0.0.1:35152 - "GET /health HTTP/1.1" 200 OK
INFO:     127.0.0.1:34616 - "GET /v1/models HTTP/1.1" 200 OK
```

La ruta de health responde 200 cuando el engine corre. No genera un token, así que un 200 no prueba que una petición se complete. Envía también una petición corta, como en [la primera petición](#s-install-vllm-and-serve-your-first-model).

Si la ruta no responde, el servidor aún está cargando o se detuvo. Lee el final del log del servidor. Una carga puede tomar minutos con un modelo grande.

## Comprueba el nombre del modelo

Ejecuta este comando:

```bash
curl http://localhost:8000/v1/models
```

La respuesta muestra un modelo. Su `id` es el nombre que deben usar tus peticiones. Su `max_model_len` es la longitud máxima, en tokens, que el servidor acepta para una petición.

## Lee el tamaño de la caché KV

Vuelve al log de arranque y busca la línea que empieza con `GPU KV cache size`. En nuestro DGX Spark dice:

```listing
title: la línea de la caché KV, desde un DGX Spark
source: capture/gpu/out-gb10/server-load-vllm.log
lang: text
note: Una línea del log de arranque.
---
(EngineCore pid=143) INFO 10-21 10:59:46 [kv_cache_utils.py:2464] GPU KV cache size: 234,960 tokens, Maximum concurrency for 8,192 tokens per request: 28.68x
```

El primer número es el total de tokens de contexto que el servidor puede sostener entre todos los usuarios. El segundo número es cuántas peticiones de la longitud máxima completa caben al mismo tiempo. Con peticiones más cortas caben más, y el número sube.

Si el primer número es mucho más pequeño de lo esperabas, quizá otro programa esté ocupando memoria de GPU. También puede ser que la fracción de memoria sea baja. [La página de memoria](#s-count-the-memory-before-you-pick-a-gpu) muestra cómo predecir este número antes de arrancar.

## Lee las métricas

Ejecuta este comando:

```bash
curl -s http://localhost:8000/metrics | grep -E "^vllm:(num_requests_running|num_requests_waiting|kv_cache_usage_perc)\{"
```

Ves tres líneas. Sin tráfico, los conteos de running y waiting son 0 y el uso de la caché KV es 0. Envía una petición en un segundo terminal y ejecuta el comando de nuevo para ver cambiar los conteos.

Tres métricas dan la primera respuesta a la mayoría de las preguntas:

| Métrica | Qué te dice |
|---|---|
| `vllm:num_requests_running` | las peticiones en las que el engine trabaja ahora |
| `vllm:num_requests_waiting` | las peticiones en la cola porque el lote o la caché están llenos |
| `vllm:kv_cache_usage_perc` | la parte de la caché KV en uso, de 0 a 1 |

Si el conteo de waiting supera 0 con el uso de la caché cerca de 1, la caché está llena. [La página de producción](#s-watch-vllm-in-production) da la lista completa de alertas.

```takeaways
- Usa la ruta de health para liveness y una petición corta para readiness.
- Lee la línea del tamaño de la caché KV tras cada arranque.
- Vigila primero el conteo de waiting y el uso de la caché.
```

Sources: vLLM documentation at v0.31.0 (docs/serving/online_serving/openai_compatible_server.md, docs/design/metrics.md), capture/gpu/out-gb10/server-load-vllm.log.
