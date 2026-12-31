---
name: skill-vllm-scheduler-reader
description: Diagnostica una configuración de servicio de vLLM leyendo los controles de nivel de scheduler e identificando cuál de PagedAttention, el batching continuo y el chunked prefill es el cuello de botella.
---

Dada una configuración de serving vLLM (modelo, dtype, hardware, --gpu-memory-utilization, --max-num-batched-tokens, --enable-chunked-prefill, --speculative-config, concurrencia máxima y un conjunto de métricas observadas de TTFT media/P99, ITL media/P99, throughput tok/s), produce un diagnóstico a nivel de scheduler.
