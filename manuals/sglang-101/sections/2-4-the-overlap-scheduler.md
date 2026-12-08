# El overlap scheduler

> El overlap scheduler prepara el lote N+1 en la CPU mientras la GPU corre el lote N, y en v0.5.22 es el camino por defecto.

Perfila un bucle de serving simple y encontrarás huecos en la línea de tiempo de la GPU entre pasos de decode. En cada hueco la GPU espera mientras Python lee los tokens muestreados, revisa stop strings, libera memoria, y arma el lote siguiente. Un paso de decode en un modelo pequeño toma unos pocos milisegundos, así que un hueco de un milisegundo es una gran parte del paso.

Al terminar esta sección puedes explicar cómo SGLang esconde el trabajo de CPU entre pasos y decir cuándo el overlap está desactivado. Puedes decidir si `--disable-overlap-schedule` va en tu comando.

## El costo: tiempo de CPU entre pasos de GPU

**Solapamiento (overlap scheduling):** correr el trabajo de CPU de un lote al mismo tiempo que el trabajo de GPU de otro lote.

El equipo de SGLang describió el problema en la publicación del lanzamiento v0.4. La planificación de lotes, la asignación de memoria, y la coincidencia de prefijos dejan la GPU inactiva entre pasos {{team 2024-12}}. Su respuesta es un scheduler que corre un lote adelante y prepara todos los metadatos del lote siguiente. Reportan una ganancia de rendimiento de 1.1x gracias a ello {{team 2024-12}}. Ese número es su afirmación, medida en sus GPUs.

La solución obvia es un segundo thread que arma lotes mientras el primero corre la GPU. Los threads de Python comparten un intérprete, así que un thread de scheduler y un thread de forward se turnan. SGLang probó un thread primero. Desde el pull request #11210 en octubre de 2025 usa dos streams de CUDA en un solo thread {{code}}.

## Cómo funciona en CUDA

El bucle lanza el lote N+1 en la GPU primero, y luego procesa los resultados del lote N en la CPU {{code}}. La GPU nunca espera a los registros del paso anterior.

Hay un problema. El lote N+1 necesita los tokens que muestreó el lote N, y esos tokens todavía están en la GPU cuando N+1 se arma. SGLang construye N+1 con ids de token de relleno. Un `FutureMap` rellena los placeholders en la GPU a partir de la salida de N. La CPU nunca necesita leer los tokens antes del lanzamiento {{code}}.

```figure
id: fig-2-4
kind: timeline
title: los mismos tres pasos de decode sin overlap y con overlap
claim: Sin overlap la GPU espera a los registros de CPU después de cada paso, y con overlap la CPU procesa el paso N mientras la GPU ya corre el paso N+1.
caption: Lee de izquierda a derecha en el tiempo. Las barras ciruela son forward passes de GPU, las barras azules son trabajo de CPU, las barras grises rayadas son GPU inactiva. La forma es esquemática, el orden del bucle viene de event_loop_overlap en v0.5.22.
```

## Cómo funciona en un Mac

El backend MLX tiene su propio bucle de overlap, `event_loop_overlap_mlx` {{code}}. MLX evalúa de forma perezosa, así que el bucle mantiene dos decode graphs en cola con `mx.async_eval`. El docstring dice que la GPU corre el paso siguiente justo después del actual, sin hueco de planificación en el dispositivo. La cadena se rompe cuando llega un prefill, una petición termina, o la cola de espera tiene trabajo nuevo. Entonces el bucle arma un paso nuevo.

