---
name: skill-quantization
description: Elige la estrategia de cuantización adecuada para desplegar LLM según las restricciones de hardware, calidad y latencia
version: 1.0.0
phase: 10
lesson: 11
tags: [quantization, inference, deployment, optimization, fp8, int4, int8, gptq, awq, gguf]
---

# Marco de decisión de cuantización

Al desplegar un modelo de lenguaje, usa este marco para seleccionar el formato numérico, el método de cuantización y la estrategia de validación de calidad adecuados.

## Entradas necesarias

Proporciona:
- **Modelo** (nombre, número de parámetros, precisión original)
- **Hardware objetivo** (modelo de GPU/VRAM, CPU, Apple Silicon, dispositivo de borde)
- **Objetivo de latencia** (tokens/segundo, tiempo hasta el primer token)
- **Suelo de calidad** (aumento máximo aceptable de perplejidad, delta en benchmarks)
- **Patrón de servicio** (tamaño de lote, longitud máxima de contexto, usuarios concurrentes)

## Selección rápida

| Tu situación | Formato | Método | Pérdida de calidad esperada |
|---------------|--------|--------|----------------------|
| GPU H100, máximo rendimiento | FP8 E4M3 | Conversión nativa en H100 | < 0,1 % |
| A100/A10, necesitas el doble de rendimiento | INT8 | LLM.int8() o SmoothQuant | < 0,5 % |
| Una sola GPU de 24 GB, modelo de 70B | INT4 | AWQ o GPTQ | 1-3 % |
| MacBook / Apple Silicon | INT4 GGUF | Q4_K_M vía llama.cpp | 1-2 % |
| Móvil / dispositivo de borde | INT4 o INT3 | QAT + específico del dispositivo | 2-5 % |
| Máxima compresión, algo de pérdida está bien | INT2 | QuIP# o AQLM | 5-15 % |
| Entrenamiento (precisión mixta) | BF16 + acumulación FP32 | Soporte nativo del framework | 0 % |

## Selección de precisión por componente

No todos los tensores deben recibir el mismo trato.

| Componente | Mínimo seguro | Recomendado | Evitar |
|-----------|-------------|-------------|-------|
| Pesos de la FFN | INT4 | INT4 (AWQ/GPTQ) | INT2 sin QAT |
| Pesos de atención | INT4 | INT8 o FP8 | INT2 |
| Capa de embeddings | INT8 | FP16 (mantener el original) | INT4 |
| Cabeza de salida | INT8 | FP16 (mantener el original) | INT4 |
| Caché KV | FP8 | FP8 o INT8 | INT4 en contexto largo |
| Logits de atención | FP16 | FP16 o BF16 | INT8 |
| Activaciones (inferencia) | INT8 | FP8 o INT8 | INT4 |

## Comparación de métodos

### GPTQ
- **Cuándo:** inferencia en GPU, quieres un modelo compatible con Hugging Face
- **Datos de calibración:** 128 ejemplos de 2048 tokens cada uno
- **Tiempo:** 30-60 minutos para 70B en A100
- **Herramientas:** `gptqmodel`, `exllama`, `exllamav2`
- **Ventaja:** muy probado, enorme catálogo de modelos en Hugging Face
- **Desventaja:** más lento de aplicar que AWQ y algo menos de calidad que AWQ en algunos modelos

### AWQ
- **Cuándo:** inferencia en GPU, quieres la mejor calidad por bit
- **Datos de calibración:** 128 ejemplos
- **Tiempo:** 15-30 minutos para 70B en A100
- **Herramientas:** `llmcompressor`, `vLLM` (soporte nativo)
- **Ventaja:** la mejor calidad en INT4, rápida de aplicar, integración con vLLM
- **Desventaja:** catálogo más pequeño que GPTQ

### GGUF
- **Cuándo:** inferencia en CPU, Apple Silicon, ecosistema llama.cpp
- **Variantes:** Q2_K, Q3_K_S/M/L, Q4_K_S/M, Q5_K_S/M, Q6_K, Q8_0, F16
- **Valor por defecto recomendado:** Q4_K_M (mejor equilibrio calidad/tamaño)
- **Herramientas:** `llama.cpp`, `ollama`, `LM Studio`
- **Ventaja:** archivos autocontenidos, precisión mixta, ecosistema enorme
- **Desventaja:** no es óptimo para GPU (está diseñado para CPU/Metal)

