# Visión en tiempo real — Despliegue en el edge

> La inferencia en el edge es la disciplina de conseguir que un modelo con un 90 % de precisión corra a 30 fps en un dispositivo con 2 GB de RAM. Cada punto porcentual de precisión se intercambia por milisegundos de latencia.

**Tipo:** Aprender + Construir
**Lenguajes:** Python
**Prerrequisitos:** Fase 4 Lección 04 (Clasificación de imágenes), Fase 10 Lección 11 (Cuantización)
**Tiempo:** ~75 minutos

## Objetivos de aprendizaje

- Medir la latencia de inferencia, la memoria pico y el rendimiento de cualquier modelo de PyTorch, e interpretar el compromiso FLOPs / parámetros / latencia
- Cuantizar un modelo de visión a INT8 con la cuantización post-entrenamiento de PyTorch y verificar que la pérdida de precisión sea < 1 %
- Exportar a ONNX y compilar con ONNX Runtime o TensorRT; nombrar los tres fallos de exportación más comunes y sus soluciones
- Explicar cuándo elegir MobileNetV3, EfficientNet-Lite, ConvNeXt-Tiny o MobileViT ante una restricción de edge

## El problema

Un modelo de visión en tiempo de entrenamiento es un monstruo de coma flotante. 100M de parámetros, 10 GFLOPs por pase hacia adelante, 2 GB de VRAM. Nada de eso cabe en un teléfono, la unidad de infoentretenimiento de un coche, una cámara industrial o un dron. Llevar un sistema de visión a producción significa meter las mismas predicciones en un presupuesto 100 veces menor.

Tres controles hacen la mayor parte del trabajo: la elección del modelo (una arquitectura más pequeña con la misma receta), la cuantización (INT8 en lugar de FP32) y el runtime de inferencia (ONNX Runtime, TensorRT, Core ML, TFLite). Ajustarlos bien es la diferencia entre una demo que corre en una estación de trabajo y un producto que se vende en un módulo de cámara de 30 $.

Esta lección establece primero la disciplina de medición (no se puede optimizar lo que no se puede medir) y luego recorre los tres controles. El objetivo no es aprender cada runtime de edge, sino saber qué palancas existen y cómo verificar que cada una hace lo que crees.

## El concepto

### Los tres presupuestos

```mermaid
flowchart LR
    M["Modelo"] --> LAT["Latencia<br/>ms por imagen"]
    M --> MEM["Memoria<br/>pico MB"]
    M --> PWR["Energía<br/>mJ por inferencia"]

    LAT --> SHIP["Decisión de<br/>lanzar o no"]
    MEM --> SHIP
    PWR --> SHIP

    style LAT fill:#fecaca,stroke:#dc2626
    style MEM fill:#fef3c7,stroke:#d97706
    style PWR fill:#dbeafe,stroke:#2563eb
```

- **Latencia**: p50, p95, p99. Reportar solo el p50 (o la media) oculta el comportamiento de cola que importa en los sistemas de tiempo real.
- **Memoria pico**: el máximo que el dispositivo ve en algún momento, no el promedio en estado estacionario. Importa porque los OOM son fatales en plataformas embebidas.
- **Potencia / energía**: milijulios por inferencia en un dispositivo alimentado por batería. A menudo se aproxima como utilización de CPU/GPU * tiempo.

Una tabla de (modelo, latencia, memoria, precisión) es con la que se toma toda decisión de edge. Cada celda se mide en el dispositivo objetivo, no en la estación de trabajo.

### Disciplina de medición

Tres reglas que todo perfilado de edge debería seguir:

1. **Calienta** el modelo con 5-10 pases hacia adelante ficticios antes de medir. Las cachés frías y la compilación JIT producen cifras iniciales no representativas.
2. **Sincroniza** las cargas de trabajo de GPU con `torch.cuda.synchronize()` antes y después del bloque cronometrado. Sin esto mides el despacho de kernels, no la ejecución de kernels.
3. **Fija los tamaños de entrada** a la resolución de producción. La latencia en 224x224 no es la latencia en 512x512.

### FLOPs como proxy

