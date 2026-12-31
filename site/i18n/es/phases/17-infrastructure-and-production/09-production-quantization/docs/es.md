# Cuantización de producción — AWQ, GPTQ, K-quants de GGUF, FP8, MXFP4/NVFP4

> El formato de cuantización no es una elección universal — es una función del hardware, del motor de serving y de la carga de trabajo. GGUF Q4_K_M o Q5_K_M domina CPU y edge, entregado a través de llama.cpp y Ollama. GPTQ gana dentro de vLLM cuando necesitas multi-LoRA sobre la misma base. AWQ con kernels Marlin-AWQ entrega ~741 tok/s en un modelo de la clase 7B con el mejor Pass@1 en INT4 — el predeterminado de 2026 para producción en datacenter. FP8 sigue siendo el punto medio en Hopper, Ada y Blackwell — casi sin pérdida y con amplio soporte. NVFP4 y MXFP4 (el microscaling de Blackwell) son agresivos y requieren validación por bloque. Dos trampas muerden a los equipos: el conjunto de datos de calibración debe coincidir con el dominio de despliegue, y la caché KV es independiente de la cuantización de pesos — la lección aprendida con AWQ, "mi modelo ahora ocupa 4 GB", olvida la caché KV de 10-30 GB a tamaños de batch de producción.

**Tipo:** Aprender
**Lenguajes:** Python, TypeScript (stdlib, ejemplo de comparación de memoria y rendimiento entre formatos)
**Prerrequisitos:** Fase 10 · 13 (Fundamentos de cuantización), Fase 17 · 04 (Internos del motor de serving)
**Tiempo:** ~75 minutos

## Objetivos de aprendizaje

- Nombrar los seis formatos de cuantización de producción y sus puntos óptimos en 2026.
- Elegir un formato según el hardware (CPU vs GPU, Hopper vs Blackwell), el motor (vLLM, TRT-LLM, llama.cpp) y la carga de trabajo (chat rutinario, razonamiento, multi-LoRA).
- Calcular la memoria de pesos ahorrada y la caché KV que queda intacta para un formato elegido.
- Nombrar la trampa del conjunto de datos de calibración que degrada los modelos cuantizados con tráfico de dominio.

## El problema

La cuantización reduce la memoria y el ancho de banda de HBM, justo lo que necesita el decode. Un modelo FP16 de 70B ocupa 140 GB de pesos. Cuantiza los pesos a INT4 (AWQ o GPTQ) y el modelo se queda en 35 GB — cabe en una sola H100 con espacio para la caché KV, algo que importa porque con 128 secuencias concurrentes y contexto de 2k, solo la caché KV ocupa 20-30 GB.

Pero la cuantización no es gratis. La cuantización agresiva degrada la calidad, especialmente en tareas intensivas en razonamiento. Distintos formatos funcionan con distintos motores. Distinto hardware soporta distintas precisiones de forma nativa. El zoológico de formatos de 2026 es real y no puedes copiar la elección de otro — tienes que elegir según tu stack.

## El concepto

### Los seis formatos

| Formato | Bits | Punto óptimo | Motores |
|--------|------|-----------|---------|
| GGUF Q4_K_M / Q5_K_M | 4-5 | CPU, edge, portátiles | llama.cpp, Ollama |
| GPTQ | 4-8 | Multi-LoRA en vLLM | vLLM, TGI |
| AWQ | 4 | Producción en GPU de datacenter | vLLM (Marlin-AWQ), TGI |
| FP8 | 8 | Datacenter Hopper/Ada/Blackwell | vLLM, TRT-LLM, SGLang |
| MXFP4 | 4 | Multiusuario en Blackwell | TRT-LLM |
| NVFP4 | 4 | Multiusuario en Blackwell | TRT-LLM |

### GGUF — el predeterminado en CPU/edge

GGUF es un formato de archivo, no un esquema de cuantización en sí — empaqueta variantes K-quant (Q2_K, Q3_K_M, Q4_K_M, Q5_K_M, Q6_K, Q8_0) en un solo contenedor. Q4_K_M y Q5_K_M son los predeterminados de producción — calidad cercana a BF16 con 4-5 bits. La mejor opción para serving en CPU o edge, porque llama.cpp es con diferencia el motor de inferencia en CPU más rápido.

