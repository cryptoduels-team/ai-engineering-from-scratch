# Pruebas de carga de APIs de LLM — Por qué k6 y Locust mienten

> Las herramientas tradicionales de prueba de carga no fueron diseñadas para respuestas en streaming, longitudes de salida variables, métricas a nivel de token ni saturación de GPU. Dos trampas muerden a la mayoría de los equipos. La trampa del GIL: la medición a nivel de token de Locust ejecuta la tokenización bajo el GIL de Python, que compite con la generación de peticiones bajo alta concurrencia; el backlog de tokenización infla entonces la latencia entre tokens reportada — tu cliente es el cuello de botella, no el servidor. La trampa de la uniformidad de prompts: prompts idénticos en bucle prueban un solo punto de la distribución de tokens; el tráfico real tiene longitudes variables y coincidencias de prefijo diversas. LLMPerf corrige esto con `--mean-input-tokens` + `--stddev-input-tokens`. Mapa de herramientas en 2026: especializadas en LLM (GenAI-Perf, LLMPerf, LLM-Locust, guidellm) para precisión a nivel de token; **k6 v2026.1.0** + **k6 Operator 1.0 GA (sept 2025)** — con soporte de streaming, distribución nativa de Kubernetes mediante los CRDs TestRun/PrivateLoadZone, ideal para puertas de CI/CD; Vegeta para saturación a tasa constante en Go; Locust 2.43.3 solo con la extensión LLM-Locust para streaming. Patrones de carga: estado estable, rampa, pico (prueba de autoscaling), soak (fugas de memoria).

**Tipo:** Construir
**Lenguajes:** Python, TypeScript (stdlib, generador de prompts realistas de juguete + recolector de latencia)
**Prerrequisitos:** Fase 17 · 08 (Métricas de inferencia), Fase 17 · 03 (Autoscaling de GPU)
**Tiempo:** ~75 minutos

## Objetivos de aprendizaje

- Explicar los dos antipatrones (trampa del GIL, trampa de la uniformidad de prompts) que hacen que las herramientas genéricas de prueba de carga mientan con las APIs de LLM.
- Elegir una herramienta para un propósito dado: LLMPerf (ejecución de benchmarks), k6 + extensión de streaming (puerta de CI), guidellm (sintético a gran escala), GenAI-Perf (referencia de NVIDIA).
- Diseñar los cuatro patrones de carga (estado estable, rampa, pico, soak) y nombrar el modo de fallo que detecta cada uno.
- Construir una distribución de prompts realista usando la media + desviación estándar de los tokens de entrada en lugar de una longitud fija.

## El problema

Probaste tu endpoint de LLM con k6 a 500 usuarios concurrentes. Aguantó. Lo desplegaste. En producción, con 200 usuarios reales, el servicio se vino abajo — el P99 del TTFT explotó, GPUs saturadas.

Pasaron dos cosas. Primero, k6 envió 500 prompts idénticos — tu request-coalescing y tu caché de prefijos hicieron que pareciera que manejabas 500 decodificaciones concurrentes cuando en realidad manejabas una. Segundo, k6 no mide la latencia entre tokens en las respuestas en streaming como la percibe el ojo; ve una conexión HTTP, no 500 tokens que llegan a intervalos variables.

Las pruebas de carga para LLMs son una disciplina propia.

## El concepto

### La trampa del GIL (Locust)

Locust usa Python y ejecuta la tokenización en el cliente bajo el GIL. Con alta concurrencia, el tokenizador se encola detrás de la generación de peticiones. La latencia entre tokens reportada incluye el backlog de tokenización del cliente. Crees que el servidor es lento; es el harness de pruebas.

Solución: la extensión LLM-Locust mueve la tokenización a procesos separados, o usa un harness en un lenguaje compilado (k6, LLMPerf con tokenizers.rs).

### La trampa de la uniformidad de prompts

Todas las herramientas de prueba de carga conocidas te permiten configurar un solo prompt. En una prueba en bucle de 10.000 iteraciones se envía exactamente el mismo prompt cada vez. El servidor ve el mismo prefijo siempre — los aciertos de caché de prefijos se acercan al 100%, el rendimiento parece excelente.

Solución: muestrear de una distribución de prompts. LLMPerf usa `--mean-input-tokens 500 --stddev-input-tokens 150` — longitudes diversas, contenido diverso.

### Cuatro patrones de carga

1. **Estado estable** — RPS constante durante 30-60 min. Detecta: regresiones de rendimiento en la línea base.
2. **Rampa** — aumentar el RPS linealmente de 0 al objetivo durante 15 min. Detecta: punto de quiebre de capacidad, anomalías de calentamiento.
3. **Pico** — multiplicación súbita del RPS por 3-10x durante 2 min y luego de vuelta. Detecta: latencia de autoscaling, saturación de colas, impacto del cold-start.
4. **Soak** — estado estable durante 4-8 horas. Detecta: fugas de memoria, deriva del pool de conexiones, desborde de la observabilidad.

### Mapa de herramientas para 2026

**LLMPerf** (Anyscale) — Python pero con tokenización respaldada por Rust. Prompts con media/desviación estándar. Con soporte de streaming. La mejor opción por defecto para ejecuciones de rendimiento.

