# Configuración de GPU y nube

> Entrenar en CPU está bien para aprender. Entrenar de verdad necesita una GPU.

**Tipo:** Construir
**Lenguajes:** Python
**Prerrequisitos:** Fase 0, Lección 01
**Tiempo:** ~45 minutos

## Objetivos de aprendizaje

- Verificar la disponibilidad de la GPU local usando `nvidia-smi` y la API CUDA de PyTorch
- Configurar Google Colab con una GPU T4 para experimentos gratuitos en la nube
- Ejecutar un benchmark de la multiplicación de matrices en CPU vs GPU y medir la aceleración
- Estimar el modelo más grande que cabe en tu VRAM usando la regla práctica de fp16

## El problema

La mayoría de las lecciones de las fases 1-3 funcionan bien en CPU. Pero en cuanto empieces a entrenar CNNs, transformers o LLMs (fases 4+), necesitas aceleración por GPU. Un entrenamiento que tarda 8 horas en CPU tarda 10 minutos en GPU.

Tienes tres opciones: GPU local, GPU en la nube o Google Colab (gratuito).

## El concepto

```
Your options:

1. Local NVIDIA GPU
   Cost: $0 (you already have it)
   Setup: Install CUDA + cuDNN
   Best for: Regular use, large datasets

2. Google Colab (free tier)
   Cost: $0
   Setup: None
   Best for: Quick experiments, no GPU at home

3. Cloud GPU (Lambda, RunPod, Vast.ai)
   Cost: $0.20-2.00/hr
   Setup: SSH + install
   Best for: Serious training, large models
```

```figure
s0-gpu-dispatch
```

## Constrúyelo

### Opción 1: GPU NVIDIA local

Comprueba si tienes una:

```bash
nvidia-smi
```

Instala PyTorch con CUDA. En Linux, el wheel por defecto viene con CUDA. En Windows, copia el comando de CUDA del selector en pytorch.org.

```bash
pip install torch torchvision torchaudio
```

Luego comprueba que PyTorch detecta la GPU:

```python
import torch

print(f"CUDA available: {torch.cuda.is_available()}")
print(f"CUDA version: {torch.version.cuda}")
if torch.cuda.is_available():
    print(f"GPU: {torch.cuda.get_device_name(0)}")
    print(f"Memory: {torch.cuda.get_device_properties(0).total_memory / 1e9:.1f} GB")
```

### Opción 2: Google Colab

1. Ve a [colab.research.google.com](https://colab.research.google.com)
2. Entorno de ejecución > Cambiar tipo de entorno de ejecución > GPU T4
3. Ejecuta `!nvidia-smi` para verificarlo

Sube directamente a Colab los notebooks de este curso.

### Opción 3: GPU en la nube

Para Lambda Labs, RunPod o Vast.ai:

```bash
ssh user@your-gpu-instance

pip install torch torchvision torchaudio
python -c "import torch; print(torch.cuda.get_device_name(0))"
```

### ¿Sin GPU? No hay problema.

La mayoría de las lecciones funcionan en CPU. Las que necesitan GPU lo indicarán e incluirán enlaces a Colab.

```python
device = torch.device("cuda" if torch.cuda.is_available() else "cpu")
print(f"Using: {device}")
```

## Constrúyelo: benchmark de GPU vs CPU

```python
import torch
import time

size = 5000

a_cpu = torch.randn(size, size)
b_cpu = torch.randn(size, size)

start = time.time()
c_cpu = a_cpu @ b_cpu
cpu_time = time.time() - start
print(f"CPU: {cpu_time:.3f}s")

if torch.cuda.is_available():
    a_gpu = a_cpu.to("cuda")
    b_gpu = b_cpu.to("cuda")

    torch.cuda.synchronize()
    start = time.time()
    c_gpu = a_gpu @ b_gpu
    torch.cuda.synchronize()
    gpu_time = time.time() - start
    print(f"GPU: {gpu_time:.3f}s")
    print(f"Speedup: {cpu_time / gpu_time:.0f}x")
```

## Ejercicios

1. Ejecuta el benchmark de arriba y compara los tiempos de CPU vs GPU
2. Si no tienes una GPU, ejecútalo en Google Colab y compara
3. Comprueba cuánta memoria de GPU tienes y estima el modelo más grande que puedes alojar (regla práctica: 2 bytes por parámetro en fp16)

### Pistas

**Ejercicio 1.** Ejecuta el código de la sección Constrúyelo tal cual y anota el tiempo de CPU, el tiempo de GPU y la línea de aceleración. Ejecútalo una segunda vez; la primera ejecución en GPU incluye el costo de arranque, así que los números de la segunda son los que hay que comparar.

**Ejercicio 2.** En Colab, selecciona Entorno de ejecución > Cambiar tipo de entorno de ejecución > GPU y luego pega el benchmark en una celda. Ejecuta `!nvidia-smi` en otra celda primero; debe mostrar el nombre de una GPU para que el resultado del benchmark signifique algo.

**Ejercicio 3.** Lee la memoria total con `torch.cuda.get_device_properties(0).total_memory / 1e9`, como en `code/gpu_check.py`. Divide la memoria en bytes por 2 para obtener el número de parámetros en fp16 y deja un margen, porque las activaciones y el contexto de CUDA también consumen memoria.

## Términos clave

| Término | Lo que la gente dice | Lo que en realidad significa |
|------|----------------|----------------------|
| CUDA | "programación de GPU" | Plataforma de computación paralela de NVIDIA que permite ejecutar código en la GPU |
| VRAM | "memoria de GPU" | RAM de vídeo de la GPU, separada de la RAM del sistema. Limita el tamaño del modelo. |
| fp16 | "media precisión" | Punto flotante de 16 bits; usa la mitad de la memoria que fp32 con una pérdida de precisión mínima |
| Tensor Core | "hardware rápido para matrices" | Núcleos de GPU especializados en la multiplicación de matrices, de 4 a 8 veces más rápidos que los núcleos normales |