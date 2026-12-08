# Disagregación prefill-decode: --disaggregation-mode

> La disagregación mueve el prefill a sus propios servidores para que los prompts largos dejen de retrasar los tokens de otros usuarios, y solo rinde cuando ese retraso es tu problema medido.

Tus usuarios de chat ven streaming suave hasta que alguien pega un documento largo. Entonces cada stream se pausa mientras el servidor hace prefill del documento. El prefill es trabajo de cómputo en muchos tokens a la vez, y el decode es un token por petición por paso. En un servidor, comparten los mismos pasos de GPU, y el prefill largo se lleva el paso. El chunked prefill hace la pausa más corta pero no puede eliminarla.

Al terminar esta sección puedes explicar cómo SGLang mueve la caché KV de una petición desde un servidor de prefill a un servidor de decode. También puedes arrancar la configuración disagregada más pequeña y decidir desde mediciones si la necesitas.

## Dos servidores, una petición

**Disagregación prefill-decode (PD):** dos tipos de servidores SGLang, arrancados con `--disaggregation-mode prefill` y `--disaggregation-mode decode`. El valor por defecto es `null`, lo que significa que un servidor hace ambas cosas {{code}}. Un servidor de prefill computa la caché KV del prompt y el primer token. Un servidor de decode recibe esa caché KV y genera el resto.

La documentación de SGLang da dos razones para la división {{docs}}. Los batches de prefill interrumpen a los batches de decode. Con data parallelism de atención, un grupo puede hacer prefill mientras otro decodifica, así que el grupo que decodifica espera al grupo más lento en cada paso. Servidores separados eliminan ambos tipos de espera. Cada pool también puede usar su propio layout de paralelismo, por ejemplo un TP ancho para prefill y data parallelism de atención para decode.

## Cómo se mueve la caché KV

