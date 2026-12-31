# Métricas de inferencia — TTFT, TPOT, ITL, goodput, P99

> Cinco métricas deciden si un despliegue de inferencia funciona. TTFT es prefill más cola más red. TPOT (a menudo reportado como ITL, aunque las herramientas no coinciden en si ITL cuenta el primer token) es el coste de decode limitado por memoria por token. La latencia de extremo a extremo es TTFT más TPOT por la longitud de salida. El rendimiento son los tokens por segundo agregados a través de la flota. Pero la que importa para el producto es el goodput — la fracción de peticiones que cumplieron todos los SLO simultáneamente. Un rendimiento alto con goodput bajo significa que estás procesando tokens que nunca llegan a tiempo a los usuarios. Números de referencia para Llama-3.1-8B-Instruct en TRT-LLM en 2026: TTFT medio 162 ms, TPOT medio 7,33 ms, E2E medio 1.093 ms. Reporta siempre P50, P90, P99 — nunca solo la media. Y cuidado con la trampa de medición: GenAI-Perf excluye TTFT del cálculo de ITL, LLMPerf lo incluye; dos herramientas dan cifras de TPOT distintas para la misma ejecución.

**Tipo:** Aprender
**Lenguajes:** Python, TypeScript (stdlib, calculadora de percentiles de juguete y generador de informes de goodput)
**Prerrequisitos:** Fase 17 · 04 (Funcionamiento interno del motor de serving)
**Tiempo:** ~60 minutos

## Objetivos de aprendizaje

- Definir TTFT, TPOT, ITL, E2E, rendimiento y goodput con precisión y nombrar el componente que mide cada uno.
- Explicar por qué la media es la estadística equivocada para el serving de LLM y cómo leer P50/P90/P99.
- Construir un SLO multi-restricción (p. ej. TTFT<500 ms AND TPOT<15 ms AND E2E<2 s) y calcular el goodput contra él.
- Nombrar dos herramientas de benchmark que dan valores de TPOT distintos para la misma ejecución y explicar por qué.

## El problema

"Nuestro rendimiento es de 15.000 tokens por segundo." ¿Y qué? Si el 40% de las peticiones superó los 2 segundos de extremo a extremo, los usuarios abandonaron la sesión. El rendimiento por sí solo no te dice si el producto funciona.

La inferencia tiene múltiples ejes de latencia y cada uno falla de forma distinta. El prefill está limitado por cómputo y escala con la longitud del prompt. El decode está limitado por memoria y escala con el tamaño de batch. El retraso de cola es un problema operativo. La red es un problema de distancia física. Necesitas métricas distintas para cada uno, necesitas percentiles, y necesitas un único compuesto que diga "¿el usuario obtuvo lo que esperaba?" — eso es el goodput.

## El concepto

### TTFT — tiempo hasta el primer token

`TTFT = queue_time + network_request + prefill_time`

El prefill domina cuando los prompts son largos. En Llama-3.3-70B FP8 en H100, un prompt de 32k lleva ~800 ms de puro prefill. El tiempo de cola es el comportamiento del scheduler bajo carga. La petición de red es el tiempo en el cable, incluido TLS. TTFT es la latencia que ve el usuario antes de que llegue algo en streaming.

### TPOT / ITL — latencia entre tokens

Muchos nombres para una misma cantidad. `TPOT` (tiempo por token de salida), `ITL` (latencia entre tokens), `decode latency per token` — todos son lo mismo. Es el tiempo entre tokens consecutivos en streaming después del primero.

`TPOT = (decode_forward_time + scheduler_overhead) / tokens_produced`

En el mismo stack de Llama-3.3-70B H100 con chunked prefill, el TPOT medio es ~7 ms. Sin chunked prefill, durante un prefill largo en una secuencia vecina, el TPOT puede dispararse a 50 ms. Mira el P99, no la media.

### Latencia E2E

`E2E = TTFT + TPOT * output_tokens + network_response`

Para salidas largas (>500 tokens), E2E está dominado por TPOT. Para salidas cortas con prompts largos, E2E está dominado por TTFT. Reporta E2E condicionado a la longitud de salida.

### Rendimiento

`throughput = total_output_tokens / elapsed_time`

Métrica agregada. Te dice la eficiencia de la flota. No te dice la salud de las peticiones individuales.

### Goodput — la métrica que de verdad te importa

`goodput = fraction of requests meeting (TTFT <= a) AND (TPOT <= b) AND (E2E <= c)`

El SLO es multi-restricción. Una petición es "buena" solo si se cumplió cada restricción. El goodput es la proporción. Algunos papers y dashboards reportan el goodput como una tasa en su lugar: peticiones por segundo que cumplen todos los SLO. Multiplica la proporción por la tasa de peticiones para convertir. Alto rendimiento con 60% de goodput es un fallo. Menor rendimiento con 99% de goodput es el objetivo.

En 2026, el goodput es la métrica usada en las presentaciones a MLPerf Inference v6.0 y en el seguimiento interno de SLA en proveedores de plataformas de IA.

### Por qué la media es la estadística equivocada

Las distribuciones de latencia de LLM tienen asimetría a la derecha. Un batch de decode con un vecino de prefill largo puede entregar 500 tokens con TPOT ~7 ms y 20 tokens con TPOT ~60 ms. El TPOT medio es 9 ms. El P99 de TPOT es 65 ms. Los usuarios dan con el P99 con regularidad — por eso se van.

Reporta siempre el trío (P50, P90, P99). Para la experiencia de usuario, el P99 es el que optimizas.

### Números de referencia — Llama-3.1-8B-Instruct en TRT-LLM, 2026

- TTFT medio: 162 ms
- TPOT medio: 7,33 ms
- E2E medio: 1.093 ms
- P99 TPOT: varía entre 10-25 ms según la configuración de chunked prefill.

