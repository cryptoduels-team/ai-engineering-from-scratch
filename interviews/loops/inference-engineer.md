---
role: inference-engineer
title: Inference engineer loop
minutes: 240
updated: 2026-11-03
---

Un loop para un rol que sirve modelos abiertos. Cada ronda nombra una carta. La skill interview-prep ejecuta las rondas en este orden.

- **screen**, 30 minutos: preguntas sobre el KV cache, el batching y las métricas de un motor de serving, de [sistemas de inferencia y serving](../questions/inference-serving/README.md). (card: inference-serving)
- **ml-depth**, 45 minutos: memoria, cuantización y el costo del contexto largo. (card: gpu-memory-quantization)
- **debugging**, 45 minutos: un incidente medido, leer un listing a la vez, de [incidentes y escenarios](../scenarios/README.md). (card: scenarios)
- **system-design**, 60 minutos: diseña una API de inferencia con batching para una carga y un objetivo de latencia declarados. (card: system-design)
- **coding**, 45 minutos: una tarea práctica que construye una parte de la ruta de serving. (card: coding)
- **behavioral**, 15 minutos: una vez en la que cambiaste una decisión porque una medición no coincidía contigo. (card: behavioral)