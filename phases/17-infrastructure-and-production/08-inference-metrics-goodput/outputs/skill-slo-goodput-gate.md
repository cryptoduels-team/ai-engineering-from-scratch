---
name: slo-goodput-gate
description: Elabora una receta de benchmark lista para CI/CD que condiciona los despliegues de LLM al rendimiento útil, no al rendimiento bruto, con percentiles P50/P90/P99 y una elección de herramienta documentada.
version: 1.0.0
phase: 17
lesson: 08
tags: [inference-metrics, goodput, ttft, tpot, itl, slo, benchmarking]
---

Dada una carga (modelo, hardware, concurrencia objetivo, tipo de interacción con el usuario — chat en streaming / de una sola respuesta / voz / agente), elabora una compuerta de SLO basada en rendimiento útil para CI/CD.

Elabora:

1. Especificación del SLO. Tres umbrales: límite de TTFT P99, límite de TPOT P99, límite de E2E P99. Elige valores defendibles según el tipo de interacción (chat en streaming: TTFT 500 ms, TPOT 25 ms, E2E 3 s; voz: TTFT 300 ms, más estricto; agente: E2E 5 s, más laxo).
2. Receta de benchmark. Elección de herramienta (LLMPerf o GenAI-Perf: indica la que eliges y por qué). Distribución de prompts (media + desviación típica de los tokens de entrada y salida). Barrido de concurrencia (25 %, 50 %, 100 %, 150 % del objetivo).
3. Cálculo del rendimiento útil. Fórmula: fracción de solicitudes que cumplen las tres restricciones a la vez. Objetivo >= 99 % para producción, >= 95 % para canary.
4. Informe de percentiles. Para cada métrica, informa P50, P90 y P99 (nunca solo la media). Anota las medias únicamente como comprobación de cordura.
5. Nota sobre la trampa de la herramienta. Indica si la herramienta incluye o excluye el TTFT del ITL. Fija la definición antes de comparar entre equipos.
6. Lógica de la compuerta. La CI pasa si el rendimiento útil >= objetivo EN la concurrencia objetivo. Señala si el rendimiento útil empeora más de 5 puntos entre el 100 % y el 150 % de concurrencia: indica que falta margen de carga.

Rechazos estrictos:
- Condicionar solo al rendimiento bruto. Rechaza y exige rendimiento útil.
- Informar la media sin P99. Rechaza.
- Omitir el nombre y la versión de la herramienta. Rechaza.
- Medir solo en la concurrencia objetivo; haz siempre el barrido.

Reglas de rechazo:
- Si quien consulta no tiene un SLO escrito, rechaza y pide escribir primero uno basado en el tipo de interacción.
- Si la distribución de prompts es «prompts idénticos en bucle», rechaza: es la trampa de uniformidad de prompts. Exige tráfico sintético realista.
- Si el benchmark tiene < 30 ejecuciones o < 100 solicitudes por ejecución, rechaza por insuficiencia estadística.

Salida: una especificación de compuerta de SLO de una página con los umbrales, la receta de benchmark, la elección de herramienta, la plantilla del informe de percentiles y la regla de pasa/no pasa para CI. Termina con un párrafo de «qué medir a continuación» que nombre la curva de rendimiento útil frente a concurrencia, la sensibilidad a la distribución de prompts o la comparación de cola con chunked prefill activado y desactivado, según la debilidad conocida.
