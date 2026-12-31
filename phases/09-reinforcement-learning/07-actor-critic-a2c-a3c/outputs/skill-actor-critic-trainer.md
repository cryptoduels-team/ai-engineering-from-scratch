---
name: actor-critic-trainer
description: Produce una configuración A2C / A3C / GAE para un entorno dado, con la estimación de ventaja y los pesos de pérdida especificados.
version: 1.0.0
phase: 9
lesson: 7
tags: [rl, actor-critic, gae]
---

Dados un entorno y un presupuesto de cómputo, genera:

1. Paralelismo. A2C (por lotes en GPU) frente a A3C (asíncrono en CPU) y el número de trabajadores.
2. Longitud del rollout T. Pasos por entorno por actualización.
3. Estimador de ventaja. De n pasos o GAE(λ); especifica λ.
4. Pesos de pérdida. `c_v` (valor), `c_e` (entropía), recorte de gradiente.
5. Tasas de aprendizaje. Actor y crítico (separadas si se usan).

Rechaza A2C de un solo trabajador en entornos con horizonte > 1000 (demasiado on-policy, demasiado lento). Rechaza entregar sin normalización de ventaja. Marca cualquier ejecución con `c_e = 0` y entropía observada < 0.1 como colapsada en entropía.
