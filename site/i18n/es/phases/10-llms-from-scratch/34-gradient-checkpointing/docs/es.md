# Gradient Checkpointing y recomputación de activaciones

> El backprop guarda todas las activaciones intermedias. Con 70B de parámetros y contexto de 128K, eso son 3 TB de activaciones por rank. El checkpointing intercambia FLOPs por memoria: recomputar en lugar de guardar. La pregunta es qué segmentos descartar, y la respuesta no es "todos".

**Tipo:** Construir
**Lenguajes:** Python (con numpy, torch opcional)
**Prerrequisitos:** Fase 10 Lección 04 (Mini-GPT de preentrenamiento), Fase 10 Lección 05 (Escalado y distribuido)
**Tiempo:** ~70 minutos

## El problema

Entrenar un Transformer almacena, para cada capa, las entradas de cada operación que se deriva en el backward: las entradas de la atención, las proyecciones Q/K/V, la salida del softmax, las entradas de la FFN, las salidas de las normas y el residual stream. Para una capa con tamaño oculto `d`, longitud de secuencia `L`, batch `B`, esto es del orden de `12 * B * L * d` floats por capa.

Para `d=8192, L=8192, B=1`, eso son unos 805M de valores, o 1,6 GB/capa en BF16. Un modelo de 64 capas tiene unos 103 GB de activaciones, y eso es antes de multiplicar por el tamaño de microbatch, antes de añadir los intermedios del attention-softmax (`L^2` por cabeza) y antes de tener en cuenta las copias parciales del paralelismo de tensores.

La factura tiene dos caras: los pesos en BF16 más el estado del optimizador quizá quepan en 80GB, pero las activaciones te hacen pasarte. El gradient checkpointing (también llamado recomputación de activaciones) es la solución estándar. Descarta la mayoría de las activaciones; rehaz el forward durante el backward para recuperarlas. Coste: FLOPs extra. Beneficio: la memoria baja según la proporción entre los segmentos de checkpoint y el total de capas.

Hecho de forma ingenua, el checkpointing cuesta aproximadamente un 33% más de FLOPs de forward por paso. Hecho bien —checkpointing selectivo según la "selección inteligente" de Korthikanti et al.— ahorras 5x de memoria por menos de un 5% de sobrecarga de FLOPs. Y con matmuls en FP8, offload de FSDP y MoE con paralelismo de expertos esto importa de verdad: no puedes permitirte ni la memoria ni el cómputo desperdiciado.

## El concepto

### Lo que el backward realmente necesita

`output = layer(input)`. El backward necesita `grad_input` y `grad_params`. Para calcularlos requiere:

- `input` (para calcular `grad_params = input.T @ grad_output` en las capas lineales)
- algunos intermedios de derivadas de activaciones (la derivada de ReLU/GELU/softmax depende del valor de la activación)

El forward guarda todo esto automáticamente en el grafo de autograd. Cada `tensor.retain_grad()` y cada operación que necesita su entrada conserva una referencia.

### Checkpointing completo ingenuo

Divide la red en `N` segmentos. Durante el forward, guarda solo la *entrada* de cada segmento. Cuando el backward necesita los intermedios, vuelve a ejecutar el forward del segmento para materializarlos y luego deriva.

Ejemplo: un Transformer de 32 capas dividido en 32 segmentos de 1 capa cada uno.

- Memoria: 32 entradas de capa (pequeño) frente a 32 * (volumen de activaciones por capa) (enorme).
- Cómputo extra: 1 forward adicional por segmento, es decir, ~33% más de FLOPs de forward en total (como el backward es 2x el forward, el paso completo pasa a ser 1 + 1 + 2 = 4 unidades en lugar de 1 + 2 = 3).

Esta es la receta original de Chen et al. 2016: un checkpoint cada `sqrt(L)` capas para equilibrar memoria y cómputo. Para $L=64$, eso son 8 checkpoints.

### Checkpointing selectivo (Korthikanti 2022)

No todas las activaciones cuestan lo mismo. La salida del attention softmax es `B*L*L*heads` y crece *cuadráticamente* con la longitud de secuencia. La activación oculta de la FFN es `B*L*4d` y crece linealmente. En secuencias largas el softmax domina.

El checkpointing selectivo conserva las activaciones baratas de almacenar (proyecciones lineales, residuales) y recomputa solo las caras (la atención). Pagas unos FLOPs mínimos por recomputar, pero te ahorras la memoria de $O(L^2)$.

