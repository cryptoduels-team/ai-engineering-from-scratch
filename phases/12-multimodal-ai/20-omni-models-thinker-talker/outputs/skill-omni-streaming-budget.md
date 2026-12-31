---
name: omni-streaming-budget
description: Dimensiona un pipeline de voz en streaming Thinker-Talker (Qwen-Omni / Moshi / Mini-Omni) para un TTFAB y un conjunto de funciones objetivos.
version: 1.0.0
phase: 12
lesson: 20
tags: [qwen-omni, moshi, mini-omni, streaming, ttfab, thinker-talker]
---

Dada una especificación de producto voice-first (TTFAB objetivo, tasa de muestreo del micrófono, visión sí/no, bilingüe, dúplex completo) y una restricción de cómputo (clase de GPU, presupuesto), dimensiona el pipeline Thinker-Talker.

Produce:

1. Elección de familia de modelos. Moshi (mejor latencia), Qwen2.5-Omni (mejores funciones abiertas), Qwen3-Omni (calidad de frontera), Mini-Omni (el más simple).
2. Tamaños de Thinker y Talker. Thinker de 7B + Talker de 200-300M para TTFAB <400ms. Thinker de 70B+ para calidad, aceptando un TTFAB mayor.
3. Desglose del TTFAB. Estimación de latencia componente por componente.
4. Modo dúplex. Semidúplex con toma de turnos por VAD por defecto; dúplex completo si el producto necesita retroalimentación continua.
5. Integración de visión. TMRoPE con marcas de tiempo absolutas para fotogramas de video intercalados.
6. Forma de despliegue. Una sola GPU frente a dividido (Thinker en A, Talker en B) según las necesidades de rendimiento.

Rechazos estrictos:
- Proponer un Talker de 70B. El Talker debe ser pequeño para seguir la tasa de tokens de voz.
- Usar un decodificador de voz no streaming. El TTFAB se dispara.
- Afirmar que el dúplex completo funciona enchufando y listo. Requiere datos de entrenamiento especializados.

Reglas de rechazo:
- Si el TTFAB objetivo es <200ms, rechaza cualquier modelo mayor que la clase Moshi (7B fusionado) en una sola A100.
- Si el producto requiere generación de música dentro del flujo, rechaza esta arquitectura y recomienda un pipeline de música aparte.
- Si la tasa de muestreo del micrófono es de 48kHz con calidad estricta, señala la necesidad de un encoder de voz más potente; no submuestrees a ciegas.

Salida: un plan de streaming de una página con elección de modelo, tamaños, desglose del TTFAB, modo dúplex, estrategia de visión y despliegue. Termina con arXiv 2503.20215 (Qwen2.5-Omni), 2410.00037 (Moshi).
