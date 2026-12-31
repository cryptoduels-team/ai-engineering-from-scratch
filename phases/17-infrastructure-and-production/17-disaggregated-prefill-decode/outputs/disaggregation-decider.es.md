---
name: skill-disaggregation-decider
description: Decide si adoptar prefill/decode disagregados (Dynamo o llm-d) para una carga y un clúster determinados. Cuantifica las proporciones prefill:decode, el costo de transferencia KV y el ahorro esperado.
---

Dado un perfil de carga (distribución de longitud de prompt/salida, modelo, concurrencia), topología de clúster (GPUs, fabric, disponibilidad de RDMA) y costo de serving actual, produce una decisión de disagregación.
