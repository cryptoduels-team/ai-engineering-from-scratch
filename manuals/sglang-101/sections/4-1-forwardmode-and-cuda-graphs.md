# ForwardMode y CUDA graphs

> Un paso de decode es demasiado pequeño para mantener una GPU ocupada, así que SGLang graba sus lanzamientos de kernel como un CUDA graph y lo reproduce cada paso.

Sirves un modelo pequeño a un usuario en un H100 y ves llegar los tokens. La GPU es rápida, aun así un profiler muestra huecos entre kernels. Un reporte de campo de Hazy Research {{field Hazy Research 2025-09}} midió que SGLang y vLLM usaban cerca de la mitad del ancho de banda de memoria del H100. Eso fue con Llama-1B y batch 1. La GPU espera a que el CPU le diga qué hacer después.

Al terminar esta sección puedes nombrar el modo de cualquier forward pass y explicar qué ahorra un CUDA graph. También puedes leer los tamaños de batch que SGLang captura y mantener el decode ocupado dentro de un graph.

## Cada forward pass tiene un modo

**ForwardMode:** la etiqueta de un batch que le dice al model runner qué tipo de pass ejecutar. El scheduler la fija, y el model runner, el backend de atención, y los graph runners la leen todos.

| Modo | Qué hace el pass |
|---|---|
| `EXTEND` | Prefill. Escribe entradas KV para muchos tokens nuevos. Parte del prompt puede ya estar en la caché. |
| `DECODE` | Un token nuevo por cada petición en marcha. |
| `MIXED` | Un chunk de prefill y los tokens de decode en un solo batch. Apagado salvo que pases `--enable-mixed-chunk`. |
| `IDLE` | Ningún token. Un rank de atención en paralelismo de datos sin trabajo lo ejecuta para que las llamadas colectivas sigan casando. |
| `TARGET_VERIFY` | Speculative decoding: el modelo target puntúa los tokens del draft. |
| `DRAFT_EXTEND_V2` | Speculative decoding: el modelo draft lee los tokens aceptados. |
| `PREBUILT` | Un worker de decode en desagregación prefill-decode. La caché KV llegó desde otro servidor. |
| `SPLIT_PREFILL` | Un prefill que ejecuta unas pocas capas a la vez, para multiplexación prefill-decode. |

SGLang llama "extend" a cualquier pass que escriba muchas entradas KV por petición. Por eso `TARGET_VERIFY` cuenta como extend en el código. El modelo target corre sobre varias posiciones de draft por petición, como un prefill pequeño con una máscara de árbol.

## El costo: un paso de decode es una lista larga de lanzamientos pequeños

Una capa de transformer es una secuencia de kernels: normalización, proyección QKV, atención, proyección de salida, segunda normalización y MLP. Un modelo de 28 capas lanza cientos de kernels para producir un token. Durante el prefill cada kernel trabaja sobre miles de tokens, así que el tiempo de lanzamiento es pequeño junto al tiempo de cómputo. Durante el decode cada kernel trabaja sobre un token por petición.

Con batch 1 la GPU a menudo termina un kernel antes de que el proceso Python haya enviado el siguiente. La solución obvia es una ruta de lanzamiento más rápida, como menos llamadas de Python. Eso ayuda un poco, pero cada kernel aun necesita su propio lanzamiento de CPU, y el conteo no cambia.

**CUDA graph:** una grabación de lanzamientos de kernel con formas y direcciones de tensor fijas, que la GPU reproduce con una llamada de CPU.

```figure
id: fig-4-1
kind: comparison
title: un paso de decode, lanzado y reproducido
claim: En modo eager el CPU lanza cada kernel de cada capa, y en modo graph una sola llamada de reproducción ejecuta todo el paso de decode grabado.
caption: Lee cada columna de arriba abajo. Los nombres de kernel son las ops de una capa estilo Llama. La columna derecha corre solo cuando el batch cabe en un tamaño capturado. Del decode CUDA graph runner de v0.5.22.
```

