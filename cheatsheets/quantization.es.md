---
id: quantization
title: Quantization Formats Compared
code: QF
subtitle: Elige cómo representar los pesos según el equipo, el motor y la carga. Compara bits, memoria y exactitud.
hue: 30
sources: phases/10-llms-from-scratch/11-quantization, phases/17-infrastructure-and-production/07-tensorrt-llm-blackwell, phases/17-infrastructure-and-production/09-production-quantization, phases/11-llm-engineering/08-fine-tuning-lora
source_hash: c4748b8c82542092
---

## Formatos de producción lado a lado
type: comparison
span: 2
from: phases/17-infrastructure-and-production/09-production-quantization/docs/en.md

| Factor | GGUF Q4_K_M | GPTQ | AWQ | FP8 |
|---|---|---|---|---|
| Bits | 4-5 | 4-8 | 4 | 8 |
| Punto óptimo | CPU, edge, portátiles | Multi-LoRA en vLLM | GPU de producción en datacenter | Hopper/Ada/Blackwell |
| Motores | llama.cpp, Ollama | vLLM, TGI | vLLM (Marlin-AWQ), TGI | vLLM, TRT-LLM, SGLang |
| Velocidad 7B en vLLM | ~93 tok/s | ~712 tok/s | ~741 tok/s | Sin cifra |
| Ganancia de kernel | Ninguna en GPU | Marlin: 2.6x frente a la alternativa sin Marlin | Marlin-AWQ: 10.9x frente a la versión ingenua | Tensor Cores de Hopper |
| Calidad | Casi BF16 a 4-5 bits | Pasada de calibración | Mejor Pass@1 en INT4 | Casi sin pérdida |

## Cuándo usar X
type: tips
from: phases/17-infrastructure-and-production/09-production-quantization/docs/en.md, phases/11-llm-engineering/08-fine-tuning-lora/docs/en.md

- Servir en CPU o edge: GGUF Q4_K_M.
- Servir en GPU, chat rutinario, sin LoRA: AWQ.
- Servir en GPU con multi-LoRA: GPTQ con Marlin.
- Carga de razonamiento: FP8.
- Blackwell con calidad validada: NVFP4 + caché KV FP8.
- Ajuste fino en una GPU de consumo: QLoRA con base NF4.
- Sin certeza: evalúa 1 000 muestras por formato candidato.

## Diseños de bits
type: concepts
from: phases/10-llms-from-scratch/11-quantization/docs/en.md, phases/17-infrastructure-and-production/07-tensorrt-llm-blackwell/docs/en.md

- **FP32**: 1 signo, 8 exponente, 23 mantisa. Se usa para acumulación.
- **BF16**: 1 signo, 8 exponente, 7 mantisa. Mismo rango que FP32.
- **FP16**: 1 signo, 5 exponente, 10 mantisa. Valor máximo ~65 504.
- **FP8 E4M3**: 1 signo, 4 exponente, 3 mantisa. Pesos y activaciones de inferencia.
- **FP8 E5M2**: 1 signo, 5 exponente, 2 mantisa. Gradientes de entrenamiento.
- **INT8**: 256 valores de -128 a 127. Necesita un factor de escala.
- **INT4**: 16 niveles. Necesita GPTQ o AWQ para conservar la calidad.
- **NVFP4**: FP de 4 bits con un factor de escala por bloque. Blackwell.

## Cuantizar y descuantizar
type: annotated-code
lang: python
from: phases/10-llms-from-scratch/11-quantization/code/main.py, phases/10-llms-from-scratch/11-quantization/docs/en.md

```python
def quantize_symmetric(tensor, num_bits=8):
    qmin = -(2 ** (num_bits - 1))  # -128 en 8 bits
    qmax = 2 ** (num_bits - 1) - 1  # 127 en 8 bits
    abs_max = np.max(np.abs(tensor))  # por tensor: una escala
    if abs_max == 0:
        return np.zeros_like(tensor, dtype=np.int32), 1.0
    scale = abs_max / qmax
    quantized = np.clip(np.round(tensor / scale), qmin, qmax).astype(np.int32)
    return quantized, float(scale)

def dequantize_symmetric(quantized, scale):
    return quantized.astype(np.float64) * scale  # error como máximo scale / 2

zero_point = int(np.round(qmin - t_min / scale))  # offset asimétrico
```

## Llama 3 70B medido
type: comparison
from: phases/10-llms-from-scratch/11-quantization/docs/en.md

| Factor | FP16 | FP8 | GPTQ INT4 | AWQ INT4 |
|---|---|---|---|---|
| Tamaño | 140GB | 70GB | 35GB | 35GB |
| Perplejidad (WikiText-2) | 3.12 | 3.14 | 4.32 | 4.18 |
| MMLU | 79.5% | 79.3% | 77.8% | 78.1% |
| Tokens/seg (A100) | 38 | 55 | 72 | 75 |

## PTQ vs QAT
type: comparison
from: phases/10-llms-from-scratch/11-quantization/docs/en.md

| Factor | PTQ | QAT |
|---|---|---|
| Coste | Minutos a horas | Entrenamiento completo |
| Calidad en INT8 | Excelente (< 0.1% de pérdida) | Excelente |
| Calidad en INT4 | Buena con GPTQ/AWQ (1-3% de pérdida) | Mejor (< 1% de pérdida) |
| Calidad en INT2 | Pobre | Utilizable en algunas tareas |
| Datos de calibración | 128-1024 ejemplos | Conjunto de datos completo |

