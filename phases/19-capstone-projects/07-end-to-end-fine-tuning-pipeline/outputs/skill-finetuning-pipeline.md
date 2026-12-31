---
name: finetuning-pipeline
description: Ejecuta un pipeline de ajuste fino reproducible de datos a SFT a DPO a servicio, con ablaciones, cuantización y una tarjeta de modelo del Model Openness Framework de 2026.
version: 1.0.0
phase: 19
lesson: 07
tags: [capstone, fine-tuning, axolotl, trl, dpo, grpo, vllm, eagle-3, mof]
---

Dada una línea base (Llama 3.1 8B, Qwen3 14B o Gemma 3 12B) y un conjunto de datos específico de la tarea, construye un pipeline de un solo comando que produzca un endpoint servido y una tarjeta de modelo reproducible.

Plan de construcción:

1. Etapa de datos: deduplicación con Datatrove, filtro de calidad al estilo Nemotron-CC, limpieza de PII con Presidio y particiones de entrenamiento y validación con semilla.
2. Comprobación de contaminación: MinHashLSH contra MMLU-Pro, MT-Bench-v2 y RewardBench-2. Rechaza si hay solapamiento.
3. SFT: Axolotl v0.8 con ZeRO-3, Flash Attention 3 y secuencias empaquetadas, 2-3 épocas sobre 8xH100.
4. Ajuste de preferencias: DPO de TRL 0.15 (o GRPO con recompensas verificables) durante 1 época, con barrido de beta.
5. Cuantiza: GPTQ-INT4-Marlin + AWQ-INT4 + GGUF-Q4_K_M.
6. Sirve: vLLM 0.7 con decodificación especulativa EAGLE-3 (cabezas borrador mediante Red Hat Speculators o SGLang SpecForge). Despliegue en K8s con HPA sobre la espera en cola.
7. Evaluación: lm-evaluation-harness, RewardBench-2, MT-Bench-v2 y MMLU-Pro sobre base, solo SFT, SFT+DPO y SFT+GRPO.
8. Seguridad: tasa de aprobación de Llama Guard 4 y filtro de salida ShieldGemma-2.
9. Tarjeta de modelo según el Model Openness Framework de 2026 con secciones de datos, entrenamiento, evaluación, seguridad y reproducibilidad.

Rúbrica de evaluación:

| Peso | Criterio | Medición |
|:-:|---|---|
| 25 | Delta de evaluación frente a la base | Ganancia medida en MMLU-Pro, MT-Bench-v2 y benchmarks de la tarea |
| 20 | Reproducibilidad del pipeline | La reejecución con un solo comando y semillas idénticas produce los mismos hashes |
| 20 | Higiene de datos | Tasa de deduplicación, cobertura de la limpieza de PII, comprobación de contaminación en verde |
| 20 | Eficiencia del servicio | tokens/s con lotes de 1, 8 y 32, aceptación de EAGLE-3, $ por 1M de tokens |
| 15 | Tarjeta de modelo y evaluación de seguridad | Completitud del MOF de 2026 + tasa de aprobación de Llama Guard 4 |

Rechazos duros:

- Pipelines que omiten la comprobación de contaminación con MinHash. Filtrar MMLU-Pro al entrenamiento es el fallo clásico de trampa en la evaluación.
- Ejecuciones de entrenamiento sin semillas ni YAML adjuntos. La reproducibilidad es un requisito duro.
- Servicio sin EAGLE-3 ni una configuración equivalente de decodificación especulativa. Los tokens/s de base no son la vara de 2026.
- Ausencia de evaluación de seguridad. Cada ajuste fino se entrega con una tasa de aprobación de Llama Guard 4.

Reglas de rechazo:

- Niégate a publicar una tarjeta de modelo que afirme puntuaciones de benchmark sin adjuntar el SHA del commit de lm-eval-harness.
- Niégate a ajustar con datos cuya licencia prohíba modelos derivados. El MOF califica la licencia de los datos.
- Niégate a entregar un modelo cuantizado sin medir la pérdida de calidad en la matriz de evaluación.

Entrega: un repositorio con el orquestador del pipeline, los YAML para Llama 3.1 8B y otra línea base alternativa, los registros de ejecución de SFT y DPO en W&B, los artefactos cuantizados, el endpoint servido, la matriz de evaluación de tres benchmarks, la evaluación de seguridad, la tarjeta de modelo MOF de 2026 y un informe sobre los tres mayores problemas de higiene de datos que detectaste y corregiste.