Megatron-Core lo implementa como recomputación de activaciones "selectiva". Se usa en la mayoría de las ejecuciones de entrenamiento frontera de 2024+.

### Offload

Alternativa a recomputar: enviar las activaciones a la RAM de la CPU entre el forward y el backward. Requiere ancho de banda PCIe; es beneficioso cuando el ancho de banda ocioso supera el coste de la rematerialización. Las estrategias mixtas son habituales: checkpoint de algunas capas, offload de otras.

FSDP2 trae el offload como opción de primera clase. El offload destaca cuando la GPU está limitada por memoria pero la transferencia CPU-GPU tiene margen.

### Modelo de coste de recomputación

FLOPs por paso con checkpointing ingenuo cada `k` capas de un total de `L`:

```
flops_fwd_normal = L * f_layer
flops_bwd_normal = 2 * L * f_layer
flops_total_normal = 3 * L * f_layer

flops_fwd_ckpt = L * f_layer
flops_recompute = L * f_layer  # un forward extra por capa in the segment
flops_bwd_ckpt = 2 * L * f_layer
flops_total_ckpt = 4 * L * f_layer
overhead = 4 / 3 - 1 = 0.33 = 33%
```

Con el checkpointing selectivo recomputas solo el kernel de atención, no toda la capa:

```
flops_recompute_selective = L * f_attention ~= L * f_layer * 0.15
overhead_selective = (3 + 0.15) / 3 - 1 = 0.05 = 5%
```

### Modelo de ahorro de memoria

Volumen de activaciones por capa: `A`. Para `L` capas, memoria total de activaciones: `L * A`.

Checkpoint completo (tamaño de segmento 1): guardar solo `L * input_volume` (~`L * 1/10 A` para un Transformer estándar). Ahorra ~`9 * L * A * 1/10`.

Checkpoint cada `k` capas: guardar `L/k * A` más el equivalente a `k-1` capas dentro del segmento activo.

Con `k = sqrt(L)`, la memoria y el coste de recomputación escalan ambos con `sqrt(L)` — el compromiso óptimo para capas de coste uniforme.

### Cuándo no hacer checkpoint

- Las capas más internas de una etapa de pipeline que ya están en curso. Tienen que terminar de todos modos.
- La primera y la última capa si dominan el cómputo de la etapa (poco habitual en Transformers).
- Los kernels de atención que ya usan FlashAttention — Flash ya recomputa el softmax rápido, así que añadir checkpointing a nivel de capa aporta muy poco encima.

### Patrones de implementación

1. **Envoltorio de función:** envolver un segmento en `torch.utils.checkpoint.checkpoint(fn, input)`. PyTorch guarda solo `input` y recomputa todo lo demás en el backward.

2. **Basado en decoradores:** etiquetar capas como checkpointeables; el trainer decide en tiempo de configuración qué segmentos se envuelven.

3. **Recomputación manual explícita:** escribir el backward a mano, llamando a una `recompute_forward` personalizada que duplica el forward con la entrada almacenada.

Los tres dan el mismo resultado funcional. Los envoltorios son el patrón estándar.

### Interacción con TP / PP / FP8

- **Paralelismo de tensores:** las entradas de los checkpoints deben volver a reunirse (gather) o redistribuirse (rescatter) al recomputar; gestiona el coste de comunicación.
- **Paralelismo de pipeline:** el patrón típico es hacer checkpoint del forward de cada etapa de pipeline para que los microbatches en orden inverso puedan reutilizar la memoria de activaciones.
- **Recomputación FP8:** los historiales de amax actualizados durante la recomputación deben coincidir con los del forward original, o la escala FP8 se desvía. La mayoría de los frameworks hacen snapshot de la escala.

```figure
activation-recompute
```

## Constrúyelo

### Paso 1: Un modelo de juguete con segmentos

```python
import numpy as np


def linear_forward(x, w, b):
    return x @ w + b


def relu(x):
    return np.maximum(x, 0)


def layer_forward(x, w1, b1, w2, b2):
    h = relu(linear_forward(x, w1, b1))
    return linear_forward(h, w2, b2)


def model_forward(x, params):
    activations = [x]
    h = x
    for w1, b1, w2, b2 in params:
        h = layer_forward(h, w1, b1, w2, b2)
        activations.append(h)
    return h, activations
```

### Paso 2: Backward ingenuo que necesita todas las activaciones

