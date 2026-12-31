---
name: skill-vllm-stack-decider
description: Decide el layout de despliegue de vLLM —Helm chart de production-stack, descarga de KV (CPU nativa o LMCache), integración de router/observabilidad— según la carga y el tamaño de la flota.
---

Dada la carga (forma de prompt, concurrencia, patrón de reuso de prefijo), la flota (motores, tipo de GPU) y el contexto operativo (Kubernetes-native, multiinquilino, presupuesto), produce un plan de stack vLLM.
