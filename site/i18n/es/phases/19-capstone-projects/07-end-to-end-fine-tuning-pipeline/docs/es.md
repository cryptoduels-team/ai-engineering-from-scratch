# Proyecto final 07 — Pipeline de ajuste fino de extremo a extremo (de datos a SFT a DPO a servicio)

> Un modelo de clase 8B entrenado con tus propios datos, alineado con DPO según tus propias preferencias, cuantizado, con decodificación especulativa y servido a un costo medible de $/1M tokens. El stack abierto de 2026 es Axolotl v0.8, TRL 0.15, Unsloth para iteración, GPTQ/AWQ/GGUF para cuantización, vLLM 0.7 con EAGLE-3 para servicio. El reto final es ejecutar todo el pipeline de forma reproducible (YAML de entrada, endpoint servido de salida) y publicar una model card bajo el Model Openness Framework de 2026.

**Tipo:** Proyecto final
**Lenguajes:** Python (pipeline), TypeScript, YAML (configuraciones), Bash (scripts)
**Prerrequisitos:** Fase 2 (ML), Fase 3 (DL), Fase 7 (transformers), Fase 10 (LLMs desde cero), Fase 11 (ingeniería de LLMs), Fase 17 (infraestructura), Fase 18 (seguridad)
**Fases ejercitadas:** P2 · P3 · P7 · P10 · P11 · P17 · P18
**Tiempo:** 35 horas

## Problema

Todo equipo serio de IA en 2026 tiene siempre a mano un pipeline de ajuste fino. No porque lancen un modelo base de frontera, sino porque la adaptación aguas abajo — SFT de dominio, DPO contra preferencias etiquetadas, borradores destilados para decodificación especulativa, servicio con EAGLE-3 — es donde están las ganancias medibles. Axolotl v0.8 gestiona configuraciones SFT multi-GPU. TRL 0.15 gestiona DPO y GRPO. Unsloth te da iteración rápida en una sola GPU. vLLM 0.7 con EAGLE-3 eleva el rendimiento de decodificación 2-3x sin pérdida de calidad. El tooling funciona; la destreza está en los YAML, la higiene de datos y la disciplina de evaluación.

Llevarás un modelo base de 8B a 14B (Llama 3.1 8B, Qwen3 14B o Gemma 3 12B) por SFT y luego DPO sobre datos específicos de la tarea, lo cuantizarás para servicio y medirás las mejoras con lm-evaluation-harness, RewardBench-2, MT-Bench-v2 y MMLU-Pro. Producirás una model card bajo el Model Openness Framework de 2026. La clave es la reproducibilidad: un solo comando reejecuta el pipeline completo de extremo a extremo.

## Concepto

El pipeline tiene cinco etapas. **Datos**: deduplicación (MinHash / Datatrove), filtro de calidad (clasificador al estilo Nemotron-CC), limpieza de PII, verificación de higiene de splits contra contaminación de benchmarks públicos. **SFT**: YAML de Axolotl, ZeRO-3 en 8xH100, schedule coseno, secuencias empaquetadas, 2-3 épocas. **DPO o GRPO**: configuración de TRL, 1 época, pares de preferencia etiquetados por humanos o juzgados por un modelo, ajuste de beta. **Cuantización**: GPTQ + AWQ + GGUF para flexibilidad de despliegue. **Servicio**: vLLM 0.7 con cabezas especulativas EAGLE-3 (o SGLang con SpecForge), despliegue en K8s, HPA sobre el tiempo de espera en cola.

Las ablaciones son el entregable: solo SFT vs SFT+DPO vs SFT+GRPO en tres benchmarks específicos de la tarea. Métricas de servicio: tokens/s en batch 1 / 8 / 32, tasa de aceptación de EAGLE-3, $/1M tokens. Evaluación de seguridad: tasa de aprobación de Llama Guard 4. Model card: evaluaciones de sesgo, semillas de reproducibilidad, licencias de datos.

## Arquitectura

