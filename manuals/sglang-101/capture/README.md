# Kit de captura de SGLang 101

Este kit inicia el servidor real de SGLang 0.5.22 en Apple silicon a través de su backend MLX, le envía peticiones, ejecuta el benchmark oficial y escribe lo que ve en `out/`. Cada listado y cada número medido del manual proviene de estos archivos.

## Requisitos

- Una Mac con Apple silicon y macOS 14 o posterior.
- SGLang 0.5.22 instalado desde el tag con el extra `srt_mps` (ver la apertura del manual).
- El comando `sglang` en el `PATH`, y acceso a la red la primera vez, para descargar `mlx-community/Qwen3-0.6B-4bit` en la caché de Hugging Face.

## Ejecutar

```bash
python3 capture/run.py           # record everything into capture/out/
python3 capture/run.py --check   # record into a temporary directory and compare
python3 capture/run.py --only small-pool   # record one server configuration
```

Ejecuta los comandos con el Python del entorno de SGLang. Una ejecución completa inicia cuatro servidores y tarda de 20 a 25 minutos en la Mac de grabación. `--check` tarda lo mismo. Sin SGLang 0.5.22 y MLX en Apple silicon, `--check` imprime `skipped` con el motivo y sale con 0.

## Qué graba

| Servidor | Banderas añadidas a las comunes | Archivos |
|---|---|---|
| default | ninguna | `generate.txt`, `cache-experiment.txt`, `bench-random-c1.txt`, `bench-random-c8.txt`, `bench-random-c32.txt`, `bench-shared-prefix.txt`, `metrics.txt` |
| no-radix-cache | `--disable-radix-cache` | `no-radix-cache-bench-shared-prefix.txt`, `no-radix-cache-metrics.txt` |
| no-overlap | `--disable-overlap-schedule` | `no-overlap-bench-random-c8.txt` (el servidor se cae, ver el registro) |
| small-pool | `--max-total-tokens 4096` | `small-pool-bench-long-output-c16.txt`, `small-pool-metrics.txt` |

Las banderas comunes son `--model-path mlx-community/Qwen3-0.6B-4bit --disable-cuda-graph --enable-cache-report --enable-metrics --mem-fraction-static 0.4`, con `SGLANG_USE_MLX=1`. Cada servidor escribe `server-<name>.log`, y `server-<name>.command.txt` guarda su comando exacto. `serve-help.txt` es la salida de `sglang serve --help`, y `environment.json` registra las versiones. Los archivos JSONL de benchmark junto a cada `.txt` guardan los registros por ejecución que escribe el benchmark.

`one_request.py` envía una petición nativa `/generate` y una petición de chat de OpenAI. `cache_experiment.py` envía el mismo prompt de sistema de 3.000 tokens cinco veces en tres formas: sin cambios, con un id de petición aleatorio al inicio, y con el mismo id al final.

## Qué compara `--check`

Los tiempos cambian en cada ejecución, así que la comprobación compara los hechos que deben permanecer iguales:

- el texto generado y los recuentos de tokens a temperature 0;
- la mediana de tokens en caché de cada caso de caché, y si los dos casos de id se quedan por debajo de 50 y por encima de 2.900;
- las peticiones exitosas y los totales de tokens de entrada y de salida de cada benchmark;
- `bytes_per_slot`, la línea de la caché de árbol, y cualquier línea `RuntimeError` en cada registro de servidor;
- el conjunto de nombres de métricas y el conjunto de opciones de `sglang serve`;
- los comandos de los servidores.

Las rutas home absolutas en la salida del benchmark se reemplazan con `~`.

`oom-exploratory.log` no lo grabó este kit. Viene de una ejecución exploratoria anterior a que el kit existiera, con la fracción de memoria por defecto, y la sección 3.2 lo dice.

## El kit de GPU

`gpu/` guarda un segundo kit para una GPU NVIDIA. Necesita Linux, un driver NVIDIA, `sglang==0.5.22` de PyPI, y el comando `sglang` en el `PATH`. Lo grabamos en nuestras propias máquinas, no en CI. Antes de que arranque el primer servidor, `run.py` y `sweep.py` descargan los modelos y el archivo ShareGPT que lee el conjunto `random` de `sglang.benchmark.serving`, y pasan ese archivo con `--dataset-path`. Luego fijan `HF_HUB_OFFLINE=1` para cada servidor y benchmark, así ninguna captura contacta al Hub. Después de una ejecución, o con los modelos ya en tu caché de Hugging Face, el kit funciona sin red si defines tú `HF_HUB_OFFLINE=1`. Define `SGLANG_KIT_DATASET` a una copia local de `ShareGPT_V3_unfiltered_cleaned_split.json` para saltar esa descarga. Elige el perfil de hardware con `SGLANG_KIT_PROFILE`:

| Perfil | Modelos | Fracción de memoria | Salida |
|---|---|---|---|
| `gb10` | `Qwen/Qwen3-30B-A3B-Instruct-2507`, su checkpoint FP8, y el borrador EAGLE-3 `lmsys/SGLang-EAGLE3-Qwen3-30B-A3B-Instruct-2507-SpecForge-Nex` | 0.7 | `gpu/out-gb10/`, `gpu/summary/gb10.json` |
| `l4` | `Qwen/Qwen3-8B`, `Qwen/Qwen3-8B-FP8`, y el borrador EAGLE-3 `Tengyunw/qwen3_8b_eagle3` | 0.85 | `gpu/out-l4/`, `gpu/summary/l4.json` |

