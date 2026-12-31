---
id: pick-a-4-bit-format
title: Pick a 4-bit format for a 14B model on 24 GB
card: gpu-memory-quantization
kind: tradeoff
level: 2
roles: [inference-engineer, applied-ai-engineer]
rounds: [screen, design-review]
tags: [quantization, awq, gptq, bitsandbytes, gguf]
minutes: 10
lessons: [phases/17-infrastructure-and-production/09-production-quantization, phases/10-llms-from-scratch/11-quantization]
manuals: [vllm-101#s-fit-a-bigger-model-with-fp8-weights]
practice: []
cheatsheet: []
related: []
updated: 2026-11-03
---

Un modelo de 14B debe correr en una tarjeta de 24 GB y no cabe en FP8 con un pool utilizable. Puedes elegir AWQ, GPTQ, un checkpoint en el formato compressed-tensors, bitsandbytes al cargar, o un archivo GGUF. ¿Cómo eliges, y qué midió el manual para cada uno?

## Respuesta corta

Elige un checkpoint de 4 bits publicado sobre cuantizar al cargar, y elige el formato según el motor y la carga de trabajo. Para un servidor de GPU, AWQ con los kernels Marlin es el valor predeterminado, GPTQ cuando además sirves adapters LoRA sobre la base, y GGUF solo para servicio de inferencia en CPU o edge, porque sus kernels no están hechos para GPUs. El manual arrancó un AWQ Qwen3-14B en una L4 con 9.44 GiB de pesos y un pool de 36,272 tokens, cargó Qwen3-1.7B con bitsandbytes en 1.33 GiB contra 3.22 GiB en BF16, que es 41 por ciento, y cargó un archivo GGUF de 0.55 GiB a través de un plugin que la documentación llama experimental.

## Respuesta completa

### Los formatos que lee vLLM

| Formato | Qué guarda | Notas en 0.31.0 |
|---|---|---|
| AWQ y GPTQ | pesos de 4 bits, matemática de 16 bits | corre desde las GPUs Turing en adelante, con los kernels Marlin rápidos en Ampere, Ada y Hopper |
| compressed-tensors W4A16 o W8A8 | pesos de 4 u 8 bits, hechos con la librería LLM Compressor | el proyecto vLLM sugiere esta librería para hacer tu propio checkpoint |
| bitsandbytes | pesos de 4 bits, hechos cuando el servidor carga el modelo | necesita el paquete separado `vllm-bnb-plugin`, luego `--quantization bitsandbytes` para un modelo que no está cuantizado |
| GGUF | el formato de archivo de llama.cpp | necesita el paquete separado `vllm-gguf-plugin`, y la documentación lo llama experimental |

Para un checkpoint publicado no ajustas ningún flag; vLLM lee el método desde la configuración del checkpoint.

### Lo que el manual arrancó

- **AWQ.** `vllm serve Qwen/Qwen3-14B-AWQ --max-model-len 8192` en una L4 sin flag de cuantización. El log mostró `quantization=auto_awq` y el kernel Marlin. Los pesos ocuparon 9.44 GiB y el pool sostuvo 36,272 tokens. Velocidad y precisión no se midieron.
- **bitsandbytes.** Sin el plugin, el servidor se detuvo con `Unknown quantization method: bitsandbytes`. Con él, Qwen3-1.7B cargó en 1.33 GiB contra 3.22 GiB en BF16, que es 41 por ciento, y el pool creció de 92,960 a 108,512 tokens. El 41 por ciento incluye los embeddings y la capa de salida, que se quedan en 16 bits, así que la proporción difiere en un modelo más grande.
- **GGUF.** Con el plugin, un archivo de 4 bits de Qwen3-0.6B cargó 0.55 GiB de pesos y una solicitud de chat devolvió HTTP 200.

La segunda GPU del nodo estaba throttleada durante estos arranques, así que el manual no da velocidades, y no midió precisión para ninguno de los dos formatos pequeños.

### La guía de elección de la lección

- Servicio de inferencia en CPU o edge: GGUF, con la variante mediana de 4 bits como valor predeterminado de producción. GGUF es un formato de archivo que agrupa varias variantes de cuantización, mantiene las capas primera y última en mayor precisión, y corre mejor en llama.cpp, el motor de CPU más rápido. En vLLM es lento, unos 93 tokens por segundo en un modelo de 7B con los números de la lección, porque el formato no está hecho para kernels de GPU.
- Servicio de inferencia en GPU con chat de rutina y sin adapters: AWQ. Protege los pesos más salientes durante la cuantización; con los kernels Marlin dio unos 741 tokens por segundo en un modelo de 7B, la mejor precisión de código entre los formatos de 4 bits, y un speedup de 10.9 veces sobre un kernel ingenuo.
- Servicio de inferencia en GPU con muchos adapters LoRA sobre una base: GPTQ con Marlin, unos 712 tokens por segundo en un modelo de 7B y 2.6 veces más rápido que sin Marlin, porque soporta LoRA en vLLM y los formatos de 4 bits de microscaling no lo hacían a inicios de 2026.
- Trabajo con mucha razonamiento: FP8, y acepta el costo de memoria; la lección pone la pérdida de AWQ en matemática en varios puntos.

### Dos trampas

El set de calibración debe coincidir con el dominio: AWQ y GPTQ eligen los pesos a proteger a partir de una pasada de calibración, y un texto web genérico los hace proteger los pesos equivocados para tráfico de código, médico o legal. Calibra con cientos de muestras del dominio y prueba en el set de eval. Y la caché de KV es separada de los pesos: un modelo de 70B a 4 bits son unos 35 GB de pesos, y con 128 solicitudes simultáneas y un contexto de 2k su cache ronda los 20 GB encima.

### La salvedad de precisión

Un modelo de 4 bits puede perder más precisión que un modelo FP8, y la pérdida depende del modelo y del método. El manual corrió su comprobación GSM8K en FP8 y no en los formatos de 4 bits. Prueba los formatos candidatos con tus propios prompts, y cuando sea ambiguo corre un eval de 1,000 muestras en cada uno.

## Seguimientos

- **Nivel 2:** ¿Por qué elegir un checkpoint publicado sobre bitsandbytes al cargar? Esperado: la cuantización al cargar agrega tiempo de carga y da un checkpoint que nadie evaluó; un checkpoint publicado tiene un método conocido y a menudo una precisión publicada, y vLLM lee el método desde su config sin ningún flag.
- **Nivel 3:** La carga con bitsandbytes ahorró 41 por ciento en un modelo de 1.7B. ¿Un modelo de 14B ahorrará la misma proporción? Esperado: no la misma; el 41 por ciento incluye los embeddings y la capa de salida, que se quedan en 16 bits, y son una proporción menor de un modelo más grande, así que el ahorro cambia.
- **Nivel 3:** Necesitas adapters LoRA sobre la base de 4 bits. ¿Qué formato? Esperado: GPTQ con los kernels Marlin, porque soporta adapters LoRA en vLLM; los formatos de 4 bits de microscaling no soportaban LoRA a inicios de 2026.
- **Nivel 4:** Un modelo de dominio cuantizado con AWQ sobre texto web genérico pierde varios puntos en su propio eval. ¿Por qué, y qué haces? Esperado: AWQ elige los pesos a proteger a partir de un set de calibración, y un texto genérico lo hace proteger los equivocados para el dominio; calibra con cientos de muestras del dominio y prueba en el set de eval antes de enviarlo.

## Respuestas incorrectas

- "GGUF es el formato más popular, así que úsalo en el servidor de GPU." Es el valor predeterminado de CPU y edge; en vLLM necesita un plugin experimental, y sus kernels no están hechos para GPUs, unos 93 tokens por segundo en un modelo de 7B con los números de la lección.
- "Cuantiza al cargar con bitsandbytes, es un solo flag." Sin el plugin el servidor se detiene con un error de método desconocido, y el resultado es un checkpoint que nadie evaluó; usa un checkpoint AWQ o GPTQ publicado y pruébalo.
- "4 bits pierde tan poco como FP8." Un modelo de 4 bits puede perder más, y la pérdida depende del modelo y del método; AWQ pierde varios puntos en matemática en la lección, así que corre tu propia comprobación.
- "El ahorro de memoria es 41 por ciento para cualquier modelo." El 41 por ciento medido es un modelo pequeño con sus embeddings y capa de salida en 16 bits; la proporción difiere en un modelo más grande, y la caché de KV es separada de los pesos.

## Enseñado en

[Fit a bigger model with FP8 weights](../../../manuals/vllm-101/sections/2-5-fit-a-bigger-model-with-fp8-weights.md) lista los formatos y los tres arranques, y [la lección de cuantización en producción](../../../phases/17-infrastructure-and-production/09-production-quantization/docs/en.md) y [la lección de cuantización](../../../phases/10-llms-from-scratch/11-quantization/docs/en.md) dan la guía de elección.