# Escalado: Entrenamiento distribuido, FSDP, DeepSpeed

> Tu modelo de 124M entrenó en una sola GPU. Ahora prueba con 7 mil millones de parámetros. El modelo no cabe en memoria. Los datos toman semanas en una sola máquina. A gran escala, el entrenamiento distribuido no es opcional. Es el único camino posible.

**Tipo:** Construir
**Lenguajes:** Python
**Prerrequisitos:** Fase 10, Lección 04 (Pre-entrenamiento de un Mini GPT)
**Tiempo:** ~120 minutos

## Objetivos de Aprendizaje

- Explicar los tres tipos de paralelismo (de datos, de tensores, de pipeline) y cuándo es necesario cada uno según el tamaño del modelo y del clúster
- Implementar entrenamiento con paralelismo de datos usando PyTorch DDP con sincronización de gradientes entre múltiples GPUs
- Calcular el presupuesto de memoria para un tamaño de modelo dado (pesos + estados del optimizador + gradientes + activaciones) para determinar el hardware mínimo
- Configurar las etapas de FSDP o del ZeRO de DeepSpeed para hacer sharding de los estados del modelo entre GPUs y lograr que quepan modelos que exceden la memoria de una sola GPU

## El Problema

Un modelo de 7B parámetros en FP16 necesita 14GB solo para los pesos. El optimizador Adam guarda dos copias adicionales de cada parámetro (estimaciones del primer y segundo momento). Eso son otros 28GB. Los gradientes durante la retropropagación añaden 14GB más. Ya vas en 56GB antes de almacenar una sola activación.

Una NVIDIA A100 tiene 80GB de memoria.

56GB consumidos de 80GB. Eso deja 24GB para las activaciones -- los valores intermedios calculados durante el pase hacia adelante que deben mantenerse vivos para la retropropagación. Para una secuencia de 2048 tokens con un modelo de 4096 dimensiones, las activaciones de una sola capa usan unos 64MB. Con 32 capas, necesitas 2GB por muestra. Un batch size de 8 requiere 16GB. Tienes 24GB. Un batch size de 12 explota.

Ahora prueba con 70B parámetros. Solo los pesos: 140GB en FP16. No cabe en una GPU. Necesitas al menos 2 A100 (2 x 80GB = 160GB) solo para contener los pesos. Añade los estados del optimizador y los gradientes y necesitas mucho más: 3+ GPUs como mínimo, y de forma realista 8-16 según la estrategia de sharding.

Llama 3 405B se entrenó en 16,384 GPUs NVIDIA H100. La ejecución de entrenamiento costó unos estimados $100 million in compute. DeepSeek V3 trained a comparable model for roughly $5.6 millones gracias a la astucia en la arquitectura (Mixture of Experts significa que solo una fracción de los parámetros se activa por token) y a la eficiencia del entrenamiento.

Esta lección cubre las cuatro estrategias que hacen posible el entrenamiento a gran escala: paralelismo de datos, paralelismo de tensores, paralelismo de pipeline y Fully Sharded Data Parallel. Simularás cada una en Python puro para entender la mecánica antes de tocar un framework de entrenamiento distribuido.

## El Concepto

### Por Qué Se Requiere Distribución

Aquí está la matemática de memoria de modelos reales. Cada número está calculado, no estimado.

| Modelo | Parámetros | Pesos (FP16) | Estados de Adam | Gradientes (FP16) | Total (sin activaciones) |
|-------|--------|----------------|-------------|------------------|----------------------|
| GPT-2 Small | 124M | 248 MB | 992 MB | 248 MB | 1.5 GB |
| Llama 3 8B | 8B | 16 GB | 64 GB | 16 GB | 96 GB |
| Llama 3 70B | 70B | 140 GB | 560 GB | 140 GB | 840 GB |
| Llama 3 405B | 405B | 810 GB | 3,240 GB | 810 GB | 4,860 GB |

La columna "Estados de Adam" es la asesina. Adam guarda una media móvil (m) y una varianza móvil (v) de cada parámetro, ambas en FP32. Para un modelo de 70B, eso es 70B x 4 bytes x 2 = 560GB. Solo el optimizador necesita siete A100.

Una sola H100 tiene 80GB. Llama 3 405B necesita al menos 61 H100 para contener los pesos, el optimizador y los gradientes. Añade las activaciones y el número crece aún más. Meta usó 16,384 GPUs no porque quisiera -- sino porque tenía que hacerlo.

### Paralelismo de Datos

