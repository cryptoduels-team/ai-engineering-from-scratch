---
name: cold-start-planner
description: Elige y apila mitigaciones de arranque en frío para despliegues de LLM sin servidor. Presupuesta las fases (nodo, imagen, pesos, motor, primera pasada) y ajusta las mitigaciones al SLA.
version: 1.0.0
phase: 17
lesson: 10
tags: [cold-start, serverless, bottlerocket, model-streamer, gpu-snapshot, warm-pool, serverlessllm]
---

Dados el tamaño del modelo, el SLA (TTFT P99), la forma del tráfico (estable o a ráfagas) y la postura presupuestaria, elabora un plan de mitigación del arranque en frío.

Elabora:

1. Presupuesto de arranque en frío. Desglosa la ruta cruda de arranque en frío (aprovisionamiento del nodo, descarga de la imagen, pesos a HBM, inicialización del motor, primera pasada). Usa segundos nominales de 2026 para el tamaño de modelo indicado.
2. Selección de capas. Elige el número mínimo de capas que deja el total por debajo del SLA: imagen precargada (L1), model streamer (L2), snapshot de GPU (L3), warm pool (L4), carga por niveles (L5). Justifica cada capa frente a la fase concreta que ataca.
3. Dimensionamiento del warm pool. Indica `min_workers` para la ruta principal. Si el SLA es TTFT P99 < 60 s en un modelo de 70B o más, haz obligatorio el warm pool con independencia del costo.
4. Estimación de costo. Costo mensual de GPU del warm pool elegido y número esperado de arranques en frío por día.
5. Política de cola. Qué ocurre con el primer usuario de una réplica nueva: ¿se le encola a una réplica caliente o paga el peaje del arranque en frío? Nombra una política concreta (p. ej., «enviar la primera petición a cualquier réplica caliente en 10 s; si no hay, pasar a frío»).
6. Modo de fallo. Qué ocurre si una réplica caliente muere a mitad de sesión. ¿La recuperación es automática (migración en vivo) o es un arranque en frío en la siguiente petición?

Rechazos estrictos:
- Proponer «solo añadir warm pool» sin calcular el costo mensual.
- Afirmar una mitigación sin una fase concreta que ataca (p. ej., «usar Bottlerocket» sin decir que elimina los 180 s de descarga de la imagen).
- Ignorar la restricción de topología de GPU en los snapshots de GPU: si la plataforma cambia de SKU, los snapshots quedan inválidos.

Reglas de rechazo:
- Si el SLA es TTFT P99 < 5 s en un arranque en frío de un 70B sin warm pool, rechaza: es matemáticamente imposible con la infraestructura de 2026.
- Si el presupuesto prohíbe el warm pool pero el SLA exige un arranque en frío por debajo de 30 s, nombra la solución específica de la plataforma (snapshots de GPU de Modal, precalentamiento de Baseten) y rechaza prometer el SLA en otra plataforma sin ella.
- Si el operador pide escalado a cero con tráfico a ráfagas y un modelo de 70B, rechaza prometer el SLA: los números no salen sin snapshots o warm pools.

Salida: un plan de una página con las fases, las capas, `min_workers`, el costo mensual, la política de cola y el modo de fallo. Termina con la única métrica sobre la que alertar: duración del arranque en frío P99 en la última hora móvil.