El scheduler es el mismo scheduler de Python en CUDA y en MLX. El armado de lotes, los registros del árbol radix, y las líneas de log de [la sección 2.2](#s-the-scheduler-loop-and-schedule-policy) son los mismos. Solo difieren el forward pass y el mecanismo de overlap.

## Qué pasó cuando lo desactivamos

La página de Apple silicon de la documentación de SGLang lista `--disable-overlap-schedule` como uno de los parámetros clave para el backend MLX. Lo agregamos a nuestro comando de servidor y corrimos el benchmark de concurrencia 8. El servidor respondió a su propio calentamiento y al calentamiento del benchmark. Luego el scheduler cayó en el primer lote del run real.

```listing
title: la falla del scheduler con --disable-overlap-schedule en MLX
source: capture/out/server-no-overlap.log
lang: text
note: El traceback está recortado entre el event loop y run_batch. Las rutas de archivo son de nuestro checkout de v0.5.22.
---
[2026-10-16 14:07:15] Prefill batch, #new-seq: 1, #new-token: 1, #cached-token: 511, token usage: 0.00, #running-req: 0, #queue-req: 0, #pending-token: 0, cuda graph: False, input throughput (token/s): 0.39
[2026-10-16 14:07:16] Scheduler hit an exception: Traceback (most recent call last):
…
    scheduler.event_loop_normal()
…
  File "/private/tmp/sglang-research/sglang-v0.5.22/python/sglang/srt/managers/scheduler.py", line 4746, in run_batch
    self._relay_forward_payload(
  File "/private/tmp/sglang-research/sglang-v0.5.22/python/sglang/srt/managers/scheduler.py", line 4852, in _relay_forward_payload
    self.future_map.stash(future_indices, payload)
  File "/private/tmp/sglang-research/sglang-v0.5.22/python/sglang/srt/managers/overlap_utils.py", line 639, in stash
    self.output_tokens_buf[indices] = payload.bonus_tokens.to(
…
RuntimeError: Expected all tensors to be on the same device, but found at least two devices, mps:0 and cpu!
```

Lee el stack de abajo hacia arriba. Con el overlap desactivado, el dispatcher elige `event_loop_normal`, el bucle genérico. Ese bucle llama a `run_batch`, que aún retransmite los tokens muestreados a través del `FutureMap` de la maquinaria de overlap. En MLX el buffer vive en el dispositivo Metal y los tokens muestreados llegan en la CPU, y PyTorch se niega a mezclarlos. El bucle de overlap para MLX no toma este camino, así que el servidor por defecto nunca lo alcanza.

El proceso principal luego apagó todo. Cada una de las 32 peticiones del benchmark falló: 8 fueron cortadas durante su respuesta, y 24 no pudieron conectar después de que el servidor desapareció.

```listing
title: el lado del cliente de la falla
source: capture/out/no-overlap-bench-random-c8.txt
lang: text
note: Los primeros caracteres de dos de las 32 líneas de error, y la línea final. Cada línea de error contiene un traceback completo.
---
Warmup completed with 1 sequences. Starting main benchmark run...
…
requests.exceptions.ConnectionError: HTTPConnectionPool(host='0.0.0.0', port=30000): Max retries exceeded with url: /server_info (Caused by NewConnectionError("HTTPConnection(host='0.0.0.0', port=30000): Failed to establish a new connection: [Errno 61] Connection refused"))
```

Falló de esta forma en nuestra única grabación en MLX. Lo reportamos como lo encontramos: un flag que la documentación de la plataforma recomienda le cayó la plataforma a la versión fijada.

La misma configuración de kit corrió en CUDA sin errores, en la L4 y en la GB10, con 64 de 64 peticiones servidas. Cada tarjeta lo corrió una vez con el overlap activado y una vez desactivado, con 8 usuarios. Los dos resultados discrepan:

| Tarjeta, modelo | Salida tok/s, overlap activado / desactivado | TPOT mediano, overlap activado / desactivado |
|---|---|---|
| L4, Qwen3-8B | 73.71 / 84.17 | 91.24 / 69.38 ms |
| GB10, Qwen3-30B-A3B | 78.92 / 73.59 | 97.30 / 103.21 ms |

En la L4 el servidor sin overlap fue un 14 por ciento más rápido, y en la GB10 fue un 7 por ciento más lento. Estos son runs individuales sin registros de reloj, así que una tarjeta caliente puede explicar cualquiera de los dos. No muestran la ganancia de 1.1x que reporta el equipo de SGLang, pero tampoco la refutan.

## Un incidente de GPU con la misma raíz

En CUDA, un usuario corrió con el overlap activado y encontró un fallo de asignación justo después de `KV cache pool is full` con 94 por ciento de uso de tokens {{issue #14972}}. Bajo overlap, el lote siguiente se planea mientras los tokens del anterior todavía se están calculando. La retracción tuvo que razonar sobre peticiones que terminarían un paso después. Una corrección propuesta en el pull request #15626 se cerró sin merge. En v0.5.22 el scheduler elimina del próximo lote de decode las peticiones que terminarán por longitud. También omite la retracción en un paso donde las peticiones que terminan liberarán KV {{code}}.

Ambas historias tienen una lección. El overlap es una segunda copia de la línea de tiempo en la cabeza del scheduler, y cada feature tiene que estar de acuerdo con ella.

## Nuestra posición

Deja el overlap activado a menos que una medición en tu propia tarjeta diga lo contrario. Es el valor por defecto, y está diseñado para esconder tiempo de CPU que de otro modo pagarías en cada paso. Nuestros dos runs individuales en CUDA discreparon, así que mide ambas configuraciones con un registro de reloj antes de cambiarlo.

Desactívalo por una razón: para descartarlo mientras depuras una salida incorrecta o un bloqueo. Espera que el camino desactivado esté menos probado, y pruébalo en tu hardware antes de depender de él. SGLang mismo desactiva el overlap donde no puede funcionar, por ejemplo en Apple MPS sin MLX y para speculative decoding en CPU {{code}}.

```takeaways
- Mantén el overlap scheduler activado a menos que tu propia medición diga lo contrario.
- Usa --disable-overlap-schedule solo para aislar un bug, y pruébalo primero.
- No agregues --disable-overlap-schedule en MLX en v0.5.22.
- Lee un traceback del scheduler de abajo hacia arriba para encontrar el componente que falla.
```

Sources: python/sglang/srt/managers/scheduler.py (event_loop_overlap, event_loop_normal, _dispatch_event_loop_once, run_batch, _relay_forward_payload, update_running_batch), python/sglang/srt/managers/overlap_utils.py (FutureMap.stash), python/sglang/srt/hardware_backend/mlx/scheduler_mixin.py (event_loop_overlap_mlx) at v0.5.22; docs/docs/hardware-platforms/apple_metal.mdx at v0.5.22; LMSYS, "SGLang v0.4: Zero-Overhead Batch Scheduler", 2024-12-04, https://lmsys.org/blog/2024-12-04-sglang-v0-4/; pull request https://github.com/sgl-project/sglang/pull/11210; issue https://github.com/sgl-project/sglang/issues/14972 and pull request https://github.com/sgl-project/sglang/pull/15626; capture/out/server-no-overlap.command.txt, server-no-overlap.log, no-overlap-bench-random-c8.txt, capture/gpu/out-l4/bench-random-c8.txt, capture/gpu/out-l4/no-overlap-bench-random-c8.txt, capture/gpu/out-gb10/bench-random-c8.txt, capture/gpu/out-gb10/no-overlap-bench-random-c8.txt