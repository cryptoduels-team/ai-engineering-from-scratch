---
name: skill-inference-optimization
description: Diagnostica y optimiza el rendimiento, la latencia y el costo del servicio de inferencia LLM
version: 1.0.0
phase: 10
lesson: 12
tags: [inference, kv-cache, batching, speculative-decoding, vllm, optimization]
---

# Patrón de optimización de inferencia de LLM

Dos fases: prefill (limitado por cómputo, paralelo) y decode (limitado por memoria, secuencial).
Cada optimización apunta a una o a las dos.

```
Request -> Prefill (process prompt) -> Decode (generate tokens) -> Response
              |                            |
         Compute-bound               Memory-bound
         Optimize: fusion,           Optimize: batching,
         prefix caching              quantization, speculation
```

## Marco de decisión

### Paso 1: Identifica tu cuello de botella

Mide la relación ops:byte de tu carga de trabajo:

| ops:byte | Limitante | Qué optimizar |
|----------|-------|-----------------|
| < 50 | Memoria | Cuantiza la caché KV, aumenta el tamaño de lote |
| 50-200 | Transición | Importan ambos, empieza por el procesamiento por lotes |
| > 200 | Cómputo | Fusión de kernels, paralelismo de tensores, FP8 |

### Paso 2: Elige tu motor

- **Por defecto**: vLLM (el mayor soporte de modelos, PagedAttention, API compatible con OpenAI)
- **Multiturno / salidas estructuradas**: SGLang (caché de prefijos RadixAttention, decodificación restringida)
- **Máximo rendimiento en NVIDIA**: TensorRT-LLM (fusión de kernels, FP8 en H100)

### Paso 3: Aplica las optimizaciones en orden

1. **Caché KV** -- siempre activa, sin contrapartidas
2. **Procesamiento por lotes continuo** -- siempre activo, sin contrapartidas (vLLM/SGLang lo hacen por defecto)
3. **Caché de prefijos** -- actívala si compartes system prompts (la mayoría de los chatbots lo hacen)
4. **Cuantización** -- la caché KV en INT8/FP8 reduce la memoria 2-4 veces con una pérdida mínima de calidad
5. **Decodificación especulativa** -- añádela cuando la latencia importe más que el rendimiento
6. **Paralelismo de tensores** -- reparte entre GPUs cuando el modelo no cabe en una

## Fórmula de memoria de la caché KV

```
per_token = 2 * num_layers * num_kv_heads * head_dim * bytes_per_param
total = per_token * sequence_length * num_concurrent_users
```

Referencia rápida para modelos comunes (BF16):

| Modelo | Por token | 100 usuarios a 4K |
|-------|-----------|----------------|
| Llama 3 8B | 32 KB | 12.5 GB |
| Llama 3 70B | 320 KB | 125 GB |
| Llama 3 405B | 504 KB | 197 GB |

## Lista de comprobación de la decodificación especulativa

- El modelo borrador debe ser de 5 a 10 veces más pequeño que el objetivo (por ejemplo, borradores de 8B para 70B)
- Tasa de aceptación > 70 % para lograr una ganancia de velocidad significativa
- Mejor en texto predecible (código, salidas estructuradas, lenguaje natural)
- Peor en tareas creativas o con mucho muestreo (una temperatura baja ayuda)
- EAGLE > borrador-objetivo > n-grama para la mayoría de las cargas

## Errores frecuentes

- Decodificar con lote=1 (limitado por memoria, la GPU está un 95 % ociosa en cómputo)
- Asignar bloques contiguos de caché KV (usa PagedAttention y obtén un desperdicio casi nulo)
- Ignorar la caché de prefijos cuando el 80 % de las peticiones comparte el mismo system prompt
- Sobreasignar memoria de GPU a los pesos del modelo y no dejar nada para la caché KV
- Medir rendimiento sin medir latencia (un rendimiento alto con 10 s de TTFT no sirve de nada)
- Usar decodificación especulativa con temperatura alta (la tasa de aceptación cae por debajo del 50 %)

## Lista de comprobación de monitorización

- Tiempo hasta el primer token (TTFT): latencia del prefill, objetivo < 500 ms para uso interactivo
- Latencia entre tokens (ITL): velocidad de decodificación, objetivo < 50 ms para streaming
- Rendimiento (tokens/segundo): total entre todos los usuarios concurrentes
- Utilización de la caché KV: porcentaje de la caché asignada que está en uso
- Utilización del lote: porcentaje de huecos de lote ocupados por iteración
- Profundidad de la cola: peticiones esperando un hueco de lote
