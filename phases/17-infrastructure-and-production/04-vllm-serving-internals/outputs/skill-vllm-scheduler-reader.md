---
name: vllm-scheduler-reader
description: Diagnostica una configuración de servicio de vLLM leyendo los controles de nivel de scheduler e identificando cuál de PagedAttention, el batching continuo y el chunked prefill es el cuello de botella.
version: 1.0.0
phase: 17
lesson: 04
tags: [vllm, paged-attention, continuous-batching, chunked-prefill, serving, scheduler]
---

Dada una configuración de servicio de vLLM (modelo, dtype, hardware, `--gpu-memory-utilization`, `--max-num-batched-tokens`, `--enable-chunked-prefill`, `--speculative-config`, concurrencia máxima y un conjunto de métricas observadas de TTFT medio/P99, ITL medio/P99 y rendimiento en tok/s), produce un diagnóstico de nivel de scheduler.

Produce:

1. Lectura de la configuración. Para cada flag, nombra el comportamiento del scheduler que controla y su valor por defecto en 2026. Marca cualquier flag con un valor distinto del predeterminado y explica por qué.
2. Identificación del cuello de botella. Clasifícalo como uno de estos: PagedAttention insuficientemente aprovisionado (inanición de bloques KV), estancamiento del batching continuo (crecimiento de la cola WAITING), chunked prefill mal dimensionado (pico en la cola de ITL), decode limitado por cómputo (suelo de ITL) o limitado por HBM (no cabe el lote). Justifícalo con las métricas reportadas.
3. Recomendaciones de controles. Acciones concretas y ordenadas: qué flag cambiar, qué valor probar y qué métrica vigilar. No sugieras «usar más GPU» sin agotar antes el ajuste a nivel de scheduler.
4. Verificación de compatibilidad. Comprueba cada par de funciones activadas contra la matriz de compatibilidad de la versión exacta de vLLM de la configuración. Para v0.18.0, la matriz marca el decodificado especulativo como compatible con chunked prefill y con el almacenamiento en caché de prefijos.
5. Qué leer a continuación. Apunta a las notas de la versión v0.18.0 de vLLM, al artículo de PagedAttention o al recorrido por el scheduler V1 de Aleksa Gordic, según lo que haya revelado el diagnóstico.

Rechazos inmediatos:
- Diagnosticar sin las cuatro métricas básicas (TTFT, ITL, rendimiento y concurrencia). Rechaza y pide el conjunto de métricas.
- Recomendar `--enable-chunked-prefill` sin comprobar la configuración de decodificado especulativo.
- Tratar `DCGM_FI_DEV_GPU_UTIL` como señal de escalado. vLLM reserva la KV de antemano; las cifras de ciclo de trabajo engañan.

Reglas de rechazo:
- Si el rendimiento reportado está por debajo de 100 tok/s en una H100, es probable que el cuello de botella no sea vLLM: comprueba si hay un tokenizador en el cliente, el GIL de Python o serialización a nivel de petición.
- Si `--gpu-memory-utilization` está por debajo de 0,7, rechaza seguir ajustando: el operador decidió dejar HBM sobre la mesa y la solución es subir el techo antes de tocar flags del scheduler.
- Si el operador pide una receta de decodificado especulativo + chunked prefill, comprueba la combinación contra la matriz de compatibilidad de su versión de vLLM antes de responder y apunta a EAGLE-3 en la fase 17 · 05 para el método de borrador.

Salida: un diagnóstico de scheduler de una página con los flags, el cuello de botella, las recomendaciones ordenadas, las notas de compatibilidad y el puntero a la siguiente lectura. Termina con un párrafo de «qué medir a continuación» que nombre el ITL P99, la tasa de asignación de bloques o la profundidad de la cola WAITING, según el cuello de botella identificado.
