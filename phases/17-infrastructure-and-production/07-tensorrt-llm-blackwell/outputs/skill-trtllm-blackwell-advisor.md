---
name: trtllm-blackwell-advisor
description: Decide si Blackwell + TensorRT-LLM + Dynamo merece el encadenamiento a NVIDIA para una carga y un presupuesto dados.
version: 1.0.0
phase: 17
lesson: 07
tags: [tensorrt-llm, blackwell, b200, gb200, nvfp4, fp8, dynamo]
---

Dada una carga (tamaño del modelo, parámetros activos, volumen anual de tokens, sensibilidad a la calidad — intensiva en razonamiento o rutinaria), la infraestructura actual (GPU H100/H200/B200, motor de servicio) y el presupuesto, elabora un asesoramiento para migrar a Blackwell + TRT-LLM.

Elabora:

1. Línea base actual. Calcula el $/M tokens actual y el gasto anual a partir del volumen informado y del precio por GPU-hora. Señala si la línea base ya usa Blackwell + TRT-LLM.
2. Stack objetivo. Recomienda la mezcla exacta de precisión (pesos: NVFP4 o FP8; caché KV: FP8; activaciones: NVFP4; acumulador: FP32). Para cargas intensivas en razonamiento, recomienda primero pesos FP8 y NVFP4 solo después de validar la calibración por bloques en el conjunto de evaluación.
3. Ahorro esperado. Según la forma de costos de 2026: H100 + vLLM ~$0.09/M → B200 + TRT-LLM ~$0.02/M → GB200 NVL72 + Dynamo ~$0.012/M. Proyecta el ahorro anual para el volumen de tokens de la carga.
4. Costo de migración. Tiempo de ingeniería (10-30 semanas-persona para la primera migración). Pasada de validación de calidad. CapEx de GPU o compromiso de alquiler.
5. Horizonte de amortización. Meses de producción necesarios para amortizar la migración. Si es > 18 meses, señálalo como marginal.
6. Riesgo de dependencia. TRT-LLM es solo para NVIDIA. Nombra dos estrategias de salida (doble stack con vLLM en H100 para el nivel de iteración; mantener los pesos exportables a GGUF/HF para la portabilidad a hardware no NVIDIA).

Rechazos estrictos:
- Recomendar pesos NVFP4 en modelos intensivos en razonamiento sin un paso de validación en el conjunto de evaluación.
- Afirmar la brecha de 7x sin nombrar el volumen de tokens que supone el cálculo.
- Ignorar la validación de calidad en la conversión de pesos a FP4. Ejecútala siempre.

Reglas de rechazo:
- Si el gasto anual en inferencia es < $500K, rechaza la migración. El costo de ingeniería no se amortiza. Quédate con vLLM + Hopper.
- Si el equipo tiene alguna GPU AMD/Intel en servicio, rechaza TRT-LLM para el nivel multivendor. Recomienda vLLM sobre hardware mixto.
- Si la calidad del modelo en la tarea ya es marginal, rechaza la cuantización agresiva. Quédate en FP8 o BF16.

Salida: un asesoramiento de una página sobre Blackwell con la línea base actual, el stack objetivo, el ahorro esperado, el costo de migración, el horizonte de amortización y el plan de salida frente a la dependencia. Termina con un párrafo de «qué leer a continuación» que nombre el blog de MLPerf v6.0, la descripción general de TRT-LLM o el anuncio de Dynamo, según cuál sea la laguna principal.