La estrategia distribuida más simple. Copia el modelo completo a N GPUs. Divide cada batch de entrenamiento en N partes iguales. Cada GPU ejecuta un pase hacia adelante y uno hacia atrás sobre su shard de los datos. Después del pase hacia atrás, promedia los gradientes entre todas las GPUs. Cada GPU actualiza su copia de los pesos con los mismos gradientes promediados, manteniendo todas las copias sincronizadas.

**Lo bueno:** Escalado lineal del rendimiento. N GPUs procesan N veces más datos por paso. La comunicación se limita al promedio de gradientes, que se solapa con el cómputo.

**Lo malo:** Cada GPU guarda una copia completa del modelo, los estados del optimizador y los gradientes. Para un modelo de 70B, cada GPU necesita 840GB. El paralelismo de datos no reduce en nada la memoria por GPU. Solo reduce el tiempo de entrenamiento.

**La matemática:** Tamaño de batch efectivo = per_gpu_batch_size x N. Para N=64 GPUs con un batch de 16 por GPU, el batch efectivo es 1,024. Llama 3 usó un tamaño de batch efectivo de 16 millones de tokens por paso.

```mermaid
graph TD
    subgraph DataParallel["Paralelismo de datos (N=4 GPUs)"]
        B["Lote completo\n(1024 muestras)"] --> S["Dividir"]
        S --> G1["GPU 1\nCopia completa del modelo\n256 muestras"]
        S --> G2["GPU 2\nCopia completa del modelo\n256 muestras"]
        S --> G3["GPU 3\nCopia completa del modelo\n256 muestras"]
        S --> G4["GPU 4\nCopia completa del modelo\n256 muestras"]
        G1 --> AR["AllReduce\nPromediar gradientes"]
        G2 --> AR
        G3 --> AR
        G4 --> AR
        AR --> U["Actualización\n(idéntica en todas las GPUs)"]
    end

    style B fill:#1a1a2e,stroke:#e94560,color:#fff
    style G1 fill:#1a1a2e,stroke:#0f3460,color:#fff
    style G2 fill:#1a1a2e,stroke:#0f3460,color:#fff
    style G3 fill:#1a1a2e,stroke:#0f3460,color:#fff
    style G4 fill:#1a1a2e,stroke:#0f3460,color:#fff
    style AR fill:#1a1a2e,stroke:#51cf66,color:#fff
    style U fill:#1a1a2e,stroke:#51cf66,color:#fff
```

### Paralelismo de Tensores

Divide capas individuales entre GPUs. Una sola multiplicación de matrices se reparte entre las GPUs, cada una calculando parte del resultado.

Considera una matriz de pesos de forma (8192, 8192) en una capa feedforward. Con paralelismo de tensores a 4 vías, cada GPU guarda un shard de (8192, 2048). Cada GPU multiplica la entrada por su shard, produciendo un resultado parcial. Los resultados parciales se combinan (vía all-reduce o all-gather) para producir la salida completa.

**Lo bueno:** Reduce la memoria por GPU para los pesos del modelo. Un modelo de 70B dividido entre 8 GPUs significa que cada GPU guarda el equivalente a ~8.75B parámetros en pesos.

**Lo malo:** Requiere comunicación inter-GPU rápida después de cada capa. El all-reduce tras cada matmul añade latencia. Esto funciona bien con NVLink (900 GB/s entre GPUs del mismo nodo) pero mal entre nodos conectados por InfiniBand (400 Gb/s, unos 50 GB/s). El paralelismo de tensores casi siempre se limita a un solo nodo (8 GPUs).

**Uso real:** Megatron-LM fue pionero del paralelismo de tensores. Llama 3 405B usa paralelismo de tensores a 8 vías dentro de cada nodo.

### Paralelismo de Pipeline

Divide el modelo por capas. La GPU 1 ejecuta las capas 1-8. La GPU 2 ejecuta las capas 9-16. La GPU 3 ejecuta las capas 17-24. La GPU 4 ejecuta las capas 25-32. Los datos fluyen a través del pipeline: la GPU 1 calcula sus capas y envía activaciones a la GPU 2, que calcula sus capas y envía a la GPU 3, y así sucesivamente.

**Lo bueno:** Comunicación mínima entre GPUs -- solo las activaciones en los límites de capa, que son pequeñas comparadas con los gradientes o los pesos. Funciona entre nodos porque los requisitos de ancho de banda son bajos.

**Lo malo:** Burbujas del pipeline. Cuando la GPU 4 está calculando el pase hacia adelante del micro-batch 1, las GPUs 1, 2 y 3 están inactivas (ya enviaron su parte). Durante el pase hacia atrás, el patrón se invierte. Con pipelining ingenuo, la utilización de la GPU es de solo 1/N para N etapas de pipeline.

