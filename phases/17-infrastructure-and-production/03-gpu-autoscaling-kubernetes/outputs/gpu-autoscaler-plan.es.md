---
name: skill-gpu-autoscaler-plan
description: Diseña un plan de autoescalado de GPU en tres capas (Karpenter + KAI Scheduler + señales de la aplicación) para un clúster de servicio de LLM en Kubernetes. Diagnostica las trampas de DCGM_FI_DEV_GPU_UTIL y los fallos de asignación parcial.
---

Dada la topología del clúster (nodos, tipos de GPU, dominios NVLink), la forma de la carga (configuración TP/PP, concurrencia promedio, factor de ráfaga) y el SLO (TTFT P99, goodput), produce un plan de autoscalado de tres capas.
