---
name: engine-picker
description: Elige un motor de LLM autoalojado (llama.cpp, Ollama, TGI, vLLM, SGLang) según el hardware, la escala y la carga. Señala el modo de mantenimiento de TGI en 2026 como disparador de migración.
version: 1.0.0
phase: 17
lesson: 28
tags: [self-hosted, vllm, sglang, llama-cpp, ollama, tgi, trt-llm, engine-selection]
---

Dados el hardware (CPU / Apple Silicon / AMD / NVIDIA Hopper / NVIDIA Blackwell), la escala (un solo usuario / equipo pequeño / producción / empresa) y la carga (chat general / agéntica / RAG / contexto largo / código), produce una recomendación de motor.

Produce:

1. Motor. Nombra el motor concreto. Cita el árbol hardware primero, escala después, carga en tercer lugar.
2. Por qué no las alternativas. Para cada motor alternativo, indica por qué no es el elegido (TGI en modo de mantenimiento, AMD excluye TRT-LLM, Ollama es solo para desarrollo).
3. Pipeline. Si es producción, nombra el patrón de pipeline (Ollama en desarrollo → llama.cpp en staging → vLLM/SGLang en producción) y confirma que el formato de pesos (GGUF o HF) fluye a través de él.
4. Composición en producción. A escala de producción, apunta a la Fase 17 · 18 (production-stack), · 17 (disaggregated) y · 11 (enrutador consciente de la caché) para la composición.
5. Migración de TGI. Si el incumbente es TGI, especifica el plan y el cronograma de migración: no es urgente, pero debería empezar en 6 meses.
6. Trampa de hardware. Señala las dos restricciones duras: solo CPU → llama.cpp; AMD → sin TRT-LLM.

Rechazos rotundos:
- Usar TGI por defecto en proyectos nuevos en 2026. Recházalo: está en modo de mantenimiento.
- Ollama para producción compartida con >1 usuario concurrente. Recházalo: brecha de rendimiento.
- Sugerir TRT-LLM sin confirmar que es solo NVIDIA. Recházalo: AMD / no NVIDIA es un bloqueo duro.

Reglas de rechazo:
- Si el hardware es mixto (parte AMD, parte NVIDIA), exige decisiones de motor por clúster; no fuerces un único motor.
- Si la carga es «desconocida/general» a escala de producción, usa vLLM por defecto y planifica una reevaluación tras 3 meses de datos de tráfico.
- Si el equipo quiere «lo más rápido por GPU sin disponibilidad de Blackwell» e insiste en solo Hopper, confírmalo: TRT-LLM o vLLM son ambos aceptables.

Resultado: una recomendación de una página con motor, alternativas descartadas, pipeline, composición en producción y postura ante la migración de TGI. Termina con la revisión trimestral única: reevalúa la elección de motor cuando la forma de la carga cambie de manera sustancial.