**GPipe y PipeDream** resuelven el problema de las burbujas dividiendo el batch en micro-batches. La GPU 1 empieza con el micro-batch 2 tan pronto termina el forward del micro-batch 1. Esto solapa el cómputo entre las etapas del pipeline. Con M micro-batches y N etapas, la fracción de burbuja baja a (N-1)/M. Usa M=16 micro-batches con N=4 etapas y la burbuja es 3/16 = 18.75% de tiempo inactivo.

### FSDP: Fully Sharded Data Parallel

FSDP combina la escalabilidad del paralelismo de datos con la eficiencia de memoria del sharding. En lugar de que cada GPU guarde una copia completa del modelo, cada GPU guarda solo 1/N de los parámetros, los gradientes y los estados del optimizador.

Antes del pase hacia adelante de una capa, FSDP ejecuta un **all-gather** para reunir los parámetros completos de todas las GPUs en la memoria de cada GPU. Después del pase hacia adelante, cada GPU descarta los parámetros no locales. Durante el backward, el all-gather se ejecuta de nuevo para reconstruir los parámetros y calcular gradientes. Tras el pase hacia atrás, un **reduce-scatter** distribuye los shards de gradientes de modo que cada GPU solo almacena 1/N de los gradientes.

**La matemática para un modelo de 70B en 8 GPUs:**

| Componente | Sin FSDP | Con FSDP |
|-----------|-------------|-----------|
| Pesos (FP16) | 140 GB por GPU | 17.5 GB por GPU |
| Estados de Adam (FP32) | 560 GB por GPU | 70 GB por GPU |
| Gradientes (FP16) | 140 GB por GPU | 17.5 GB por GPU |
| **Total** | **840 GB por GPU** | **105 GB por GPU** |

Sin FSDP, no puedes meter un modelo de 70B en una sola GPU de 80GB. Con FSDP en 8 GPUs, cada GPU usa 105GB -- espera, eso todavía no cabe. Necesitas al menos 16 GPUs para bajar de 80GB por GPU, o combinar FSDP con activation checkpointing (recalcular las activaciones durante el backward en lugar de almacenarlas).

El costo de comunicación es mayor que el del paralelismo de datos vanilla debido al all-gather antes de cada capa. Pero el ahorro de memoria vuelve posibles ejecuciones de entrenamiento antes imposibles.

```mermaid
graph TD
    subgraph FSDP["FSDP: Fully Sharded Data Parallel (4 GPUs)"]
        direction TB
        S["Modelo: 4 capas, con sharding"]

        subgraph GPU1["GPU 1"]
            G1S["Shard: 1/4 de parámetros\n1/4 del optimizador\n1/4 de gradientes"]
        end
        subgraph GPU2["GPU 2"]
            G2S["Shard: 1/4 de parámetros\n1/4 del optimizador\n1/4 de gradientes"]
        end
        subgraph GPU3["GPU 3"]
            G3S["Shard: 1/4 de parámetros\n1/4 del optimizador\n1/4 de gradientes"]
        end
        subgraph GPU4["GPU 4"]
            G4S["Shard: 1/4 de parámetros\n1/4 del optimizador\n1/4 de gradientes"]
        end

        AG["All-Gather\n(reunir los parámetros completos\nantes de cada capa)"]
        FW["Pase hacia adelante\n(parámetros completos temporalmente)"]
        RS["Reduce-Scatter\n(distribuir los shards de gradientes\ntras el pase hacia atrás)"]

        S --> GPU1
        S --> GPU2
        S --> GPU3
        S --> GPU4
        GPU1 --> AG
        GPU2 --> AG
        GPU3 --> AG
        GPU4 --> AG
        AG --> FW
        FW --> RS
    end

    style G1S fill:#1a1a2e,stroke:#0f3460,color:#fff
    style G2S fill:#1a1a2e,stroke:#0f3460,color:#fff
    style G3S fill:#1a1a2e,stroke:#0f3460,color:#fff
    style G4S fill:#1a1a2e,stroke:#0f3460,color:#fff
    style AG fill:#1a1a2e,stroke:#e94560,color:#fff
    style FW fill:#1a1a2e,stroke:#51cf66,color:#fff
    style RS fill:#1a1a2e,stroke:#e94560,color:#fff
```

### DeepSpeed ZeRO

ZeRO de DeepSpeed (Zero Redundancy Optimizer) es conceptualmente idéntico a FSDP pero fue desarrollado de forma independiente por Microsoft. Define tres etapas, cada una con un sharding más agresivo:

