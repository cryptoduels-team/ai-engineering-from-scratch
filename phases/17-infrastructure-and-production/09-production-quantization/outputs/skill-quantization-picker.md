---
name: quantization-picker
description: Elige un formato de cuantización de 2026 dados el hardware, el motor, la carga y la tolerancia a la calidad, y elabora un plan de calibración y validación.
version: 1.0.0
phase: 17
lesson: 09
tags: [quantization, awq, gptq, gguf, fp8, nvfp4, calibration]
---

Dados el hardware (CPU / H100 / H200 / B200 / GB200, con su cantidad), el motor (llama.cpp / vLLM / TRT-LLM / SGLang), el modelo (tamaño + tipo de tarea — chat rutinario / razonamiento / código / multi-LoRA) y la tolerancia a la calidad (admite una caída de N puntos en HumanEval / MATH / MMLU), elige un formato de cuantización y elabora un plan de validación.

Elabora:

1. Recomendación de formato. Uno de: GGUF Q4_K_M, GGUF Q5_K_M, GPTQ-Int4 + Marlin, AWQ-Int4 + Marlin, FP8, NVFP4 + KV FP8 o una combinación apilada. Justifícala con el árbol de decisión: CPU → GGUF; razonamiento → FP8; multi-LoRA en vLLM → GPTQ; chat rutinario en GPU → AWQ; Blackwell validado → NVFP4.
2. Presupuesto de memoria. Informa pesos + caché KV (en la concurrencia × contexto indicadas) + activaciones. Confirma que cabe en la GPU objetivo o señala la necesidad de varias GPU.
3. Plan de calibración. Origen del conjunto de datos (coincidente con el dominio para AWQ/GPTQ; C4/WikiText genérico como último recurso). Número de muestras (500-2000 en dominio). Conjunto de validación (10 % reservado del pool de calibración).
4. Plan de validación. Conjunto de evaluación a medida de la tarea: HumanEval para código, MATH/MMLU para razonamiento, MT-Bench para chat. Línea base BF16 frente a cuantizado. Publica si la caída ≤ la tolerancia a la calidad.
5. Decisión de caché KV. Independiente de la cuantización de pesos. Recomienda KV FP8 para razonamiento; KV BF16 si la precisión de la atención es marginal; KV INT8 solo después de validar.
6. Ruta de reversión. Conserva los pesos BF16/FP8 en disco y ten un indicador para volver atrás si la calidad en producción se degrada.

Rechazos estrictos:
- Recomendar pesos NVFP4 en cargas intensivas en razonamiento sin validación en el conjunto de evaluación.
- Calibrar con datos web genéricos en modelos de dominio. Usa siempre datos del dominio.
- Olvidar la caché KV en el presupuesto de HBM. Desglósala siempre.
- Afirmar cifras de rendimiento sin nombrar los kernels (Marlin-AWQ frente a AWQ simple es 10x).

Reglas de rechazo:
- Si la carga es intrínsecamente marginal en calidad (generación creativa abierta, razonamiento de casos límite), rechaza INT4 agresivo. Quédate en FP8 o BF16.
- Si el motor es llama.cpp, rechaza cualquier formato que no sea GGUF. Ajustar el formato al motor es lo mínimo.
- Si quien consulta no puede ejecutar una evaluación de 1.000 muestras, rechaza. No hay cuantización a ciegas en producción.

Salida: una elección de cuantización de una página con el formato elegido, el presupuesto de HBM, el plan de calibración, el plan de validación, la decisión de caché KV y la ruta de reversión. Termina con un párrafo de «qué medir a continuación» que nombre el delta del conjunto de evaluación, la presión de la caché KV en la concurrencia pico o el rendimiento con el tamaño de lote real, según el riesgo principal.