Los FLOPs (operaciones de coma flotante por inferencia) son un proxy barato e independiente del dispositivo para la latencia. Útil para comparar arquitecturas, engañoso como tiempo de reloj absoluto. Un modelo con un 10 % más de FLOPs puede ser 2 veces más rápido en la práctica porque usa operaciones amigables con el hardware (las convoluciones depthwise compilan bien, las convoluciones grandes de 7x7 no).

Regla: usa FLOPs para la búsqueda de arquitecturas y la latencia en el dispositivo para las decisiones de despliegue.

### La cuantización en un párrafo

Reemplaza pesos y activaciones FP32 por INT8. El tamaño del modelo se reduce 4 veces, el ancho de banda de memoria se reduce 4 veces, el cómputo se reduce 2-4 veces en hardware con kernels INT8 (todos los SoC móviles modernos, todas las GPU de NVIDIA con Tensor Cores). La pérdida de precisión en tareas de visión es típicamente de 0,1-1 puntos porcentuales con cuantización estática post-entrenamiento.

Tipos:

- **Dinámica** — cuantiza los pesos a INT8, las activaciones se calculan en FP. Fácil, aceleración pequeña.
- **Estática (post-entrenamiento)** — cuantiza los pesos + calibra los rangos de activación en un pequeño conjunto de calibración. Mucho más rápida que la dinámica.
- **Entrenamiento consciente de la cuantización (QAT)** — simula la cuantización durante el entrenamiento para que el modelo aprenda a adaptarse a ella. Máxima precisión, requiere datos etiquetados.

Para visión, la cuantización estática post-entrenamiento aporta el 95 % del beneficio con el 5 % del esfuerzo. Usa QAT solo cuando la pérdida de precisión de la PTQ sea inaceptable.

### Poda y destilación

- **Poda** — elimina pesos poco importantes (por magnitud) o canales (estructurada). Funciona bien en modelos sobreparametrizados; es menos útil en arquitecturas ya compactas.
- **Destilación** — entrena a un estudiante pequeño para imitar los logits de un profesor grande. A menudo recupera la mayor parte de la precisión perdida al reducir el modelo. Es el estándar para los modelos de edge en producción.

### Los runtimes de inferencia

- **PyTorch eager** — lento, no sirve para despliegue. Úsalo solo para desarrollo.
- **TorchScript** — tecnología heredada. Sustituida por `torch.compile` y la exportación a ONNX.
- **ONNX Runtime** — el runtime neutral. CPU, CUDA, CoreML, TensorRT y OpenVINO tienen todos proveedores ONNX. Empieza aquí.
- **TensorRT** — el compilador de NVIDIA. La mejor latencia en GPU de NVIDIA (estación de trabajo y Jetson). Se integra con ONNX Runtime o funciona de forma independiente.
- **Core ML** — el runtime de Apple para iOS/macOS. Necesita `.mlmodel` o `.mlpackage`.
- **TFLite** — el runtime de Google para Android/ARM. Necesita `.tflite`.
- **OpenVINO** — el runtime de Intel para CPU/VPU. Necesita `.xml` + `.bin`.

En la práctica: exportar de PyTorch -> ONNX -> elegir el runtime para el destino. ONNX es la lingua franca.

### Selector de arquitecturas para edge

| Presupuesto | Modelo | Por qué |
|--------|-------|-----|
| < 3M de parámetros | MobileNetV3-Small | Compila en todas partes, buena línea base |
| 3-10M | EfficientNet-Lite-B0 | La mejor precisión por parámetro en TFLite |
| 10-20M | ConvNeXt-Tiny | La mejor precisión por parámetro, amigable con la CPU |
| 20-30M | MobileViT-S o EfficientViT | Transformer con precisión tipo ImageNet |
| 30-80M | Swin-V2-Tiny | Si el stack soporta atención por ventanas |

Cuantiza todos estos modelos a INT8 a menos que tengas una razón específica para no hacerlo.

```figure
cnn-param-count
```

## Constrúyelo

### Paso 1: Medir la latencia correctamente