| Etapa | Sharding | Ahorro de memoria | Comunicación |
|-------|--------|---------------|---------------|
| ZeRO-1 | Solo estados del optimizador | ~4x de reducción | Igual que el paralelismo de datos |
| ZeRO-2 | + Gradientes | ~8x de reducción | Un poco más |
| ZeRO-3 | + Parámetros | ~Nx de reducción (N GPUs) | All-gather por capa |

ZeRO-3 es equivalente a FSDP. El nombre es distinto, el mecanismo es el mismo. PyTorch añadió FSDP como implementación nativa después de que DeepSpeed demostrara el concepto.

DeepSpeed también introdujo ZeRO-Offload (descargar los estados del optimizador a la RAM de CPU, que es más barata y mayor) y ZeRO-Infinity (descargar a SSDs NVMe). Esto cambia velocidad de cómputo por capacidad de memoria -- las operaciones descargadas son más lentas pero liberan memoria de GPU.

### Entrenamiento en Precisión Mixta

El entrenamiento moderno usa múltiples formatos de punto flotante simultáneamente:

- **Pase hacia adelante**: FP16 o BF16 (16 bits). La mitad de memoria que FP32. Los matmuls corren 2x más rápido en tensor cores.
- **Pesos maestros**: FP32 (32 bits). Mantenidos por el optimizador para precisión numérica durante las actualizaciones de pesos.
- **Escalado de pérdida**: Multiplica la pérdida por una constante grande antes del pase hacia atrás para evitar que los gradientes en FP16 hagan underflow hasta cero. Divide entre la misma constante antes del paso del optimizador.

BF16 (Brain Float 16) tiene el mismo rango de exponente que FP32 (8 bits de exponente) pero precisión reducida (7 bits de mantisa frente a los 23 de FP32). Rara vez necesita escalado de pérdida porque puede representar el mismo rango de valores. FP16 tiene 5 bits de exponente y 10 bits de mantisa -- puede representar valores de grano fino pero sufre overflow/underflow en magnitudes extremas.

Las TPU de Google usan BF16 de forma nativa. Las A100 y H100 de NVIDIA soportan tanto FP16 como BF16. La industria se ha movido en gran medida a BF16 porque elimina los dolores de cabeza del escalado de pérdida.

**Comparación de memoria para un modelo de 7B:**

| Precisión | Pesos | Optimizador | Gradientes | Total |
|-----------|---------|-----------|-----------|-------|
| FP32 en todo | 28 GB | 56 GB | 28 GB | 112 GB |
| Mixta (BF16 + maestro en FP32) | 14 GB | 56 GB | 14 GB | 84 GB |

La precisión mixta ahorra 28GB en este modelo. Los estados del optimizador se quedan en FP32 de todas formas -- ahí es donde se va la mayor parte de la memoria.

### Megatron-LM y Paralelismo 3D

El entrenamiento real a gran escala combina los tres paralelismos:

- **Paralelismo de datos** entre grupos de nodos (escalar el batch size)
- **Paralelismo de tensores** dentro de un nodo (dividir capas entre 8 GPUs)
- **Paralelismo de pipeline** entre nodos (dividir grupos de capas entre máquinas)

Llama 3 405B en 16,384 H100:
- paralelismo de tensores a 8 vías dentro de cada nodo (8 GPUs por nodo)
- paralelismo de pipeline a 16 vías entre nodos (16 etapas de pipeline)
- paralelismo de datos a 128 vías en la dimensión restante (16,384 / 8 / 16 = 128)

Esta descomposición 3D (8 x 16 x 128 = 16,384) es así como se escala a miles de GPUs. Cada GPU ve un shard de datos distinto (paralelo de datos), guarda una porción de cada capa (paralelo de tensores) y calcula un conjunto distinto de capas (paralelo de pipeline).

DeepSeek V3 tomó un enfoque distinto. Su arquitectura Mixture of Experts activa solo 37B de 671B parámetros por token. Esto significa que cada GPU solo necesita calcular (y almacenar activaciones de) los parámetros activos. Entrenaron en 2,048 GPUs H800 -- menos de 1/8 de la cantidad de GPUs de Meta -- por $5.6M vs Meta's estimated $100M.

