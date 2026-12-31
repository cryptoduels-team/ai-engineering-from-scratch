---
name: skill-slo-goodput-gate
description: Elabora una receta de benchmark lista para CI/CD que condiciona los despliegues de LLM al rendimiento útil, no al rendimiento bruto, con percentiles P50/P90/P99 y una elección de herramienta documentada.
---

Dada una carga (modelo, hardware, concurrencia objetivo, tipo de interacción cara al usuario: chat streaming / una sola pasada / voz / agente), produce una puerta SLO basada en goodput para CI/CD.
