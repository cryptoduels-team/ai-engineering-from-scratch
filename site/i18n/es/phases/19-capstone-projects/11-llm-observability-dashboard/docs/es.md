# Proyecto final 11 — Panel de observabilidad y evaluación de LLM

> Langfuse pasó a open-core. Arize Phoenix publicó los mapeos semconv de GenAI de 2026. Helicone y Braintrust redoblaron su apuesta por la atribución de costos por usuario. OpenLLMetry, de Traceloop, se convirtió en la instrumentación SDK de facto. La forma que toma en producción es ClickHouse para trazas, Postgres para metadatos, Next.js para la UI, y un pequeño ejército de trabajos de evaluación (DeepEval, RAGAS, LLM-judge) corriendo sobre trazas muestreadas. Construye uno autoalojado, ingiere desde al menos cuatro familias de SDK y demuestra que detecta una regresión inyectada en menos de cinco minutos.

**Tipo:** Proyecto final
**Lenguajes:** TypeScript (UI), Python / TypeScript (ingesta + evaluaciones), SQL (ClickHouse)
**Prerrequisitos:** Fase 11 (ingeniería de LLM), Fase 13 (herramientas), Fase 17 (infraestructura), Fase 18 (seguridad)
**Fases ejercitadas:** P11 · P13 · P17 · P18
**Tiempo:** 25 horas

## Problema

Todo equipo de IA que sirva tráfico de producción en 2026 mantiene un plano de observabilidad junto al modelo. Atribución de costos. Detección de alucinaciones. Monitoreo de deriva. Señal de jailbreak. Dashboards de SLO. Alertas de fuga de PII. Las referencias de código abierto — Langfuse, Phoenix, OpenLLMetry — convergieron en las convenciones semánticas GenAI de OpenTelemetry como esquema de ingesta. Hoy puedes instrumentar OpenAI, Anthropic, Google, LangChain, LlamaIndex y vLLM con un solo SDK y emitir spans compatibles.

Construirás un dashboard autoalojado que ingiere desde al menos cuatro familias de SDK, ejecuta un pequeño conjunto de trabajos de evaluación sobre trazas muestreadas, detecta deriva y alerta. La vara de medir: dada una regresión inyectada deliberadamente (un prompt que empieza a producir PII), el dashboard la detecta y dispara una alerta en menos de cinco minutos.

## Concepto

La ingesta es OTLP HTTP. El SDK produce spans con semconv GenAI: `gen_ai.system`, `gen_ai.request.model`, `gen_ai.usage.input_tokens`, `gen_ai.response.id`, `llm.prompts`, `llm.completions`. Los spans llegan a ClickHouse para analítica columnar; los metadatos (usuarios, sesiones, apps) llegan a Postgres.

Las evaluaciones se ejecutan como trabajos por lotes sobre trazas muestreadas. DeepEval puntúa fidelidad, toxicidad y relevancia de la respuesta. RAGAS puntúa métricas de recuperación cuando la traza lleva contexto de recuperación. Los LLM-judges personalizados ejecutan comprobaciones específicas del dominio (fuga de PII, respuesta fuera de política). Las ejecuciones de evaluación se escriben de vuelta en el mismo ClickHouse como spans de evaluación enlazados a la traza padre.

La detección de deriva vigila las distribuciones en el espacio de embeddings a lo largo del tiempo (PSI o divergencia KL sobre embeddings de prompts) más las tendencias de las puntuaciones de evaluación. Las alertas alimentan Prometheus Alertmanager y luego Slack / PagerDuty. La UI es Next.js 15 con Recharts.

## Arquitectura