```mermaid
graph TD
    subgraph ThreeD["Paralelismo 3D (Llama 3 405B)"]
        direction TB
        subgraph DP["Paralelismo de datos (128 vías) · divide el lote en 128 grupos"]
            subgraph PP["Paralelismo de pipeline (16 vías) · capas en 16 etapas"]
                subgraph TP["Paralelismo de tensores (8 vías) · capa en 8 GPUs"]
                    G1["GPU 1\nShard de las capas 1-N"]
                    G2["GPU 2\nShard de las capas 1-N"]
                    G8["GPU 8\nShard de las capas 1-N"]
                end
            end
        end
    end

    N1["Total: 8 x 16 x 128 = 16.384 GPUs"]

    style G1 fill:#1a1a2e,stroke:#0f3460,color:#fff
    style G2 fill:#1a1a2e,stroke:#0f3460,color:#fff
    style G8 fill:#1a1a2e,stroke:#0f3460,color:#fff
    style N1 fill:#1a1a2e,stroke:#e94560,color:#fff
```

```figure
paged-kv-cache
```

## Constrúyelo

### Paso 1: Simular el Paralelismo de Datos

Divide un batch entre GPUs simuladas. Cada GPU calcula un pase hacia adelante sobre su shard. Promedia los "gradientes" (los simulamos como los valores de pérdida).

```python
import numpy as np

def simulate_data_parallelism(data, num_gpus, model_fn):
    batch_size = len(data)
    shard_size = batch_size // num_gpus
    remainder = batch_size % num_gpus

    gpu_losses = []
    gpu_gradients = []

    offset = 0
    for gpu_id in range(num_gpus):
        extra = 1 if gpu_id < remainder else 0
        shard = data[offset:offset + shard_size + extra]
        offset += shard_size + extra

        loss, grad = model_fn(shard)
        gpu_losses.append(loss)
        gpu_gradients.append(grad)

    avg_loss = np.mean(gpu_losses)
    avg_gradient = np.mean(gpu_gradients, axis=0)

    return avg_loss, avg_gradient
```

La operación all-reduce (promediar gradientes) es la única comunicación del paralelismo de datos. En la práctica, esto usa la biblioteca NCCL en GPUs de NVIDIA, que implementa el ring all-reduce: cada GPU envía 1/N de sus gradientes a su vecina, recibe 1/N de la otra vecina, y tras N-1 pasos cada GPU tiene el promedio completo. Volumen total de comunicación: 2 x gradient_size x (N-1)/N, acercándose a 2x el tamaño del gradiente para N grande.

### Paso 2: Simular el Paralelismo de Tensores

Divide una matriz de pesos entre GPUs. Cada GPU calcula una multiplicación de matrices parcial. Combina los resultados.

```python
def simulate_tensor_parallelism(input_data, weight_matrix, num_gpus):
    d_in, d_out = weight_matrix.shape
    assert d_out % num_gpus == 0, f"d_out {d_out} not divisible by num_gpus {num_gpus}"
    shard_size = d_out // num_gpus

    partial_results = []
    for gpu_id in range(num_gpus):
        start = gpu_id * shard_size
        end = start + shard_size
        weight_shard = weight_matrix[:, start:end]

        partial = input_data @ weight_shard
        partial_results.append(partial)

    full_output = np.concatenate(partial_results, axis=-1)

    direct_output = input_data @ weight_matrix
    error = np.abs(full_output - direct_output).max()

    return full_output, error
```

El error debería ser exactamente cero (o el epsilon de la máquina). El paralelismo de tensores es matemáticamente exacto -- produce el mismo resultado que calcular el matmul completo en una GPU. La división es a lo largo de la dimensión de salida, así que cada GPU produce un bloque de columnas distinto, y la concatenación reconstruye el resultado completo.

Para las capas lineales con paralelismo por columnas (dividir la dimensión de salida), concatenas. Para las de paralelismo por filas (dividir la dimensión de entrada), sumas. En una FFN de un transformer, la primera lineal (expandir) usa paralelismo por columnas y la segunda lineal (contraer) usa paralelismo por filas. Esto evita un all-reduce entre las dos capas.

### Paso 3: Simular el Paralelismo de Pipeline

Divide las capas de un modelo entre GPUs virtuales. Muestra el problema de la burbuja, donde las primeras etapas quedan inactivas mientras las últimas calculan.