La grabación tiene un precio. Cada forma capturada usa memoria de GPU, y un lote debe coincidir exactamente con una forma capturada. SGLang paga ese precio por el decode y rellena cada batch hasta el siguiente tamaño capturado.

## Lo que SGLang captura, y cuándo se rinde

**Capture bucket:** un tamaño de batch para el que SGLang graba un graph de decode al arrancar. Sin speculative decoding, v0.5.22 captura los tamaños 1, 2, 4, 8, y 12, luego cada octavo tamaño de 16 a 256. Por encima de 256 captura cada decimosexto tamaño hasta 511, luego cada trigésimo segundo tamaño hasta el mayor. Un batch de 13 peticiones reproduce el graph de 16 y desperdicia tres ranuras.

El bucket más grande, `max_bs`, depende de la memoria de GPU y del tamaño de paralelismo tensorial. El código de arranque lo elige cuando no fijas `--cuda-graph-max-bs-decode`.

| Memoria de GPU | GPUs de ejemplo | Decode `max_bs` con TP debajo de 4 | Con TP 4 o más | `chunked_prefill_size` |
|---|---|---|---|---|
| menos de 20 GB | T4, RTX 4080 | 8 | 8 | 2048 |
| 20 a 35 GB | A10, RTX 4090, RTX 5090 | 48 | 160 | 4096 |
| 35 a 60 GB | A100 40 GB, L40 | 32 | 160 | 4096 |
| 60 a 90 GB | H100, A100 80 GB | 256 | 512 | 8192 |
| 90 a 160 GB | H200 | 256 | 512 | 8192 |
| 160 GB y más | B200, MI300X | 512 | 512 | 16384 |

Cuando un batch de decode es más grande que `max_bs`, el graph runner no puede reproducir. El paso corre eager, con un lanzamiento por kernel. Nada falla y no aparece ninguna advertencia. La línea del log del scheduler para ese batch dice `cuda graph: False`, y la latencia por token sube.

```figure
id: fig-4-2
kind: decision
title: qué lotes de decode reproducen un graph
claim: Un batch de decode reproduce el siguiente graph capturado cuando cabe bajo max_bs, y corre eager con un lanzamiento por kernel cuando no.
caption: Lee de izquierda a derecha. La lista de buckets es el valor por defecto de v0.5.22 sin speculative decoding en una GPU de 80 GB con TP 1. Un batch de 300 corre eager.
```

El código no cambia tus formas para el prefill de la misma manera. Desde el PR #29458 (2026-07-01), las compilaciones CUDA usan un graph quebrable para el prefill. **Breakable graph:** una captura que termina un segmento en cada op marcada para correr eager, ejecuta esa op eager, y arranca el siguiente segmento. Un modelo con una sola op que un graph no puede contener aun recibe graphs para cada otra op. En otras plataformas los graphs de prefill están apagados, y nuestra captura del Mac registra ambos hechos.

```listing
title: estado de los graphs en el log de arranque y en los primeros batches
source: capture/out/server-default.log
lang: text
note: Dos líneas del log del servidor por defecto. Los timestamps y el final de la línea del batch están recortados.
---
… Disable prefill CUDA graph because cuda_graph_config resolved prefill.backend='disabled' (e.g. via --cuda-graph-backend-prefill=disabled or auto-disable rules).
… Prefill batch, #new-seq: 1, #new-token: 6, #cached-token: 0, token usage: 0.00, #running-req: 0, #queue-req: 0, #pending-token: 0, cuda graph: False, …
```

Cada línea de batch del scheduler termina con `cuda graph:`. En un servidor CUDA, observa ese campo en tus lotes de decode.

La ruta más vieja de torch.compile para graphs de prefill se está eliminando en los PRs #42285 a #42287. Un post que dice "piecewise CUDA graphs use torch.compile" describe esa ruta más vieja.

## El cliff en los reportes de campo

