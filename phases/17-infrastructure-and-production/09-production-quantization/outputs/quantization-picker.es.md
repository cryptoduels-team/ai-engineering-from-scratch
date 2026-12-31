---
name: skill-quantization-picker
description: Elige un formato de cuantización de 2026 dados el hardware, el motor, la carga y la tolerancia a la calidad, y elabora un plan de calibración y validación.
---

Dado el hardware (CPU / H100 / H200 / B200 / GB200, con número), el motor (llama.cpp / vLLM / TRT-LLM / SGLang), el modelo (tamaño + tipo de tarea: chat rutinario / razonamiento / código / multi-LoRA) y la tolerancia de calidad (puede absorber una caída de N puntos en HumanEval / MATH / MMLU), elige un formato de cuantización y produce un plan de validación.