El gateway en [la sección 6.4](#s-sgl-model-gateway) inicia cada intercambio. Elige un servidor de prefill y un servidor de decode. Agrega tres campos a la petición: el host de bootstrap del servidor de prefill, su puerto de bootstrap, y un número aleatorio de 63 bits llamado bootstrap room. Luego envía la misma petición a ambos servidores al mismo tiempo {{code}}.

**Bootstrap room:** el número que usan ambos servidores para encontrarse entre sí en la mitad de una petición. Piénsalo como un número de reserva: el servidor de decode reserva ranuras KV, y el servidor de prefill escribe en ellas.

```figure
id: fig-6-3
kind: sequence
title: una petición disagregada
claim: El servidor de decode reserva ranuras KV y publica sus direcciones, luego el servidor de prefill escribe las páginas KV directo en la memoria de decode.
caption: Lee de arriba abajo. Las flechas sólidas son peticiones, las flechas teal son escrituras de memoria, y la flecha punteada es el stream de tokens al cliente. Del router PD del gateway, los schedulers de prefill y decode, y el código de conexión Mooncake en v0.5.22.
```

1. El servidor de decode crea un receptor, encuentra el rank de prefill a través del servidor de bootstrap, y reserva ranuras KV para el prompt.
2. Envía las direcciones de esas ranuras al lado de prefill.
3. El servidor de prefill corre un pase de prefill normal para el prompt.
4. Escribe las páginas KV en las ranuras reservadas del servidor de decode. Con el backend Mooncake por defecto, esto es una escritura RDMA de un solo lado. Mooncake agrupa páginas contiguas en ambos lados en una sola transferencia por lote {{code}}.
5. El servidor de decode ve terminar la transferencia y agrega la petición a su batch en marcha sin otro prefill.
6. El stream del cliente viene del servidor de decode.

El servidor de bootstrap corre en el host de prefill. Su puerto por defecto es 8998 {{code}}. Cada lado rastrea una transferencia con cinco estados: Failed, Bootstrapping, WaitingForInput, Transferring, y Success {{code}}.

```figure
id: fig-6-3b
kind: state
title: los estados KVPoll de una transferencia
claim: Cada transferencia avanza por bootstrapping, waiting, y transferring hacia success, y cualquier etapa puede terminar en failure.
caption: Lee de izquierda a derecha. Los números son los valores de la clase KVPoll. Las flechas ámbar son cambios de estado, y las rosas son fallos. Del código de conexión base en v0.5.22.
```

## Ajustes que importan

| Ajuste | Por defecto | Significado |
|---|---|---|
| `--disaggregation-mode` | `null` | `prefill` o `decode` para los dos roles |
| `--disaggregation-transfer-backend` | `mooncake` | también `mooncake_tcp`, `nixl`, `mori`, `ascend`, `fake` |
| `--disaggregation-bootstrap-port` | 8998 | el puerto del servidor de bootstrap en el host de prefill |
| `--num-reserved-decode-tokens` | 512 | tokens de decode reservados en memoria cuando una petición se une al batch en marcha |
| `SGLANG_DISAGGREGATION_BOOTSTRAP_TIMEOUT` | 300 | segundos que prefill espera las direcciones de ranuras del lado de decode |
| `SGLANG_DISAGGREGATION_WAITING_TIMEOUT` | 300 | segundos que decode espera las páginas KV |
| `SGLANG_DISAGGREGATION_QUEUE_SIZE` | 4 | colas de transferencia paralelas |

Todos los valores por defecto vienen del código de v0.5.22 {{code}}. `mooncake_tcp` existe para clusters sin tarjetas de red RDMA. No medimos su velocidad.

No envíes peticiones directo a un servidor de prefill o decode. El scheduler afirma que existe un bootstrap room, y su mensaje de error te dice enviar las peticiones al router en cambio {{code}}.

## Nuestra posición

No empieces por la disagregación. Empieza con un servidor, luego agrega copias de data parallel detrás del gateway. Divide prefill de decode solo después de haber medido que la interferencia de prefill daña tu latencia inter-token con la concurrencia a la que sirves. La disagregación agrega un segundo conjunto de fallos: el paso de bootstrap, la transferencia RDMA, dos timeouts, y un router que debe emparejar servidores correctamente.

Incluso para la cola, la ganancia es una condición, no un valor por defecto. Un estudio de 2025 comparó servidores divididos con servidores que corren ambas etapas. Encontró que la ganancia no está garantizada, y que depende de la carga de peticiones y de la ruta que mueve la caché KV. No medimos esto nosotros mismos. Antes de conservar una división, compárala con las mismas GPUs corriendo como servidores simples, con tu carga real.

Un incidente real muestra el costo de saltarse esa medición. Un usuario corrió un servidor de prefill y uno de decode, cada uno con TP4 ([issue #12591](https://github.com/sgl-project/sglang/issues/12591)). El tiempo hasta el primer token fue más alto que en un servidor TP4 solo sin disagregación. La causa fue un viejo motor de transferencia Mooncake. Actualizarlo arregló el problema, y un maintainer también sugirió `SGLANG_DISAGGREGATION_QUEUE_SIZE=1` sin data parallelism de atención. Sin la línea base de un solo servidor, nadie habría sabido que la disagregación empeoró las cosas.

## Dos incidentes más, ambos desde el router

Con 64 peticiones concurrentes, una configuración de GLM-4.5 registró muchos errores "Prefill bootstrap failed" y "Aborted by AbortReq" en el lado de prefill ([issue #9266](https://github.com/sgl-project/sglang/issues/9266)). Cuatro a siete peticiones concurrentes funcionaron. El timeout del router para el cliente de prefill era demasiado corto, así que el router abortaba peticiones que aún corrían. El pull request [#9803](https://github.com/sgl-project/sglang/pull/9803) arregló el timeout.

Un maintainer dio la regla general en un hilo relacionado ([issue #9926](https://github.com/sgl-project/sglang/issues/9926)). "Aborted by AbortReq" significa que el cliente o el router abortó. Comprueba los timeouts antes de sospechar de la transferencia.

Novita AI encontró una demora distinta con GLM-4.7 en H200 {{field Novita 2026-01}}. Con disagregación y el overlap scheduler, el rendimiento subió cerca de 10 por ciento pero el tiempo hasta el primer token empeoró mucho. En prefill, la transferencia KV esperó hasta el lanzamiento de kernel del siguiente batch. Sin CUDA graphs, ese lanzamiento tomó cientos de milisegundos para su modelo de 92 capas. Su arreglo agregó un flag, `--disaggregation-async-transfer`. No pudimos encontrar ese flag en el código de v0.5.22, así que comprueba tu versión antes de copiar su comando.

## Cuántos servidores de prefill por servidor de decode

La razón depende de tu tráfico. dstack probó gpt-oss-120b en ocho GPUs H200 con SGLang disaggregation y paralelismo tensorial solamente {{field dstack 2025-09}}. Con alta concurrencia, un servidor de prefill por tres servidores de decode ganó cada métrica, para cargas pesadas en prefill, pesadas en decode, y balanceadas. Con baja concurrencia, tres a uno y dos a dos dieron un mejor tiempo hasta el primer token. Su [post](https://dstack.ai/blog/benchmarking-pd-ratios/) muestra gráficas sin números absolutos, así que úsalo solo para la dirección.

A la mayor escala, el equipo de SGLang corrió DeepSeek en 12 nodos de ocho GPUs H100 {{team 2025-05}}. Reportaron 52.3k tokens de entrada y 22.3k de salida por segundo por nodo para entradas de 2000 tokens. Medieron prefill en 4 nodos y decode en 9 nodos, en runs separados. El equipo de Mooncake reportó Kimi K2 en 128 GPUs H200 con 4 nodos de prefill y 12 de decode {{team 2025-07}}. Le dieron más nodos a decode para que el pool KV pudiera contener un batch de 480. Ambos son reportes de los equipos que construyeron el sistema.

## Qué pasó en dos L4

Dividimos Qwen3-8B en un servidor de prefill en la primera L4 y un servidor de decode en la segunda. Nuestras dos tarjetas no tienen RDMA, así que usamos `--disaggregation-transfer-backend mooncake_tcp`. La segunda tarjeta también corría los pods de otro equipo, así que el pool de decode contenía 2,925 tokens contra 24,094 en prefill. Luego corrimos el barrido de lazo abierto de [la sección 5.1](#s-sglang-benchmark-serving) a través del router.

```listing
title: la cola de transferencia KV se llena y la sesión muere
source: capture/gpu/incidents/l4-pd-mooncake-tcp-queue.txt
lang: text
note: Líneas de los logs de prefill y decode y del resultado del benchmark a 8 peticiones por segundo. Los timestamps están recortados.
---
… Decode batch, #running-req: 2, #token: 1206, token usage: 0.41, pre-allocated usage: 0.00, #prealloc-req: 19, #transfer-req: 0, #retracted-req: 0
… TCP lane queue-full rejection count: 4096
… Session 151.242.195.41:15367 failed.
Prefill transfer failed lines: 2902
Successful requests:                     240
Total generated tokens (retokenized):    0
Mean TTFT (ms):                          0.00
```

Decode solo podía correr dos peticiones a la vez, y 19 más esperaban memoria de decode. Prefill seguía produciendo cachés KV para ellas, y la cola de transferencia TCP hacia decode se llenó. Tres minutos dentro del barrido, la sesión de transferencia falló, y no volvió. Cada petición posterior falló su transferencia.

La parte peligrosa vino después. Cada petición fallida aun contaba como éxito a través del router, sin texto. El benchmark contó 240 peticiones exitosas de 240 a 8 peticiones por segundo. Imprimió 751.85 tokens de salida por segundo, más alto que los 728.61 del servidor FP8 con la misma rate. Solo dos números lo delataron: cero tokens de salida retokenizados y un TTFT medio de 0.00 ms.

No publicamos esos números de rendimiento. Nuestro kit ahora rechaza un run en el que cada petición tiene un TTFT de 0.

Luego corrimos la división al revés. Decode tenía el pool completo de 24,094 tokens, y prefill tenía la tarjeta compartida con 2,925. De 1 a 8 usuarios, cada petición volvió con texto. Con 16 usuarios, solo 2,048 de 8,192 tokens generados volvieron como texto. Con 32 usuarios, cada petición volvió vacía, y el kit detuvo el barrido.

```listing
title: la división intercambiada como falló
source: capture/gpu/out-l4/bench-pd-swap.txt
lang: text
note: Líneas del resumen del benchmark con 8, 16, y 32 usuarios. Compara los tokens generados con los retokenizados.
---
c8: Successful requests: 32 
c8: Total generated tokens: 4096 
c8: Total generated tokens (retokenized): 4096 
c16: Successful requests: 64 
c16: Total generated tokens: 8192 
c16: Total generated tokens (retokenized): 2048 
c32: Successful requests: 128 
c32: Total generated tokens: 16384 
c32: Total generated tokens (retokenized): 0 
```

La dirección original falló temprano en ambos barridos. Con 2 usuarios solo 512 de 2,048 tokens generados volvieron como texto, y con 4 usuarios ninguno. El barrido de rate fija perdió la mayor parte de su texto desde 0.5 peticiones por segundo. No tenemos un resultado medido para la división bajo carga en este par de tarjetas, y no reclamamos uno. Comprueba `Total generated tokens (retokenized)` en cada benchmark disagregado antes de leer su rendimiento.

## Qué medir

Mide el TTFT y la latencia inter-token en un servidor primero, con el benchmark de [la sección 5.1](#s-sglang-benchmark-serving). Si la latencia inter-token sube cuando llegan prompts largos, la disagregación puede ayudar. Después de la división, vigila estas métricas {{code}}:

- `sglang:num_bootstrap_failed_reqs_total` y `sglang:num_transfer_failed_reqs_total`, que deben quedarse planas
- `sglang:kv_transfer_latency_ms` y `sglang:kv_transfer_speed_gb_s`, que muestran el costo de cada movimiento
- `sglang:num_decode_prealloc_queue_reqs` y `sglang:num_decode_transfer_queue_reqs`, que muestran peticiones que esperan memoria o una transferencia.

```takeaways
- Mide el TTFT y la latencia inter-token en un servidor antes de dividirlo.
- Empieza con un servidor de prefill y uno de decode, y compara con un servidor.
- Envía cada petición a través del gateway, nunca directo a un servidor de rol.
- Comprueba los timeouts del router y del cliente primero cuando los logs de prefill digan Aborted by AbortReq.
- Actualiza la librería de transferencia antes de ajustar tamaños de cola.
- Comprueba los tokens de salida retokenizados antes de confiar en un benchmark disagregado.
- Elige la razón de prefill a decode desde tu propia concurrencia, luego vigila los fallos de transferencia.
```

Sources: python/sglang/srt/arg_groups/fields/disagg.py, python/sglang/srt/arg_groups/choices.py, python/sglang/srt/environ.py, python/sglang/srt/disaggregation/prefill.py, python/sglang/srt/disaggregation/decode.py, python/sglang/srt/disaggregation/base/conn.py (KVPoll), python/sglang/srt/disaggregation/common/conn.py, python/sglang/srt/disaggregation/mooncake/conn.py, python/sglang/srt/managers/data_parallel_controller.py, python/sglang/srt/observability/metrics_collector.py, sgl-model-gateway/src/routers/http/pd_router.rs and pd_types.rs, and docs/docs/advanced_features/pd_disaggregation.mdx, all at v0.5.22. capture/gpu/incidents/l4-pd-mooncake-tcp-queue.txt, capture/gpu/out-l4/bench-pd-swap.txt. Issues #12591, #9266, #9926, pull request #9803. Novita AI on Hugging Face, 2026-01-22. dstack, "Benchmarking Prefill-Decode ratios", 2025-09-25. LMSYS, 96 H100 deployment, 2025-05-05. The Mooncake team on the LMSYS blog, 2025-07-20, capture/gpu/incidents/l4-pd-summary-lines.txt, Li and others, Revisiting Disaggregated Large Language Model Serving for Performance and Energy Implications, arXiv 2601.08833 (2025-11).