Un reporte de campo de Jarvislabs {{field Jarvislabs 2026-05}} corrió Qwen2.5-7B en un H100 con los flags por defecto de SGLang. Con concurrencia 300, la latencia inter-token media fue 17.72 ms contra 12.28 ms de vLLM. Sin tope de concurrencia fue 100.92 ms contra 28.84 ms. El post no registra la versión de SGLang ni los logs del servidor.

Nuestra lectura es una hipótesis, etiquetada como tal. El `max_bs` por defecto de decode en esa GPU es 256, y la quiebra de latencia queda justo por encima. Los maintainers vieron la misma forma en tarjetas más pequeñas. El comentario del código en el escalón de 20 a 35 GB explica por qué. El tope viejo hacía que cada batch de decode de 32 o más corriera eager. El rendimiento a alta concurrencia quedó muy detrás de vLLM {{code}}.

El PR #37898 subió ese tope de 24 a 48 el 2026-09-04.

## Lo que medimos en un GB10

El costo de arriba asume una GPU rápida y un modelo pequeño. Probamos un caso distinto: `Qwen/Qwen3-30B-A3B-Instruct-2507`, un modelo mixture-of-experts, en un solo NVIDIA GB10. El GB10 tiene una sola memoria para CPU y GPU, con menos ancho de banda que el HBM de una GPU de centro de datos.

**Medimos** dos servidores con tres seeds en cada concurrencia de 1 a 64. El servidor por defecto reprodujo un grafo de decode en cada lote de decode, y su log dice `cuda graph: True`. El servidor con ambos graph backends en `disabled` registró `cuda graph: False`. Los resultados fueron casi los mismos:

| Concurrencia | TPOT mediano con graphs | TPOT mediano sin graphs | Salida tok/s con graphs | Salida tok/s sin graphs |
|---|---|---|---|---|
| 1 | 32.52 ms | 33.09 ms | 29.14 | 28.72 |
| 8 | 102.21 ms | 104.77 ms | 74.11 | 73.46 |
| 64 | 254.06 ms | 253.77 ms | 235.38 | 235.79 |

