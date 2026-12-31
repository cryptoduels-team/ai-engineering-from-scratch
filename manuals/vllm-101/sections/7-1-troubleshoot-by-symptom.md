# Diagnostica por síntoma

> La mayoría de los fallos tienen una causa conocida que muestra una línea de log o una métrica.

Algo está mal, y sabes qué ves, pero no por qué. Al terminar esta sección puedes emparejar el síntoma con una causa, correr una comprobación, y aplicar un arreglo.

Busca tu síntoma en la lista. Cada entrada da la causa probable, la comprobación que la confirma, y el arreglo. Los números de issue son del repositorio de vLLM, con su estado en la versión 0.31.0. Las entradas marcadas "from the vLLM documentation" vienen de la guía de troubleshooting de vLLM en 0.31.0, y no las reproducimos.

```figure
id: fig-7-1
kind: decision
title: del síntoma a la página
claim: Empieza por el síntoma, comprueba un número o una línea de log, y ve a la página que lo arregla.
caption: Cada fila es una entrada de abajo, en el mismo orden. Lee el síntoma, la primera comprobación, y dónde está el arreglo. De nuestros runs, los issues de vLLM, y la documentación de vLLM.
```

## El servidor no arranca

### El arranque se queda colgado mientras descarga el modelo

- **Causa:** la descarga es lenta, o el modelo necesita un token de Hugging Face. De la documentación de vLLM.
- **Comprobación:** el log se detiene antes de la línea `Model loading took`, y la carpeta de caché de Hugging Face crece lento o nada.
- **Arreglo:** descarga el modelo primero con el comando `hf download`, y fija `HF_TOKEN` para un modelo con acceso restringido. Luego fija `HF_HUB_OFFLINE=1`, para que vLLM use solo la copia local.

### El arranque se detiene con un mensaje de que el modelo no es soportado

- **Causa:** la arquitectura del modelo no está en vLLM 0.31.0, o un paquete faltante impide que vLLM importe el código del modelo. De la documentación de vLLM.
- **Comprobación:** el error nombra las arquitecturas que fallaron, como `Model architectures [...] are not supported for now` o `failed to be inspected`.
- **Arreglo:** revisa la lista de modelos soportados para tu versión. Si el modelo está en la lista, lee el log arriba del error para buscar un fallo de importación.

### El arranque se detiene con un mensaje sobre el driver o la toolchain de PTX

- **Causa:** la compilación de CUDA de vLLM es más nueva de lo que tu driver NVIDIA soporta. De la documentación de vLLM.
- **Comprobación:** el error dice `The NVIDIA driver on your system is too old`, o que el PTX se compiló con una toolchain no soportada.
- **Arreglo:** actualiza el driver. En la imagen oficial, en algunas GPUs de datacenter, `-e VLLM_ENABLE_CUDA_COMPATIBILITY=1` enciende las librerías de compatibilidad de CUDA.

### El arranque se detiene con un mensaje sobre la caché KV y la longitud máxima

