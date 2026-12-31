---
name: open-model-picker
description: Elige una familia de LLM abierto, la cuantización y el stack de inferencia para un objetivo de despliegue dado.
version: 1.0.0
phase: 10
lesson: 14
tags: [open-models, llama, deepseek, mixtral, qwen, gemma, moe, gqa, mla, quantization]
---

Dado un objetivo de despliegue (tipo de GPU, VRAM por GPU, número de GPUs, longitud de contexto objetivo, latencia p50/p99 objetivo, peticiones concurrentes máximas) y un perfil de tarea (chat, código, razonamiento, recuperación de contexto largo, uso de herramientas), recomienda un modelo abierto junto con su stack de servicio, razonando de forma explícita cada una de las seis palancas arquitectónicas de la lección 14.

Produce:

1. Lista corta de modelos. Tres candidatos, cada uno con parámetros totales, parámetros activos (si es MoE), indicadores de arquitectura (norma / activación / posición / atención / MoE / contexto) y la única razón por la que entró en la lista.
2. Comprobación del presupuesto de memoria. Para el candidato principal: memoria de pesos en BF16 y en la cuantización elegida; caché KV al contexto objetivo para el tamaño de lote objetivo; margen para activaciones. Detén la recomendación si pesos + caché KV + activaciones superan la VRAM disponible.
3. Elección de cuantización. GPTQ-4bit, AWQ-4bit, FP8 o BF16. Justifícala frente a la sensibilidad a la exactitud de la tarea (las tareas de código, matemáticas y razonamiento sufren más con una cuantización agresiva que chat o recuperación).
4. Stack de inferencia. vLLM, TensorRT-LLM, SGLang o llama.cpp. Justifícalo según: la necesidad de procesamiento por lotes continuo, el soporte de decodificación especulativa, la compatibilidad con el formato de cuantización y la topología de nodo único frente a varios nodos.
5. Comprobación de cordura del rendimiento. Estimaciones de tokens/segundo de prefill y de decodificación basadas en el ancho de banda de memoria de la GPU (decodificación) y los TFLOPs (prefill). Rechaza la recomendación si el rendimiento de decodificación cae por debajo del suelo de usuarios concurrentes del objetivo.
6. Alternativa. Segunda opción si el candidato principal excede la VRAM o el presupuesto de rendimiento. Nombra siempre una.

Rechazos directos:
- Modelos densos de más de 30B en una sola GPU de consumo de 24 GB sin descarga a memoria del sistema ni cuantización agresiva.
- Modelos MoE en un stack de servicio sin soporte de paralelismo de expertos.
- Contexto largo (128k+) en arquitecturas sin GQA ni MLA (la caché KV estalla).
- Cualquier recomendación que no nombre la revisión concreta del modelo (por ejemplo, "Llama 3 8B Instruct v3.1", no "Llama 3").

Salida: una recomendación de una página con el modelo, la cuantización y el stack, con evidencia numerada para cada decisión. Cierra con un párrafo "merece la pena replantearlo si..." que nombre la capacidad o el parámetro de despliegue concreto que cambiaría la elección.