```bash
SGLANG_KIT_PROFILE=gb10 python3 capture/gpu/run.py
SGLANG_KIT_PROFILE=gb10 python3 capture/gpu/run.py --check
python3 capture/gpu/sweep.py --profile gb10 --sweep load --configs default fp8 eagle3 no-cuda-graph
python3 capture/gpu/summarize.py gb10
```

| Archivo | Qué hace |
|---|---|
| `gpu/run.py` | inicia ocho servidores: default, sin gráfico CUDA, sin caché radix, sin solapamiento, un pool de 4.096 tokens, pesos FP8 con una caché KV FP8, EAGLE-3 e inferencia determinista. `--only eagle3-no-env` comprueba el rechazo de longitud de contexto de EAGLE-3, y `--only idle-probe` ejecuta `ttft_idle_probe.py` |
| `gpu/offline.py` | descarga los modelos y el archivo ShareGPT una vez, y luego fija `HF_HUB_OFFLINE=1` y añade `--dataset-path` a cada benchmark `random` |
| `gpu/sweep.py` | ejecuta los barridos `load`, `rate`, `prefix`, `waves`, `working-set` y `mixed` con semillas 1, 2 y 3 y `--output-details`, en `gpu/runs/<profile>/<sweep>/<config>/`. Las configuraciones `dp2`, `dp2-tokens`, `tp2`, `pd` y `pd-swap` necesitan dos GPU en `CUDA_VISIBLE_DEVICES`, y `vllm` inicia vLLM con el mismo pool KV que SGLang en esa tarjeta |
| `gpu/miles_grpo.py` | ejecuta un trabajo GRPO corto con Miles dentro de la imagen `radixark/miles`, normal o con `MILES_TRUE_ON_POLICY=1`, durante `MILES_NUM_ROLLOUT` pasos (12 por defecto), con un `MILES_SEED` opcional para las semillas de entrenamiento y de rollout |
| `gpu/miles_summary.py` | reduce los registros de Miles a `gpu/summary/miles-gb10.json`: recompensa por paso, longitud de respuesta, tiempo de rollout, la brecha de log-probabilidad entre rollout y entrenamiento, y los temporizadores de fase |
| `gpu/summarize.py` | reduce las ejecuciones a `gpu/summary/<profile>.json`: la mediana, el valor más bajo y el más alto de cada punto, el goodput, y los cuantiles de TTFT y TPOT |
| `gpu/determinism_probe.py` | envía un prompt a temperature 0 solo cinco veces, y luego cinco veces dentro de un lote de 16, y cuenta las respuestas diferentes |
| `gpu/structured_probe.py` | envía una pregunta sin esquema, luego con un esquema JSON nuevo, el mismo esquema dos veces más, y un segundo esquema nuevo |
| `gpu/incidents/` | la evidencia de los incidentes que cuenta el manual: los fallos de la cadena de herramientas en la L4, el apagado térmico, el guardia de memoria en la GB10, y los mensajes de memoria del driver |

Antes de cada ejecución de barrido, `gpu/sweep.py` espera hasta 900 s a que la GPU se enfríe a 65 C. Durante la ejecución muestrea `nvidia-smi` una vez por segundo en un archivo `.gpu.csv` junto a la ejecución. `gpu/summarize.py` añade a cada punto la mediana del reloj SM, la temperatura más alta, y la proporción de muestras con el bit de ralentización térmica. El goodput cuenta las peticiones con un primer token bajo 1 s y un tiempo medio por token bajo 100 ms.

La configuración `vllm` necesita vLLM en su propio entorno, nombrado por `VLLM_BIN`. Fija `--num-gpu-blocks-override` al pool que obtuvo SGLang en la misma tarjeta, 1.506 bloques de 16 tokens en una L4 limpia, y limita `--max-model-len` a 8.192, porque vLLM se niega a arrancar cuando su pool no puede contener una petición con el contexto completo. También fija `VLLM_USE_FLASHINFER_SAMPLER=0`. En nuestra L4 el muestreador FlashInfer 0.7.0.post1 que trajo `pip install vllm` no compiló con el compilador de CUDA 13.4 de la misma instalación, y el benchmark muestrea de forma voraz.

El servidor EAGLE-3 del perfil `gb10` necesita `SGLANG_ALLOW_OVERWRITE_LONGER_CONTEXT_LEN=1`, porque el borrador declara un contexto de 2.048 tokens y el objetivo declara 262.144. El kit lo fija y lo escribe en `server-eagle3.command.txt`.

El `--check` del kit de GPU compara los recuentos de tokens y de peticiones de cada benchmark, los recuentos de tokens generados, si cada respuesta estructurada es válida, el número de respuestas diferentes solo a temperature 0, los nombres de métricas, los comandos de los servidores, y la línea `max_running_requests` de cada registro de servidor. Sin Linux, CUDA y suficiente memoria de GPU para el perfil, imprime `skipped` con el motivo y sale con 0.
