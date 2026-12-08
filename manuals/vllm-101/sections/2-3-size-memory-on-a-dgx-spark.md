# Dimensiona la memoria en un DGX Spark

> En memoria unificada, la GPU y el sistema operativo comparten un solo pool, así que lee la memoria libre del sistema, no solo de la GPU.

Corres vLLM en un DGX Spark u otra máquina donde la CPU y la GPU comparten memoria. Al terminar esta sección puedes elegir una fracción de memoria que deje espacio para el sistema operativo. También sabrás por qué el primer arranque toma minutos.

**Nuestro resultado:** con una fracción de 0.75, los pesos tomaron 56.93 GiB y la caché KV 31.32 GiB de los 121.69 GiB de memoria.

## Conoce qué significa "memoria de GPU" aquí

El GB10 de un DGX Spark no tiene memoria de GPU separada. La CPU y la GPU usan la misma memoria LPDDR5x, que NVIDIA vende como 128 GB. En nuestra máquina, el log de arranque reportó 121.69 GiB en total. El sistema operativo, la caché de páginas, y todo programa demás usan esa misma memoria.

vLLM 0.31.0 lo sabe. En una GPU integrada lee la memoria libre del sistema operativo. El driver de GPU reporta demasiado poca memoria libre en estas máquinas. Además libera la memoria de GPU que tiene en caché cuando el sistema completo está más de un 80 por ciento lleno. Así que `--gpu-memory-utilization` es una parte de toda la máquina, no de una tarjeta aparte.

## No confíes en la fracción como un límite duro

La fracción fija la parte que vLLM planea usar. En memoria unificada no siempre limita lo que vLLM llega a tomar. Reportes de otros usuarios muestran dos casos. Nosotros no los vimos en nuestro run:

- El issue 46307 reporta un GB10 con una fracción de 0.70. Usó unos 112 GiB durante el profile de arranque, contra una parte de unos 83 GiB. La máquina dejó de responder. El issue se cerró como obsoleto, sin arreglo.
- El issue 44740 reporta una estimación negativa de la memoria de CUDA graphs con especulación MTP en el GB10. La caché KV creció demasiado, y el arranque se quedó sin memoria. El issue está abierto.

En nuestro run, los números coincidieron con la parte de 0.75. Ese es un solo run, y sin especulación.

Para darle un tamaño fijo a la caché, fíjalo en bytes con `--kv-cache-memory-bytes`, como explica [la página de out of memory](#s-fix-out-of-memory-at-startup). Comprueba que los pesos, la caché, y unos cuantos GiB para el profile dejen espacio al sistema operativo.

## Elige la fracción

Suma los pesos, la caché KV que quieres, y unos cuantos GiB para el profile de arranque y los CUDA graphs. Divide la suma entre la memoria total. Deja espacio para el sistema operativo y la caché de páginas, que usan la misma memoria.

Nuestro run con `Qwen/Qwen3-30B-A3B-Instruct-2507` en BF16 usó una fracción de 0.75:

| Parte | Tamaño |
|---|---|
| La parte para vLLM, 0.75 de 121.69 GiB | 91.3 GiB |
| Los pesos | 56.93 GiB |
| Libre para la caché KV | 31.32 GiB |
| El resto, para el profile y los graphs | unos 3 GiB |

A 96 KiB por token, los 31.32 GiB contienen unos 342,000 tokens. Eso basta para más de 500 usuarios con 640 tokens cada uno. Nuestras barridas usaron un [pool fijo](#s-count-the-memory-before-you-pick-a-gpu) más pequeño. La fracción dejó unos 30 GiB para el sistema operativo y para todo programa demás.

Corrimos una sola fracción. Una barrida de la fracción contra el pool KV y la actividad de swap está planeada, pero aún no se corre.

```figure
id: fig-2-3
kind: layers
title: un solo pool en un DGX Spark
claim: Con una fracción de 0.75, vLLM toma 91.3 de los 121.7 GiB que la CPU y la GPU comparten en un DGX Spark.
caption: La barra es toda la memoria, dibujada a escala. La regla azul marca la parte de vLLM. De capture/gpu/out-gb10/server-load-vllm.log.
```

## Espera un primer arranque lento

El primer arranque tomó más de cinco minutos. El log muestra a dónde fue el tiempo:

```listing
title: la carga de pesos en un GB10
source: capture/gpu/out-gb10/server-load-vllm.log
lang: text
note: 330 segundos para cargar 56.93 GiB de pesos.
---
(EngineCore pid=143) INFO 10-21 10:58:45 [model_runner.py:407] Model loading took 56.93 GiB memory and 330.542793 seconds
```

La carga copia cada tensor desde el archivo safetensors mapeado a memoria hacia la asignación de GPU, uno a la vez. En el GB10, copiar desde una página respaldada por archivo es lento. Un issue abierto de vLLM midió unos 1.7 ms por cada tensor copiado desde la vista del archivo. Copiarlo primero a memoria del host tomó unos 0.2 ms.

La versión 0.31.0 hizo más rápida otra parte de la carga. Una búsqueda indexada de nombres de expertos ahorra unos 25 s en un DGX Spark. El costo de cada copia de tensor se queda igual.

Dos cosas ayudan:

- Mantén los pesos en el disco NVMe local, no en un montaje de red.
- Arranca el servidor una vez y mantenlo corriendo. Un reinicio vuelve a pagar la carga completa.

## Comprueba la fracción

Tras el arranque, lee las dos líneas de memoria y la memoria del sistema:

```bash
grep -E "Model loading took|Available KV cache memory|GPU KV cache size" server.log
free -g
```

Si `free -g` muestra casi nada de memoria disponible con el servidor inactivo, baja la fracción 0.05 y arranca de nuevo. Si la línea de la caché KV es más grande de lo que permite tu parte, fija el tamaño de la caché en bytes en su lugar.

```takeaways
- En memoria unificada, la fracción de memoria es una parte de toda la máquina.
- Deja espacio para el sistema operativo y la caché de páginas, y compruébalo con `free -g`.
- Espera minutos en la primera carga de pesos, y mantén el servidor corriendo.
```

Sources: the vLLM source at v0.31.0 (vllm/utils/mem_utils.py, vllm/platforms/cuda.py), the v0.31.0 release notes (weight loading on DGX Spark), vLLM issue 58726 (slow weight loading on GB10), vLLM pull request 58720 (indexed expert lookups in the weight load), capture/gpu/out-gb10/server-load-vllm.log, capture/gpu/summary/gb10.json, vLLM issue 44740 (negative CUDA graph memory estimate with MTP speculation on the GB10), vLLM issue 46307 (memory use above the share during the startup profile on the GB10), vLLM documentation at v0.31.0 (--kv-cache-memory-bytes).
