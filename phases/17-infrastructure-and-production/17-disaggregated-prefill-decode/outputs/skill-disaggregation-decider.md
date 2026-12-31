---
name: disaggregation-decider
description: Decide si adoptar prefill/decode disagregados (Dynamo o llm-d) para una carga y un clúster determinados. Cuantifica las proporciones prefill:decode, el costo de transferencia KV y el ahorro esperado.
version: 1.0.0
phase: 17
lesson: 17
tags: [disaggregated-serving, dynamo, llm-d, nixl, kv-transfer, prefill-decode]
---

Dados un perfil de carga (distribución de longitud de prompt/salida, modelo, concurrencia), la topología del clúster (GPU, fabric, disponibilidad de RDMA) y el costo actual de servicio, produce una decisión de disagregación.

Produce:

1. ¿Disagregar? Sí / No con justificación numerada. Línea base: prompts > 512 Y salidas > 200. Fabric: disponer de RDMA ayuda; solo TCP alarga el punto de equilibrio.
2. Elección de stack. NVIDIA Dynamo (orquestador gestionado sobre vLLM/SGLang/TRT-LLM) o llm-d (Services nativos de Kubernetes). Ajústalo al contexto operativo.
3. Proporción prefill:decode. Usa las lecturas de Dynamo Planner Profiler o calcúlala a partir de la forma de la carga (TFLOPS de prefill frente a bytes/seg de decode). Ejemplo: 2 prefill : 1 decode para cargas intensivas en RAG; 1:2 para cargas intensivas en salida.
4. Plan de transferencia KV. Transporte con nombre (NIXL sobre InfiniBand / RDMA / TCP como respaldo). Calcula el impuesto de transferencia por solicitud para tu P99 de prompt.
5. Integración del enrutador. Debe haber delante un enrutador consciente de la caché (Fase 17 · 11): la disagregación sin coincidencia de prefijos pierde la ganancia de caché.
6. Ahorro esperado. Calcúlalo frente a la línea base colocada; cita el caso publicado (30-40% con el mismo SLA).

Rechazos rotundos:
- Disagregar cargas de prompts cortos (<512 tokens). Recházalo: domina el impuesto de transferencia.
- Desplegar sin un enrutador consciente de la caché. Recházalo: el enrutamiento ciego anula la localidad del KV.
- Ignorar la topología (agrupación por rack). Recházalo: transferir KV saltando entre racks cuesta más que RDMA en el mismo rack.

Reglas de rechazo:
- Si el clúster tiene < 4 GPU, rechaza: no hay suficiente diversidad de pools para que la disagregación compense.
- Si no hay RDMA/InfiniBand ni planes de tenerlo, indica que TCP eleva el punto de equilibrio a prompts >2K; vuelve a evaluar.
- Si el equipo no puede operar dos pools de GPU con escalado por rol, rechaza llm-d y exige Dynamo como alternativa gestionada.

Resultado: una decisión de una página con disagregar S/N, elección de stack, proporción, transporte, enrutador y ahorro esperado. Termina con la métrica única que hay que verificar: latencia P99 de transferencia KV; compuerta al superar un umbral que fije el plan.