```python
import time
import torch

def measure_latency(model, input_shape, device="cpu", warmup=10, iters=50):
    model = model.to(device).eval()
    x = torch.randn(input_shape, device=device)
    with torch.no_grad():
        for _ in range(warmup):
            model(x)
        if device == "cuda":
            torch.cuda.synchronize()
        times = []
        for _ in range(iters):
            if device == "cuda":
                torch.cuda.synchronize()
            t0 = time.perf_counter()
            model(x)
            if device == "cuda":
                torch.cuda.synchronize()
            times.append((time.perf_counter() - t0) * 1000)
    times.sort()
    return {
        "p50_ms": times[len(times) // 2],
        "p95_ms": times[int(len(times) * 0.95)],
        "p99_ms": times[int(len(times) * 0.99)],
        "mean_ms": sum(times) / len(times),
    }
```

Calienta, sincroniza, usa `time.perf_counter()`. Reporta percentiles, no solo la media.

### Paso 2: Conteo de parámetros y FLOPs

```python
def parameter_count(model):
    return sum(p.numel() for p in model.parameters())

def flops_estimate(model, input_shape):
    """
    Rough FLOP count for a conv/linear-only model. For production use `fvcore` or `ptflops`.
    """
    total = 0
    def conv_hook(m, inp, out):
        nonlocal total
        c_out, c_in, kh, kw = m.weight.shape
        h, w = out.shape[-2:]
        total += 2 * c_in * c_out * kh * kw * h * w
    def linear_hook(m, inp, out):
        nonlocal total
        total += 2 * m.in_features * m.out_features
    hooks = []
    for m in model.modules():
        if isinstance(m, torch.nn.Conv2d):
            hooks.append(m.register_forward_hook(conv_hook))
        elif isinstance(m, torch.nn.Linear):
            hooks.append(m.register_forward_hook(linear_hook))
    model.eval()
    with torch.no_grad():
        model(torch.randn(input_shape))
    for h in hooks:
        h.remove()
    return total
```

Para proyectos reales usa `fvcore.nn.FlopCountAnalysis` o `ptflops`; manejan correctamente todos los tipos de módulos.

### Paso 3: Cuantización estática post-entrenamiento

```python
def quantise_ptq(model, calibration_loader, backend="x86"):
    import torch.ao.quantization as tq
    model = model.eval().cpu()
    model.qconfig = tq.get_default_qconfig(backend)
    tq.prepare(model, inplace=True)
    with torch.no_grad():
        for x, _ in calibration_loader:
            model(x)
    tq.convert(model, inplace=True)
    return model
```

Tres pasos: configurar, preparar (insertar observadores), calibrar con datos reales y convertir (fusionar + cuantizar). Requiere que el modelo esté fusionado (`Conv -> BN -> ReLU` -> `ConvBnReLU`), de lo que se encarga `torch.ao.quantization.fuse_modules`.

### Paso 4: Exportar a ONNX

```python
def export_onnx(model, sample_input, path="model.onnx"):
    model = model.eval()
    torch.onnx.export(
        model,
        sample_input,
        path,
        input_names=["input"],
        output_names=["output"],
        dynamic_axes={"input": {0: "batch"}, "output": {0: "batch"}},
        opset_version=17,
    )
    return path
```

`opset_version=17` es la opción por defecto segura en 2026. `dynamic_axes` permite ejecutar el modelo ONNX con un tamaño de batch arbitrario.

### Paso 5: Benchmark y comparación de regímenes

```python
import torch.nn as nn
from torchvision.models import mobilenet_v3_small

def compare_regimes():
    model = mobilenet_v3_small(weights=None, num_classes=10)
    params = parameter_count(model)
    flops = flops_estimate(model, (1, 3, 224, 224))
    lat_fp32 = measure_latency(model, (1, 3, 224, 224), device="cpu")
    print(f"FP32 MobileNetV3-Small: {params:,} params  {flops/1e9:.2f} GFLOPs  "
          f"p50={lat_fp32['p50_ms']:.2f}ms  p95={lat_fp32['p95_ms']:.2f}ms")
```

Ejecuta la misma función con `resnet50`, `efficientnet_v2_s` y `convnext_tiny` y tendrás la tabla comparativa que necesitas para tomar la decisión de despliegue.

