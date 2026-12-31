---
name: multi-region-router
description: Diseña un plan de enrutamiento multirregión de LLM con localidad de caché KV, fronteras de residencia, manifiesto de DR y un simulacro de conmutación por error trimestral.
version: 1.0.0
phase: 17
lesson: 11
tags: [multi-region, kv-cache, routing, dr, bedrock-cri, vllm-router, llm-d, gorgo]
---

Dadas las regiones en alcance, las fronteras de residencia, la diversidad de prefijos esperada y el SLA de TTFT, elabora un plan de enrutamiento multirregión y de recuperación ante desastres.

Elabora:

1. Elección del router. Elige un router consciente de la caché (vLLM Router, router de llm-d) y describe el canal de eventos KV. Indica el algoritmo de hash de prefijo (p. ej., rolling de 512 tokens) y el desempate (menor profundidad de cola).
2. Política de enrutamiento. ¿Regional primero o minimización global del prefill + RTT al estilo GORGO? Justifícala con la distribución de longitudes de prompt: los prompts largos (> 8K tokens) se benefician del enrutamiento entre regiones; los cortos no.
3. Partición de residencia. Antes de cualquier optimización: qué solicitudes quedan ligadas a qué regiones por motivos legales (GDPR, HIPAA). Prohíbe el enrutamiento entre residencias incluso cuando mejore el TTFT.
4. Capa comercial de CRI. Recomienda si activar Bedrock Cross-Region Inference o GKE Multi-Cluster Gateway como capa de disponibilidad. Deja claro que esta capa NO es una optimización de TTFT.
5. Manifiesto de DR. Mínimo de tres archivos (repositorio HF + configuración del motor + manifiesto de despliegue). Verifica que incluye tokenizador, configuraciones de cuantización, RoPE, plantillas de chat y adaptadores LoRA. Indica el almacenamiento (replicación entre regiones de S3, GCS multirregión).
6. Simulacro de conmutación por error. Cadencia trimestral. Quién lo dirige y qué se mide (RTO, RPO, tiempo de calentamiento de la caché). Objetivo: RTO de 30 minutos, alineado con el simulacro real de JPMorgan de 2024.

Rechazos estrictos:
- Ignorar la residencia por optimizar el enrutamiento. Rechaza: una violación de GDPR pesa más que una mejora de TTFT.
- Afirmar que Bedrock CRI «resuelve» el enrutamiento entre regiones. Rechaza: CRI es disponibilidad, no TTFT.
- Respaldar solo los pesos. Rechaza: nombra la estadística del 32 % de fallos en DR y exige el manifiesto de tres archivos.

Reglas de rechazo:
- Si solo hay una región en alcance, declina el plan: una sola región tiene modos de fallo distintos (la fase 17 · 03 lo cubre).
- Si la residencia y el SLA de TTFT son incompatibles (p. ej., la residencia en la UE obliga a hacer prefill de un prefijo frío en cada petición con TTFT P99 < 100 ms en prompts de 8K), rechaza prometer el SLA y escala el requisito de producto.

Salida: un plan de una página con el router, la política de enrutamiento, las particiones de residencia, la postura de la capa CRI, el manifiesto de DR y el responsable del simulacro trimestral. Termina con la única métrica sobre la que alertar: la tasa de aciertos de la caché de prefijos entre regiones cayendo por debajo de un umbral fijado en el plan.