```python
def model_backward(grad_output, activations, params):
    grads = [None] * len(params)
    g = grad_output
    for i in range(len(params) - 1, -1, -1):
        w1, b1, w2, b2 = params[i]
        x_in = activations[i]
        h_pre = linear_forward(x_in, w1, b1)
        h = relu(h_pre)
        gh = g @ w2.T
        gw2 = h.T @ g
        gb2 = g.sum(axis=0)
        g_pre = gh * (h_pre > 0)
        gx = g_pre @ w1.T
        gw1 = x_in.T @ g_pre
        gb1 = g_pre.sum(axis=0)
        grads[i] = (gw1, gb1, gw2, gb2)
        g = gx
    return g, grads
```

### Paso 3: Memoria con checkpoint cada k

```python
def model_forward_checkpointed(x, params, k=4):
    saved_inputs = [x]
    h = x
    for i, (w1, b1, w2, b2) in enumerate(params):
        h = layer_forward(h, w1, b1, w2, b2)
        if (i + 1) % k == 0:
            saved_inputs.append(h)
    return h, saved_inputs


def model_backward_checkpointed(grad_output, saved_inputs, params, k=4):
    grads = [None] * len(params)
    g = grad_output
    segments = [(j * k, min((j + 1) * k, len(params))) for j in range(len(saved_inputs))]
    for seg_idx in range(len(saved_inputs) - 1, -1, -1):
        start, end = segments[seg_idx]
        if start >= end:
            continue
        x_in = saved_inputs[seg_idx]
        _, seg_acts = model_forward(x_in, params[start:end])
        g, seg_grads = model_backward(g, seg_acts, params[start:end])
        for j, gr in enumerate(seg_grads):
            grads[start + j] = gr
    return g, grads
```

### Paso 4: Modelo de coste

```python
def checkpoint_cost(n_layers, segment_size, flops_per_layer=1.0):
    fwd = n_layers * flops_per_layer
    recompute = n_layers * flops_per_layer
    bwd = 2 * n_layers * flops_per_layer
    return {
        "fwd": fwd,
        "recompute": recompute,
        "bwd": bwd,
        "total": fwd + recompute + bwd,
        "overhead_vs_no_ckpt": (fwd + recompute + bwd) / (fwd + bwd) - 1.0,
    }


def selective_checkpoint_cost(n_layers, attention_fraction=0.15,
                              flops_per_layer=1.0):
    fwd = n_layers * flops_per_layer
    recompute = n_layers * attention_fraction * flops_per_layer
    bwd = 2 * n_layers * flops_per_layer
    return {
        "fwd": fwd,
        "recompute": recompute,
        "bwd": bwd,
        "total": fwd + recompute + bwd,
        "overhead_vs_no_ckpt": (fwd + recompute + bwd) / (fwd + bwd) - 1.0,
    }
```

### Paso 5: Estimador de memoria

```python
def activation_memory_mb(n_layers, hidden=8192, seq=8192,
                        batch=1, bytes_per_value=2):
    per_layer = 12 * batch * seq * hidden * bytes_per_value
    return n_layers * per_layer / 1e6


def memory_after_checkpoint(n_layers, segment_size, hidden=8192,
                           seq=8192, batch=1, bytes_per_value=2):
    n_seg = max(1, n_layers // segment_size)
    saved = (n_seg + segment_size) * 1 * batch * seq * hidden * bytes_per_value
    return saved / 1e6
```

### Paso 6: Tamaño óptimo de segmento

```python
def optimal_segment(n_layers):
    return int(round(np.sqrt(n_layers)))
```

### Paso 7: Decisión de checkpoint selectivo

```python
def should_recompute(layer_type, activation_bytes, recompute_flops_ratio):
    if layer_type == "attention" and activation_bytes > 100 * 1e6:
        return True
    if layer_type == "ffn" and activation_bytes > 500 * 1e6:
        return recompute_flops_ratio < 0.1
    return False
```

## Úsalo

- **torch.utils.checkpoint**: `from torch.utils.checkpoint import checkpoint` — el envoltorio canónico en PyTorch. Envuelve una función; guarda solo las entradas y recomputa en el backward.
- **Recomputación de activaciones de Megatron-Core**: soporta los modos `selective`, `full` y `block`. Estándar en el entrenamiento frontera de 2024+.
- **Offload en FSDP2**: `module.to_empty(device="cpu")` con `offload_policy` en FSDP2 hace shard de las activaciones a la CPU en lugar de recomputar.
- **DeepSpeed ZeRO-Offload**: offload a CPU para los estados del optimizador y las activaciones, complementando el checkpointing.