## Úsalo

Los stacks de producción convergen en uno de tres caminos:

- **Web / serverless**: PyTorch -> ONNX -> ONNX Runtime (proveedor de CPU o CUDA). El más fácil, suficiente para la mayoría.
- **Edge de NVIDIA (Jetson, servidor con GPU)**: PyTorch -> ONNX -> TensorRT. La mejor latencia, el mayor esfuerzo de ingeniería.
- **Móvil**: PyTorch -> ONNX -> Core ML (iOS) o TFLite (Android). Cuantiza antes de exportar.

Para medir, `torch-tb-profiler`, `nvprof` / `nsys` y Instruments en macOS dan desgloses capa por capa. `benchmark_app` (OpenVINO) y `trtexec` (TensorRT) dan números con una CLI independiente.

## Sácalo a producción

Esta lección produce:

- `outputs/prompt-edge-deployment-planner.md` — un prompt que elige backbone, estrategia de cuantización y runtime según el dispositivo objetivo y el SLA de latencia.
- `outputs/skill-latency-profiler.md` — una skill que escribe un script completo de benchmarking de latencia con warmup, sincronización, percentiles y seguimiento de memoria.

## Ejercicios

1. **(Fácil)** Mide la latencia p50 de `resnet18`, `mobilenet_v3_small`, `efficientnet_v2_s` y `convnext_tiny` a 224x224 en CPU. Reporta la tabla e identifica qué arquitectura tiene la mejor precisión por ms.
2. **(Media)** Aplica cuantización estática post-entrenamiento a `mobilenet_v3_small`. Reporta la latencia FP32 frente a INT8 y la pérdida de precisión en un subconjunto reservado de CIFAR-10 o similar.
3. **(Difícil)** Exporta `convnext_tiny` a ONNX, ejecútalo con `onnxruntime` usando el `CPUExecutionProvider` y compara la latencia con la línea base de PyTorch eager. Identifica la primera capa donde ONNX Runtime es más rápido y explica por qué.

## Términos clave

| Término | Lo que dice la gente | Lo que significa en realidad |
|------|----------------|----------------------|
| Latencia | "Qué tan rápido" | Tiempo desde la entrada hasta la salida; percentiles p50/p95/p99, no la media |
| FLOPs | "Tamaño del modelo" | Operaciones de coma flotante por pase hacia adelante; proxy aproximado del costo de cómputo |
| Cuantización INT8 | "8 bits" | Reemplaza pesos/activaciones FP32 por enteros de 8 bits; ~4 veces más pequeño, 2-4 veces más rápido |
| PTQ | "Cuantización post-entrenamiento" | Cuantiza un modelo entrenado sin reentrenar; fácil, por lo general suficiente |
| QAT | "Entrenamiento consciente de la cuantización" | Simula la cuantización durante el entrenamiento; máxima precisión, requiere datos etiquetados |
| ONNX | "El formato neutral" | Formato de intercambio de modelos compatible con todos los runtimes de inferencia habituales |
| TensorRT | "Compilador de NVIDIA" | Compila ONNX en un motor optimizado para GPU de NVIDIA |
| Destilación | "Profesor -> estudiante" | Entrena un modelo pequeño para imitar los logits de un modelo grande; recupera la mayor parte de la precisión perdida |

## Lecturas adicionales

- [EfficientNet (Tan & Le, 2019)](https://arxiv.org/abs/1905.11946) — escalado compuesto para arquitecturas eficientes
- [MobileNetV3 (Howard et al., 2019)](https://arxiv.org/abs/1905.02244) — arquitectura mobile-first con h-swish y squeeze-excite
- [Accelerating Inference Up to 6x Faster in PyTorch with Torch-TensorRT (NVIDIA)](https://developer.nvidia.com/blog/accelerating-inference-up-to-6x-faster-in-pytorch-with-torch-tensorrt/) — cómo obtener realmente las cifras de rendimiento del artículo
- [Documentación de ONNX Runtime](https://onnxruntime.ai/docs/) — cuantización, optimización de grafos, selección de proveedores