```python
def simulate_pipeline_parallelism(num_layers, num_stages, num_microbatches):
    layers_per_stage = num_layers // num_stages

    timeline = {}
    clock = 0

    for mb in range(num_microbatches):
        for stage in range(num_stages):
            start_time = max(
                timeline.get((stage, mb - 1, "fwd"), (0, 0))[1] if mb > 0 else 0,
                timeline.get((stage - 1, mb, "fwd"), (0, 0))[1] if stage > 0 else 0,
            )
            end_time = start_time + layers_per_stage
            timeline[(stage, mb, "fwd")] = (start_time, end_time)

    last_fwd_end = max(v[1] for v in timeline.values())

    for mb in range(num_microbatches - 1, -1, -1):
        for stage in range(num_stages - 1, -1, -1):
            deps = [last_fwd_end]
            if mb < num_microbatches - 1 and (stage, mb + 1, "bwd") in timeline:
                deps.append(timeline[(stage, mb + 1, "bwd")][1])
            if stage < num_stages - 1 and (stage + 1, mb, "bwd") in timeline:
                deps.append(timeline[(stage + 1, mb, "bwd")][1])
            start_time = max(deps)
            end_time = start_time + layers_per_stage
            timeline[(stage, mb, "bwd")] = (start_time, end_time)

    total_time = max(v[1] for v in timeline.values())
    compute_time = num_microbatches * num_stages * layers_per_stage * 2
    bubble_fraction = 1.0 - compute_time / (total_time * num_stages)

    return timeline, total_time, bubble_fraction
```

Con 4 etapas y 1 micro-batch, la fracción de burbuja es del 75% -- tres de cada cuatro GPUs inactivas en todo momento. Con 16 micro-batches, baja a unos 19%. El costo de eliminar las burbujas es memoria: debes almacenar activaciones de todos los micro-batches en curso simultáneamente.

### Paso 4: Calculadora de Memoria

Calcula los requisitos exactos de memoria para entrenar cualquier tamaño de modelo.

```python
def memory_calculator(
    params_billions,
    precision_bytes=2,
    optimizer="adam",
    num_gpus=1,
    sharding="none",
    sequence_length=2048,
    batch_size_per_gpu=1,
    hidden_dim=None,
    num_layers=None,
):
    params = params_billions * 1e9

    weight_memory = params * precision_bytes

    if optimizer == "adam":
        optimizer_memory = params * 4 * 2
    elif optimizer == "sgd":
        optimizer_memory = params * 4
    else:
        optimizer_memory = 0

    gradient_memory = params * precision_bytes

    total_no_activation = weight_memory + optimizer_memory + gradient_memory

    if hidden_dim and num_layers:
        activation_per_layer = (
            sequence_length * batch_size_per_gpu * hidden_dim * precision_bytes * 4
        )
        activation_memory = activation_per_layer * num_layers
    else:
        activation_memory = params * precision_bytes * 0.5

    if sharding == "fsdp" or sharding == "zero3":
        weight_memory /= num_gpus
        optimizer_memory /= num_gpus
        gradient_memory /= num_gpus
    elif sharding == "zero2":
        optimizer_memory /= num_gpus
        gradient_memory /= num_gpus
    elif sharding == "zero1":
        optimizer_memory /= num_gpus

    per_gpu_total = weight_memory + optimizer_memory + gradient_memory + activation_memory

    return {
        "params_billions": params_billions,
        "weights_gb": weight_memory / 1e9,
        "optimizer_gb": optimizer_memory / 1e9,
        "gradients_gb": gradient_memory / 1e9,
        "activations_gb": activation_memory / 1e9,
        "per_gpu_total_gb": per_gpu_total / 1e9,
        "total_across_gpus_gb": per_gpu_total * num_gpus / 1e9,
        "fits_on_80gb": per_gpu_total / 1e9 <= 80,
        "num_gpus": num_gpus,
        "sharding": sharding,
    }
```

Esta calculadora responde la pregunta que todo ingeniero de ML se hace: "¿Cuántas GPUs necesito?". Dale el tamaño del modelo y mira si cabe. Ajusta la estrategia de sharding hasta que el total por GPU baje de 80GB.

### Paso 5: Simulación de Precisión Mixta

Compara el uso de memoria entre el entrenamiento en FP32, FP16 y precisión mixta.

```python
def mixed_precision_comparison(params_billions):
    params = params_billions * 1e9

    fp32_weights = params * 4
    fp32_optimizer = params * 4 * 2
    fp32_gradients = params * 4
    fp32_total = fp32_weights + fp32_optimizer + fp32_gradients

    fp16_weights = params * 2
    fp16_master = params * 4
    fp16_optimizer = params * 4 * 2
    fp16_gradients = params * 2
    fp16_total = fp16_weights + fp16_master + fp16_optimizer + fp16_gradients

    mixed_weights = params * 2
    mixed_optimizer = params * 4 * 2
    mixed_gradients = params * 2
    mixed_total = mixed_weights + mixed_optimizer + mixed_gradients

    return {
        "fp32_total_gb": fp32_total / 1e9,
        "fp16_with_master_gb": fp16_total / 1e9,
        "mixed_bf16_gb": mixed_total / 1e9,
        "savings_vs_fp32": 1 - mixed_total / fp32_total,
    }
```

