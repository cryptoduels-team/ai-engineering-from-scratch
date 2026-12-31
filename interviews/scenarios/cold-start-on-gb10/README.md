---
id: cold-start-on-gb10
title: A five-minute cold start on the GB10
card: scenarios
kind: incident
level: 2
roles: [inference-engineer, forward-deployed-ai-engineer, applied-ai-engineer]
rounds: [debugging, system-design]
tags: [cold-start, weight-load, unified-memory, gb10, autoscaling, torch-compile]
minutes: 15
lessons: []
manuals: [vllm-101#s-size-memory-on-a-dgx-spark, vllm-101#s-keep-cuda-graphs-and-compile-on, vllm-101#s-ref-version-pins, sglang-101#s-operating-sglang]
practice: []
cheatsheet: []
related: [scenarios/ray-oom-unified-memory]
updated: 2026-11-03
system:
  version: vLLM 0.31.0 in its release container
  model: Qwen/Qwen3-30B-A3B-Instruct-2507
  hardware: un GB10 con 128 GB de memoria unificada
source:
  - manuals/vllm-101/capture/gpu/out-gb10/server-load-vllm.log
  - manuals/vllm-101/sections/2-3-size-memory-on-a-dgx-spark.md
  - manuals/sglang-101/sections/7-1-operating-sglang.md
---

## Situación

Un equipo sirve `Qwen/Qwen3-30B-A3B-Instruct-2507` desde un pool de máquinas GB10 detrás de un autoscaler. En un pico de tráfico, el autoscaler inicia nuevas réplicas. Cada réplica nueva tarda más de cinco minutos en responder su primera petición, así que el autoscaler la cuenta como no saludable y arranca más. Cuando las réplicas terminan de subir, el pico ya pasó, y el equipo paga máquinas que no sirvieron nada.

La primera sospecha es el pull de la imagen o la red. Los registros descartan ambas: la imagen del contenedor ya estaba en cada máquina, y los pesos estaban en la unidad NVMe local. La segunda sospecha es que el modelo sea simplemente demasiado grande para la máquina, pero cada réplica sirve bien una vez que está arriba.

## Evidencia

- [la configuración del servidor que arrancó](evidence/the-settings.txt)
- [el final de la carga de pesos](evidence/weight-load.txt)
- [la compilación y el warmup](evidence/compile-time.txt)
- [la captura de grafos y el dimensionado de la cache KV](evidence/graphs-and-pool.txt)
- [la línea de contabilidad de memoria al final del arranque](evidence/memory-split.txt)

## Preguntas

1. Lee las líneas de arranque en orden. ¿Adónde fueron los cinco minutos, y cuánto de eso fue la copia de los pesos?
2. En esta máquina los pesos y la asignación de GPU viven en una sola memoria. ¿Por qué la carga sigue tomando minutos?
3. ¿Qué líneas prueban que el servidor se dimensionó como estaba planeado, y qué dicen sobre una fracción de 0.75 en esta máquina?
4. ¿Qué puede saltarse un segundo arranque de la misma imagen en la misma máquina, y qué debe pagar de nuevo?
5. Un reporte de campo redujo el arranque en frío de otro motor de 695 s a 88 s y luego a 9.6 s. ¿Qué costo eliminó cada paso, y cuáles de esos pasos aplican aquí?
6. ¿Cómo cambia esto el diseño del autoscaling?

## Recorrido

Lee el registro como una línea de tiempo. El cargador de pesos terminó después de 325.26 segundos, y la línea de carga del modelo reporta 56.93 GiB de memoria y 330.542793 segundos. La compilación tomó 18.67 s en total y el warmup 0.40 s. La captura de grafos terminó en 39 secs y tomó 1.17 GiB. Así que los pesos son casi todo el arranque, y la compilación y los grafos juntos son cerca de un minuto de él.

La segunda pregunta es por qué una copia dentro de una sola memoria toma tanto. El cargador copia cada tensor desde el archivo safetensors mapeado a memoria hacia la asignación de GPU, un tensor a la vez. En la GB10, una copia desde una página respaldada por archivo es lenta. Un issue abierto en el tracker del motor midió cerca de 1.7 ms por cada tensor copiado desde la vista del archivo, frente a cerca de 0.2 ms para una copia que empezara en memoria del host. El release 0.31.0 hizo más rápida otra parte de la carga, una búsqueda indexada de nombres de expertos que ahorra cerca de 25 s en esta máquina, y el costo de cada copia de tensor se queda. La solución no está en una opción.

Las líneas de dimensionado muestran que el plan de memoria se sostuvo. La línea de configuración pidió una fracción de 0.75 y un override de 14,685 blocks. El servidor encontró 31.32 GiB disponibles para la cache KV, sobrescribió su propio conteo de 21,381 blocks con los 14,685 que quería el sweep, y reportó un pool de 234,960 tokens, suficiente para 28.68 peticiones concurrentes de 8,192 tokens. La línea de contabilidad al final da el desglose completo: 114.94 de 121.69 GiB libres al arrancar, una porción deseada de 91.27 GiB en 0.75, y un uso real de 58.16 GiB para los pesos y otra memoria, 1.78 GiB para la activación pico y 0.31 GiB para los grafos, con 31.32 GiB de caché en uso. En memoria unificada la fracción es una porción de toda la máquina, y el resto queda libre para el OS y su page cache.

Un segundo arranque en la misma máquina paga los pesos de nuevo. La compilación es distinta: el registro muestra al motor guardando su función compilada en un directorio de caché, así que el siguiente arranque la carga en vez de compilarla. La captura de grafos se repite. El reporte de campo del manual de SGLang, de un blog de ingeniería de abril 2026 sobre un servidor de ocho GPU, cronometró las mismas fases en el otro motor: 695 s en frío, con 531 s de eso siendo la carga de pesos. Las caches de kernel mantenidas entre corridas llevaron un arranque en caliente a 88 s, y un checkpoint del proceso con los pesos estacionados en memoria del host lo llevó a 9.6 s. El primer paso es el cache mount que sí aplica aquí. El último paso necesita memoria del host donde los pesos puedan esperar, que esta máquina comparte con la GPU.

## Resolución

El arranque en frío es la copia de pesos, 325.26 s de una carga de 330 s, y ninguna flag de serving la acorta. El equipo cambia el diseño alrededor de ese hecho. Cada réplica arranca una vez y se queda arriba, porque un reinicio paga la carga completa de nuevo. Los pesos se quedan en la unidad NVMe local y nunca en un mount de red. El directorio de caché de compilación está en un volumen que sobrevive al contenedor, así que el segundo arranque se salta la compilación de 18.67 s.

El autoscaler cambia de dos maneras. Su chequeo de readiness espera la línea de arranque de la aplicación y una petición corta, y una réplica que aún está cargando cuenta como arrancando, no como no saludable, así que el autoscaler deja de agregar réplicas encima de réplicas que están por subir. Y la señal de escalamiento pasa de la cola actual a un pronóstico con un lead time más largo que los seis minutos que toma un arranque, o el pool mantiene réplicas standby en caliente que ya están cargadas. En esta máquina la fracción de 0.75 dejó 31.32 GiB para la caché. El override de blocks limitó el pool a 234,960 tokens, y sin el override la misma memoria contiene cerca de 342,000 tokens a 96 KiB por token, así que una réplica standby puede absorber sola una gran parte de un pico.

## Desvíos

- "El pull de la imagen es lento, guarda la imagen en cache." La imagen era local. El log pone 325.26 s en el cargador de pesos después de que el contenedor ya había arrancado.
- "Agrega réplicas más rápido cuando la cola crece." Cada réplica paga los mismos cinco minutos, y el pico dura menos que eso. Más réplicas que llegan tarde cuestan más y no sirven nada.
- "Baja la fracción de memoria para que el servidor arranque antes." La fracción decide el tamaño de la caché, no la velocidad de la copia. Los pesos toman 56.93 GiB y 325.26 s con cualquier fracción.
- "Apaga la compilación y los grafos para ahorrar un minuto." Juntos cuestan cerca de un minuto de un arranque de cinco minutos, la compilación queda en caché después del primer arranque, y ambos se pagan a sí mismos en cada paso de decode durante la vida de la réplica.

## Generaliza

Cuando un arranque es lento, lee los tiempos por fase antes de cambiar nada, porque la fase más grande suele ser una que ninguna flag controla. Luego mueve el diseño para ajustarla: arranca poco, guarda en almacenamiento que sobrevive lo que un reinicio pueda reusar, y dale al autoscaler una señal con más lead time del que toma el arranque. Una réplica que está cargando no es no saludable, y una sonda que no sabe distinguir la escalará hasta matar la flota.

## Enseñado en

El manual de vLLM lee este log de arranque en [la página de DGX Spark](../../../manuals/vllm-101/sections/2-3-size-memory-on-a-dgx-spark.md), sopesa la compilación y la captura de grafos en [la página de compilación](../../../manuals/vllm-101/sections/4-3-keep-cuda-graphs-and-compile-on.md) y nombra la imagen y el driver en [los pines de versión](../../../manuals/vllm-101/sections/r-4-version-pins.md), y el manual de SGLang da los directorios de cache y el reporte de campo en [su página de operación](../../../manuals/sglang-101/sections/7-1-operating-sglang.md).