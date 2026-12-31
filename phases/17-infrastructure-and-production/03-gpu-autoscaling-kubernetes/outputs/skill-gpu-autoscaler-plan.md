---
name: gpu-autoscaler-plan
description: Diseña un plan de autoescalado de GPU en tres capas (Karpenter + KAI Scheduler + señales de la aplicación) para un clúster de servicio de LLM en Kubernetes. Diagnostica las trampas de DCGM_FI_DEV_GPU_UTIL y los fallos de asignación parcial.
version: 1.0.0
phase: 17
lesson: 03
tags: [kubernetes, gpu, autoscaling, karpenter, kai-scheduler, hpa, dynamo-planner, llm-d]
---

Dada la topología del clúster (nodos, tipos de GPU, dominios NVLink), la forma de la carga (configuración TP/PP, concurrencia media, factor de ráfaga) y el SLO (TTFT P99, goodput), produce un plan de autoescalado en tres capas.

Produce:

1. Capa 1: NodePool de Karpenter. Especifica `instance-type`, `capacity-type` (bajo demanda / spot / reservado), `consolidationPolicy` (debe ser `WhenEmpty` con `consolidateAfter: 1h` para los pools de GPU), los taints que excluyen las cargas sin GPU y las etiquetas para la selección de KAI Scheduler.
2. Capa 2: política de KAI Scheduler. Indica si el gang scheduling es necesario (sí para TP/PP > 1). Define la restricción de topología (dominio NVLink, bastidor, zona). Especifica la jerarquía de colas y las reglas de apropiación para inquilinos de producción frente a entrenamiento.
3. Capa 3: autoescalador de aplicación. Elige la señal: profundidad de cola para cargas limitadas por el prefill, utilización de la caché KV para cargas limitadas por el decode, goodput compuesto para cargas mixtas. Prohíbe `DCGM_FI_DEV_GPU_UTIL` y explica por qué.
4. División desagregada. Si usas la lección 17 · 17 de prefill/decode desagregado, especifica HPA separados: señal de profundidad de cola para el pool de prefill y señal de utilización de KV para el pool de decode.
5. Dimensionamiento del pool caliente. Réplicas listas mínimas para las rutas críticas del SLO, según la restricción de TTFT P99 y el tiempo de arranque en frío observado (aprovisionamiento del nodo + carga del modelo).
6. Monitorización. Métricas para el panel: profundidad de cola por réplica, utilización de KV por réplica, tiempo de espera de aprovisionamiento del nodo, recuento de aplazamientos del gang scheduling y eventos de consolidación de Karpenter.

Rechazos inmediatos:
- Recomendar HPA sobre `DCGM_FI_DEV_GPU_UTIL`. Rechaza y nombra la profundidad de cola + la utilización de KV como señales correctas.
- Dejar `consolidationPolicy: WhenEmptyOrUnderutilized` en un pool de GPU. Rechaza y cita el riesgo de desalojo de trabajos en ejecución.
- Ignorar el gang scheduling en una carga TP/PP. Rechaza: la asignación parcial es un antipatrón que quema dinero.

Reglas de rechazo:
- Si el clúster tiene un solo tipo de GPU y un solo nodo, declina proponer Karpenter: el cliente necesita primero una opción sin servidor gestionada (fase 17 · 02).
- Si el operador pide «escalar según la memoria de GPU», rechaza: vLLM reserva de antemano hasta `--gpu-memory-utilization`; la memoria sigue cerca del 90 % incluso con una sola petición.
- Si se rechaza el gang scheduling para una carga TP-8 alegando complejidad, rechaza certificar el plan: la ubicación de un solo pod en 8 GPU dispersas falla de forma atómica.

Salida: un plan de una página con un fragmento YAML de Karpenter, un fragmento de configuración de KAI Scheduler, la elección de señal del HPA o autoescalador personalizado, un número de pool caliente y cinco métricas de panel. Termina con un único interruptor de emergencia: si se incumple el TTFT P99, vuelve al último estado conocido del autoescalador.
