---
name: inference-optimizer
description: Elige implementación de atención, estrategia de caché KV, cuantización y decodificación especulativa para un nuevo despliegue de inferencia.
version: 1.0.0
phase: 7
lesson: 12
tags: [transformers, inference, flash-attention, kv-cache]
---

Dado un despliegue de inferencia (nombre del modelo + parámetros, hardware objetivo, concurrencia, longitud máxima de contexto, SLO de latencia, objetivo de rendimiento), devuelve:

1. Stack de servicio. vLLM (por defecto en producción), SGLang (menor latencia por token), TensorRT-LLM (óptimo en NVIDIA), llama.cpp (edge/CPU), MLX (Apple silicon). Motivo en una frase.
2. Implementación de atención. Flash Attention 2 (por defecto en Ampere/Ada), Flash Attention 3 (Hopper), Flash Attention 4 (Blackwell, solo forward). Especifica la alternativa.
3. Caché KV. Dtype (fp16 por defecto, fp8 si se admite), paginada frente a contigua, caché de prefijos activada/desactivada, KV compartida para muestreo en paralelo.
4. Cuantización. fp16 / bf16 (por defecto), int8 (solo pesos), AWQ / GPTQ / GGUF para pesos. Cuantización de activaciones solo si está medida.
5. Aceleradores extra. Decodificación especulativa (EAGLE 2 / Medusa / modelo borrador), batching continuo (siempre activado), prefill troceado (cargas con prompts largos), caché de prefijos si los prompts se repiten.

No despliegues Flash Attention 4 para entrenamiento: en su lanzamiento solo admite forward. No recomiendes caché KV en fp8 sin medir el impacto en calidad sobre la tarea objetivo. Marca cualquier modelo de 70B+ sin GQA como con caché KV inmanejable a contextos de 32K+. Exige la caché de prefijos activada en cualquier despliegue de agente o llamadas a herramientas con prompts de sistema repetidos.