**NVIDIA GenAI-Perf** — la referencia de NVIDIA. Usa el cliente de Triton; cobertura de métricas exhaustiva. Ten en cuenta que su ITL excluye el TTFT; el de LLMPerf lo incluye. Dos herramientas producen un TPOT distinto para el mismo servidor.

**LLM-Locust** (TrueFoundry) — extensión de Locust que corrige la trampa del GIL. DSL de Locust familiar + métricas de streaming.

**guidellm** — benchmarking sintético a gran escala.

**k6 v2026.1.0** + **k6 Operator 1.0 GA (sept 2025)**:
- El propio k6 (Go, compilado, sin GIL) añadió métricas con soporte de streaming.
- k6 Operator usa los CRDs TestRun / PrivateLoadZone para pruebas distribuidas nativas de Kubernetes.
- Ideal para puertas de CI/CD y pruebas de SLA.

**Vegeta** — Go, más simple que k6. Saturación HTTP a tasa constante. No está orientado a LLMs, pero es bueno para probar gateways / límites de tasa.

**Locust 2.43.3 de fábrica** — sufre la trampa del GIL con LLMs. Usable solo con la extensión LLM-Locust.

### Puerta de SLA en CI

Ejecuta k6 en el PR con:

- 30-50 iteraciones, cada una al RPS de línea base.
- Criterios: P50/P95 de TTFT, 5xx < 5%, TPOT por debajo del umbral.
- Rompe el build si se incumple.

### Distribución realista de prompts

Constrúyela a partir de muestras de tráfico real (si las tienes) o de distribuciones publicadas (p. ej., prompts de ShareGPT para chat, HumanEval para código). Pásale a LLMPerf la media + desviación estándar. Evita a toda costa el bucle con un único prompt.

### Números que deberías recordar

- k6 Operator 1.0 GA: septiembre de 2025.
- k6 v2026.1.0: métricas con soporte de streaming.
- Ejecución típica de LLMPerf: 100-1000 peticiones a concurrencia X.
- Puerta de CI típica: 30-50 iteraciones por PR.
- Cuatro patrones: estado estable, rampa, pico, soak.

```figure
load-pattern-waves
```

## Úsalo

`code/main.py` simula una prueba de carga con una distribución de prompts realista, mide el TPOT efectivo y demuestra la trampa del prompt uniforme.

## Envíalo a producción

Esta lección produce `outputs/skill-load-test-plan.md`. Dados un workload y un SLA, elige la herramienta y diseña los cuatro patrones de carga.

## Ejercicios

1. Ejecuta `code/main.py`. Compara la distribución uniforme con la realista — ¿dónde está la brecha?
2. Escribe el script de k6 para una puerta de CI: TTFT P95 < 800 ms con 100 concurrentes, tiempo de ejecución de 5 minutos.
3. Tu prueba soak muestra la memoria creciendo 50 MB/hora. Nombra tres causas y la instrumentación para distinguirlas.
4. Prueba de pico de 10 RPS a 100 RPS. ¿Cuál es el tiempo de recuperación esperado si Karpenter + vLLM production-stack están en su lugar (Fase 17 · 03 + 18)?
5. GenAI-Perf reporta TPOT=6 ms; LLMPerf reporta TPOT=11 ms en el mismo servidor. Explícalo.

## Términos clave

| Término | Lo que dice la gente | Lo que significa en realidad |
|------|------------------------|
| LLMPerf | "el harness de LLM" | Herramienta de benchmarks de Anyscale, con soporte de streaming |
| GenAI-Perf | "la herramienta de NVIDIA" | Harness de referencia de NVIDIA |
| LLM-Locust | "Locust para LLMs" | Extensión de Locust que corrige la trampa del GIL |
| guidellm | "benchmark sintético" | Herramienta sintética a gran escala |
| k6 Operator | "k6 en K8s" | k6 distribuido basado en CRDs |
| Trampa del GIL | "sobrecarga del cliente Python" | El backlog de tokenización infla la latencia reportada |
| Trampa de la uniformidad de prompts | "la mentira del prompt único" | El bucle con el mismoPrompt acierta en caché e infla el rendimiento |
| Estado estable | "carga constante" | RPS plano durante N minutos |
| Rampa | "subida lineal" | De 0 al objetivo durante un periodo dado |
| Pico | "prueba de ráfaga" | Multiplicador repentino y luego reversión |
| Soak | "prueba larga" | Horas para detectar fugas |

## Lecturas adicionales

- [TianPan — Pruebas de carga de aplicaciones LLM](https://tianpan.co/blog/2026-03-19-load-testing-llm-applications)
- [PremAI — Pruebas de carga de LLMs en 2026](https://blog.premai.io/load-testing-llms-tools-metrics-realistic-traffic-simulation-2026/)
- [NVIDIA NIM — Introducción al benchmarking de inferencia de LLM](https://docs.nvidia.com/nim/large-language-models/1.0.0/benchmarking.html)
- [TrueFoundry — LLM-Locust](https://www.truefoundry.com/blog/llm-locust-a-tool-for-benchmarking-llm-performance)
- [LLMPerf](https://github.com/ray-project/llmperf)
- [k6 Operator](https://github.com/grafana/k6-operator)