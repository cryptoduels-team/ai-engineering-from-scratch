---
name: observability-stack
description: Elige un stack de observabilidad de LLM (plataforma de desarrollo + pasarela + capa opcional de escala) dados el stack, la escala, el presupuesto y la postura de licencias, y define el conjunto de atributos de OpenTelemetry GenAI.
version: 1.0.0
phase: 17
lesson: 13
tags: [observability, langfuse, langsmith, phoenix, arize, helicone, opik, opentelemetry, genai-conventions]
---

Dados el stack (LangChain / DSPy / SDK sin capa), la escala (trazas/día), el presupuesto, la postura de licencias (solo MIT o comercial aceptable) y el requisito de despliegue propio, elabora un plan de observabilidad.

Elabora:

1. Elección de la plataforma de desarrollo. Langfuse (OSS), LangSmith (comercial, prioriza LangChain), Opik (OSS de Comet) o ninguna. Justifícala con el stack y la licencia.
2. Elección de pasarela/telemetría. Helicone (proxy + pasarela), SigNoz (APM completo), OpenLLMetry (OTel puro). Si ya se usa una pasarela de IA (fase 17 · 19), nombra la integración.
3. Capa de escala/lago. Opcional; Arize AX o Iceberg sin procesar para analítica a largo plazo, Phoenix para la deriva de RAG.
4. Convenciones OTel GenAI. Especifica el conjunto mínimo de atributos: `gen_ai.system`, `gen_ai.request.model`, `gen_ai.usage.input_tokens`, `gen_ai.usage.output_tokens`, `gen_ai.request.temperature`, `gen_ai.response.finish_reasons`, más los propios de la organización (tenant_id, user_id, task).
5. Política de muestreo. 100 % de errores, 100 % de alto costo (> $0.10/llamada), tasa de muestreo de éxitos del N %. Ventana de retención en bruto (14d / 30d / 90d). Los agregados se conservan más tiempo.
6. Alertas. Cinco métricas que deben tener alerta: tasa de errores, TTFT P99, costo por petición, tasa de aciertos de la caché de prompts y tasa de rechazos.

Rechazos estrictos:
- Instrumentar dentro de un SDK específico de framework sin un respaldo OTel. Rechaza: dependencia del framework.
- Conservar el 100 % de las trazas con precios de nivel Datadog > $500/mes en una carga no regulada. Rechaza: recomienda muestreo.
- Ignorar las convenciones OpenTelemetry GenAI. Rechaza: la interoperabilidad de 2026 las exige.

Reglas de rechazo:
- Si las trazas/día son > 5M y el equipo insiste en retención total en Datadog, rechaza sin un pronóstico de costo.
- Si el equipo es solo MIT y elige LangSmith, rechaza: Langfuse es el equivalente MIT.
- Si el equipo no tiene pasarela de IA y elige Helicone como pasarela Y observabilidad, acéptalo: el proxy hace de pasarela hasta ~500 RPS (la fase 17 · 19 cubre la escala de pasarelas).

Salida: un plan de una página con la plataforma de desarrollo, la pasarela, la capa de escala (si la hay), el conjunto de atributos OTel, la regla de muestreo y cinco alertas. Termina con la única métrica que señala la deriva del stack: el porcentaje de llamadas a LLM con los atributos OTel GenAI completos en los últimos 7 días.
