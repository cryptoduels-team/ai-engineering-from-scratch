# sglang serve y los tres procesos

> SGLang divide un servidor en un proceso tokenizer, un proceso scheduler y un proceso detokenizer, porque el trabajo de texto en Python nunca debe retrasar el bucle que alimenta a la GPU.

Inicias un servidor, envías una petición, y funciona. Luego le pones tráfico real, y la GPU se queda al 40 por ciento mientras los usuarios esperan. La mayoría de la gente culpa primero a los kernels. LinkedIn hizo el trabajo para averiguarlo, y las partes lentas eran el tokenizer, los mensajes entre procesos, la recolección de basura de Python, y el GIL {{field LinkedIn 2026-02}}.

Al terminar esta sección puedes iniciar SGLang con `sglang serve` y nombrar los tres procesos que inicia. También puedes leer el log de arranque para obtener los números que deciden todo después.

## El costo: un solo thread de Python no puede hacer todo

Un servidor de modelos de lenguaje hace dos tipos de trabajo. El trabajo de GPU es el forward pass: un paso de prefill o decode cada pocos milisegundos. El trabajo de CPU es todo lo que lo rodea: parsear HTTP, aplicar el chat template, tokenizar el texto, convertir ids de token de vuelta a texto, y revisar stop strings.

El diseño obvio pone todo eso en un solo proceso de Python. Ese diseño falla bajo carga. Python ejecuta un thread a la vez bajo el GIL. Un prompt de 3,000 tokens que se está tokenizando retiene el intérprete que debe lanzar el siguiente paso de GPU. Cada milisegundo de trabajo de texto se convierte en un milisegundo de GPU inactiva.

LinkedIn midió esto en GPUs H100 con modelos pequeños de ranking. Solo la tokenización por lotes movió la latencia P99 de 4,583 ms a 464 ms con 500 consultas por segundo {{field LinkedIn 2026-02}}. El modelo no cambió. Solo cambió el camino de CPU a su alrededor.

## Lo que inicia SGLang

**TokenizerManager:** el objeto en el proceso principal que recibe cada petición, aplica el chat template, tokeniza el texto, y espera la respuesta. El servidor HTTP y el TokenizerManager comparten un proceso y un loop asyncio.

**Scheduler:** un proceso aparte que es dueño de la GPU. Decide qué tokens corren siguiente, arma el lote, corre el forward pass, y muestrea. Con tensor parallelism hay un proceso scheduler por GPU.

**DetokenizerManager:** un tercer proceso que convierte ids de token de salida en texto, una pieza pequeña a la vez, y devuelve el texto al TokenizerManager.

Los procesos hablan por sockets ZMQ. El TokenizerManager envía un `TokenizedGenerateReqInput` al scheduler. El scheduler envía un `BatchTokenIDOutput` al detokenizer. El detokenizer envía un `BatchStrOutput` de vuelta. En v0.5.22 los mensajes usan pickle por defecto, porque `SGLANG_USE_PICKLE_IPC` es true {{code}}.

```figure
id: fig-2-1
kind: flow
title: los tres procesos de un servidor SGLang
claim: Una petición cruza tres procesos por ZMQ, y solo el scheduler toca el modelo, así que el trabajo de texto nunca corre en el thread que lanza los pasos de GPU.
caption: Lee las flechas numeradas en orden. Las cajas azules son procesos de SGLang, la caja oliva es el cliente. Los ids de proceso 5782 y 5909 vienen del log del servidor por defecto de nuestro run en el Mac.
```

Con tensor parallelism, solo el rank 0 del scheduler abre los sockets ZMQ. Difunde cada petición a los demás ranks, así que cada GPU arma el mismo lote {{code}}. Ningún rank decide por su cuenta.

## El comando que corrimos

Iniciamos el servidor en un Mac con Apple silicon con el backend MLX y un modelo Qwen3 0.6B en 4 bits. `sglang serve` es el comando recomendado en v0.5.22. El comando más viejo `python -m sglang.launch_server` todavía funciona e imprime una advertencia que nombra `sglang serve` como el entrypoint recomendado {{code}}.

```listing
title: el comando del servidor para toda captura por defecto
source: capture/out/server-default.command.txt
lang: text
---
SGLANG_USE_MLX=1 sglang serve --model-path mlx-community/Qwen3-0.6B-4bit --disable-cuda-graph --host 127.0.0.1 --port 30000 --enable-cache-report --enable-metrics --mem-fraction-static 0.4
```

