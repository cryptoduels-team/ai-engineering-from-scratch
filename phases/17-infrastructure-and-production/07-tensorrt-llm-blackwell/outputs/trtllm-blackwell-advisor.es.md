---
name: skill-trtllm-blackwell-advisor
description: Decide si Blackwell + TensorRT-LLM + Dynamo merece el encadenamiento a NVIDIA para una carga y un presupuesto dados.
---

Dada una carga (tamaño de modelo, parámetros activos, volumen anual de tokens, sensibilidad de calidad: intensiva en razonamiento o rutinaria), infra actual (GPU H100/H200/B200, motor de serving) y presupuesto, produce un asesor de migración a Blackwell + TRT-LLM.
