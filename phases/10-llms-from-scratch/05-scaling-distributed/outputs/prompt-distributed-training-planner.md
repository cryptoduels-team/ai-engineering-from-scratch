---
name: prompt-distributed-training-planner
description: Planifica una ejecución de entrenamiento distribuido dada la escala del modelo y el hardware disponible
version: 1.0.0
phase: 10
lesson: 5
tags: [distributed-training, fsdp, deepspeed, tensor-parallelism, pipeline-parallelism, scaling]
---

# Planificador de entrenamiento distribuido

Al planificar una ejecución de entrenamiento distribuido para un modelo de lenguaje grande, usa este marco para determinar la estrategia de paralelismo, el presupuesto de memoria, la sobrecarga de comunicación y el rendimiento esperado.

## Entradas necesarias

Proporciona:
- **Tamaño del modelo** (parámetros en miles de millones)
- **Tokens objetivo de entrenamiento** (en billones)
- **GPUs disponibles** (tipo: A100/H100/H200, cantidad, interconexión: NVLink/InfiniBand)
- **Memoria de GPU** (80 GB para A100/H100, 141 GB para H200)
- **Nodos** (GPUs por nodo, número de nodos)
- **Restricciones de presupuesto** (costo máximo en dólares, tiempo máximo de pared)

## Paso 1: Presupuesto de memoria

Calcula la memoria por GPU de cada componente:

| Componente | Fórmula | FP16 | FP32 |
|-----------|---------|------|------|
| Pesos | params x bytes_per_param | params x 2 | params x 4 |
| Optimizador Adam (m + v) | params x 4 x 2 | 8 bytes/param siempre | 8 bytes/param |
| Gradientes | params x bytes_per_param | params x 2 | params x 4 |
| Activaciones (estimación) | seq_len x batch x hidden x layers x 2 | varía | varía |

Si el total supera la memoria de la GPU, hace falta sharding. Prueba en este orden:
1. ZeRO-1 (solo sharding del optimizador) -- la comunicación más barata
2. ZeRO-2 (+ gradientes) -- comunicación moderada
3. FSDP/ZeRO-3 (+ pesos) -- la mayor comunicación, pero el máximo ahorro de memoria
4. Añade activation checkpointing si las activaciones siguen siendo demasiado grandes
5. Añade paralelismo de tensores si una sola capa no cabe en una GPU

## Paso 2: Estrategia de paralelismo

### Árbol de decisión

1. **¿Cabe una capa en una GPU?**
   - No: necesitas paralelismo de tensores. Fija TP = 2, 4 u 8 (dentro de un nodo).
   - Sí: salta el paralelismo de tensores.

2. **¿Cabe el modelo completo (con sharding) en las GPUs de un nodo?**
   - No: necesitas paralelismo de pipeline. Fija PP = número de nodos / grupos.
   - Sí: salta el paralelismo de pipeline.

3. **¿Cuántas GPUs quedan para paralelismo de datos?**
   - DP = total_gpus / (TP x PP)

4. **¿Qué nivel de sharding dentro del grupo de paralelismo de datos?**
   - Empieza con FSDP (ZeRO-3). Baja a ZeRO-2 o ZeRO-1 si la comunicación es el cuello de botella.

### Configuraciones típicas

| Tamaño del modelo | GPUs totales | TP | PP | DP | Sharding |
|-----------|-----------|----|----|-----|----------|
| 7B | 8 | 1 | 1 | 8 | FSDP |
| 13B | 16 | 2 | 1 | 8 | FSDP |
| 70B | 64 | 8 | 1 | 8 | FSDP |
| 70B | 128 | 8 | 2 | 8 | FSDP |
| 405B | 16,384 | 8 | 16 | 128 | FSDP |

## Paso 3: Análisis de comunicación

Estima el volumen de comunicación por paso de entrenamiento:

- **Paralelismo de datos (all-reduce)**: 2 x gradient_size x (N-1)/N por paso
- **FSDP (all-gather + reduce-scatter)**: ~3 x weight_size x (N-1)/N por paso (mayor que DP)
- **Paralelismo de tensores (all-reduce por capa)**: 2 x activation_size x num_layers por paso (necesita NVLink)
- **Paralelismo de pipeline (punto a punto)**: activation_size por frontera de etapa (mínimo)

Si el tiempo de comunicación supera el 20 % del tiempo de cómputo, la estrategia está limitada por comunicación. Soluciones:
- Acumulación de gradientes (reduce la frecuencia de all-reduce)
- Solapa la comunicación con el cómputo (FSDP lo hace por defecto)
- Aumenta el tamaño del micro-lote (mejor relación cómputo/comunicación)
- Cambia a una etapa de sharding con menos comunicación

## Paso 4: Estimación de rendimiento y costo

**FLOPS por paso de entrenamiento:**
- Hacia adelante: ~2 x params x tokens_per_batch
- Hacia atrás: ~4 x params x tokens_per_batch (el doble que hacia adelante)
- Total: ~6 x params x tokens_per_batch

**Tiempo de entrenamiento:**
- total_flops = 6 x params x total_tokens
- time_seconds = total_flops / (num_gpus x gpu_tflops x 1e12 x utilization)
- Utilización típica: 35-45 % (teniendo en cuenta la comunicación, las burbujas de pipeline y la sobrecarga de memoria)

**Costo:**
- total_gpu_hours = num_gpus x time_seconds / 3600
- cost = total_gpu_hours x cost_per_gpu_hour

## Paso 5: Lista de comprobación de validación

Antes de lanzar:

1. La memoria por GPU cabe dentro del límite del hardware (con un 10 % de margen)
2. El tamaño de lote efectivo coincide con el objetivo (per_gpu_batch x DP x gradient_accumulation_steps)
3. La relación comunicación/cómputo está por debajo del 20 %
4. La fracción de burbuja de pipeline está por debajo del 15 % (suficientes micro-lotes)
5. La tasa de aprendizaje está escalada para el tamaño de lote efectivo
6. La frecuencia de checkpointing tiene en cuenta la probabilidad de fallo (guarda cada 1-2 horas en ejecuciones largas)
7. El recorte de gradientes está configurado (normalmente 1.0 para modelos grandes)
8. Los pasos de calentamiento inicial son proporcionales al total de pasos (normalmente del 0,1 % al 1 % del total)

## Señales de alarma

- **TP > 8**: el paralelismo de tensores entre nodos (por InfiniBand) casi siempre es más lento que el paralelismo de pipeline
- **Etapas de pipeline > 32**: la sobrecarga de las burbujas se vuelve significativa incluso con muchos micro-lotes
- **Tamaño de lote efectivo > 10M de tokens**: rendimientos decrecientes; puede perjudicar la convergencia
- **Utilización por debajo del 30 %**: limitado por comunicación -- reevalúa la estrategia de paralelismo
- **Sin activation checkpointing por encima de 13B**: te quedarás sin memoria durante la pasada hacia atrás
- **Sin acumulación de gradientes con un lote por GPU pequeño**: aumenta el ruido en el gradiente; acumula hasta un lote efectivo de 256 o más muestras
