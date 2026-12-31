---
id: edge-inference
title: Edge Inference Targets
code: EI
subtitle: Elige dispositivo y formato de cuantización. Calcula límites de ancho de banda, exporta y mide en el dispositivo.
hue: 262
sources: phases/17-infrastructure-and-production/12-edge-inference, phases/04-computer-vision/15-real-time-edge, phases/10-llms-from-scratch/11-quantization
source_hash: a5869cfd5f78f468
---

## Cuatro plataformas de inferencia local
type: comparison
span: 2
from: phases/17-infrastructure-and-production/12-edge-inference/docs/en.md, phases/17-infrastructure-and-production/12-edge-inference/code/main.py

| Factor | Apple ANE | Qualcomm Hexagon | WebGPU / WebLLM | NVIDIA Jetson |
|---|---|---|---|---|
| Pico | 38 TOPS, M4 / A18 | 45 TOPS, X Elite / 8 Gen 4 | GPU del navegador, sin instalación | Orin Nano Super, AGX Orin, Thor |
| Memoria | Unificada, sin copia | Dominio de memoria separado | Penalización del navegador ~25% | Limitada por la memoria en Nano |
| Acceso | Core ML o MPS | QNN SDK, AI Hub | Sombreadores de cálculo de WebGPU | vLLM, TensorRT Edge-LLM |
| Formato | Pesos INT4 + activaciones FP16 | QNN INT8 / INT4 | Q4 MLC (`q4f16_1`) | Q4 GGUF, TRT-LLM INT4, NVFP4 |
| Observado | 8 tok/s estimados, A18, 8B Q4 | 7 tok/s, 8 Gen 3, 8B Q4 | ~41 tok/s, M3 Max, 8B Q4 | ~40 tok/s, AGX Orin, gpt-oss-20b |
| Límite | El ANE nativo necesita Core ML | Convertir desde PyTorch u ONNX | ~70-75% de cobertura móvil | En Nano caben modelos de 3B |

## Cuándo usar cada plataforma
type: concepts
from: phases/17-infrastructure-and-production/12-edge-inference/docs/en.md, phases/10-llms-from-scratch/11-quantization/docs/en.md

- **Apple ANE**: aplicaciones para iOS. Convierte con Core ML. Pesos INT4 más activaciones FP16.
- **Qualcomm Hexagon**: teléfonos Snapdragon y portátiles con Windows en ARM. Convierte con QNN o AI Hub.
- **WebGPU / WebLLM**: aplicaciones web sin instalación. Ofrece como alternativa un servidor con la misma API compatible con OpenAI.
- **Jetson Orin Nano Super**: Llama 3.2 3B o Phi-3 en 8GB.
- **Jetson AGX / Thor**: modelos más grandes, NVFP4 más FP8 KV, EAGLE-3.
- **GGUF Q4_K_M**: CPU y portátiles con Apple Silicon.
- **GPTQ o AWQ INT4**: inferencia en GPU con CUDA o ROCm.

## Límite de velocidad de decodificación
type: annotated-code
lang: python
from: phases/17-infrastructure-and-production/12-edge-inference/code/main.py

```python
def ceiling(target: Target, model_gb: float) -> float:
    seconds_per_token = model_gb / target.bandwidth_gb_s  # todos los pesos por token
    return 1 / seconds_per_token  # límite superior en tok/s
model_gb = 4.7  # Llama 3.1 8B Q4
Target("Apple A18 (iPhone 16)",   60,   8,  "phone with ANE")  # GB/s, tok/s observados
Target("Snapdragon 8 Gen 3",      77,   7,  "mid/high Android")
Target("WebGPU on M3 Max",       400,  41,  "browser penalty ~25%")
Target("Jetson AGX Orin",        205,  45,  "edge-datacenter bridge")
```

## Matemática del ancho de banda
type: concepts
from: phases/17-infrastructure-and-production/12-edge-inference/docs/en.md

- **Regla**: al decodificar cada token se leen todos los pesos.
- **7B Q4**: 3.5 GB. A 50 GB/s un token toma 70 ms, ~14 tok/s.
- **Móvil de gama alta**: 90 GB/s dan ~25 tok/s.
- **HBM3 a 3 TB/s**: 1.2 ms por token, techo de 830 tok/s.
- **Brecha**: 30-50x entre un centro de datos y la DRAM móvil.
- **Contexto largo**: 4 GB de modelo y 2 GB de caché KV a 32K pueden agotar la memoria de un teléfono de 8 GB.
- **Contexto local**: usa 4K-8K salvo que cuantices la caché KV a Q4.

## Formatos de cuantización, Llama 3 70B
type: comparison
from: phases/10-llms-from-scratch/11-quantization/docs/en.md

| Factor | FP16 | FP8 | AWQ INT4 | GGUF Q4_K_M |
|---|---|---|---|---|
| Tamaño | 140GB | 70GB | 35GB | 40GB |
| Perplejidad | 3.12 | 3.14 | 4.18 | 4.25 |
| MMLU | 79.5% | 79.3% | 78.1% | 77.9% |
| Tokens/seg | 38, A100 | 55, A100 | 75, A100 | 28, CPU |
| Uso recomendado | Referencia | Despliegue en H100 | Inferencia en GPU | CPU, Metal |

## Cuantiza y descuantiza
type: annotated-code
lang: python
from: phases/10-llms-from-scratch/11-quantization/docs/en.md