```
aplicaciones en producción:
  OpenAI SDK  +  Anthropic SDK  +  Google GenAI SDK
  LangChain + LlamaIndex + vLLM
       |
       v
  OpenTelemetry SDK con semconv de GenAI
       |
       v  OTLP HTTP
  collector (ingest, sample, fan-out)
       |
       +-------------+-----------+
       v             v           v
   ClickHouse    Postgres    S3 archive
   (spans)       (metadata)  (raw events)
       |
       +---> eval jobs (DeepEval, RAGAS, LLM-judge)
       |     muestreado o trazas completas
       |     escribe eval spans de vuelta
       |
       +---> detector de deriva (PSI / KL sobre embeddings de prompt)
       |
       +---> Prometheus metrics -> Alertmanager -> Slack / PagerDuty
       |
       v
   Next.js 15 dashboard (Recharts)
```

## Stack

- Ingesta: SDKs de OpenTelemetry + convenciones semánticas GenAI; transporte OTLP HTTP
- Collector: OpenTelemetry Collector con procesador de tail-sampling (para control de costos)
- Almacenamiento: ClickHouse para spans, Postgres para metadatos, S3 para archivo de eventos en bruto
- Evaluaciones: DeepEval, RAGAS 0.2, pack de evaluadores de Arize Phoenix, LLM-judge personalizado
- Deriva: PSI / KL sobre embeddings de prompts agrupados (sentence-transformers), semanal
- Alertas: Prometheus Alertmanager -> Slack / PagerDuty
- UI: Next.js 15 App Router + Recharts + server actions
- SDKs compatibles de fábrica: OpenAI, Anthropic, Google GenAI, LangChain, LlamaIndex, vLLM

```figure
ce-otel-drift
```

## Constrúyelo

1. **Configuración del Collector.** OpenTelemetry Collector con el receiver OTLP HTTP, un tail-sampler que conserva el 100% de las trazas con errores y el 10% de las exitosas, y exporters hacia ClickHouse y S3.

2. **Esquema de ClickHouse.** Tabla `spans` con columnas que reflejan las semconv GenAI: `gen_ai_system`, `gen_ai_request_model`, `input_tokens`, `output_tokens`, `latency_ms`, `prompt_hash`, `trace_id`, `parent_span_id`, más una bolsa JSON para payloads largos. Añade índices secundarios por user_id y app_id.

3. **Prueba de cobertura de SDKs.** Escribe una pequeña app cliente que use cada SDK (OpenAI, Anthropic, Google, LangChain, LlamaIndex, vLLM) con la autoinstrumentación de OpenLLMetry. Verifica que cada uno produce spans GenAI canónicos que llegan a ClickHouse.

4. **Trabajos de evaluación.** Un trabajo programado lee las trazas muestreadas de los últimos 15 minutos y ejecuta las pruebas de DeepEval para fidelidad, toxicidad y relevancia de la respuesta. Las salidas son spans de evaluación enlazados a la traza padre.

5. **LLM-judge personalizado.** Un juez de fuga de PII: dada una respuesta, llama a un LLM guardián para puntuar la probabilidad de fuga de PII. Las respuestas con puntuación alta van a una cola de triaje.

6. **Detección de deriva.** Un trabajo semanal calcula el PSI entre los embeddings de prompts agrupados de esta semana y la línea base de las últimas 4 semanas. Si el PSI supera el umbral, alerta.

7. **Dashboard.** Next.js 15 con páginas: resumen (spans/seg, costo/usuario, latencia p95), trazas (búsqueda + waterfall), evaluaciones (tendencia de fidelidad, toxicidad), deriva (PSI en el tiempo), alertas.

8. **Cadena de alertas.** Un exporter de Prometheus lee los agregados de puntuaciones de evaluación y los percentiles de latencia; Alertmanager enruta a Slack para los avisos y a PagerDuty para los incumplimientos críticos.

9. **Sonda de regresión.** Inyecta un bug: el chatbot evaluado empieza a filtrar números de Seguro Social falsos el 1% de las veces. Mide el tiempo hasta la detección (MTTD): desde el despliegue del bug hasta la alerta en Slack. La detección es la parte del MTTR que le corresponde al dashboard; la corrección y el redespliegue vienen después.

## Úsalo