Estos son los puntos de referencia publicados por NVIDIA. Cambian con el tamaño del modelo (70B mostraría 3-5x), el hardware (H100 vs B200 ~3x) y la carga.

### La trampa de la medición

Dos de las herramientas de benchmark más usadas en 2026 dan valores de TPOT distintos para la misma ejecución:

- **NVIDIA GenAI-Perf**: excluye TTFT del cálculo de ITL. ITL arranca desde el token 2.
- **LLMPerf**: incluye TTFT. ITL arranca desde el token 1.

Para una petición con TTFT de 500 ms y 100 tokens de salida en 700 ms de decode total, GenAI-Perf reporta `ITL = 700/99 = 7.07 ms`, LLMPerf reporta `ITL = 1200/100 = 12.00 ms`. La elección de la herramienta cambia la cifra.

Indica siempre qué herramienta. Publica siempre la definición.

### Construcción de un SLO

Un SLO razonable de cara al consumidor para un modelo de chat de 70B en 2026:

- TTFT P99 <= 800 ms.
- TPOT P99 <= 25 ms.
- E2E P99 <= 3 s para salidas de <300 tokens.
- Objetivo de goodput >= 99%.

Los SLO empresariales endurecen el TTFT (200-400 ms) y relajan el E2E. La cuestión es escribirlos, medir los tres y hacer seguimiento del goodput como un único compuesto.

### Cómo medir

- Ejecuta tráfico real o sintético realista (LLMPerf con `--mean-input-tokens 800 --stddev-input-tokens 300 --mean-output-tokens 150`).
- Apunta a 2x la concurrencia pico para la ejecución del benchmark.
- Ejecuta 30-50 iteraciones y toma los percentiles de la muestra combinada.
- Publica con nombre de la herramienta, versión de la herramienta, modelo, hardware, concurrencia y distribución de prompts.

```figure
throughput-latency
```

## Úsalo

`code/main.py` es una calculadora de goodput de juguete. Genera una distribución de latencia sintética, aplica un SLO y calcula el goodput. También muestra la diferencia de TPOT entre GenAI-Perf y LLMPerf sobre la misma traza.

La máquina [Dentro de una GPU de serving de LLM](https://aiengineeringfromscratch.com/inside-an-llm-serving-gpu?users=1) muestra de dónde viene el tiempo por token de salida en una NVIDIA L4. Un paso de decode lee 16,41 GB de pesos, lo que lleva al menos 54,7 ms a 300 GB/s, y el paso medido tomó 60,16 ms.

## Lánzalo

Esta lección produce `outputs/skill-slo-goodput-gate.md`. Dada una carga de trabajo y un SLO, produce una receta de benchmark lista para CI/CD que condiciona los despliegues al goodput en lugar del rendimiento.

## Ejercicios

1. Ejecuta `code/main.py`. Genera una distribución con un pico del 1% en la cola. ¿Cómo cambia el goodput cuando endureces el P99 de TPOT de 30 ms a 15 ms?
2. Un proveedor cita "15.000 tok/s en Llama 3.3 70B H100". Nombra tres preguntas que hacer antes de fiarte de ello.
3. ¿Por qué el chunked prefill protege el P99 de TPOT pero no el TPOT medio?
4. Construye un SLO de consumidor para un asistente de voz (el primer token se oye, no se lee). ¿Qué métrica es la más visible para el usuario?
5. Lee el README de LLMPerf y la documentación de GenAI-Perf. Identifica otras tres métricas en las que las herramientas discrepan.

## Términos clave

| Término | Lo que dice la gente | Lo que significa en realidad |
|------|----------------|------------------------|
| TTFT | "tiempo hasta el primer token" | Cola + red + prefill; dominado por el prefill con prompts largos |
| TPOT | "tiempo por token de salida" | Coste de decode limitado por memoria por token después del primero |
| ITL | "latencia entre tokens" | Igual que TPOT en la mayoría de las herramientas (no en todas — ver GenAI-Perf) |
| E2E | "extremo a extremo" | TTFT + TPOT * output_len; más la red del lado de la respuesta |
| Rendimiento | "tok/s" | Eficiencia de la flota; inútil sin percentiles de latencia |
| Goodput | "tasa de SLO cumplidos" | Fracción de peticiones que cumplen todas las restricciones del SLO simultáneamente |
| P99 | "cola" | Latencia del peor caso 1 entre 100; la métrica de la experiencia de usuario |
| SLO multi-restricción | "la conjunta" | AND de los tres límites de latencia; una petición falla si se incumple cualquiera |
| GenAI-Perf vs LLMPerf | "la trampa de la herramienta" | Las herramientas discrepan en si ITL incluye TTFT |

## Lecturas adicionales

- [NVIDIA NIM — LLM Benchmarking Metrics](https://docs.nvidia.com/nim/benchmarking/llm/latest/metrics.html) — definición canónica de TTFT, ITL, TPOT.
- [Anyscale — LLM Serving Benchmarking Metrics](https://docs.anyscale.com/llm/serving/benchmarking/metrics) — definiciones alternativas y receta de medición.
- [BentoML — LLM Inference Metrics](https://bentoml.com/llm/inference-optimization/llm-inference-metrics) — medición aplicada en despliegues reales.
- [LLMPerf](https://github.com/ray-project/llmperf) — benchmark de código abierto basado en Ray.
- [GenAI-Perf](https://github.com/triton-inference-server/perf_analyzer/blob/main/genai-perf/README.md) — herramienta de benchmark de NVIDIA.
- [MLPerf Inference](https://mlcommons.org/benchmarks/inference-datacenter/) — el benchmark basado en goodput aceptado por la industria.