Tres flags no son valores por defecto, y los tres son deliberados. `--enable-cache-report` pone el conteo de tokens en caché en cada respuesta estilo OpenAI, para que [la sección 2.5](#s-streaming-stop-strings-and-the-openai-api) pueda mostrarlo. `--enable-metrics` activa el endpoint `/metrics` que [la sección 5.2](#s-the-metrics-endpoint) lee. `--mem-fraction-static 0.4` limita el pool KV, y [la sección 3.2](#s-mem-fraction-static-and-startup-sizing) explica la falla que tuvimos sin él.

El log objeta a un flag. La página de Apple silicon de la documentación de SGLang te dice que pases `--disable-cuda-graph`. La segunda línea de nuestro log dice que el flag "is deprecated and will be removed in a future release", y nombra `--cuda-graph-backend-{decode,prefill}=disabled` como reemplazo.

La documentación y el código discrepan aquí, y gana el código. El flag todavía funciona en v0.5.22. Planea reemplazarlo antes de que la próxima versión lo elimine.

## Lee el log de arranque antes que nada

El log de arranque te dice qué decidió SGLang en tu nombre. La mayoría de esos números no son flags que tú fijes. Son valores que SGLang calculó a partir de tu memoria, tu modelo, y tu hardware.

```listing
title: los límites que SGLang calculó al arrancar
source: capture/out/server-default.log
lang: text
note: Líneas recortadas de la sección de arranque. Las mismas líneas aparecen en toda captura con números de memoria distintos.
---
[2026-10-16 13:58:05] max_total_num_tokens=181574, chunked_prefill_size=4096, max_prefill_tokens=16384, max_running_requests=4096, context_len=40960, available_gpu_mem=47.96 GB
…
[2026-10-16 13:58:06] Using the Python TreeCore: the Rust TreeCore supports Linux only
[2026-10-16 13:58:06] Tree cache initialized: source=default impl=UnifiedRadixCache hybrid_swa=False hybrid_ssm=False hicache_attached=False
[2026-10-16 13:58:06] Engine startup timings (s): load_weight=0.00, kv_cache_allocation=0.00, scheduler_e2e=7.01, cuda_graph={prefill=0.00, decode=0.00, target_verify=0.00, draft_prefill=0.00, draft_decode=0.00, draft_extend=0.00}, tokenizer_e2e=11.92
```

Lee la primera línea campo por campo:

- `max_total_num_tokens=181574` es el tamaño del pool KV en tokens. [La parte 3](#s-kv-bytes-per-token-and-the-kv-pool) muestra de dónde viene.
- `chunked_prefill_size=4096` es el trozo más grande de un prompt que corre en un paso. Un prompt más largo corre en trozos.
- `max_running_requests=4096` es cuántas peticiones pueden decodificar al mismo tiempo. Es un valor calculado, no una promesa de buena latencia.
- `context_len=40960` es la secuencia más larga que acepta el modelo.

Las líneas de la caché de árbol también importan. En Linux el árbol radix corre en Rust por defecto desde v0.5.21. En nuestro Mac corre en Python, y el log lo dice.

## El calentamiento y el recolector de basura

Antes de que el servidor diga que está listo, se envía a sí mismo una petición. Luego llama a su propio endpoint `/freeze_gc`.

```listing
title: la petición de calentamiento y el recolector de basura congelado
source: capture/out/server-default.log
lang: text
---
[2026-10-16 13:58:08] Prefill batch, #new-seq: 1, #new-token: 6, #cached-token: 0, token usage: 0.00, #running-req: 0, #queue-req: 0, #pending-token: 0, cuda graph: False, input throughput (token/s): 3.85
[2026-10-16 13:58:08] INFO:     127.0.0.1:63781 - "POST /generate HTTP/1.1" 200 OK
[2026-10-16 13:58:08] INFO:     127.0.0.1:63785 - "POST /freeze_gc HTTP/1.1" 200 OK
[2026-10-16 13:58:08] The server is fired up and ready to roll!
```

Esa llamada a `/freeze_gc` tiene historia. LinkedIn vio pausas de recolección de basura de 100 a 300 ms cada pocos segundos y las corrigió con un calentamiento y `gc.freeze()` {{field LinkedIn 2026-02}}. En v0.5.22 el servidor hace lo mismo por ti después de su calentamiento, también para el scheduler y el detokenizer {{code}}.

## Los procesos en el log de apagado

La prueba más clara de la división de procesos llega cuando el servidor se detiene. Nuestro kit de captura detiene cada servidor con SIGTERM.

```listing
title: el apagado, visto desde el proceso principal
source: capture/out/server-default.log
lang: text
---
[2026-10-16 14:01:45] SIGTERM received. signum=None frame=None. Draining requests and shutting down...
[2026-10-16 14:01:45] Subprocess scheduler_0 (pid=5909) crashed with exit code -15. Triggering SIGQUIT for cleanup...
```

El proceso principal es el pid 5782 y el scheduler es el pid 5909. El código de salida -15 es nuestro propio SIGTERM, así que la palabra "crashed" es engañosa. Una falla real del scheduler se ve distinta. Imprime un traceback y luego "SIGQUIT received ... It usually means one child failed", como muestra [la sección 2.4](#s-the-overlap-scheduler).

## Nuestra posición

Trata el camino de CPU como parte del servidor de modelos. Cuando el tiempo al primer token es alto y la GPU no está ocupada, mira el proceso tokenizador antes que los kernels. SGLang te da más workers para ambos extremos: `--tokenizer-worker-num` y `--detokenizer-worker-num`, ambos 1 por defecto {{code}}.

No corras cada experimento con los valores por defecto que reporta el log de arranque. Anota los límites calculados, y luego decide cuáles fijar tú mismo. [La sección 7.1](#s-operating-sglang) da el orden.

```takeaways
- Inicia el servidor con sglang serve y conserva su log de arranque.
- Copia los límites calculados del log de arranque a tus notas.
- Mira el proceso tokenizador primero cuando la GPU esté inactiva y la latencia sea alta.
- Lee los códigos de salida en las líneas de apagado antes de llamar falla a una parada.
```

Sources: python/sglang/srt/entrypoints/engine.py (Engine docstring and process launch), python/sglang/srt/managers/io_struct.py, python/sglang/srt/environ.py (SGLANG_USE_PICKLE_IPC), python/sglang/srt/managers/scheduler_components/request_receiver.py, python/sglang/launch_server.py, python/sglang/srt/entrypoints/http_server.py (warm-up and /freeze_gc), python/sglang/srt/arg_groups/fields/serving.py at v0.5.22; docs/docs/hardware-platforms/apple_metal.mdx at v0.5.22; capture/out/server-default.command.txt and capture/out/server-default.log; LinkedIn Engineering, "Scaling LLM-based ranking systems with SGLang at LinkedIn", 2026-02-20, https://www.linkedin.com/blog/engineering/ai/scaling-llm-based-ranking-systems-with-sglang-at-linkedin.