```
raw data (HF datasets + internal)
    |
    v
Datatrove dedup + Nemotron-CC quality filter + PII scrub
    |
    v
split hygiene (MMLU-Pro contamination check)
    |
    v
Axolotl SFT config (YAML)  ---> 8xH100, ZeRO-3
    |
    v
TRL DPO / GRPO config       ---> 4xH100, 1 epoch
    |
    v
GPTQ + AWQ + GGUF quantize
    |
    v
vLLM 0.7 + EAGLE-3 speculative decoding
    |
    v
K8s deployment, HPA on queue-wait
    |
    v
lm-eval-harness + RewardBench-2 + MT-Bench-v2 + MMLU-Pro
    |
    v
model card (2026 MOF) + safety eval (Llama Guard 4)
```

## Stack

- Datos: Datatrove para deduplicación, clasificador Nemotron-CC para calidad, Presidio para PII
- Base: Llama 3.1 8B, Qwen3 14B o Gemma 3 12B
- SFT: Axolotl v0.8 con ZeRO-3, Flash Attention 3, secuencias empaquetadas
- Ajuste de preferencias: TRL 0.15 para DPO o GRPO; Unsloth para iteración en una sola GPU
- Cuantización: GPTQ (Marlin), AWQ, GGUF vía llama.cpp
- Servicio: vLLM 0.7 con decodificación especulativa EAGLE-3 (o SGLang 0.4 + SpecForge)
- Evaluación: lm-evaluation-harness, RewardBench-2, MT-Bench-v2, MMLU-Pro
- Evaluación de seguridad: Llama Guard 4, ShieldGemma-2
- Infraestructura: Kubernetes + NVIDIA device plugin, HPA sobre la métrica de espera en cola
- Observabilidad: W&B para entrenamiento, Langfuse para inferencia

```figure
ce-finetune-stages
```

## Constrúyelo

1. **Pipeline de datos.** Ejecuta la deduplicación de Datatrove sobre el corpus crudo. Aplica un clasificador de calidad al estilo Nemotron-CC. Presidio limpia la PII. Escribe los splits de train/val con semilla explícita.

2. **Verificación de contaminación.** Para cada split de validación, calcula MinHash contra los conjuntos de test de MMLU-Pro, MT-Bench-v2 y RewardBench-2. Rechaza cualquier solapamiento.

3. **SFT con Axolotl.** YAML con ZeRO-3, FA3 y empaquetado de secuencias. 2-3 épocas en 8xH100. Registra los logs en W&B.

4. **DPO / GRPO con TRL.** Toma el checkpoint de SFT y ejecuta una época de DPO sobre pares de preferencia (o GRPO con una recompensa verificable en matemáticas/código). Haz un barrido de beta.

5. **Cuantización.** Produce tres cuantizaciones: GPTQ-INT4-Marlin, AWQ-INT4 y GGUF-Q4_K_M para llama.cpp. Registra el tamaño y el rendimiento nominal.

6. **Servicio con decodificación especulativa.** Configuración de vLLM 0.7 con cabezas de borrador EAGLE-3 entrenadas vía Red Hat Speculators. Mide la tasa de aceptación y la latencia de cola en batch 1 / 8 / 32. Reporta $/1M tokens vs Anthropic / OpenAI en la misma evaluación.

7. **Matriz de evaluación.** Ejecuta lm-eval-harness, RewardBench-2, MT-Bench-v2 y MMLU-Pro sobre base, solo SFT, SFT+DPO y SFT+GRPO. Produce una tabla.

8. **Evaluación de seguridad.** Tasa de aprobación de Llama Guard 4 en el dev set. Filtro de salida ShieldGemma-2.

9. **Model card.** Plantilla MOF 2026: datos, entrenamiento, evaluación, seguridad, licencia, sección de reproducibilidad con YAMLs y SHAs de commits.

## Úsalo

```
$ ./pipeline.sh config/llama3.3-8b-domainX.yaml
[data]    300k deduped, 12k filtered, 280k accepted (seed=7)
[SFT]     3 epochs, 8xH100, 6h12m, val loss 1.42 -> 1.03
[DPO]     1 epoch, beta=0.08, 4xH100, 1h40m
[quant]   GPTQ-INT4 4.6 GB, AWQ-INT4 4.8 GB, GGUF-Q4_K_M 5.1 GB
[serve]   vLLM 0.7, EAGLE-3 acceptance 0.74, p99 126ms @ bs=8
[eval]    MMLU-Pro +3.2, MT-Bench-v2 +0.41, RewardBench-2 +0.08
[card]    model-card.md generated under 2026 MOF
```