Las dos líneas quedan una sobre otra en [figura 5.1c](#fig-5-1c). Los graphs aun cuestan tiempo de arranque y memoria. La captura de decode tomó 4.61 s y 1.73 GB, y la captura de prefill tomó 35.06 s y 2.14 GB.

Nuestra lectura de este resultado: un paso de decode de este modelo toma unos 32 ms con un lote de 1. El tiempo de lanzamiento que un graph elimina es pequeño junto a ese paso. Cada paso lee los pesos de los expertos que sus tokens eligieron, y el ancho de banda de memoria fija el tiempo.

## Lo que medimos en una L4

Nuestro primer barrido en una L4, con el `Qwen/Qwen3-8B` denso, estuvo mal. La tarjeta corrió a 87 C con un frenado térmico, con un reloj SM de 360 MHz de 2,040. Una GPU con throttling es lenta en cada paso, así que el ahorro de lanzamiento desaparece en el ruido. Quitamos esos números. Registra los relojes de GPU y la temperatura con cada benchmark, como muestra [la sección 5.1](#s-sglang-benchmark-serving).

Luego corrimos el mismo par en una L4 enfriada. Cada ejecución del par mismo día arrancó a 72 C o menos. Una ejecución con reloj SM mediano por debajo de 1,000 MHz se repitió, hasta tres veces. El primer par corrió en dos días, 2026-10-16 y 2026-10-18. Volvimos a correr ambos servidores el 2026-10-21, uno después del otro, con el mismo pool de 24,094 tokens. La tabla muestra el par mismo día.

```listing
title: el mismo batch, con y sin un graph
source: capture/gpu/out-l4/server-load-graphs-on-off.log
lang: text
note: Una línea de decode de cada servidor del primer par, en dos días, con 33 peticiones en marcha. El primero reprodujo un graph, el segundo corrió eager.
---
[2026-10-16 20:32:22] Decode batch, #running-req: 33, #token: 19597, token usage: 0.81, cuda graph: True, gen throughput (token/s): 319.70, #queue-req: 0
[2026-10-18 18:01:00] Decode batch, #running-req: 33, #token: 20422, token usage: 0.85, cuda graph: False, gen throughput (token/s): 350.78, #queue-req: 0
```

| Concurrencia | TPOT mediano con / sin graphs | Salida tok/s con / sin | P99 ITL con / sin |
|---|---|---|---|
| 1 | 60.15 / 60.64 ms | 13.93 / 14.67 | 104 / 104 ms |
| 8 | 66.01 / 66.60 ms | 112.60 / 111.67 | 70 / 68 ms |
| 16 | 70.08 / 70.59 ms | 201.21 / 200.16 | 80 / 73 ms |
| 32 | 95.65 / 94.12 ms | 270.61 / 270.81 | 103 / 87 ms |
| 64, mira la nota de abajo | 103.39 / 103.12 ms | 264.10 / 265.30 | 109 / 90 ms |

Los servidores L4 capturaron decode graphs solo hasta 48 peticiones en marcha. Con 64 usuarios, los lotes por encima de 48 corrieron eager en ambos servidores, así que la última fila no mide graphs.

**Medimos** una diferencia pequeña en la L4 también. Hasta 16 usuarios, los graphs ahorraron 0.5 a 0.7 ms de un paso de 60 a 70 ms, cerca de 1 por ciento. El rendimiento estuvo dentro del 1.2 por ciento desde 2 usuarios hacia arriba, y a 5 por ciento de distancia con 1 usuario.

Con 16 y 32 usuarios, el servidor sin graphs tuvo el P99 ITL más bajo, sin solapamiento de seeds. Fue 73 contra 80 ms, y 87 contra 103 ms. Ambos servidores reproducían graphs en esos tamaños de batch. Aún no tenemos un mecanismo para la brecha, así que la reportamos y no la explicamos.

El GB10 no dio tal brecha el mismo día. Su P99 ITL con y sin graphs quedó dentro del 7 por ciento en toda concurrencia, y el TPOT mediano dentro del 2 por ciento.

Nuestra lectura: un paso de un modelo 8B con batch 1 lee unos 16 GB de pesos desde la memoria. El tiempo de lanzamiento que un graph elimina es pequeño junto a esa lectura.

La máquina [Inside an LLM Serving GPU](https://aiengineeringfromscratch.com/inside-an-llm-serving-gpu?graphs=off&users=1) muestra un paso de decode en la L4 como una lectura de pesos y el trabajo posterior. Este enlace abre la ejecución sin graphs con un usuario. Los comandos de lanzamiento cruzan PCIe por cada kernel, y en nuestro primer par el paso creció 0.47 ms hasta 60.63 ms.

## Nuestra posición

Mantén los CUDA graphs encendidos, y dimensiona según tu tráfico. El `max_bs` por defecto sirve para concurrencia moderada. Si tu benchmark o tu pico de producción corre más peticiones que eso, fija `--cuda-graph-max-bs-decode` y `--max-running-requests` a tu meta antes de medir. Las recipes de SemiAnalysis InferenceX {{field InferenceX 2026-05}} derivan ambos valores de la concurrencia que prueban.

No esperes que los graphs hagan rápido un decode lento en cada máquina. En el GB10, un paso de decode MoE toma decenas de milisegundos, y los graphs lo cambiaron en un 3 por ciento o menos. En la L4, con un modelo denso de 8B, ahorraron cerca de 1 por ciento. La peor separación entre tokens fue más corta sin ellos con 16 y 32 usuarios. Mide la mediana y la cola, con y sin graphs, antes de culpar al camino de lanzamiento.

No apagues los graphs para arreglar memoria. Si la captura se queda sin memoria, baja `--cuda-graph-max-bs-decode` o `--mem-fraction-static`. Un servidor sin decode graphs paga tiempo de lanzamiento en cada token para cada usuario.

Dos nombres de flag cambiaron en v0.5.22, y las recipes viejas se rompen en ellos. `--disable-cuda-graph` aun funciona, y el texto de ayuda lo marca como obsoleto.

```listing
title: el graph obsoleto en sglang serve --help
source: capture/out/serve-help.txt
lang: text
note: Dos líneas de los flags obsoletos al final del texto de ayuda.
---
  --disable-cuda-graph  Deprecated. Use --cuda-graph-
                        backend-{decode,prefill}=disabled instead.
```
El flag `--cuda-graph-max-bs` ya no existe. Le pasamos eso al parser de argumentos de v0.5.22 y salió con `ambiguous option: --cuda-graph-max-bs could match --cuda-graph-max-bs-decode, --cuda-graph-max-bs-prefill`.

## Incidentes

**La captura se queda sin memoria con atención en paralelismo de datos.** Issue #23769 (2026-04-26): DeepSeek-V4-Pro-FP8 en dos nodos de ocho H200 salió durante la captura de graphs. Con atención en paralelismo de datos, el batch del graph cuenta por rank, así que los graphs capturados excedían el tráfico. La solución fue un tamaño de batch de graph más pequeño, o un `--mem-fraction-static` más bajo.

**Un campo renombrado rompió la API de Python.** Issue #36478 (2026-08-26): `sgl.Engine(..., disable_piecewise_cuda_graph=True)` lanzó `TypeError`, mientras el flag de línea de comandos aun funcionaba. El PR #23906 integró el campo en la config de graph por fase y conservó solo el alias de línea de comandos. La solución es `cuda_graph_backend_prefill="disabled"`.

**Una GPU nueva necesitó modo eager.** Un reporte de campo de joshua8.ai {{field joshua8 2026-01}} corrió SGLang en una RTX PRO 6000 Blackwell (SM120). Necesitó `--disable-cuda-graph` para correr siquiera. En arquitecturas nuevas, comprueba que la captura funciona antes de comparar motores.

```takeaways
- Lee el campo cuda graph del log del scheduler en cada lote de decode que te importe.
- Fija --cuda-graph-max-bs-decode y --max-running-requests a tu concurrencia pico antes de hacer benchmarks.
- Arregla la memoria de captura con un lote de graph más pequeño, y mantén los graphs encendidos.
- Mide el decode con y sin graphs en tu GPU y tu modelo antes de ajustarlos.
- Reemplaza --cuda-graph-max-bs y --disable-cuda-graph en recipes viejas con los flags por fase de v0.5.22.
```

Sources: capture/out/server-default.log, capture/out/serve-help.txt, capture/gpu/out-gb10/server-default.log, capture/gpu/out-gb10/server-no-cuda-graph.log, capture/gpu/summary/gb10.json, capture/gpu/incidents/l4-thermal-throttle.txt, capture/gpu/out-l4/server-load-graphs-on-off.log, capture/gpu/summary/l4.json (load.default, load.no-cuda-graph, load.graphs-on-b, load.graphs-off-b), python/sglang/srt/model_executor/forward_batch_info.py (ForwardMode), model_executor/model_runner.py (_forward_raw), model_executor/cuda_graph_config.py (default_prefill_backend), model_executor/runner/decode_cuda_graph_runner.py (can_run_graph), arg_groups/memory_hook.py (_handle_gpu_memory_settings), arg_groups/cuda_graph_hook.py (generate_decode_cuda_graph_batch_sizes), and server_args.py (deprecated flags) at v0.5.22; the argument parser of the installed v0.5.22 package; PRs #23906, #29458, #37898, #42285; issues #23769 and #36478; field reports by Hazy Research (2025-09-28), Jarvislabs (2026-05-18), joshua8.ai (2026-01-10), and SemiAnalysis InferenceX (2026-05-26), capture/gpu/out-l4/graphs-sameday-starts.log, capture/gpu/out-gb10/cuda-graph-max-bs-ambiguous.txt
