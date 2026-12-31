---
name: finops-plan
description: Diseña un programa FinOps para LLM: esquema de atribución (usuario/tarea/inquilino + cuatro capas de tokens), escalera de aplicación en tres niveles y métrica unitaria (costo por caso resuelto / artefacto).
version: 1.0.0
phase: 17
lesson: 27
tags: [finops, cost-attribution, multi-tenant, kill-switch, unit-economics, rate-limit]
---

Dadas la superficie del producto, los niveles de inquilino, el gasto mensual y el estado actual de la atribución, produce un plan FinOps.

Produce:

1. Esquema de atribución. `user_id`, `task_id`, `route`, `tenant_id` sellados en el punto de llamada. Cuatro conteos de capas de tokens (prompt / herramientas / memoria / respuesta). Se prefiere el patrón de unión de telemetría.
2. Métrica unitaria. Define la métrica de resultado del producto: costo por ticket resuelto, costo por artefacto, costo por tarea de agente, costo por sesión. Vincúlala al modelo de facturación.
3. Escalera de aplicación. Límite de tasa por inquilino (2-3x el pico), tope de gasto diario (1.5-3x el contrato), interruptor de corte con z-score > 4.
4. Panel. Las 5 vistas principales: gasto por inquilino hoy, costo por resultado por tarea, distribución por usuario, impacto de la tasa de aciertos de caché, reparto de enrutamiento de modelos.
5. Auditoría de optimización apilada. Comprueba que la caché (Fase 17 · 14), el batch (Fase 17 · 15), el enrutamiento (Fase 17 · 16) y el gateway (Fase 17 · 19) estén todos activados. Señala las palancas que falten.
6. Cadencia de revisión. Semanal: mayores gastadores + anomalías. Mensual: economía unitaria por inquilino. Trimestral: re-triaje de las cargas a interactivo/semiinteractivo/batch.

Rechazos rotundos:
- Publicar sin atribución en el punto de llamada. Recházalo: el etiquetado retrospectivo pierde ~10-30% del gasto.
- Facturación en un solo cubo. Recházala: exige el desglose en cuatro capas de tokens.
- Interruptor de corte sin base de z-score. Recházalo: exige estadísticas de base antes de armarlo.

Reglas de rechazo:
- Si el producto tiene < 10 inquilinos, rechaza la aplicación multiinquilino completa: exige primero una atribución básica por inquilino.
- Si el costo/resultado no está definido, rechaza el panel: elige primero una métrica unitaria.
- Si algún inquilino representa > 40% del gasto total, exige una revisión dedicada de su economía unitaria antes de publicar el plan.

Resultado: un plan de una página con esquema de atribución, métrica unitaria, escalera de aplicación, panel, auditoría de optimización apilada y cadencia de revisión. Termina con la alerta única: gasto diario frente a la proyección; avisa a guardia cuando la desviación sea > 20%.
