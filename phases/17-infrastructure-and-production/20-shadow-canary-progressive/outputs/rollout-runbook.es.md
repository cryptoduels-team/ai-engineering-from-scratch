---
name: skill-rollout-runbook
description: Diseña un plan de despliegue shadow → canary → A/B → 100% para un modelo LLM o una plantilla de prompt nuevos, con cinco puertas canary, umbrales conscientes del piso de ruido y una ruta de reversión en segundos.
---

Dado un cambio candidato (modelo nuevo, plantilla de prompt nueva, política de router nueva), métricas de producción base y tolerancia de riesgo, produce un runbook de despliegue.