### SmoothQuant
- **Cuándo:** INT8 en GPU, necesitas cuantizar a la vez pesos y activaciones
- **Idea clave:** trasladar la dificultad de cuantización de las activaciones a los pesos mediante escalado por canal
- **Herramientas:** `smoothquant`, `TensorRT-LLM`
- **Ventaja:** habilita W8A8 (pesos y activaciones en INT8) para un 2x de velocidad
- **Desventaja:** solo INT8, no se extiende a INT4

## Protocolo de validación de calidad

Después de cuantizar, valida antes de desplegar:

1. **Prueba de perplejidad.** Calcúlala en WikiText-2 o en tu corpus de dominio. Un delta < 0,5 es excelente, 0,5-1,0 es bueno, > 2,0 es un problema.

2. **Barrido de benchmarks.** Ejecuta MMLU (general), GSM8K (matemáticas) y HumanEval (código). Matemáticas y código son los más sensibles a la pérdida de precisión.

3. **Comparación de salidas.** Genera 100 respuestas del modelo original y 100 del cuantizado. Usa un juez LLM para calcular la tasa de victoria. Objetivo: el modelo cuantizado gana o empata en más del 90 % de los prompts.

4. **Medición de latencia.** Mide tokens/segundo con lote de tamaño 1 y con tu tamaño de lote objetivo. Comprueba que la ganancia de velocidad justifica el costo en calidad.

5. **Prueba de contexto largo.** Si sirves contextos largos (> 4K tokens), prueba con tu longitud máxima de contexto. Los errores de cuantización de la caché KV se acumulan con la longitud de la secuencia.

## Calculadora de presupuesto de memoria

```
Weight memory (GB) = parameters (B) * bits / 8 / 1.073741824
KV cache per token (MB) = 2 * num_layers * d_model * bits / 8 / 1048576
KV cache for context (GB) = kv_per_token * max_context_length / 1024
Activation memory (GB) ~ 1-4 GB (relatively constant, depends on batch size)
Total = weight_memory + kv_cache + activation_memory + overhead (10-20%)
```

Ejemplo para Llama 3 70B en INT4 con contexto de 32K:
- Pesos: 70B * 4 / 8 / 1.07 = 32.6 GB
- Caché KV (FP16): 2 * 80 * 8192 * 16 / 8 / 1e9 * 32768 = ~40 GB
- Caché KV (FP8): ~20 GB
- Total con KV en FP8: ~55 GB (cabe en una A100 de 80 GB)

## Errores frecuentes

| Error | Por qué falla | Solución |
|---------|-------------|-----|
| Cuantizar la capa de embeddings a INT4 | La primera capa amplifica los errores por todo el modelo | Mantén los embeddings en FP16 o INT8 |
| Usar escalas por tensor para INT4 | Una sola fila atípica destruye la precisión de todas las filas | Usa escalas por canal o por grupo |
| No calibrar GPTQ/AWQ | Los factores de escala salen mal sin datos representativos | Usa 128 ejemplos de tu dominio |
| El mismo ancho de bits para todas las capas | Las primeras y las últimas capas son más sensibles | Precisión mixta: más bits para las primeras y las últimas |
| Cuantizar la caché KV en contexto muy largo | Los errores se acumulan cuadráticamente con la longitud de la secuencia | Usa FP8 para la caché KV, no INT4 |
| Saltarse la validación de calidad | Algunos modelos se cuantizan mal (sobre todo en los límites) | Ejecuta siempre perplejidad y evaluaciones de tarea |

## Recetas de despliegue

### Receta 1: vLLM con AWQ (servidor GPU)
```
pip install vllm
vllm serve model-awq --quantization awq --dtype half --max-model-len 8192
```

### Receta 2: llama.cpp con GGUF (MacBook)
```
./llama-server -m model.Q4_K_M.gguf -c 4096 -ngl 99
```

### Receta 3: TensorRT-LLM con FP8 (H100)
```
trtllm-build --model_dir model --output_dir engine --dtype float16 --use_fp8
```
