# Admisión y retracción

> SGLang admite una petición solo cuando una predicción de sus tokens futuros cabe en la caché KV, así que un servidor lleno pone a los usuarios nuevos en cola en vez de romper a los que ya corren.

Tu panel dice que la GPU tiene memoria libre, y aun así las peticiones nuevas esperan 28 segundos por su primer token. Nada falló, nada se descartó, y la velocidad por token está bien. Los usuarios sienten que el servicio está caído. Así se ve el control de admisión cuando hace su trabajo, y necesitas saber por qué decidió hacerlos esperar.

Al terminar esta sección puedes explicar el presupuesto de tokens que decide la admisión y calcular cuántas peticiones caben en una caché. También puedes distinguir una cola sana de un problema de retracción en el log.

## El costo: memoria que necesitarás después

Una petición necesita caché KV para su prompt ahora, y para cada token que genere después. El scheduler no sabe cuántos tokens va a generar una petición. Solo conoce `max_new_tokens`, el límite superior.

Hay dos soluciones obvias, y ambas fallan. Reserva el `max_new_tokens` completo para todos, y la mayor parte de la caché se queda vacía, porque la mayoría de las peticiones terminan antes en un token de fin de secuencia. No reserves nada, y la caché se llena durante decode, y el servidor tiene que tirar trabajo.

## La predicción

SGLang usa una predicción con una corrección. Dos reglas deciden la admisión {{code}}:

- **Una petición nueva** debe caber con sus tokens de prompt sin caché más su `max_new_tokens` restante, recortado a 4,096 por `SGLANG_CLIP_MAX_NEW_TOKENS_ESTIMATION`.
- **Cada petición en marcha** reserva su `max_new_tokens` restante por la **nueva proporción de tokens**.

**Nueva proporción de tokens:** la fracción de la salida restante que el scheduler espera que use una petición en marcha. Empieza en 0.7 por `--schedule-conservativeness` (1.0 por defecto). Cae linealmente hasta 0.14 de su valor inicial, que con los valores por defecto es 0.098, a lo largo de 600 pasos de decode {{code}}.

La proporción cae porque la mayoría de las peticiones terminan antes. El scheduler se vuelve más audaz mientras las cosas van bien. Una petición con `ignore_eos` activado no puede terminar antes, así que su proporción siempre es 1.0.

```figure
id: fig-2-3
kind: comparison
title: por qué cinco peticiones caben en 4,096 tokens y seis no
claim: Con ignore_eos, cada petición reserva sus 256 tokens de prompt y los 512 de salida, así que cinco peticiones usan 3,840 tokens y una sexta necesitaría 4,608.
caption: Cada barra es la caché KV de --max-total-tokens 4096. El verde es KV de prompt reservado, el ámbar es salida futura reservada, y el gris es libre. De capture/out/server-small-pool.log y small-pool-bench-long-output-c16.txt.
```

## Lo que medimos con una caché pequeña

Iniciamos un servidor con `--max-total-tokens 4096`, una caché mucho más pequeña de lo que permite nuestro Mac. Luego corrimos el benchmark con concurrencia 16, prompts de 256 tokens y salidas de 512 tokens.

El cliente del benchmark pone `ignore_eos` en true por defecto, así que cada petición genera exactamente 512 tokens {{code}}. Cada petición reserva por tanto 256 más 512, que son 768 tokens. Cinco peticiones reservan 3,840 tokens, y una sexta necesitaría 4,608. El scheduler admitió exactamente cinco.

```listing
title: cinco en marcha, once esperando
source: capture/out/server-small-pool.log
lang: text
note: Líneas recortadas del primer minuto del run. La primera línea es el prompt de calentamiento ya en caché.
---
[2026-10-16 14:08:02] Prefill batch, #new-seq: 1, #new-token: 1, #cached-token: 255, token usage: 0.06, #running-req: 0, #queue-req: 15, #pending-token: 0, cuda graph: False, input throughput (token/s): 0.80
[2026-10-16 14:08:02] Prefill batch, #new-seq: 4, #new-token: 896, #cached-token: 0, token usage: 0.28, #running-req: 1, #queue-req: 11, #pending-token: 2808, cuda graph: False, input throughput (token/s): 3889.60
…
[2026-10-16 14:08:14] Decode batch, #running-req: 5, #token: 1517, token usage: 0.37, cuda graph: False, gen throughput (token/s): 170.33, #queue-req: 11
[2026-10-16 14:08:17] Decode batch, #running-req: 5, #token: 2117, token usage: 0.52, cuda graph: False, gen throughput (token/s): 205.04, #queue-req: 11
…
[2026-10-16 14:08:26] Decode batch, #running-req: 5, #token: 3717, token usage: 0.91, cuda graph: False, gen throughput (token/s): 139.02, #queue-req: 11
```

Observa `token usage`. Sube de 0.28 a 0.91 mientras las cinco peticiones generan en el espacio que la predicción les reservó. Once peticiones esperan todo el tiempo. Cuando las cinco terminan, arrancan las siguientes cinco, y el log se repite en olas.

El cliente vio el costo de este orden:

```listing
title: lo que sintieron los usuarios
source: capture/out/small-pool-bench-long-output-c16.txt
lang: text
note: Líneas recortadas del bloque de resumen.
---
Successful requests:                     32        
…
Concurrency:                             13.06     
…
Median TTFT (ms):                        27943.11  
…
Mean TPOT (ms):                          24.26     
```

Cada petición tuvo éxito. Una vez que una petición empezó, cada token tomó 24 ms. El usuario mediano aun así esperó 27.9 segundos por el primer token. El valor `Concurrency` de 13.06 es el número promedio de peticiones abiertas del cliente. Solo cinco de ellas estaban en la GPU en cualquier momento.