Penalización de rendimiento en vLLM: ~93 tok/s en un 7B — el formato no está optimizado para kernels de GPU. Usa GGUF cuando el objetivo de despliegue sea CPU/edge. En otros casos, no.

### GPTQ — multi-LoRA en vLLM

GPTQ es un algoritmo de cuantización post-entrenamiento con una pasada de calibración. Los kernels de Marlin lo hacen rápido en GPU (2,6x de aceleración frente al GPTQ sin Marlin). ~712 tok/s en un 7B.

La ventaja única: GPTQ-Int4 soporta adaptadores LoRA en vLLM. Si estás sirviendo un modelo base más 10-50 variantes afinadas (cada una como un LoRA), GPTQ es tu camino. NVFP4 todavía no soporta LoRA a fecha de principios de 2026.

### AWQ — el predeterminado en GPU de datacenter

Cuantización de pesos consciente de las activaciones. Protege el ~1% de pesos más salientes durante la cuantización. Kernels Marlin-AWQ: 10,9x de aceleración frente a la implementación ingenua. ~741 tok/s en un 7B, el mejor Pass@1 entre los formatos INT4.

Elige AWQ para serving nuevo en GPU a menos que necesites multi-LoRA (GPTQ) o el FP4 agresivo de Blackwell (NVFP4).

### FP8 — el punto medio fiable

Coma flotante de 8 bits. Casi sin pérdida. Ampliamente soportado. Los Tensor Cores de Hopper aceleran FP8 de forma nativa. Blackwell lo hereda. FP8 es el predeterminado seguro de 2026 cuando la calidad no es negociable (razonamiento, medicina, generación de código). El ahorro de memoria es la mitad que con INT4, pero el riesgo de calidad es mucho menor.

### MXFP4 / NVFP4 — el agresivo de Blackwell

FP4 con microscaling. Cada bloque de pesos tiene su propio factor de escala. Agresivo, pero acelerado por hardware en los Tensor Cores de Blackwell. Reduce a la mitad los bytes por token respecto a FP8 — la ganancia económica en la Fase 17 · 07.

Advertencias:
- Sin soporte de LoRA todavía (principios de 2026).
- Caída de calidad visible en cargas de trabajo intensivas en razonamiento.
- Valida en tu conjunto de evaluación para cada modelo.

### La trampa de la calibración

AWQ y GPTQ requieren un conjunto de datos de calibración — típicamente C4 o WikiText. Para modelos de dominio (código, medicina, derecho), calibrar con texto web genérico deja que el algoritmo tome decisiones erróneas sobre qué pesos proteger. El Pass@1 en HumanEval puede caer varios puntos.

La solución: calibrar con datos del dominio. Con cientos de muestras del dominio suele bastar. Prueba en el conjunto de evaluación antes de poner en producción.

### La trampa de la caché KV

AWQ reduce los pesos a 4 bits. La caché KV es cosa aparte y se queda en FP16/FP8. Para un modelo de 70B con AWQ:

- Pesos: ~35 GB (INT4 a partir de 140 GB).
- Caché KV con 128 concurrentes × contexto de 2k: ~20 GB.
- Activaciones: ~5 GB.
- Total: ~60 GB — cabe en una H100 de 80GB.

Ingenuamente, "he cuantizado mi modelo a 4 GB" olvida los otros 30-50 GB. Presupuesta el HBM de forma holística.

Aparte, la cuantización de la caché KV (FP8 KV o INT8 KV) es una elección distinta con sus propias contrapartidas — afecta directamente a la precisión de la atención y no es una ganancia gratuita.

### AWQ INT4 es arriesgado para el razonamiento

Chain-of-thought, matemáticas y generación de código con contexto largo — esto sufre de forma visible con la cuantización agresiva. AWQ INT4 pierde ~3-5 puntos en MATH. Para cargas de trabajo intensivas en razonamiento, despliega FP8 o BF16; acepta el coste de memoria.

### Guía de elección 2026

- Serving en CPU/edge: GGUF Q4_K_M. Hecho.
- Serving en GPU, chat rutinario, sin LoRA: AWQ.
- Serving en GPU, multi-LoRA: GPTQ con Marlin.
- Carga de trabajo de razonamiento: FP8.
- Datacenter Blackwell, calidad validada: NVFP4 + FP8 KV.
- Ambiguo: ejecuta una evaluación de 1.000 muestras sobre cada formato candidato.

