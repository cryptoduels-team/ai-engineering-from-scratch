---
name: llm-observability
description: Construye un tablero de observabilidad de LLM autoalojado que ingesta spans GenAI de OpenTelemetry, ejecuta evaluaciones y detecta regresiones inyectadas en menos de cinco minutos.
version: 1.0.0
phase: 19
lesson: 11
tags: [capstone, observability, otel, langfuse, phoenix, evals, drift, clickhouse]
---

Dado tráfico de LLM en producción de al menos seis familias de SDK (OpenAI, Anthropic, Google GenAI, LangChain, LlamaIndex, vLLM), despliega un plano de observabilidad autoalojado que ingeste spans OTLP con las convenciones semánticas de GenAI, ejecute evaluaciones, detecte deriva y alerte.

Plan de construcción:

1. Colector de OpenTelemetry con receptor OTLP HTTP, procesador de muestreo en cola (conserva 100% de errores, 10% de éxitos y 100% de casos de alta toxicidad o PII) y exportadores a ClickHouse + S3.
2. Esquema de spans en ClickHouse que replica las convenciones semánticas de GenAI: gen_ai.system, gen_ai.request.model, usage.input/output_tokens, latency_ms, user_id, app_id, más un bolso JSON para prompts y completions.
3. Almacén de metadatos en Postgres para aplicaciones, usuarios, sesiones y cola de anotación.
4. Auto-instrumentación con OpenLLMetry en una aplicación cliente por familia de SDK; verifica que lleguen los spans canónicos.
5. Paquete de evaluadores DeepEval + RAGAS + Phoenix programado sobre trazas muestreadas; juez LLM propio para PII y casos fuera de política.
6. Detector de deriva PSI / KL semanal sobre los embeddings de prompts agrupados; umbral de alerta 0.2.
7. Exportador de Prometheus para los agregados de puntuaciones de evaluación y los percentiles de latencia; Alertmanager hacia Slack (aviso) y PagerDuty (crítico).
8. Tablero en Next.js 15 App Router: visión general, búsqueda de trazas con cascada, tendencias de evaluación, gráfico de deriva y alertas.
9. Sonda de regresión: inyecta un patrón de respuesta que filtra SSN ficticios el 1% de las veces; mide el MTTD (tiempo desde el despliegue hasta que se dispara la alerta).

Rúbrica de evaluación:

| Peso | Criterio | Medición |
|:-:|---|---|
| 25 | Cobertura del esquema de trazas | Número de familias de SDK que producen spans canónicos de GenAI (objetivo 6+) |
| 20 | Corrección de las evaluaciones | Puntuaciones de DeepEval / RAGAS frente a un conjunto etiquetado a mano |
| 20 | Experiencia del tablero | MTTD ante la regresión inyectada (objetivo bajo 5 minutos) |
| 20 | Costo y escala | Ingesta sostenida de 1k spans/s sin acumulación pendiente |
| 15 | Alertas y detección de deriva | Cadena Prometheus/Alertmanager ejercitada de extremo a extremo |

Rechazos duros:

- Esquemas de spans que inventen nombres de atributos que no están en las convenciones semánticas de GenAI de OpenTelemetry.
- Políticas de muestreo en cola que descarten errores (un antipatrón muy conocido).
- Evaluaciones que se ejecuten a la tasa de ingesta sin muestreo (costo inaceptable).
- Tableros que muestren "latencia" sin separar p50/p95/p99.

Reglas de rechazo:

- Niégate a persistir prompts o completions sin una política de redacción de PII.
- Niégate a afirmar "soporte para varios SDK" sin una prueba de regresión de spans canónicos por SDK.
- Niégate a entregar detección de deriva sin una ventana de línea base; la deriva sin referencia es inútil.

Entrega: un repositorio con la configuración del colector, el esquema de ClickHouse, el tablero en Next.js 15, los trabajos de evaluación, el detector de deriva, la cadena de alertas, el conjunto de demostración de 10k trazas con regresiones anotadas y un informe que documente el MTTD de la regresión de PII inyectada, además de las tres mejoras principales del tablero que redujeron el MTTD a lo largo de la iteración.
