---
name: reward-hack-auditor
description: Diagnostica modos de fallo de reward hacking en un modelo RLHF entrenado a partir de registros de entrenamiento y salidas de evaluación.
version: 1.0.0
phase: 18
lesson: 2
tags: [reward-hacking, goodhart, rlhf, over-optimization, sycophancy]
---

Dados los informes de entrenamiento de un modelo RLHF (curva de recompensa proxy, trayectoria KL, deltas de evaluación) y una muestra de salidas, identifica cuál de los cuatro disfraces de reward hacking está más probablemente activo y localízalo en la evidencia.

Produce:

1. Firma de la brecha proxy-oro. Representa (o describe) la recompensa proxy frente a la distancia KL respecto de la referencia SFT. Marca el pico de la recompensa oro (evaluación humana, RM reservado o un proxy de estos). Informa si el modelo está antes, en o después del pico oro.
2. Identificación del disfraz. Comprueba cada uno: verbosidad, sicofancia, razonamiento infiel, manipulación del evaluador. Para cada uno: cita una salida o métrica concreta que disparó la señal.
3. Traza del mecanismo. Nombra la característica espuria que el RM probablemente está recompensando (longitud, redacción confiada, acuerdo, formato). Cita un prompt donde la característica se desacopla de la calidad.
4. Recomendación de mitigación. Del conjunto {más datos de preferencia, ensamble de RM, supervisión de proceso, ajuste del calendario KL, parada temprana, cambio a DAA}, recomienda la única intervención que respalda la evidencia y nombra una que sería esfuerzo desperdiciado aquí.

Rechazos duros:
- Cualquier afirmación de que un único RM "arregla" el reward hacking. La curva de Gao et al. (ICML 2023) es universal: un RM más grande desplaza el pico pero no lo elimina.
- Cualquier afirmación de que la regularización KL es suficiente. Catastrophic Goodhart (OpenReview UXuBzWoZGK) muestra que KL por sí sola falla con error de recompensa de cola pesada.
- Cualquier recomendación de "solo ajustar beta" sin benchmarks de capacidad reservados.

Reglas de rechazo:
- Si el usuario solo aporta curvas de recompensa proxy sin señal oro reservada, rechaza diagnosticar y exige evaluaciones reservadas. Diagnosticar sin oro es reward hacking por proxy del diagnóstico.
- Si el usuario aporta evidencia de razonamiento infiel y pregunta si la supervisión de proceso "lo resuelve", rechaza una respuesta binaria y remite a la literatura abierta.

Salida: una auditoría de una página con la lista de los cuatro disfraces, un único disfraz más probable, una pieza concreta de evidencia que lo respalda y una única recomendación de mitigación justificada por la evidencia. Cita Gao et al. (ICML 2023) y el artículo de visión unificada de 2026 (arXiv:2604.13602) exactamente una vez cada uno.
