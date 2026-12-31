---
name: skill-latency-profiler
description: Escribe un script completo de medición de latencia con calentamiento, sincronización, percentiles y seguimiento de memoria
version: 1.0.0
phase: 4
lesson: 15
tags: [edge, deployment, profiling, benchmarking]
---

# Perfilador de latencia

Produce una medición de latencia disciplinada para cualquier modelo de PyTorch. Informes en los que cualquiera aguas abajo puede confiar de verdad.

## Cuándo usarlo

- Comparar varios backbones candidatos antes de elegir uno para desplegar.
- Antes y después de la cuantización o la poda.
- Después de un cambio de runtime (eager vs ONNX vs TensorRT).
- Generar un informe de preparación para el despliegue.

## Entradas

- `model`: `nn.Module` de PyTorch.
- `input_shape`: tupla como `(1, 3, 224, 224)`.
- `device`: `cpu` | `cuda` | `mps`.
- `warmup`: por defecto 10.
- `iters`: por defecto 100.

## Comprobaciones

### 1. Calentamiento
Ejecuta el modelo `warmup` veces sin cronometrar. Atrapa la compilación JIT de la primera pasada y los efectos de caché fría.

### 2. Sincronización
Para `cuda`, llama a `torch.cuda.synchronize()` antes y después de cada pasada cronometrada.
Para `mps`, llama a `torch.mps.synchronize()`.

### 3. Cronómetro
Usa `time.perf_counter()` para la medición de reloj de pared. Convierte a milisegundos.

### 4. Percentiles
Ordena la lista completa de tiempos. Informa de `p50, p90, p95, p99, mean, std`.

### 5. Memoria
Para `cuda`, llama a `torch.cuda.max_memory_allocated()` tras la ejecución y resta cualquier línea base.
Para `cpu`, usa `tracemalloc` o `psutil.Process().memory_info().rss` antes y después.

### 6. Barrido de tamaño de lote
Opcionalmente repite la medición para `batch_size in [1, 4, 16, 32]` para revelar los compromisos entre rendimiento y latencia.

## Plantilla de salida

```python
import time
import torch
import psutil, os

def profile(model, input_shape, device="cpu", warmup=10, iters=100):
    proc = psutil.Process(os.getpid())
    baseline_rss = proc.memory_info().rss / 1e6

    model = model.to(device).eval()
    x = torch.randn(input_shape, device=device)

    def sync():
        if device == "cuda":
            torch.cuda.synchronize()
        elif device == "mps":
            torch.mps.synchronize()

    with torch.no_grad():
        for _ in range(warmup):
            model(x)
        sync()
        if device == "cuda":
            torch.cuda.reset_peak_memory_stats()

        times = []
        for _ in range(iters):
            sync()
            t0 = time.perf_counter()
            model(x)
            sync()
            times.append((time.perf_counter() - t0) * 1000)

    times.sort()
    mean = sum(times) / len(times)
    std  = (sum((t - mean) ** 2 for t in times) / len(times)) ** 0.5

    def pct(p):
        idx = max(0, min(len(times) - 1, int(len(times) * p) - 1))
        return times[idx]

    report = {
        "p50_ms":  pct(0.50),
        "p90_ms":  pct(0.90),
        "p95_ms":  pct(0.95),
        "p99_ms":  pct(0.99),
        "mean_ms": mean,
        "std_ms":  std,
        "rss_mb":  proc.memory_info().rss / 1e6 - baseline_rss,
    }
    if device == "cuda":
        report["peak_cuda_mb"] = torch.cuda.max_memory_allocated() / 1e6

    return report
```

## Reglas

- Ejecuta siempre el calentamiento; nunca te fíes del tiempo de la primera pasada.
- Percentiles, no media: un solo valor atípico puede duplicar la media pero apenas mover el p50.
- Usa el mismo input_shape que en producción; la latencia a 224x224 no es la latencia a 384x384.
- Para CUDA, nunca omitas `torch.cuda.synchronize()`; los números no significan nada sin ello.
- Registra la versión de torch, la versión de CUDA y el nombre del dispositivo junto a los números: sin eso dejan de ser comparables.