- **Causa:** una petición en `--max-model-len` necesita más caché KV de la que queda después de los pesos.
- **Comprobación:** el error da la longitud más grande que cabe.
- **Arreglo:** fija `--max-model-len` a tu petición más larga. [La página de arranque](#s-fix-out-of-memory-at-startup) tiene los detalles.

### El arranque se detiene con un mensaje sobre la memoria libre y la fracción de memoria

- **Causa:** otro proceso tiene memoria de GPU, así que la parte que pediste no está libre.
- **Comprobación:** corre `nvidia-smi` y mira los procesos en la GPU.
- **Arreglo:** baja `--gpu-memory-utilization` por debajo de la parte libre, o detén el otro proceso.

### El servidor se cae al arrancar después de fijar una caché KV FP8

- **Causa:** la caché FP8 movió a vLLM al backend FlashInfer, y FlashInfer no pudo compilar sus kernels. El issue 60262 lo rastrea, y está abierto.
- **Comprobación:** encuentra la línea que nombra el attention backend, y el error de FlashInfer después de ella.
- **Arreglo:** agrega `--attention-backend TRITON_ATTN`. [La página de caché KV FP8](#s-fit-more-users-with-an-fp8-kv-cache) muestra nuestro caso.

### El primer arranque se detiene con un mensaje de que falta nvcc

- **Causa:** FlashInfer compila sus kernels en el primer arranque, y el host tiene un driver pero no la toolchain de CUDA. Vimos esto en una instalación nueva de 0.31.0 con uv en nuestro nodo L4.
- **Comprobación:** el error viene de `flashinfer/jit/cpp_ext.py` y dice `Could not find nvcc and default cuda_home='/usr/local/cuda' doesn't exist`.
- **Arreglo:** instala una toolchain de CUDA, fíjala en `CUDA_HOME`, y arranca de nuevo. O usa la imagen oficial, que trae la toolchain.

### El sampler falla al compilar después de fijar CUDA_HOME

- **Causa:** el toolkit del host no coincide con el build de CUDA de PyTorch, así que el sampler de FlashInfer no puede compilar. Con un toolkit del host en nvcc 13.4, vimos esto en nuestro nodo L4.
- **Comprobación:** el error dice `CUDA compiler and CUDA toolkit headers are incompatible`.
- **Arreglo:** instala la versión del toolkit que coincide con tu build de PyTorch. O arranca con `VLLM_USE_FLASHINFER_SAMPLER=0`, como [la página de caché KV FP8](#s-fit-more-users-with-an-fp8-kv-cache).

### Un DGX Spark se queda sin memoria aunque la fracción deja espacio

- **Causa:** en memoria unificada, `--gpu-memory-utilization` no siempre limita lo que toma vLLM. El issue 46307 reporta unos 112 GiB en uso con una fracción de 0.70, y se cerró como obsoleto sin arreglo. El issue 44740 reporta una caché KV demasiado grande con especulación MTP en el GB10, y está abierto.
- **Comprobación:** compara la línea `Available KV cache memory` con la parte que esperas, y vigila `free -g` durante el arranque.
- **Arreglo:** fija el tamaño de la caché en bytes con `--kv-cache-memory-bytes`. [La página del DGX Spark](#s-size-memory-on-a-dgx-spark) tiene los detalles.

### El primer arranque en un DGX Spark toma muchos minutos

- **Causa:** la carga de pesos copia cada tensor desde el file map, y esa copia es lenta en el GB10. El issue 58726 lo rastrea, y está abierto.
- **Comprobación:** lee la línea `Model loading took`. Nuestra carga de 57 GiB tomó 330 segundos.
- **Arreglo:** mantén los pesos en un disco local y mantén el servidor corriendo. [La página del DGX Spark](#s-size-memory-on-a-dgx-spark) tiene los detalles.

### El arranque falla en el paso de compile

- **Causa:** una caché de compile rota, o una librería Triton que no coincide con tu PyTorch. De la documentación de vLLM.
- **Comprobación:** el error viene de `torch.compile` o de la carpeta `torch/_inductor`.
- **Arreglo:** arranca una vez con `VLLM_DISABLE_COMPILE_CACHE=1`. Si funciona, borra `~/.cache/vllm/torch_compile_cache`. Usa `-O0` para arrancar sin el compile mientras depuras.

### Un servidor en varias GPUs se queda colgado al arrancar

- **Causa:** las GPUs no pueden alcanzar entre sí a través de NCCL, por la red, los drivers, o un montaje de memoria compartida faltante. De la documentación de vLLM.
- **Comprobación:** arranca de nuevo con `NCCL_DEBUG=TRACE` y lee dónde se detiene el log. Corre la prueba de NCCL que [la página de paralelismo](#s-choose-tensor-pipeline-or-data-parallelism) describe.
- **Arreglo:** dale a un contenedor `--ipc=host` o un `/dev/shm` grande. En máquinas PCIe, la guía de vLLM sugiere `NCCL_CUMEM_HOST_ENABLE=0` o una actualización de driver para un error de peer access.

### La longitud máxima es más corta después de una actualización

- **Causa:** la versión 0.30.0 cambió cómo lee vLLM el context scaling como YaRN. Algunos modelos ahora reciben una longitud derivada más corta.
- **Comprobación:** compara la longitud derivada en el log de arranque con la anterior.
- **Arreglo:** fija `--max-model-len` tú mismo, después de confirmar que el modelo soporta la longitud.

## Las peticiones fallan mientras el servidor corre

### Una petición devuelve HTTP 400 sobre la longitud máxima de contexto

- **Causa:** los tokens del prompt y `max_tokens` suman más que `--max-model-len`.
- **Comprobación:** el error dice `This model's maximum context length is` y da los conteos. Cuando `max_tokens` solo ya está arriba del límite, el error dice que `max_tokens` no puede ser mayor que `max_model_len`, como ocurrió en nuestra L4.
- **Arreglo:** envía un prompt más corto o un `max_tokens` menor, o arranca con longitud máxima mayor si el pool lo permite.

### Cada petición falla después de un error en el engine

- **Causa:** el proceso del engine core se detuvo, por ejemplo después de un error de GPU. El API server se queda arriba, pero no puede atender. Del código fuente de vLLM.
- **Comprobación:** el log muestra `EngineCore encountered an issue`, y el error real está en las líneas de arriba.
- **Arreglo:** arregla la causa en las líneas anteriores, luego reinicia el servidor. Deja que tu orquestador lo reinicie, porque el servidor no se recupera solo.

## El servidor está lento

### El primer token toma segundos, pero el stream es rápido después

- **Causa:** las peticiones esperan en la cola porque el pool o el lote está lleno.
- **Comprobación:** `vllm:num_requests_waiting` está arriba de 0 y `vllm:kv_cache_usage_perc` está cerca de 1.
- **Arreglo:** atiende a menos usuarios en la GPU, o abre espacio en el pool con una caché KV FP8. También sirve una longitud máxima más corta.

### El stream tiene brechas largas cuando muchos usuarios están activos

- **Causa:** los prompts nuevos comparten pasos de decode con las peticiones activas, y los prompts largos toman una gran parte de cada paso.
- **Comprobación:** compara el P99 ITL con el ITL mediano. Una brecha grande significa paradas, no una GPU lenta.
- **Arreglo:** baja el presupuesto de tokens, como muestra [la página del token budget](#s-keep-long-prompts-from-stalling-short-ones). En nuestras máquinas las brechas también dependían de las longitudes de los prompts y del engine. [La página de engines](#s-decide-between-vllm-and-sglang) lo muestra.

### El contador de preemption sube

- **Causa:** una petición activa necesitó un bloque y no había ninguno libre. vLLM detiene la petición y la recalcula después.
- **Comprobación:** `vllm:num_preemptions_total` sube, y la línea periódica del log muestra un conteo de preemption.
- **Arreglo:** sube `--gpu-memory-utilization`, o baja `--max-num-seqs` o `--max-num-batched-tokens`.

### La especulación n-gram da menos de lo que esperabas

- **Causa:** en 0.31.0, el método n-gram hace que vLLM use el model runner anterior, y apaga async scheduling.
- **Comprobación:** el log de arranque tiene un warning de que async scheduling está apagado.
- **Arreglo:** compáralo con sin especulación en tu tráfico, con el mismo model runner en los dos lados.

### Las primeras peticiones después de un arranque en modo eager son lentas

- **Causa:** desde 0.31.0, `--enforce-eager` también apaga el warmup que compila kernels en el arranque, así que las primeras peticiones los compilan.
- **Comprobación:** las primeras peticiones son más lentas que el resto.
- **Arreglo:** envía unas pocas peticiones de warmup antes de atender tráfico, o usa `-O0` en su lugar.

### El decode NVFP4 es más lento en un DGX Spark que en versiones anteriores

- **Causa:** el issue 59770 reporta un decode más lento para un modelo NVFP4 en el GB10 desde 0.29.0. Está abierto.
- **Comprobación:** compara el tiempo por token en tu versión y en 0.28.
- **Arreglo:** fija la versión más rápida para ese modelo hasta que el issue se cierre.

## La salida es incorrecta

### La respuesta empieza con un bloque de thinking largo

- **Causa:** un modelo de razonamiento, como Qwen3, corre sin un reasoning parser.
- **Comprobación:** el campo `content` empieza con `<think>`.
- **Arreglo:** arranca el servidor con el parser para el modelo, como `--reasoning-parser qwen3`. [La página de modelos de razonamiento](#s-serve-reasoning-models) tiene los detalles.

### El modelo repite un token después de un acierto de la caché de prefijos

- **Causa:** el issue 60174 reporta salida corrupta en 0.30 y 0.31 cuando la especulación DFlash2 o DSpark corre con la caché de prefijos. Desde la tercera petición, cada respuesta que empieza desde bloques en caché es un token, una y otra vez. Se cerró el 2026-10-22, después de 0.31.0, así que comprueba que tu versión tenga el arreglo.
- **Comprobación:** el problema empieza solo después de un acierto de caché, y se va con `--no-enable-prefix-caching`.
- **Arreglo:** apaga la caché de prefijos o el método de especulación para ese modelo.

### La salida JSON es inválida con speculative decoding encendido

- **Causa:** un schema JSON y un método de especulación pueden discrepar sobre los siguientes tokens. El issue 60830 mostró esto para MTP en un modelo, y está cerrado.
- **Comprobación:** corre las mismas peticiones sin `--speculative-config`.
- **Arreglo:** actualiza, o apaga la especulación para tráfico JSON.

### La salida cambia de ejecución a run

- **Causa:** vLLM no promete la misma salida por defecto. El lote al que se une una petición cambia el orden de las sumas. Un acierto de la caché de prefijos también puede cambiar una salida greedy. En nuestras ejecuciones con Qwen3-0.6B con un usuario, una caché caliente cambió 11 de 32 salidas greedy. Esa GPU era una L4 compartida sin clock lock. Un cambio de dtype, como BF16 a FP16, también cambia la mayoría de las salidas.
- **Comprobación:** envía la misma petición sola dos veces. Si las respuestas coinciden, el lote causa el cambio. Si difieren, la segunda petición puede acertar en la caché de prefijos. Repite la prueba con `--no-enable-prefix-caching`. Si ahora las respuestas coinciden, la caché causa el cambio.
- **Arreglo:** offline, fija `VLLM_ENABLE_V1_MULTIPROCESSING=0`. Online, el modo batch-invariant ayuda, pero en 0.31.0 no cubre todos los caminos. Reinicia la caché de prefijos entre las ejecuciones que compares. [La página de reproducibilidad](#s-get-reproducible-outputs) lo cubre.

## El benchmark es incorrecto

### La segunda ejecución del benchmark es más rápido que el primero

- **Causa:** con una semilla fija, el dataset random envía los mismos prompts de nuevo, y la caché de prefijos los atiende. En nuestra prueba con Qwen3-0.6B a 16 usuarios, una repetición sin reinicio leyó un TTFT mediano unas 6 veces más bajo. Esa GPU era una L4 compartida sin clock lock.
- **Comprobación:** `vllm:prefix_cache_hits_total` sube durante la segunda ejecución.
- **Arreglo:** reinicia la caché de prefijos antes de cada ejecución, usa una semilla nueva, y registra los tokens en caché. [La página de benchmark](#s-benchmark-your-server-in-15-minutes) da el protocolo. La ruta `POST /reset_prefix_cache` existe solo con `VLLM_SERVER_DEV_MODE=1`, así que úsala solo en un servidor que no esté expuesto.

```takeaways
- Lee las últimas líneas del log y las métricas de espera y de caché. Hazlo antes de cambiar un flag.
- Comprueba el issue abierto para tu modelo, GPU, y versión antes de culpar a tu setup.
- Prueba un cambio a la vez, con el mismo benchmark y clock.
```

Sources: vLLM issues 44740, 46307, 58726, 59770, 60174, 60262, and 60830; the release notes for v0.30.0, v0.31.0, and v0.32.0; vLLM documentation at v0.31.0 (docs/usage/troubleshooting.md, docs/design/torch_compile.md, docs/configuration/optimization.md, docs/usage/reproducibility.md, docs/benchmarking/cli.md, docs/features/reasoning_outputs.md); the vLLM source at v0.31.0 (vllm/config/vllm.py, vllm/config/model.py, vllm/renderers/params.py, vllm/v1/engine/exceptions.py, vllm/envs.py); capture/gpu/out-gb10/server-load-vllm.log; Same Request, Different Answer: Quantization Amplifies Cache-Induced Divergence in LLM Serving (arXiv 2609.04748, 2026), capture/gpu/out-l4/livecheck-2026-10-22.txt, capture/gpu/out-l4/prefix-cache-flush.txt, capture/gpu/out-l4/greedy-output-cache-batch-dtype.txt, capture/gpu/out-l4/livecheck-2026-10-23.txt.
