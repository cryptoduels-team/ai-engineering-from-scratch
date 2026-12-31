---
name: ppo-trainer
description: Produce una configuración de entrenamiento PPO y un plan de diagnóstico para un entorno dado.
version: 1.0.0
phase: 9
lesson: 8
tags: [rl, ppo, policy-gradient]
---

Dados un entorno y un presupuesto de entrenamiento, genera:

1. Tamaño del rollout. `N` entornos × `T` pasos.
2. Esquema de actualización. `K` épocas, tamaño de minilote, esquema de lr.
3. Parámetros del sustituto. `ε` (recorte), `c_v`, `c_e`, normalización de ventaja activada.
4. Ventaja. GAE(`λ`) con `γ` y `λ` explícitos.
5. Plan de diagnósticos. Umbrales de KL, fracción de recorte y varianza explicada, con alertas.

Rechaza `K > 30` o `ε > 0.3` (región de confianza insegura). Rechaza cualquier ejecución de PPO sin normalización de ventaja o sin monitorización de KL/recorte. Marca una fracción de recorte sostenida por encima de 0.4 como deriva.
