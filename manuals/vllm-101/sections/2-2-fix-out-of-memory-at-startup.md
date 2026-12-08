# Arregla out of memory al arrancar

> Una sola opción, la fracción de memoria de GPU, decide la mayoría de los fallos de arranque, y una longitud máxima más corta o un tope de concurrencia más bajo arregla la mayoría del resto.

El servidor se detuvo antes de imprimir la línea del tamaño de la caché KV. Al terminar esta sección puedes leer la razón en las últimas líneas del log y elegir el único flag que la arregla.

## Conoce lo que vLLM reclama al arrancar

vLLM hace cuatro cosas antes de servir una petición:

1. Carga los pesos.
2. Corre un pase de profile con un lote completo para medir la memoria de activaciones.
3. Captura CUDA graphs.
4. Entrega a la caché KV todo lo que reste de su parte de la GPU.

La parte es `--gpu-memory-utilization`. El valor por defecto es 0.92, así que vLLM reclama para sí el 92 por ciento de la memoria total de GPU. Ese número es un límite para una instancia de vLLM. No es una fracción de la memoria que está libre cuando arranca el servidor. En memoria unificada, como en un DGX Spark, no siempre es un límite duro, como explica [la página del DGX Spark](#s-size-memory-on-a-dgx-spark).

## Encuentra tu fallo en el log

Lee las últimas 30 líneas del log del servidor. La mayoría de los fallos de arranque cae en uno de tres casos.

| What the log says | Cause | Fix |
|---|---|---|
| The KV cache needed for one request at the maximum length is larger than the available KV cache memory | The weights and the profile leave too little for one full-length request | Lower `--max-model-len`. The error gives the largest length that fits. |
| The free memory on the device is less than the desired GPU memory utilization | Another process holds GPU memory | Lower `--gpu-memory-utilization` below the free share, or stop the other process |
| CUDA out of memory during the profile run or the graph capture | The batch in the profile pass or the graphs need more memory than is left | Lower `--max-num-seqs` or `--max-num-batched-tokens`, or lower `--max-cudagraph-capture-size` |

```figure
id: fig-2-2
kind: decision
title: dónde falla un arranque
claim: La última línea antes de que falle el arranque te dice cuál de tres opciones cambiar.
caption: Lee cada columna hacia abajo: dónde se para el log, la causa, y el flag que cambiar. Del código fuente de vLLM en 0.31.0 y de nuestras corridas en la L4.
```

## Fix a shared GPU

En una GPU compartida, fija la fracción tú mismo. Corrimos vLLM 0.31.0 en una L4 que también usaba otro equipo. Sus procesos ocupaban parte de la memoria, así que fijamos `--gpu-memory-utilization 0.83` y un pool de 2,928 tokens.

El primer arranque aun así falló, porque también fijamos la longitud máxima en 2,928 tokens. Una petición a esa longitud necesitaba apenas más caché KV de la que estaba libre, y el error decía que 2,912 tokens sí caben:

```listing
title: el error de longitud máxima en la GPU L4 compartida
source: capture/gpu/incidents/l4-gpu1-vllm-maxlen-oom.txt
lang: text
note: La primera línea da las opciones. La segunda da el error y la longitud que cabe. Nuestra captura cortó la segunda línea en 420 caracteres. En vLLM 0.31.0, el resto del mensaje te dice subir la fracción de memoria o bajar la longitud máxima.
---
(APIServer pid=3681321) INFO 10-22 00:35:04 [api_utils.py:286] non-default args: {'model_tag': 'Qwen/Qwen3-8B', 'host': '127.0.0.1', 'port': 30100, 'model': 'Qwen/Qwen3-8B', 'max_model_len': 2928, 'gpu_memory_utilization': 0.83, 'num_gpu_blocks_override': 183}
(EngineCore pid=3682071) ERROR 10-22 00:36:18 [core.py:1433] ValueError: To serve at least one request with the model's max seq len (2928), (0.4 GiB KV cache is needed, which is larger than the available KV cache memory (0.4 GiB). Based on the available memory, the estimated maximum model length is 2912. Try increasing `gpu_memory_utilization` (which also controls CPU memory on the CPU backend) or decreasing `max_mod
```

Fijamos `--max-model-len 2048`, que es suficiente para nuestras peticiones de 640 tokens, y el servidor arrancó. Después lo subimos a 2,304 tokens, para que cupieran nuestras pruebas con prefijos de 2,048 tokens.

Así que en una GPU compartida, la fracción y la longitud máxima trabajan juntas. Baja la longitud máxima hasta la petición más larga que envías antes de bajar la fracción.

## Fija el tamaño de la caché KV directamente

Si sabes qué tamaño de caché KV quieres, fíjalo en bytes con `--kv-cache-memory-bytes`. vLLM entonces ignora `--gpu-memory-utilization` para la caché. Úsalo cuando dos instancias de vLLM compartan una GPU y cada una necesite un pool conocido.

`--num-gpu-blocks-override` fija el número de bloques de 16 tokens para una prueba, como en [nuestro pool fijo](#s-count-the-memory-before-you-pick-a-gpu). No lo uses en producción, porque no comprueba que la memoria exista.

## Comprueba el arreglo

Arranca el servidor de nuevo con `tee server.log`, como en [el primer arranque](#s-install-vllm-and-serve-your-first-model), y espera la línea del pool:

```bash
grep "GPU KV cache size" server.log
```

Si la línea aparece, el servidor tiene pool. Compara su tamaño con [tu conteo](#s-count-the-memory-before-you-pick-a-gpu).

```takeaways
- Lee las últimas 30 líneas del log y empareja el fallo con uno de los tres casos.
- En una GPU compartida, baja la longitud máxima del modelo antes de bajar la fracción de memoria.
- Usa el flag exacto de memoria KV cuando dos instancias compartan una GPU.
```

Sources: capture/gpu/incidents/l4-gpu1-vllm-maxlen-oom.txt, vLLM documentation at v0.31.0 (docs/configuration/optimization.md), the vLLM source at v0.31.0 (vllm/config/cache.py, vllm/config/scheduler.py), our L4 run on the shared GPU on 2026-10-22.