```python
scale = max(abs(tensor)) / 127  # INT8 simétrico
quantized = clamp(round(tensor / scale), -128, 127)
reconstructed = quantized * scale  # error máximo: scale / 2
quantized = round(tensor / scale) + zero_point  # asimétrico, para salidas ReLU
```

## Tareas
type: task-table
span: 2
from: phases/17-infrastructure-and-production/12-edge-inference/docs/en.md, phases/04-computer-vision/15-real-time-edge/docs/en.md, phases/04-computer-vision/15-real-time-edge/code/main.py, phases/10-llms-from-scratch/11-quantization/docs/en.md

| Tarea | Código |
|---|---|
| Límite de decodificación local, lección 12 | `code/main.py` |
| Mide p50, p95, p99 en el dispositivo | `measure_latency(model, input_shape, device="cpu", warmup=10, iters=50)` |
| Cronometra trabajo en GPU correctamente | `torch.cuda.synchronize()` antes y después del bloque cronometrado |
| Configura PTQ INT8 estática | `model.qconfig = tq.get_default_qconfig(backend)` |
| Exporta a ONNX | `torch.onnx.export(model, sample_input, path, opset_version=17)` |
| GPTQ INT4 | `GPTQConfig(bits=4, group_size=128)` |
| GGUF Q4_K_M | `llama.cpp/build/bin/llama-quantize llama-8b-f16.gguf llama-8b-q4km.gguf Q4_K_M` |
| Pesos WebLLM | `mlc_llm convert_weight` más un `.wasm` compilado |

## Despliegue de modelos de visión
type: flow
from: phases/04-computer-vision/15-real-time-edge/docs/en.md

1. **Elige una red base**: con menos de 3M de parámetros, MobileNetV3-Small. Con 3-10M, EfficientNet-Lite-B0.
2. **Mide**: calienta con 5-10 pasadas. Fija el tamaño de entrada a la resolución de producción.
3. **Cuantiza**: aplica INT8 estática tras entrenar. Verifica que la pérdida de exactitud sea inferior al 1%.
4. **Exporta**: de PyTorch a ONNX. `dynamic_axes` permite cualquier tamaño de lote.
5. **Entorno de ejecución**: TensorRT en Jetson. Core ML en iOS. TFLite en Android.
6. **Decide**: a partir de una tabla de modelo, latencia, memoria y precisión medidas en el dispositivo.

## Solución de problemas
type: troubleshooting
from: phases/17-infrastructure-and-production/12-edge-inference/docs/en.md, phases/04-computer-vision/15-real-time-edge/docs/en.md, phases/10-llms-from-scratch/11-quantization/docs/en.md

| Síntoma | Causa | Arreglo |
|---|---|---|
| 8B Q4 a 3 tok/s en iPhone 16 Pro | Brecha de ancho de banda móvil | Modelo más pequeño o menos bits |
| OOM con contexto largo en un teléfono | La caché KV de 32K ocupa 2 GB | Mantén el contexto en 4K-8K o usa KV Q4 |
| WebLLM rechaza un archivo GGUF | No admite GGUF | Convierte a Q4 MLC (`q4f16_1`) |
| llama.cpp en iOS omite el ANE | El backend Metal usa MPS | Convierte con Core ML |
| No hay WebGPU en un navegador Android viejo | Necesita Chrome v121+ | Usa la API del servidor como alternativa |
| Latencia inicial alta | Cachés vacías y compilación JIT | Haz 5-10 pasadas de calentamiento |
| Mala calidad con INT4 directo | Se acumulan errores de redondeo | Usa GPTQ o AWQ con datos de calibración |
| La perplejidad aumenta más de 2.0 | Posible error de cuantización | Revísala. Un aumento menor de 0.5 es excelente |

## Glosario de formatos
type: glossary
from: phases/10-llms-from-scratch/11-quantization/docs/en.md

- **BF16**: 8 bits de exponente, 7 bits de mantisa. Mismo rango que FP32.
- **FP8 E4M3**: pesos y activaciones para inferencia.
- **FP8 E5M2**: gradientes en entrenamiento. Más rango.
- **INT8**: 256 valores de -128 a 127. Necesita un factor de escala.
- **INT4**: 16 niveles. Necesita GPTQ o AWQ para calidad.
- **GGUF**: archivo de llama.cpp con capas de precisión mixta.
- **PTQ**: cuantiza después del entrenamiento. 128-1024 ejemplos de calibración.
- **QAT**: cuantización simulada durante el entrenamiento. Mejor en INT4 e INT2.

## Preguntas y respuestas
type: qa
from: phases/17-infrastructure-and-production/12-edge-inference/docs/en.md, phases/04-computer-vision/15-real-time-edge/docs/en.md, phases/10-llms-from-scratch/11-quantization/docs/en.md

- **¿Por qué importa menos el cálculo local?** El ancho de banda de la memoria limita la decodificación.
- **¿Qué velocidad alcanza WebLLM?** Entre el 70 y el 80% de la ejecución nativa con el mismo motor.
- **¿FLOP o latencia?** Usa FLOP para comparar arquitecturas y latencia en el dispositivo para decidir el despliegue.
- **¿PTQ o QAT para visión?** PTQ estático da el 95% del beneficio con el 5% del esfuerzo.
- **¿FP8 es seguro?** Sí en H100. 30-50% más rápido con menos de 0.1% de pérdida de calidad.