## Sensibilidad, de baja a alta
type: flow
from: phases/10-llms-from-scratch/11-quantization/docs/en.md

1. **Pesos**: gaussiana cerca de cero. INT4 funciona con GPTQ o AWQ.
2. **Activaciones**: rango más amplio con valores atípicos. Usa INT8 con cuidado.
3. **Caché KV**: los errores se acumulan sobre todos los tokens futuros. Usa FP8 o INT8.
4. **Logits de atención**: el softmax amplifica el error. Consérvalos en FP16.

## Presupuesto HBM: 70B con AWQ
type: architecture
from: phases/17-infrastructure-and-production/09-production-quantization/docs/en.md

```arch
node | w | 1,1 | Pesos | ~35 GB INT4 | store
node | kv | 2,1 | Caché KV | ~20 GB, 128 x 2k | store
node | act | 3,1 | Activaciones | ~5 GB | store
node | gpu | 2,2 | H100 80GB | total ~60 GB | gpu
edge | w | gpu |
edge | kv | gpu |
edge | act | gpu |
```

## Cuantizar y servir
type: task-table
span: 2
from: phases/10-llms-from-scratch/11-quantization/docs/en.md

| Tarea | Código |
|---|---|
| Convertir a GGUF | `python llama.cpp/convert_hf_to_gguf.py <model> --outtype f16 --outfile <f16>.gguf` |
| Hacer Q4_K_M | `llama.cpp/build/bin/llama-quantize <f16>.gguf <out>.gguf Q4_K_M` |
| Servir GGUF | `llama.cpp/build/bin/llama-server -m <out>.gguf -c 4096 -ngl 99` |
| Config de GPTQ | `GPTQConfig(bits=4, group_size=128)` |
| Calibrar GPTQ | `model.quantize(calibration_texts[:128], batch_size=1)` |
| Paso de receta AWQ | `AWQModifier(duo_scaling="both")` |
| Esquema AWQ | `QuantizationModifier(ignore=["lm_head"], scheme="W4A16_ASYM", targets=["Linear"])` |
| Servir AWQ o GPTQ | `vllm serve <model> --max-model-len 8192` |

## Base QLoRA en 4 bits
type: annotated-code
lang: python
from: phases/11-llm-engineering/08-fine-tuning-lora/docs/en.md

```python
bnb_config = BitsAndBytesConfig(
    load_in_4bit=True,  # base congelada en 4 bits
    bnb_4bit_quant_type="nf4",  # niveles en cuantiles normales
    bnb_4bit_compute_dtype=torch.bfloat16,
    bnb_4bit_use_double_quant=True,  # constantes de escala a fp8
)
model = AutoModelForCausalLM.from_pretrained(
    "meta-llama/Llama-3.1-8B",
    quantization_config=bnb_config,
    device_map="auto",
)
model = get_peft_model(model, lora_config)  # adaptadores entrenan en fp16
```

## Solución de problemas
type: troubleshooting
col: 4
span: 1
from: phases/17-infrastructure-and-production/09-production-quantization/docs/en.md, phases/17-infrastructure-and-production/07-tensorrt-llm-blackwell/docs/en.md, phases/10-llms-from-scratch/11-quantization/docs/en.md

| Síntoma | Causa | Arreglo |
|---|---|---|
| HumanEval Pass@1 baja varios puntos | Calibrado con texto web genérico | Calibra con datos del dominio |
| Se acaba la HBM tras un modelo de 4 bits | La caché KV sigue en FP16/FP8 | Presupuesta pesos, KV y activaciones |
| MATH baja ~3-5 puntos | AWQ INT4 en un modelo de razonamiento | Envía FP8 o BF16 |
| ~93 tok/s en un 7B con vLLM | GGUF es el motor equivocado | Sirve GGUF con llama.cpp |
| Los scores de atención colapsan | Caché KV en FP4 | Mantén la caché KV en FP8 |
| INT4 ingenuo destruye el modelo | Los errores de redondeo se acumulan | Usa GPTQ o AWQ con calibración |
| Delta de perplejidad > 2.0 | Algo salió mal | Revisa el método y las escalas |
| Sin LoRA en NVFP4 | Aún sin soporte de LoRA (2026) | Usa GPTQ-Int4 en vLLM |

## Preguntas y respuestas
type: qa
from: phases/10-llms-from-scratch/11-quantization/docs/en.md, phases/17-infrastructure-and-production/07-tensorrt-llm-blackwell/docs/en.md, phases/17-infrastructure-and-production/09-production-quantization/docs/en.md

- **¿Qué delta de perplejidad es bueno?** Por debajo de 0.5 es excelente.
- **¿Cuántos ejemplos de calibración para GPTQ?** 128 ejemplos es lo típico.
- **¿Config típica en Blackwell?** Pesos y activaciones NVFP4, caché KV FP8, acumulador de atención FP32.
- **¿AWQ o GPTQ?** Misma huella de 4 bits. Elige por soporte de LoRA.
- **¿GGUF Q4_K_M para 70B?** Unos 40GB. 10-15 tokens/segundo en un M3 Max con 64GB.