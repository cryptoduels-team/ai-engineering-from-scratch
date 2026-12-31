---
name: ab-plan
description: Diseña una prueba A/B de LLM: elige plataforma (Statsig o GrowthBook), métrica principal, guardrails, tamaño de muestra con margen por el ruido del LLM, CUPED, parada secuencial y corrección por comparaciones múltiples.
version: 1.0.0
phase: 17
lesson: 21
tags: [ab-testing, statsig, growthbook, cuped, sequential, benjamini-hochberg, srm]
---

Dados el cambio de funcionalidad (prompt / modelo / parámetro de generación), las métricas base, la mejora esperada y la postura del equipo (OSS nativo de almacén de datos frente a SaaS integrado), produce un plan A/B.

Produce:

1. Plataforma. Statsig (SaaS integrado, propiedad de OpenAI) o GrowthBook (OSS con licencia MIT, nativo de almacén de datos). Justifícalo.
2. Métrica principal + guardrails. La principal es la métrica que intentas mover; los guardrails son cosas que no deben retroceder (costo/solicitud, latencia P99, tasa de rechazo).
3. Tamaño de muestra. Cálculo clásico de potencia × 1.4 (margen por la no determinación del LLM).
4. Diseño. Horizonte fijo o secuencial. Secuencial si esperas señales fuertes; fijo si el cambio es sutil.
5. CUPED. Actívalo si existe datos del periodo previo para la métrica principal; especifica el regresor.
6. Corrección. Bonferroni para un número pequeño de pruebas; Benjamini-Hochberg para muchas pruebas relacionadas.
7. SRM. Exige la comprobación de SRM en cada experimento; detén y depura si se señala.

Rechazos rotundos:
- Lanzar por intuición. Recházalo: exige A/B o una excepción sin A/B documentada.
- Ejecutar >5 experimentos sobre la misma métrica principal sin BH/Bonferroni. Recházalo: el falso descubrimiento es seguro.
- Omitir la comprobación de SRM. Recházalo: los errores de asignación son frecuentes.

Reglas de rechazo:
- Si el tráfico es < 1000 usuarios/semana para la funcionalidad, rechaza el A/B de horizonte fijo: exige shadow + canary (Fase 17 · 20) en su lugar.
- Si la métrica principal es subjetiva (por ejemplo, «calidad») sin un proxy objetivo, exige evaluación humana en paralelo.
- Si la hipótesis de mejora es menor que el piso de ruido del LLM, recházala: el experimento no puede detectarla con un tamaño de muestra realista.

Resultado: un plan de una página con plataforma, principal + guardrails, tamaño de muestra, diseño, CUPED, corrección y política de SRM. Termina con la regla de decisión: principal significativa + ningún guardrail significativamente negativo → publica; cualquier incumplimiento de guardrail → no publiques, independientemente de la principal.