## Entrégalo

`outputs/skill-finetuning-pipeline.md` describe el entregable. Un solo comando ejecuta los datos, luego SFT, luego DPO, luego la cuantización, luego el servicio, luego la evaluación, y emite una model card + el endpoint servido.

| Peso | Criterio | Cómo se mide |
|:-:|---|---|
| 25 | Delta de evaluación vs base | Mejora medida en las tareas objetivo (MMLU-Pro, MT-Bench-v2, específicas de la tarea) |
| 20 | Reproducibilidad del pipeline | Un comando reejecuta de extremo a extremo con semillas idénticas |
| 20 | Higiene de datos | Tasa de deduplicación, cobertura de limpieza de PII, verificación de contaminación en verde |
| 20 | Eficiencia de servicio | tokens/s en bs=1/8/32, tasa de aceptación de EAGLE-3, $/1M tokens |
| 15 | Model card + evaluación de seguridad | completitud del MOF 2026 + tasa de aprobación de Llama Guard 4 |
| **100** | | |

## Ejercicios

1. Ejecuta solo SFT vs SFT+DPO vs SFT+GRPO en el mismo benchmark específico de la tarea. Reporta qué método de preferencia gana y por cuánto.

2. Cambia Llama 3.1 8B por Qwen3 14B. Mide los $/1M tokens a calidad equivalente.

3. Mide la tasa de aceptación de EAGLE-3 en datos de dominio vs ShareGPT genérico. Reporta el delta y lo que implica para los presupuestos de latencia.

4. Inyecta 1% de contaminación (fuga de respuestas de MMLU-Pro hacia los datos de entrenamiento) y reejecuta la evaluación. Observa cómo la precisión en MMLU-Pro se dispara de forma irreal. Construye un gate de CI de verificación de contaminación que detecte esto.

5. Añade SFT con LoRA como alternativa al ajuste fino completo. Mide la brecha de calidad con 10x menos memoria.

## Términos clave

| Término | Lo que la gente dice | Lo que realmente significa |
|------|-----------------|------------------------|
| Axolotl | "entrenador SFT" | Entrenador unificado dirigido por YAML para SFT, DPO y destilación |
| TRL | "ajustador de preferencias" | Biblioteca de Hugging Face para DPO, GRPO y PPO en LLMs |
| GRPO | "optimización de política relativa al grupo" | Receta de RL de DeepSeek R1 con recompensas verificables |
| EAGLE-3 | "borrador de decodificación especulativa" | Cabezas de borrador que predicen N tokens por adelantado; vLLM verifica con el modelo objetivo |
| MOF | "Model Openness Framework" | Estándar de 2026 para calificar las publicaciones de modelos por datos, código y licencia |
| Verificación de contaminación | "higiene de splits" | Detección basada en MinHash de fugas del conjunto de test hacia el entrenamiento |
| Tasa de aceptación | "métrica EAGLE / MTP" | Fracción de tokens borrador que el modelo objetivo acepta |

## Lecturas adicionales

- [Documentación de Axolotl](https://axolotl-ai-cloud.github.io/axolotl/) — el entrenador de referencia de SFT / DPO
- [Documentación de TRL](https://huggingface.co/docs/trl) — implementaciones de referencia de DPO y GRPO
- [Unsloth](https://github.com/unslothai/unsloth) — referencia de iteración en una sola GPU
- [Paper de DeepSeek R1 (arXiv:2501.12948)](https://arxiv.org/abs/2501.12948) — metodología de GRPO
- [Documentación de vLLM + EAGLE-3](https://docs.vllm.ai) — stack de servicio de referencia
- [SGLang SpecForge](https://github.com/sgl-project/SpecForge) — entrenador alternativo de decodificación especulativa
- [Model Openness Framework (arXiv:2403.13784)](https://arxiv.org/abs/2403.13784): el estándar de calificación de publicaciones abiertas
- [lm-evaluation-harness](https://github.com/EleutherAI/lm-evaluation-harness) — el ejecutor de evaluación canónico