## Retracción: cuando la predicción se equivoca

La predicción puede ser demasiado audaz, porque la proporción decae hasta 0.098. Las peticiones que corren mucho entonces necesitan más espacios de los que tiene la caché. Antes de cada paso de decode, el scheduler comprueba que cada petición en marcha pueda obtener un espacio más {{code}}.

**Retracción:** quitar peticiones en marcha del lote de decode para liberar sus espacios KV, y devolverlas a la cola de espera. Hacen prefill de nuevo más tarde.

Cuando la comprobación falla, SGLang registra `KV cache pool is full. Retract requests.`. Retrae primero las peticiones con menos tokens de salida, y entre ellas las de prompt más largo primero, porque perdieron menos trabajo {{code}}. Restablece la proporción a una nueva estimación: tokens decodificados hasta ahora más 20 por petición, dividido entre el total de `max_new_tokens`. En v0.5.22, si ni la última petición cabe, aborta esa petición con "Out of memory even after retracting all other requests" en vez de entrar en un bucle.

Nuestro run con caché pequeña no tuvo ninguna retracción. Su log de servidor no tiene ninguna línea `Retract requests`. El endpoint de métricas coincide, con un límite. `num_retracted_reqs` es un gauge que el scheduler restablece después de cada intervalo de log. Así que una lectura de 0 cubre solo el último intervalo. El contador `num_retracted_requests_total` cubre todo el run.

```listing
title: cero retracciones en el run con caché pequeña
source: capture/out/small-pool-metrics.txt
lang: text
---
sglang:num_retracted_reqs{engine_type="unified",model_name="mlx-community/Qwen3-0.6B-4bit",moe_ep_rank="0",pid="38678",pp_rank="0",tp_rank="0"} 0.0
```

La predicción no tuvo nada que corregir. Con `ignore_eos`, la reserva fue exacta. El tráfico real termina antes, así que la proporción decae y la admisión se vuelve más audaz, y la retracción se vuelve posible.

```figure
id: fig-2-3b
kind: timeline
title: la nueva proporción de tokens a lo largo de 600 pasos de decode
claim: La proporción empieza en 0.7, cae a 0.098 después de 600 pasos de decode, y vuelve a saltar hacia arriba después de una retracción, así que la admisión se vuelve más audaz hasta que falla.
caption: Lee de izquierda a derecha a lo largo de los pasos de decode. La línea ámbar es la proporción por defecto para peticiones sin ignore_eos. La marca rosa es una retracción. Constantes de new_token_ratio_tracker.py en v0.5.22.
```

## Incidentes: cuando la retracción es el problema

Un servidor que corría DeepSeek-R1 en ocho GPUs H20 registró `KV cache pool is full. Retract requests.` en cada rank, una y otra vez, y luego dejó de responder a las comprobaciones de salud {{issue #8463}}. Un comentarista lo trazó hasta una retracción que no podía liberar memoria suficiente y se repetía para siempre. El issue se cerró sin solución. En v0.5.22 el scheduler aborta la última petición cuando aun le falta memoria después de retraer todas las demás. Ese abort está pensado para terminar el bucle. No reprodujimos el issue.

Otro usuario vio que el rendimiento de decode cayó de unos 429 a entre 20 y 38 tokens por segundo después de una retracción, y se quedó ahí {{issue #26248}}. Ese issue se cerró por inactividad sin causa registrada. La lección se mantiene: una retracción en el log es una alarma de rendimiento.

## Nuestra posición

Poner en cola es la falla honesta. Una cola mantiene rápida cada petición en marcha y hace visible la sobrecarga en `#queue-req` y en el tiempo hasta el primer token. La retracción esconde la sobrecarga como prefill desperdiciado.

La documentación de ajuste de SGLang dice que una retracción ocasional, una por minuto aproximadamente, está bien. Trata cualquier cosa mayor como un bug de configuración. Sube `--schedule-conservativeness`, por ejemplo a 1.3, para que la predicción empiece más alta. O baja `--max-running-requests`. No lo arregles solo con un `--mem-fraction-static` más grande, porque [la sección 3.2](#s-mem-fraction-static-and-startup-sizing) muestra lo que eso cuesta.

Fija `max_new_tokens` realistas en tus clientes. Un cliente que pide 4,096 tokens y usa 200 hace que la reserva de salida de cada petición nueva sea unas 20 veces demasiado grande.

```takeaways
- Computa la admisión como prompt sin caché más max_new_tokens, contra la caché libre.
- Lee una cola larga con tokens rápidos como control de admisión, no como una falla.
- Alerta cuando la tasa de num_retracted_requests_total supere aproximadamente una por minuto.
- Sube schedule-conservativeness antes de agregar memoria para detener las retracciones.
- Envía max_new_tokens realistas desde los clientes para que la admisión dimensione las peticiones correctamente.
```

Sources: python/sglang/srt/managers/schedule_policy.py (PrefillAdder.add_one_req, _get_running_request_total_token_offset, CLIP_MAX_NEW_TOKENS), python/sglang/srt/managers/scheduler_components/new_token_ratio_tracker.py, python/sglang/srt/managers/schedule_batch.py (check_decode_mem, retract_decode, _get_decode_retraction_order), python/sglang/srt/managers/scheduler.py (update_running_batch), python/sglang/srt/environ.py, python/sglang/benchmark/serving.py (ignore_eos default) at v0.5.22; docs/docs/advanced_features/hyperparameter_tuning.mdx at v0.5.22; capture/out/server-small-pool.command.txt, server-small-pool.log, small-pool-bench-long-output-c16.txt, small-pool-metrics.txt; issues https://github.com/sgl-project/sglang/issues/8463 and https://github.com/sgl-project/sglang/issues/26248.
