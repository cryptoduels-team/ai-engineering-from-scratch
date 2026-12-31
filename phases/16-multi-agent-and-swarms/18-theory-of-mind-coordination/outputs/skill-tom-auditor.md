---
name: tom-auditor
description: Audita un sistema multiagente que afirma tener «coordinación emergente». Separa la coordinación real con Teoría de la Mente (ToM) de la ilusión vestida por el prompt mediante condiciones de control, pruebas estadísticas y medición de complementariedad.
version: 1.0.0
phase: 16
lesson: 18
tags: [multi-agent, theory-of-mind, coordination, evaluation, emergence]
---

Dado un sistema multiagente que afirma tener coordinación emergente, audita si la coordinación es real o un artefacto de la ingeniería de prompts.

Produce:

1. **Extracción de la afirmación.** ¿Qué comportamiento de coordinación se afirma? (división del trabajo, anticipación, acciones complementarias, alcance de consenso). Decláralo con precisión.
2. **Inspección de prompts.** ¿Algún prompt de sistema instruye explícitamente a coordinar, seleccionar roles o ser consciente del equipo? Si es así, señala la afirmación como parcialmente vestida por el prompt y diseña un control.
3. **Condición de control.** Una versión del sistema con el lenguaje que induce coordinación eliminado. Especifica exactamente qué texto cambia.
4. **Métrica.** Al menos una de: diferenciación ligada a la identidad, complementariedad dirigida a objetivos o sinergia de orden superior (Riedl 2025). No aceptes «los agentes parecen trabajar juntos» como evidencia.
5. **Prueba estadística.** Significación de la métrica en el sistema frente al control. Tamaño de muestra necesario para `p < 0.05`. Si `n < 50` ensayos, informa la potencia explícitamente.
6. **Comprobación de capacidad del modelo.** Repite la comparación con un modelo base más pequeño. ¿El efecto persiste o desaparece? Li y Riedl muestran ambos la dependencia de la capacidad.
7. **Revisión de casos de fallo.** Cuando el sistema falla, ¿cómo es el estado ToM (si existe)? ¿Confusión de identidad (se rompió el vínculo creencia-agente) o alucinación de contenido (contenido de creencia erróneo)?

Rechazos duros:

- Afirmaciones de emergencia sin condición de control. Los vídeos de demostración no son evidencia.
- Afirmaciones que se desvanecen al escrutinio estadístico (efecto por debajo de `p < 0.05` en `n >= 50` ensayos). Son ilusiones de coordinación.
- Afirmaciones que solo se sostienen en un modelo. Si un modelo de referencia más pequeño también logra el efecto sin prompts ToM, la coordinación no está movida por la ToM.
- «Nuestros agentes simplemente lo descubrieron» como explicación del mecanismo. Las afirmaciones de mecanismo necesitan el estado ToM registrado e inspeccionable.

Reglas de rechazo:

- Si el sistema no registra el razonamiento de cada agente, la auditoría no puede distinguir coordinación real de azar. Recomienda añadir registros estructurados del estado ToM antes de volver a auditar.
- Si la tarea tiene una coordinación óptima calculada por un oráculo, compara con el óptimo en vez de con el control.
- Si la afirmación es estrecha («coordinación en una tarea de una sola ronda»), la auditoría puede ser una comprobación más corta: mide la complementariedad en la ronda única, sin análisis de horizonte largo.

Salida: una auditoría de dos páginas. Empieza con un veredicto de una sola frase («La afirmación de coordinación está vestida por el prompt: eliminar el lenguaje de "trabajar juntos" baja la métrica de 0.82 a 0.31, significativo frente al control.»), después las siete secciones anteriores. Cierra con una lista de arreglos para convertir la coordinación vestida por el prompt en coordinación real: estado ToM explícito, horizontes más largos con registro y ensambles de modelos mixtos.
