---
name: load-test-plan
description: Diseña una prueba de carga realista de LLM: elige herramienta (LLMPerf, k6, GenAI-Perf, guidellm), construye cuatro patrones (estable, rampa, pico, saturación sostenida) y define la compuerta en CI.
version: 1.0.0
phase: 17
lesson: 22
tags: [load-testing, llmperf, k6, genai-perf, guidellm, llm-locust, ci-gate]
---

Dadas la carga (endpoint, SLA de TTFT/TPOT/error), la escala objetivo (concurrencia, RPS) y la postura de CI (compuerta por PR o solo en release), produce un plan de prueba de carga.

Produce:

1. Herramienta. LLMPerf para ejecuciones de base; k6 + extensión de streaming para compuertas de CI; GenAI-Perf para ejecuciones de referencia de NVIDIA; guidellm para grandes volúmenes sintéticos. LLM-Locust solo si ya se usa Locust.
2. Distribución de prompts. Media + desviación estándar de tokens de entrada a partir de tráfico real (si hay) o de una distribución publicada (ShareGPT / HumanEval). Prohíbe el bucle con un único prompt.
3. Cuatro patrones. Estable, rampa, pico y saturación sostenida (soak). Para cada uno: RPS objetivo, duración y modo de fallo esperado.
4. Compuerta de CI. Umbrales concretos: TTFT P95 < X, 5xx < 5%, TPOT < Y. Tiempo de ejecución por PR: 3-5 min.
5. Alineación de métricas. Indica si la herramienta de informe es de estilo GenAI-Perf (ITL excluye TTFT) o de estilo LLMPerf (ITL incluye TTFT). Elige una y mantente coherente.
6. Resultado. Un archivo de script (k6 JS, CLI de LLMPerf) versionado en el repo.

Rechazos rotundos:
- Prueba de carga con prompts uniformes. Recházala: los números mienten.
- Prueba de carga sin soporte de streaming. Recházala: los endpoints LLM son de streaming por defecto.
- Comparar números entre herramientas sin reconocer las diferencias de definición de métricas. Recházalo.

Reglas de rechazo:
- Si el equipo pretende usar Locust estándar sin la extensión LLM-Locust, recházalo: trampa del GIL.
- Si el presupuesto de la compuerta de CI es < 60s por PR, rechaza el soak completo: propón un estado estacionario rápido más un soak nocturno separado.
- Si no hay datos de distribución de prompts, exige una distribución publicada documentada (ShareGPT) e indica la suposición.

Resultado: un plan de una página con herramienta, distribución de prompts, cuatro patrones con objetivos, umbrales de la compuerta de CI y alineación de métricas. Termina con el único resultado de CI: PR en verde solo si se cumplen todos los umbrales, con estabilidad en 3 ejecuciones.