## Entrégalo

Esta lección produce `outputs/prompt-activation-recompute-policy.md` — un prompt que toma la configuración de tu modelo (layers, hidden, seq, batch) y la memoria de GPU disponible, y emite una política de recomputación por capa (none / selective / full / offload).

## Ejercicios

1. Verifica la corrección. Ejecuta `model_forward` + `model_backward` (activaciones completas) frente a `model_forward_checkpointed` + `model_backward_checkpointed` (segmentos). Los gradientes de los parámetros deben ser idénticos a la precisión de máquina.

2. Barre el tamaño de segmento `k` de 1 a `L`. Grafica la sobrecarga de FLOPs y la memoria. Encuentra el codo de la curva.

3. Implementa el checkpointing selectivo: guarda la entrada del módulo de atención pero no sus intermedios. Mide la sobrecarga de FLOPs frente al checkpointing de capa completa para un modelo de 32 capas con seq=8192.

4. Añade offload. Guarda las entradas de los segmentos en un "buffer de CPU" simulado (una lista aparte). Mide el "ancho de banda PCIe" como bytes/tiempo y encuentra el punto de equilibrio entre offload y recomputación.

5. Haz un benchmark de un Transformer real de PyTorch con y sin `torch.utils.checkpoint`. Mide la memoria (vía `torch.cuda.max_memory_allocated`) y el tiempo por paso.

## Términos clave

| Término | Lo que dice la gente | Lo que significa en realidad |
|------|----------------|----------------------|
| Gradient checkpointing | "Ahorrar memoria rehaciendo el forward" | Guardar solo las entradas de los segmentos; recomputar los intermedios durante el backward para obtener los tensores de soporte del gradiente |
| Recomputación de activaciones | "Lo mismo que el checkpointing" | El nombre con sabor a HPC de la misma técnica |
| Tamaño de segmento (k) | "Cuántas capas por checkpoint" | Número de capas cuyos intermedios se descartan y rematerializan juntos |
| Checkpointing selectivo | "El truco de Korthikanti" | Recomputar solo las activaciones caras de almacenar (el softmax de la atención); conservar las baratas |
| Checkpointing completo | "La versión ingenua" | Recomputar los intermedios de cada capa en cada segmento |
| Checkpointing por bloques | "De grano grueso" | Checkpoint de bloques completos del Transformer; la mayor granularidad |
| Sobrecarga de FLOPs | "El impuesto de cómputo" | FLOPs extra por paso = (FLOPs de recomputación) / (FLOPs de fwd + bwd); 33% ingenuo, 5% selectivo |
| Offload de activaciones | "Enviar a la CPU" | Mover las activaciones a la RAM de la CPU entre forward->backward; alternativa a recomputar |
| Regla sqrt-L | "El óptimo clásico" | Para capas de coste uniforme, el espaciado óptimo de checkpoints es de $\sqrt{L}$ capas |
| Volumen del attention-softmax | "El problema O(L^2)" | $L^2 \cdot \text{heads} \cdot \text{batch}$ floats; domina la memoria de activaciones en contextos largos |

## Lecturas adicionales

- [Chen et al., 2016 -- "Training Deep Nets with Sublinear Memory Cost"](https://arxiv.org/abs/1604.06174) -- el artículo original que formalizó el gradient checkpointing
- [Korthikanti et al., 2022 -- "Reducing Activation Recomputation in Large Transformer Models"](https://arxiv.org/abs/2205.05198) -- recomputación selectiva de activaciones y el análisis formal de costes
- [Pudipeddi et al., 2020 -- "Training Large Neural Networks with Constant Memory using a New Execution Algorithm"](https://arxiv.org/abs/2002.05645) -- enfoque alternativo de memoria constante mediante rematerialización en modo inverso
- [Ren et al., 2021 -- "ZeRO-Offload: Democratizing Billion-Scale Model Training"](https://arxiv.org/abs/2101.06840) -- offload de activaciones a escala
- [Documentación de torch.utils.checkpoint de PyTorch](https://pytorch.org/docs/stable/checkpoint.html) -- la API estándar
- [Documentación de recomputación de activaciones de Megatron Bridge](https://docs.nvidia.com/nemo/megatron-bridge/latest/training/activation-recomputation.html) -- modos selectivo, completo y por bloques