```
$ curl -X POST https://my-otel-collector/v1/traces -d @trace.json
[collector]  aceptó 1 trace, 3 spans
[clickhouse] insertó 3 spans (app=chat, user=u_42)
[eval]       DeepEval fidelidad 0.82, toxicidad 0.03
[drift]      PSI semanal 0.08 (por debajo del umbral 0.2)
[ui]         en vivo en https://obs.example.com
```

## Entrégalo

`outputs/skill-llm-observability.md` es el entregable. Dada una aplicación LLM, el dashboard ingiere sus trazas, ejecuta las evaluaciones, alerta ante deriva y muestra el desglose de costo por usuario en Next.js.

| Peso | Criterio | Cómo se mide |
|:-:|---|---|
| 25 | Cobertura del esquema de trazas | Número de familias de SDK que producen spans GenAI canónicos (objetivo: 6+) |
| 20 | Corrección de las evaluaciones | Puntuaciones de DeepEval / RAGAS frente a un conjunto etiquetado a mano |
| 20 | UX del dashboard | MTTD ante la regresión inyectada (objetivo: menos de 5 minutos) |
| 20 | Costo / escala | Ingesta sostenida a 1k spans/seg sin backlog |
| 15 | Alertas + detección de deriva | Cadena Prometheus/Alertmanager ejercitada de extremo a extremo |
| **100** | | |

## Ejercicios

1. Añade instrumentación personalizada para el framework Haystack. Verifica que los spans canónicos llegan a ClickHouse con atributos `gen_ai.*` fieles.

2. Sustituye DeepEval por los evaluadores de Phoenix sobre las mismas trazas. Mide la deriva de puntuaciones entre los dos motores de evaluación.

3. Refina el detector de deriva: calcula el PSI por app-id en lugar de globalmente. Muestra las trayectorias de deriva por aplicación.

4. Añade una página de "impacto en el usuario": costo por usuario y tasa de fallos por usuario con sparklines.

5. Construye una política de tail-sampling que conserve el 100% de las trazas con toxicidad > 0.5 más una muestra estratificada del 10% del resto. Mide el sesgo de muestreo introducido.

## Términos clave

| Término | Lo que la gente dice | Lo que realmente significa |
|------|-----------------|------------------------|
| GenAI semconv | "atributos LLM de OTel" | Especificación de OpenTelemetry de 2025 para atributos de spans LLM (sistema, modelo, tokens) |
| Tail sampling | "muestra post-traza" | El Collector decide conservar o descartar una traza después de que completa (puede inspeccionar los errores) |
| PSI | "índice de estabilidad poblacional" | Métrica de deriva que compara dos distribuciones; > 0.2 suele señalar una deriva significativa |
| LLM-judge | "evaluación como modelo" | Un LLM que puntúa la salida de otro LLM según una rúbrica (fidelidad, toxicidad, PII) |
| Política de tail-sampling | "regla de conservación" | Regla que decide qué trazas persistir y cuáles descartar; errores + tasa de muestreo |
| Span de evaluación | "traza de evaluación enlazada" | Span hijo que porta una puntuación de evaluación, enlazado al span de la llamada LLM original |
| Costo por usuario | "economía unitaria" | Costo en dólares atribuido a un user_id en una ventana; métrica clave de producto |

## Lecturas adicionales

- [Langfuse](https://github.com/langfuse/langfuse) — la plataforma de observabilidad open-core de referencia
- [Arize Phoenix](https://github.com/Arize-ai/phoenix) — referencia alternativa con soporte sólido de deriva
- [OpenLLMetry (Traceloop)](https://github.com/traceloop/openllmetry) — familia de SDKs de autoinstrumentación
- [OpenTelemetry GenAI semantic conventions](https://opentelemetry.io/docs/specs/semconv/gen-ai/) — el esquema de ingesta
- [Helicone](https://www.helicone.ai) — observabilidad alojada alternativa
- [Braintrust](https://www.braintrust.dev) — plataforma alternativa eval-first
- [Documentación de ClickHouse](https://clickhouse.com/docs) — almacén columnar de spans
- [DeepEval](https://github.com/confident-ai/deepeval) — biblioteca de evaluadores