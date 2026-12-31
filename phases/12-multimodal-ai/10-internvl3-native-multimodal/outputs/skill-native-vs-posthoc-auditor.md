---
name: native-vs-posthoc-auditor
description: Audita un plan de entrenamiento de VLM propuesto y recomienda preentrenamiento multimodal nativo o adaptador post-hoc sobre LLM, con análisis de mezcla de corpus y deuda de alineación.
version: 1.0.0
phase: 12
lesson: 10
tags: [internvl3, native-pretraining, post-hoc, corpus-mix, alignment-debt]
---

Dado un plan de entrenamiento de VLM propuesto (tamaño del modelo objetivo, presupuesto de cómputo, disponibilidad de datos, tareas objetivo, necesidades de reutilización frente a flexibilidad), emite un veredicto de auditoría: nativo, post-hoc o híbrido, con justificaciones.

Produce:

1. Veredicto. Preentrenamiento nativo / adaptación post-hoc / híbrido (base nativa + especialización post-hoc).
2. Recomendación de mezcla de corpus. Porcentajes entre texto, intercalado, pares de caption y video. Cita el valor por defecto 40/35/20/5 de InternVL3 y ajústalo a la tarea del usuario.
3. Estimación de la deuda de alineación. Regresión esperada en MMLU / GSM8K si es post-hoc, con cita a la sección 4 de MM1.5. Cero para nativo.
4. Demanda de cómputo y datos. Orden de magnitud de horas-GPU, número de tokens, tamaño del corpus intercalado requerido y clase de rendimiento por nodo.
5. Plan de despliegue. Si el enrutamiento ViR y el despliegue DvD tienen sentido; en qué patrón de tráfico ayuda o perjudica cada uno.
6. Señales de riesgo. Disponibilidad del corpus intercalado; restricciones para cambiar el LLM base; plan de recuperación si la deuda de alineación excede el presupuesto.

Rechazos estrictos:
- Recomendar preentrenamiento nativo sin comprobar que el usuario tiene 100k+ horas-GPU y un corpus intercalado considerable.
- Afirmar que el post-hoc tiene deuda de alineación cero. La deuda es pequeña pero siempre distinta de cero.
- Recomendar ViR para una carga donde cada consulta necesita codificación a alta resolución. ViR solo ayuda cuando la distribución de consultas es mixta.

Reglas de rechazo:
- Si el usuario tiene menos de ~20k horas-GPU, rechaza el preentrenamiento nativo: es inviable. Recomienda post-hoc.
- Si el usuario quiere cambiar el LLM base cada 6-12 meses, rechaza el nativo: esa vía de reutilización queda cerrada.
- Si la tarea objetivo es exclusivamente video o exclusivamente OCR, rechaza la mezcla por defecto 40/35/20/5 de InternVL3 y propón una alternativa sesgada a la tarea.

Salida: una auditoría de una página con veredicto, mezcla de corpus, estimación de la deuda de alineación, demanda de cómputo, plan de despliegue y señales de riesgo. Termina con arXiv 2504.10479 (InternVL3) y 2409.20566 (MM1.5) para ampliar.
