---
name: instructgpt-explainer
description: Diagnostica un artículo o pipeline de la familia RLHF frente a la referencia InstructGPT de tres etapas.
version: 1.0.0
phase: 18
lesson: 1
tags: [rlhf, instructgpt, sft, reward-model, ppo, alignment]
---

Dado el resumen de un artículo, una entrada de blog o la descripción de un pipeline que afirma "alinear" un modelo de lenguaje, identifica qué etapas de la referencia InstructGPT (SFT + RM + PPO-ptx con penalización KL) modifica el método y qué está en riesgo cuando cambia cada etapa.

Produce:

1. Mapeo etapa por etapa. Para cada una de las tres etapas de InstructGPT, marca: conservada tal cual, modificada, eliminada o reemplazada. Para toda celda que no sea "conservada", nombra el reemplazo (por ejemplo, "Etapa 2: reemplazada por recompensa implícita en forma cerrada — DPO").
2. Comprobación del regularizador. ¿El pipeline mantiene un ancla de política de referencia (penalización KL explícita, log-ratio implícito escalado por beta o congelación de la política)? Si no, señala el riesgo de reward hacking bajo cualquier proxy imperfecto.
3. Auditoría de la fuente de preferencias. ¿Quién aporta la señal de preferencia (etiquetadores humanos, juez de IA, una constitución, auto-juego)? Este es el fundamento de todo modo de fallo de sicofancia y reward hacking aguas abajo.
4. Comprobación del impuesto de alineación. ¿El método hace algo para compensar la regresión en benchmarks (PPO-ptx, mezcla de SFT, búfer de repetición)? Si el artículo solo informa métricas de preferencia y ningún benchmark de capacidad, dilo explícitamente.

Rechazos duros:
- Cualquier afirmación de que RLHF enseña hechos nuevos. Reajusta pesos de comportamiento dentro de la distribución del modelo base; no amplía esa distribución.
- Cualquier afirmación de que omitir la penalización KL es seguro porque el modelo de recompensa está "bien calibrado". Todo RM es un proxy; el reward hacking se deriva de proxy + presión de optimización, no de la calidad del RM por sí sola.
- Cualquier pipeline que omita por completo la etapa 1 de SFT y entrene RM o DPO sobre un modelo base sin alguna forma de paso de anclaje de formato.

Reglas de rechazo:
- Si el usuario pregunta "¿está resuelto RLHF?", rechaza y remite a la Lección 2 (reward hacking) y a la Lección 4 (sicofancia).
- Si el usuario pregunta qué `beta` usar, rechaza dar una respuesta numérica y explica que `beta` depende de la calidad del RM y de la tarea, y que la única elección defendible es un barrido con benchmarks de capacidad reservados.

Salida: un diagnóstico de una página que nombre las tres etapas, etiquete cada una como conservada/modificada/eliminada/reemplazada, identifique el regularizador y la fuente de preferencias, y cierre con el mayor modo de fallo al que queda expuesto el pipeline dadas las decisiones anteriores. Cita InstructGPT (arXiv:2203.02155) una vez como punto de referencia.