```figure
gpu-memory-breakdown
```

## Úsalo

`code/main.py` calcula la huella de memoria (pesos + KV + activaciones) y el rendimiento relativo de los seis formatos para un rango de tamaños de modelo. Muestra dónde domina la caché KV, dónde compensa la compresión de pesos y dónde FP8 es la elección segura.

La máquina [Inside an LLM Serving GPU](https://aiengineeringfromscratch.com/inside-an-llm-serving-gpu?dtype=fp8&users=64) muestra FP8 en una NVIDIA L4. Los pesos bajan de 15,28 GB a 8,81 GB, el pool de KV crece de 24.094 a 142.369 tokens, y la salida medida con 64 usuarios pasa de 250,85 a 735,91 tokens por segundo.

## Entrégalo

Esta lección produce `outputs/skill-quantization-picker.md`. Dados el hardware, el tamaño del modelo, el tipo de carga de trabajo y la tolerancia de calidad, elige un formato y produce un plan de calibración/validación.

## Ejercicios

1. Ejecuta `code/main.py`. Para un modelo de 70B con 128 concurrentes y contexto de 2k, calcula el HBM total para cada formato. ¿Qué formato permite que todo quepa en una sola H100 de 80GB?
2. Tienes un modelo de código de 7B. Elige un formato y justifícalo. Si te equivocaste con la tolerancia de calidad, ¿cuál es la vía de recuperación?
3. Calcula el tamaño del conjunto de datos de calibración necesario para calibrar AWQ para un modelo del dominio médico. ¿Por qué más datos no siempre es mejor?
4. Lee el paper de los kernels Marlin-AWQ o las notas de la versión. Explica en tres frases por qué AWQ alcanza 741 tok/s en un 7B mientras el GPTQ sin Marlin alcanza ~712.
5. ¿Cuándo tiene sentido combinar pesos AWQ con caché KV en FP8 frente a mantener la KV en BF16?

## Términos clave

| Término | Lo que dice la gente | Lo que significa realmente |
|------|------------------------|------------------------|
| GGUF | "formato llama.cpp" | Formato de archivo que agrupa variantes K-quant; predeterminado en CPU/edge |
| Q4_K_M | "Q4 K M" | K-quant medium de 4 bits; el predeterminado de producción en GGUF |
| GPTQ | "ge pe te cu" | INT4 post-entrenamiento con calibración; soporta LoRA en vLLM |
| AWQ | "a doble ve cu" | INT4 consciente de las activaciones; kernels Marlin; el mejor Pass@1 en INT4 |
| Kernels Marlin | "kernels INT4 rápidos" | Kernels CUDA a medida para INT4 en Hopper; aceleración de 10x |
| FP8 | "flotante de ocho bits" | Precisión predeterminada segura en Hopper/Ada/Blackwell |
| MXFP4 / NVFP4 | "microscaling cuatro" | FP de 4 bits de Blackwell con factores de escala por bloque |
| Conjunto de datos de calibración | "datos de cal" | Texto de entrada usado para fijar los parámetros de cuantización; debe coincidir con el dominio |
| Cuantización de la caché KV | "KV INT8" | Elección aparte de la de los pesos; afecta la precisión de la atención |

## Lecturas adicionales

- [VRLA Tech — LLM Quantization 2026](https://vrlatech.com/llm-quantization-explained-int4-int8-fp8-awq-and-gptq-in-2026/) — benchmarks comparativos.
- [Jarvis Labs — vLLM Quantization Complete Guide](https://jarvislabs.ai/blog/vllm-quantization-complete-guide-benchmarks) — cifras de rendimiento por formato.
- [PremAI — GGUF vs AWQ vs GPTQ vs bitsandbytes 2026](https://blog.premai.io/llm-quantization-guide-gguf-vs-awq-vs-gptq-vs-bitsandbytes-compared-2026/) — elección formato por formato.
- [vLLM docs — Quantization](https://docs.vllm.ai/en/latest/features/quantization/index.html) — formatos y flags soportados.
- [AWQ paper (arXiv:2306.00978)](https://arxiv.org/abs/2306.00978) — formulación original de AWQ.
- [GPTQ paper (arXiv:2210.17323)](https://arxiv.org/abs/2210.17323) — formulación original de GPTQ.