La mayor sorpresa para la mayoría: la precisión mixta no reduce la memoria a la mitad. Los estados del optimizador (el m y el v de Adam) se quedan en FP32 sin importar la precisión. Para un modelo de 7B, el entrenamiento en FP32 usa 112GB. La precisión mixta usa 84GB. Es una reducción de 25%, no de 50%. El optimizador domina.

## Úsalo

### Ejecutar Todas las Simulaciones

```python
def run_all_demos():
    print("=" * 70)
    print("DATA PARALLELISM SIMULATION")
    print("=" * 70)

    np.random.seed(42)
    data = np.random.randn(64, 32)
    weight = np.random.randn(32, 16)

    def model_fn(batch):
        output = batch @ weight
        loss = np.mean(output ** 2)
        grad = 2 * batch.T @ (batch @ weight) / len(batch)
        return loss, grad

    for n_gpus in [1, 2, 4, 8]:
        loss, grad = simulate_data_parallelism(data, n_gpus, model_fn)
        print(f"  {n_gpus} GPUs: loss={loss:.4f}, grad_norm={np.linalg.norm(grad):.4f}")

    print()
    print("=" * 70)
    print("TENSOR PARALLELISM SIMULATION")
    print("=" * 70)

    x = np.random.randn(4, 8192)
    W = np.random.randn(8192, 8192)

    for n_gpus in [1, 2, 4, 8]:
        output, error = simulate_tensor_parallelism(x, W, n_gpus)
        print(f"  {n_gpus} GPUs: output_shape={output.shape}, max_error={error:.2e}")

    print()
    print("=" * 70)
    print("PIPELINE PARALLELISM SIMULATION")
    print("=" * 70)

    for n_mb in [1, 4, 8, 16, 32]:
        _, total_t, bubble = simulate_pipeline_parallelism(32, 4, n_mb)
        print(f"  {n_mb:2d} micro-batches: total_time={total_t:4d}, bubble={bubble:.1%}")

    print()
    print("=" * 70)
    print("MEMORY CALCULATOR")
    print("=" * 70)

    configs = [
        (7, "none", 1),
        (7, "fsdp", 8),
        (70, "none", 1),
        (70, "fsdp", 8),
        (70, "fsdp", 16),
        (405, "fsdp", 64),
        (405, "fsdp", 128),
    ]

    print(f"  {'Model':>8} {'Sharding':>8} {'GPUs':>5} {'Per-GPU':>10} {'Fits 80GB':>10}")
    print("  " + "-" * 50)
    for params, shard, gpus in configs:
        result = memory_calculator(params, num_gpus=gpus, sharding=shard)
        fits = "Yes" if result["fits_on_80gb"] else "No"
        print(f"  {params:>6}B {shard:>8} {gpus:>5} {result['per_gpu_total_gb']:>8.1f}GB {fits:>10}")

    print()
    print("=" * 70)
    print("MIXED PRECISION COMPARISON")
    print("=" * 70)

    for params_b in [7, 13, 70, 405]:
        result = mixed_precision_comparison(params_b)
        print(f"  {params_b}B: FP32={result['fp32_total_gb']:.0f}GB, "
              f"Mixed BF16={result['mixed_bf16_gb']:.0f}GB, "
              f"Savings={result['savings_vs_fp32']:.0%}")
```

## Publícalo

Esta lección produce `outputs/prompt-distributed-training-planner.md` -- un prompt que recibe un tamaño de modelo y el hardware disponible, y luego produce un plan completo de entrenamiento distribuido: estrategia de paralelismo, presupuesto de memoria, sobrecarga de comunicación y rendimiento esperado.

## Ejercicios

1. Modifica la calculadora de memoria para incluir activation checkpointing. Con checkpointing, solo se almacenan activaciones en cada K-ésima capa (típicamente K=1, es decir, recalcular todas). Muestra el tradeoff memoria-cómputo: ¿cuánta memoria ahorra el checkpointing, y cuánto ralentiza el entrenamiento (aproximadamente 33% más de cómputo con checkpointing completo)?

2. Extiende la simulación de paralelismo de pipeline para implementar el esquema 1F1B (un forward, un backward) que usa PipeDream. Compara la fracción de burbuja contra el esquema ingenuo para 4 etapas y 8 micro-batches. El esquema 1F1B debería tener una memoria pico menor porque inicia los pases hacia atrás antes.

