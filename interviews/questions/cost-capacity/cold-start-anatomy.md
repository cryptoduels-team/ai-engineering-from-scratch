---
id: cold-start-anatomy
title: Break an eight-minute start into its parts
card: cost-capacity
kind: estimate
level: 3
roles: [inference-engineer, applied-ai-engineer]
rounds: [system-design, ml-depth]
tags: [cold-start, weight-loading, compile-cache, startup-probe]
minutes: 12
lessons: [phases/17-infrastructure-and-production/10-cold-start-mitigation]
manuals: [vllm-101#s-size-memory-on-a-dgx-spark, vllm-101#s-keep-cuda-graphs-and-compile-on, vllm-101#s-run-vllm-in-production, sglang-101#s-operating-sglang]
practice: []
cheatsheet: [serving-engines-compared, gpu-kubernetes]
related: [cost-capacity/warm-pool-or-cold-start, cost-capacity/autoscale-on-the-right-signal]
updated: 2026-11-03
---

Un pod que sirve un modelo MoE en una máquina de memoria unificada tomó unos ocho minutos de arranque a listo. Descompón ese tiempo en sus partes, di cuáles puede saltar un reinicio, y estima cómo se ve un reinicio caliente en la misma máquina.

## Respuesta corta

La mayor parte del tiempo fue la carga de pesos. El log del manual muestra unos 330 segundos para copiar 57 GiB de pesos a la memoria en esa máquina, un tensor a la vez desde una página respaldada por archivo. El init del motor tomó 127.54 segundos, y sostiene las dos capturas de CUDA graph de 39 y 38 segundos y una porción de compilación de 18.67 segundos. Un reinicio reutiliza el compile cache y nada más, así que un reinicio caliente en esa máquina es apenas un poco más corto que el frío, a menos que los pesos estén preparados en memoria del host o exista un snapshot del proceso, lo que un reporte de campo llevó de un cold start de 695 segundos a 9.6 segundos.

## Respuesta completa

### Las partes, desde el registro de arranque

| Fase | Medido | Dónde se registra |
|---|---|---|
| carga de pesos | 56.93 GiB en unos 330 segundos | la línea de model loading |
| init del motor, profile, KV cache, warmup, con ambas capturas de graph | 127.54 segundos, de los cuales compilación 18.67 | la línea de init engine |
| primera captura de graph, dentro del init del motor | 39 segundos, 1.17 GiB | la línea de first graph capturing |
| segunda captura de graph, dentro del init del motor | 38 segundos, 0.31 GiB | la línea de second graph capturing |

Las dos capturas terminan antes de la línea de init, así que son parte de sus 127.54 segundos. No las sumes aparte.

El servidor reportó listo unos ocho minutos después de leer sus argumentos. La carga sola son más de dos tercios de eso.

### Por qué la carga es lenta en esta máquina

Cada tensor se copia desde el archivo de pesos memory-mapped hacia la asignación de GPU. En esta plataforma un issue abierto midió ~1.7 ms por tensor copiado desde la vista del archivo, contra ~0.2 ms para una copia que empieza en memoria del host. El release que fija el manual ahorró unos 25 segundos con una búsqueda indexada de nombres de expertos, y el costo de copia por tensor permanece. El consejo del manual: mantén los pesos en NVMe local, no en un mount de red, y arranca el servidor una vez y déjalo corriendo.

### Qué salta un reinicio

El compile cache vive bajo el directorio de caché del motor. Mantenlo en un volumen persistente, y un arranque posterior lo lee, así que la porción de compilación se encoge. SGLang apunta todos sus kernel caches a un directorio por la misma razón, y el manual lo monta en un volumen que sobrevive al pod. Las capturas de graph y la carga de pesos se repiten en cada arranque. Así que la estimación honesta de un reinicio caliente en esta máquina es el cold start menos la porción de compilación, que sigue siendo varios minutos.

### Llegar por debajo de un minuto

La lección de cold starts mapea cada fase a una capa: una imagen pre-sembrada quita el pull de la imagen, el model streaming reduce a la mitad aproximadamente la carga de pesos, y un snapshot de memoria GPU restaura el estado cargado unas diez veces más rápido que una recarga. El manual de SGLang cita un reporte de campo con la misma forma en un motor distinto y ocho GPUs: un cold start de 695 segundos con 531 de ellos en carga de pesos, 88 segundos con los kernel caches conservados, y 9.6 segundos con un checkpoint del proceso y los pesos preparados en memoria del host. Por debajo de un minuto significa un snapshot o pesos preparados, no un disco más rápido.

### Qué fija el número

El ejemplo de Kubernetes en el manual de vLLM da los chequeos del startup probe a intervalos de 10 segundos en una ventana de 15 minutos, y te dice que fijes la ventana desde tu propio cold start medido. Un autoscaler necesita una ventana de estabilización al menos tan larga, y la ruta interactiva necesita una réplica caliente, porque ningún scale-out ayuda dentro de una ventana de ocho minutos.

## Preguntas de seguimiento

- **Nivel 3:** ¿Qué fase domina en esta máquina, y por qué? Esperado: la carga de pesos con unos 330 segundos, porque cada tensor se copia desde una página respaldada por archivo, lo cual es lento en esta plataforma.
- **Nivel 3:** ¿Qué ahorra un compile cache persistente en un reinicio? Esperado: la porción de compilación del init del motor, 18.67 segundos aquí. La carga de pesos y las capturas de graph permanecen.
- **Nivel 4:** ¿Cómo logras que el reinicio quede por debajo de un minuto? Esperado: un checkpoint del proceso o un snapshot de memoria GPU con los pesos preparados en memoria del host, lo que el reporte de campo llevó a 9.6 segundos. Un disco más rápido solo no llega ahí.
- **Nivel 4:** ¿Qué implica un arranque de ocho minutos para los probes y el autoscaler? Esperado: una ventana de startup probe más larga que ocho minutos, una ventana de estabilización al menos tan larga, y una réplica caliente para la ruta interactiva.

## Respuestas equivocadas

- "La compilación es la parte lenta, usa eager mode." La porción de compilación eran 18.67 segundos de un arranque de ocho minutos, y el eager mode cuesta velocidad de decode en cada solicitud después.
- "Una GPU más rápida carga más rápido." La carga estaba limitada por el camino de copia desde la vista del archivo, no por la GPU.
- "Reinicia seguido para recoger cambios de configuración." Cada reinicio paga la carga completa. El consejo del manual es arrancar una vez y mantener el servidor corriendo.

## Enseñado en

La [sección de memoria unificada de vLLM 101](../../../manuals/vllm-101/sections/2-3-size-memory-on-a-dgx-spark.md) explica la carga de pesos lenta, la [sección de compilación](../../../manuals/vllm-101/sections/4-3-keep-cuda-graphs-and-compile-on.md) lee los tiempos de captura y compilación, la [sección de producción](../../../manuals/vllm-101/sections/7-2-run-vllm-in-production.md) conserva el compile cache, la [sección de operación de SGLang 101](../../../manuals/sglang-101/sections/7-1-operating-sglang.md) reporta los arranques caliente y con checkpoint, y la [lección de cold start](../../../phases/17-infrastructure-and-production/10-cold-start-mitigation/) mapea cada fase a una mitigación.