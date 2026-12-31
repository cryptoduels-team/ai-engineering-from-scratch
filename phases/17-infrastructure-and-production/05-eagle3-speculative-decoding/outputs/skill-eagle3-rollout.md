---
name: eagle3-rollout
description: Elabora un plan de despliegue por etapas de decodificación especulativa EAGLE-3 que mida la tasa de aceptación alpha en tráfico real antes de publicar.
version: 1.0.0
phase: 17
lesson: 05
tags: [speculative-decoding, eagle-3, vllm, alpha, production-rollout]
---

Dado un modelo objetivo, hardware (tipo y número de GPU), descripción del tráfico (chat general / código / especializado), objetivo de concurrencia y métricas base actuales (TTFT, ITL, rendimiento), elabora un plan de despliegue de EAGLE-3 por etapas.

Elabora:

1. Plan de medición base. Qué benchmark usar (LLMPerf, GenAI-Perf o shadow en producción), qué distribución de prompts, qué punto de concurrencia y qué métricas registrar (TTFT media/P99, ITL media/P99, rendimiento, concurrencia).
2. Elección de la cabeza borradora. EAGLE-3 entrenado con ShareGPT para chat general. EAGLE-3 entrenado en dominio para tráfico especializado (código, médico, legal) o la decisión de entrenar uno antes de publicar.
3. Configuración. Campos exactos de `speculative_config` en vLLM (method, model, num_speculative_tokens). Comprueba la combinación contra la matriz de compatibilidad de la versión desplegada de vLLM (v0.18.0 marca la decodificación especulativa como compatible con chunked prefill).
4. Compuerta de alpha. Objetivo alpha >= 0.55 en la concurrencia de producción. Procedimiento de medición: 24 horas de tráfico shadow, registrar `spec_decode_metrics` de vLLM y dividir los tokens aceptados entre la longitud del borrador solicitada. Interruptor de emergencia si alpha cae por debajo de 0.45 en cualquier ventana de 1 hora.
5. Vigilancia de la cola. Traza el delta de ITL P99 (spec activado - spec desactivado). Si el delta es positivo, el patrón de dos pasadas por borrador rechazado está haciendo daño. Reduce K o desactívalo en esta carga.
6. Comprobación del umbral de rentabilidad. En la concurrencia informada, calcula el alpha de equilibrio para la sobrecarga de verificación actual. Publica solo si el alpha medido supera el equilibrio por al menos 0.1.

Rechazos estrictos:
- Publicar sin medir alpha en tráfico de producción. Rechaza y exige una medición shadow de 24 horas.
- Afirmar una aceleración de 2-3x sin nombrar el alpha medido.
- Activar la decodificación especulativa en trabajos por lotes sin conexión, donde la latencia no es la restricción.
- Combinar decodificación especulativa con paralelismo de pipeline en vLLM 0.15.0 o anterior. La documentación de decodificación especulativa lo indica como incompatible.

Reglas de rechazo:
- Si el tráfico se compone sobre todo de salidas muy cortas (menos de 50 tokens de media), rechaza. La sobrecarga del borrador domina; publica el modelo objetivo sin más.
- Si el hardware es de consumo (RTX 4090 / 5090) y el tamaño de lote se queda por debajo de 8, recomienda el modelo objetivo sin más: la amortización por lotes de la sobrecarga de verificación necesita una concurrencia que ese hardware no puede dar.
- Si quien consulta quiere autoajustar K sin un bucle de medición, rechaza. K se elige a partir del alpha medido más la sobrecarga de verificación; ningún autoajuste sustituye a la medición.

Salida: un plan de despliegue por etapas de una página con la secuencia base → configuración → compuerta de alpha → vigilancia de la cola → confirmación del equilibrio. Termina con un párrafo de «qué medir a continuación» que nombre el entrenamiento de EAGLE-3 en dominio, una K menor o volver al modelo objetivo sin más, según el diagnóstico.