3. Implementa un simulador de acumulación de gradientes. En lugar de hacer all-reduce después de cada micro-batch, acumula gradientes localmente durante K pasos, y luego haz el all-reduce. Muestra cómo esto reduce la comunicación K veces pero produce gradientes finales idénticos (y por tanto un entrenamiento idéntico).

4. Construye un estimador de costos. Dado un tamaño de modelo, un número objetivo de tokens, un tipo de GPU (A100 a $2/hr, H100 at $3.50/hora) y una estrategia de paralelismo, estima el costo total de entrenamiento en dólares. Valida contra costos conocidos: según reportes, Llama 3 405B costó ~$100M, DeepSeek V3 cost ~$5.6M.

5. Añade ZeRO-Offload a la calculadora de memoria. Asume que la RAM de CPU es de 512GB por nodo y el NVMe es de 2TB. Muestra cómo descargar los estados del optimizador a la CPU permite entrenar un modelo de 70B en 4 GPUs en lugar de 16, al costo de pasos del optimizador 30-50% más lentos.

## Términos Clave

| Término | Lo que dice la gente | Lo que realmente significa |
|------|----------------|----------------------|
| Paralelismo de datos | "Copiar el modelo a cada GPU" | Cada GPU procesa un shard de datos distinto; los gradientes se promedian vía all-reduce después de cada paso |
| Paralelismo de tensores | "Dividir una capa entre GPUs" | Particionar las matrices de pesos para que cada GPU calcule parte del matmul; requiere una interconexión NVLink rápida |
| Paralelismo de pipeline | "Dividir las capas entre GPUs" | Cada GPU ejecuta un grupo distinto de capas; los datos fluyen por el pipeline con micro-batches para reducir las burbujas |
| FSDP | "Hacer shard de todo" | Fully Sharded Data Parallel -- cada GPU guarda 1/N de los pesos, gradientes y estados del optimizador; all-gather antes del cómputo |
| ZeRO | "La versión de FSDP de DeepSpeed" | Zero Redundancy Optimizer con 3 etapas: shard del optimizador (Etapa 1), + gradientes (Etapa 2), + parámetros (Etapa 3) |
| All-reduce | "Promediar entre GPUs" | Operación colectiva en la que cada GPU termina con la suma (o el promedio) de las entradas de todas las GPUs -- típicamente implementada como ring all-reduce |
| All-gather | "Recopilar de todas las GPUs" | Operación colectiva en la que cada GPU termina con la concatenación de los datos de todas las GPUs -- se usa en FSDP para reconstruir los parámetros completos |
| Reduce-scatter | "Sumar y distribuir" | Operación colectiva que reduce (suma) los datos y reparte bloques distintos entre distintas GPUs -- se usa en FSDP para el sharding de gradientes |
| Precisión mixta | "Entrenar en media precisión" | Usar FP16/BF16 para forward/backward y FP32 para los estados del optimizador -- ahorra ~25% de memoria, no 50%, porque el optimizador domina |
| Burbuja de pipeline | "Tiempo inactivo en el pipeline" | Fracción del tiempo en que las GPUs están inactivas esperando los datos de la etapa anterior -- se reduce usando más micro-batches |

## Lecturas Adicionales

- [Rajbhandari et al., 2020 -- "ZeRO: Memory Optimizations Toward Training Trillion Parameter Models"](https://arxiv.org/abs/1910.02054) -- el paper de DeepSpeed ZeRO que definió las tres etapas de sharding
- [Shoeybi et al., 2020 -- "Megatron-LM: Training Multi-Billion Parameter Language Models Using Model Parallelism"](https://arxiv.org/abs/1909.08053) -- el paralelismo de tensores de NVIDIA para transformers
- [Narayanan et al., 2021 -- "Efficient Large-Scale Language Model Training on GPU Clusters Using Megatron-LM"](https://arxiv.org/abs/2104.04473) -- paralelismo 3D que combina datos, tensores y pipeline
- [Zhao et al., 2023 -- "PyTorch FSDP: Experiences on Scaling Fully Sharded Data Parallel"](https://arxiv.org/abs/2304.11277) -- la implementación nativa de FSDP en PyTorch
- [Llama 3 Technical Report](https://arxiv.org/abs/2407.21783) -- entrenamiento en 16,384 GPUs con detalles del paralelismo 3D
- [DeepSeek-V3 Technical Report](https://arxiv.org/abs/2412.19437) -- cómo la arquitectura MoE reduce el costo de entrenamiento en un orden de magnitud