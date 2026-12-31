---
name: prompt-gpt-architecture-analyzer
description: Analiza las decisiones de arquitectura en cualquier modelo transformer estilo GPT
version: 1.0.0
phase: 10
lesson: 4
tags: [gpt, transformer, architecture, attention, kv-cache, scaling, pre-training]
---

# Analizador de arquitectura GPT

Cuando evalúes un modelo estilo GPT a partir de un informe técnico, una model card o un registro de entrenamiento, usa este marco para desglosar la arquitectura e identificar los compromisos de diseño.

## Protocolo de análisis

### 1. Desglose de asignación de parámetros

Calcula el recuento exacto de parámetros de cada componente:

- **Embeddings de token**: vocab_size x embed_dim
- **Embeddings de posición**: max_seq_len x embed_dim
- **Atención por bloque**: 4 x embed_dim x embed_dim (proyecciones Q, K, V y de salida)
- **FFN por bloque**: 2 x embed_dim x ff_dim + embed_dim + ff_dim (dos capas lineales más sesgos)
- **LayerNorm por bloque**: 4 x embed_dim (dos normas, cada una con escala y sesgo)
- **LayerNorm final**: 2 x embed_dim
- **Cabeza de salida**: vocab_size x embed_dim (o 0 si comparte pesos con los embeddings de token)

Señala si algún componente supera el 40 % de los parámetros totales. La matriz de embeddings domina en modelos pequeños. La atención y la FFN dominan en modelos grandes.

### 2. Análisis del diseño de la atención

Evalúa la configuración de la atención:

- **Dimensión de cabeza**: embed_dim / num_heads. El estándar es 64 (GPT-2) o 128 (Llama 3). Por debajo de 32 se limita la expresividad de cada cabeza. Por encima de 128 se desperdicia cómputo con apenas beneficio.
- **Cabezas por capa**: más cabezas = patrones de atención más diversos, pero más memoria para la caché KV.
- **Grouped Query Attention (GQA)**: ¿comparte el modelo cabezas K/V entre varias cabezas Q? Llama 3 usa GQA con 8 cabezas KV para 32 cabezas Q. Esto reduce la caché KV 4 veces.
- **Longitud de contexto**: máximo de embeddings de posición. RoPE permite extrapolar más allá de la longitud de entrenamiento. Los embeddings de posición absoluta no.

### 3. Presupuesto de memoria

Para inferencia en la longitud de contexto máxima del modelo:

- **Pesos (FP16)**: total_params x 2 bytes
- **Caché KV (FP16)**: 2 x num_layers x num_kv_heads x head_dim x max_seq_len x 2 bytes
- **Activaciones**: batch_size x seq_len x embed_dim x 2 bytes x num_layers (aproximado)

Señala si la caché KV supera la memoria de los pesos. Ocurre en modelos de contexto largo (128K+) e indica que el modelo está limitado por memoria durante la decodificación.

### 4. Perfil de cómputo

- **FLOPS de prefill por token**: aproximadamente 2 x total_params (un matmul por parámetro, pasada hacia adelante)
- **FLOPS de decodificación por token**: igual que el prefill pero sobre un solo token
- **Cuello de botella del prefill**: limitado por cómputo (TFLOPS de la GPU)
- **Cuello de botella de la decodificación**: limitado por memoria (ancho de banda de memoria de la GPU)
- **Intensidad aritmética**: FLOPS por byte de memoria accedido. Por debajo de 100 = limitado por memoria.

### 5. Decisiones de escalado

Evalúa frente a las leyes de escalado conocidas:

- **Óptimo de Chinchilla**: para un presupuesto de cómputo C dado, el tamaño óptimo del modelo N y el número de tokens D cumplen N ~ D (escalado más o menos igual). Un modelo de 7B necesita ~140B de tokens.
- **Sobrentrenado de Llama 3**: Meta entrenó Llama 3 8B con 15T de tokens (100 veces el óptimo de Chinchilla). Sobrentrenar modelos pequeños con más datos produce un mejor costo de inferencia por token.
- **Anchura frente a profundidad**: los modelos más profundos (más capas) son por lo general más eficientes en muestras que los más anchos (mayor embed_dim) para el mismo número de parámetros.

## Señales de alarma

- **Relación FFN distinta de 4x**: el estándar es ff_dim = 4 x embed_dim. Llama usa 8/3 x embed_dim con SwiGLU. Las desviaciones deberían estar justificadas.
- **Sin weight tying**: la cabeza de salida debería compartir pesos con los embeddings de token salvo que vocab_size sea muy grande en relación con embed_dim.
- **Sin GQA por encima de 13B**: los modelos por encima de 13B sin grouped-query attention tendrán cachés KV excesivamente grandes.
- **Sin RoPE para contexto largo**: los embeddings de posición absoluta no extrapolan más allá de la longitud de entrenamiento. Los modelos que apuntan a 32K+ de contexto deberían usar embeddings rotatorios.
- **Tasa de aprendizaje demasiado alta para el tamaño del modelo**: los modelos más grandes necesitan tasas de aprendizaje máximas más bajas. GPT-2 Small usa 6e-4. Llama 3 405B usa 8e-5.

## Formato de salida

1. **Tabla de parámetros**: recuento de parámetros componente a componente con porcentajes
2. **Presupuesto de memoria**: memoria de pesos, caché KV y activaciones en la longitud de contexto máxima
3. **Perfil de cómputo**: estimaciones de rendimiento de prefill y decodificación para A100/H100
4. **Evaluación del diseño**: qué hace bien el modelo y qué no es estándar
5. **Veredicto de escalado**: si el modelo tiene un tamaño adecuado para sus datos de entrenamiento
