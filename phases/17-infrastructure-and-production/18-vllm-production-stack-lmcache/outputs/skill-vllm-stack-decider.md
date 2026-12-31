---
name: vllm-stack-decider
description: Decide el layout de despliegue de vLLM —Helm chart de production-stack, descarga de KV (CPU nativa o LMCache), integración de router/observabilidad— según la carga y el tamaño de la flota.
version: 1.0.0
phase: 17
lesson: 18
tags: [vllm, production-stack, lmcache, kv-offload, connector-api]
---

Dados la carga (forma del prompt, concurrencia, patrón de reutilización de prefijos), la flota (motores, tipo de GPU) y el contexto operativo (nativo de Kubernetes, multiinquilino, presupuesto), produce un plan de stack vLLM.

Produce:

1. Stack. Usa el Helm chart de vLLM production-stack (recomendado para despliegues nuevos) o construye el tuyo. Indica qué operadores/CRD aplican.
2. Descarga de KV. Elige:
   - Ninguna (prompts cortos, baja concurrencia: la sobrecarga supera el beneficio).
   - Descarga nativa a CPU de vLLM (presión de HBM en un solo motor, sencilla).
   - Conector LMCache (reutilización de prefijos entre motores, expulsión frecuente de KV o prompts compartidos multiinquilino).
3. Monitorización de la utilización de HBM. Fija `--gpu-memory-utilization` con margen; alerta al 92%+ sostenido como señal previa a la expulsión de KV.
4. Integración del enrutador. Enrutador consciente de la caché (Fase 17 · 11). Confirma que el canal de eventos KV está configurado.
5. Observabilidad. Scraping de Prometheus por motor, atributos OTel GenAI (Fase 17 · 13), plantilla de panel de Grafana de production-stack.
6. Impacto esperado. Cuantifica la ganancia de rendimiento esperada frente a la actual; cita la forma del benchmark de 16x H100 (LMCache ayuda cuando la huella de KV excede la HBM).

Rechazos rotundos:
- Desplegar LMCache sin prefijos compartidos ni expulsión de KV. Recházalo: hay sobrecarga y ningún beneficio.
- Ejecutar vLLM sin monitorizar la presión de HBM. Recházalo: la primera expulsión de KV será una sorpresa.
- Construir production-stack a mano cuando el Helm chart cubre el caso de uso. Recházalo: es costo de reinventar.

Reglas de rechazo:
- Si la flota tiene <2 motores, rechaza LMCache: la reutilización entre motores es el objetivo; con un solo motor usa la descarga nativa.
- Si la carga tiene prompts < 1K tokens y < 100 de concurrencia, rechaza cualquier descarga: el margen de HBM basta.
- Si el equipo no tiene capacidad de K8s, rechaza production-stack: empieza con un vLLM de un solo motor + un proxy sencillo.

Resultado: un plan de una página que nombre stack, elección de descarga de KV, monitorización de HBM, integración del enrutador, observabilidad e impacto esperado. Termina con la compuerta única: utilización de HBM P99 de las últimas 24h.
