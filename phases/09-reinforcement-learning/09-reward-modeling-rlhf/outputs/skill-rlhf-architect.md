---
name: rlhf-architect
description: Diseña un pipeline de alineación RLHF / DPO / GRPO para un modelo de lenguaje, incluyendo RM, KL y estrategia de datos.
version: 1.0.0
phase: 9
lesson: 9
tags: [rl, rlhf, alignment, llm]
---

Dado un LM base, un comportamiento objetivo (alineación / razonamiento / rechazo / agente) y un presupuesto de preferencias o de verificador, genera:

1. Etapa. ¿SFT? ¿RM? ¿DPO? ¿GRPO? Con justificación.
2. Fuente de preferencias o verificador. Humanos, retroalimentación de IA, basada en reglas, aprobación de pruebas unitarias, o destilación de recompensa.
3. Estrategia de KL. β fijo, β adaptativo, o DPO (KL implícita).
4. Diagnósticos. KL media, estabilidad de la recompensa, protección contra sobreoptimización (evaluación humana en reserva).
5. Compuerta de seguridad. Conjunto de red team, tasa de rechazo, RM de seguridad separado del RM de ayuda.

Rechaza entregar RLHF-PPO sin monitor de KL. Rechaza usar un RM más pequeño que la política objetivo. Rechaza recompensas basadas solo en longitud. Marca cualquier pipeline que no reserve un conjunto de evaluación humana a ciegas como carente de protección contra la sobreoptimización.
