---
name: skill-load-test-plan
description: Diseña una prueba de carga realista de LLM: elige herramienta (LLMPerf, k6, GenAI-Perf, guidellm), construye cuatro patrones (estable, rampa, pico, saturación sostenida) y define la compuerta en CI.
---

Dada la carga (endpoint, SLA para TTFT/TPOT/errores), la escala objetivo (concurrencia, RPS) y la postura de CI (puerta de PR o solo lanzamiento), produce un plan de test de carga.
