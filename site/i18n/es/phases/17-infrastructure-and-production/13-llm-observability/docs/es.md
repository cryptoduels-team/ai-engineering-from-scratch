# Selección del stack de observabilidad para LLMs

> El mercado de observabilidad de 2026 se divide en dos categorías. Las plataformas de desarrollo (LangSmith, Langfuse, Comet Opik) combinan monitoreo con evaluaciones, gestión de prompts y session replays. Las herramientas de gateway/instrumentación (Helicone, SigNoz, OpenLLMetry, Phoenix) se centran en la telemetría. Langfuse es un núcleo con licencia MIT con un sólido equilibrio OSS (50K eventos/mes gratis en la nube). Phoenix es nativo de OpenTelemetry bajo la Elastic License 2.0 — excelente para visualización de drift/RAG, pero no un backend persistente de producción. Arize AX usa integración zero-copy con Iceberg/Parquet y afirma ser 100x más barato que la observabilidad monolítica. LangSmith lidera para LangChain/LangGraph, $39/usuario/mes, self-host solo en Enterprise. Helicone se basa en un proxy con una configuración de 15-30 minutos, 100K req/mes gratis, pero con menos profundidad en trazas de agentes. Patrón de producción común: gateway (Helicone/Portkey) + plataforma de evaluación (Phoenix/TruLens) conectados mediante OpenTelemetry.

**Tipo:** Aprender
**Lenguajes:** Python (stdlib, simulador didáctico de muestreo de trazas)
**Prerrequisitos:** Fase 17 · 08 (Métricas de inferencia), Fase 14 (Ingeniería de agentes)
**Tiempo:** ~60 minutos

## Objetivos de aprendizaje

- Distinguir las plataformas de desarrollo (todo en uno: evaluaciones + prompts + sesiones) de las herramientas de gateway/telemetría (solo trazas + métricas).
- Relacionar las seis herramientas principales (Langfuse, LangSmith, Phoenix, Arize AX, Helicone, Opik) con su licenciamiento, precio y casos de uso ideales.
- Explicar el patrón de pegamento de OpenTelemetry que permite combinar una herramienta de gateway con una plataforma de evaluación separada.
- Nombrar el diferenciador de coste de 2026 (el enfoque zero-copy de Arize AX frente a la ingesta monolítica) y expresar el multiplicador aproximado de 100x.

## El problema

Has lanzado una funcionalidad de LLM. Funciona. No tienes visibilidad sobre fallos de prompts, bucles de herramientas, regresiones de latencia, picos de coste o la tasa de aciertos de la caché de prompts. Buscas "observabilidad de LLM" en Google y obtienes ocho herramientas que afirman resolver el mismo problema a tres precios distintos.

No resuelven el mismo problema. LangSmith responde "¿por qué falló esta ejecución de LangGraph?". Phoenix responde "¿está sufriendo drift mi pipeline de RAG?". Helicone responde "¿qué aplicación está quemando tokens?". Langfuse responde "¿puedo hacer self-host de todo?". Herramientas distintas, audiencias distintas.

Elegir implica cuatro ejes: stack (¿LangChain? ¿SDK directo? ¿multivendor?), tolerancia de licencia (¿solo MIT? ¿Elastic vale? ¿comercial también?), presupuesto (¿tier gratuito? ¿$100/mo? $1000/mes?) y self-host (¿obligatorio? ¿deseable? ¿nunca?).

## El concepto

### Dos categorías

**Plataformas de desarrollo** integran observabilidad con evaluaciones, gestión de prompts, versionado de datasets y repetición de sesiones. Ejecutas experimentos, ves qué prompt funcionó y haces regresión sobre datasets de un prompt nuevo contra los ganadores anteriores. LangSmith, Langfuse, Comet Opik.

**Herramientas de gateway/telemetría** instrumentan las llamadas de inferencia — prompt, respuesta, tokens, latencia, modelo, coste. Helicone, SigNoz, OpenLLMetry, Phoenix. Minimalistas. Pueden combinarse con una herramienta de evaluación separada mediante OpenTelemetry.

### Langfuse — equilibrio OSS

- Núcleo con licencia Apache / MIT; self-host vía Docker.
- Tier gratuito en la nube: 50K eventos/mes. De pago: $29/mes para equipos.
- Evaluaciones, gestión de prompts, trazas, datasets. Cobertura razonable de las cuatro funcionalidades de plataforma de desarrollo.
- Punto ideal: quieres funcionalidades al nivel de LangSmith pero debes hacer self-host o quedarte con licencia OSS.

### Phoenix (Arize) — telemetría primero, nativo de OpenTelemetry

- Elastic License 2.0; self-host trivial.
- Excelente en visualización de RAG y drift. Los diagramas de dispersión del espacio de embeddings se incluyen como funcionalidad de primera clase.
- No está diseñado como backend persistente de producción — principalmente observabilidad en tiempo de desarrollo.
- Punto ideal: desarrollo de pipelines de RAG, depuración de drift, combinado con un gateway separado para producción.

### Arize AX — la apuesta a escala

- Comercial. Integración zero-copy con data lake mediante Iceberg/Parquet.
- Afirma ser ~100x más barato que la observabilidad monolítica (de clase Datadog) a escala. El cálculo: almacenas las trazas en tu propio Parquet en S3; Arize lee directamente.
- Punto ideal: >10M trazas/día, data lake existente, quieres dashboards específicos de LLM sin precios de Datadog.

### LangSmith — LangChain/LangGraph primero

- Comercial, $39/usuario/mes. Self-host solo en Enterprise.
- Lo mejor de su clase para stacks de LangChain y LangGraph. Si no usas ninguno de los dos, resulta menos atractivo.
- Punto ideal: equipo comprometido con LangChain y dispuesto a pagar.

### Helicone — mínimo viable basado en proxy

- Configuración de 15-30 minutos cambiando tu `OPENAI_API_BASE` al proxy de Helicone.
- Licencia MIT; 100K req/mes gratis, de pago desde $20/mes.
- Incluye failover, caché, límites de tasa — actúa también como gateway.
- Menos profundidad en trazas de agentes / de varios pasos.
- Punto ideal: arranque rápido, app de un solo stack, necesitas gateway + observabilidad en uno.

### Opik (Comet) — plataforma de desarrollo OSS

- Apache 2.0, totalmente OSS.
- Conjunto de funcionalidades similar a Langfuse con herencia de Comet.
- Punto ideal: equipos de ML que ya usan Comet y quieren observabilidad de LLMs en el mismo panel.

### SigNoz — APM completo, OpenTelemetry primero

- Apache 2.0. Cubre APM general más LLMs mediante OpenTelemetry.
- Punto ideal: observabilidad unificada entre servicios y llamadas a LLMs.

### El pegamento: OpenTelemetry + convenciones semánticas de GenAI

OpenTelemetry publicó las convenciones semánticas de GenAI a finales de 2025 (`gen_ai.system`, `gen_ai.request.model`, `gen_ai.usage.input_tokens`). Las herramientas que consumen OTel pueden interoperar. El patrón de producción que está emergiendo:

1. Emite OTel con las convenciones de GenAI en cada llamada a LLM.
2. Enruta al gateway (Helicone / Portkey) para el día a día.
3. Envía en paralelo (dual-ship) a la plataforma de evaluación (Phoenix / Langfuse) para las regresiones.
4. Archiva en un data lake (Iceberg) para análisis a largo plazo mediante Arize AX o DuckDB.

### La trampa: instrumentar en la capa equivocada

Instrumentar dentro de tu framework de agentes (p. ej., añadir trazas de LangSmith) te acopla a ese framework. Instrumentar en la capa HTTP/OpenAI-SDK (vía OpenLLMetry o tu gateway) es portable.

### Muestreo — no puedes conservarlo todo

A >1M de solicitudes/día, la retención de trazas completas cuesta más que las llamadas a LLMs. Muestrea por reglas: 100% de errores, 100% de alto coste, 5% de éxitos. Conserva siempre los agregados; conserva los datos crudos para la cola larga.

### Números que deberías recordar

- Langfuse nube gratuita: 50K eventos/mes.
- LangSmith: $39/usuario/mes.
- Helicone gratis: 100K req/mes.
- Afirmación de Arize AX: ~100x más barato que el monolítico a escala.
- Convenciones de GenAI de OpenTelemetry: lanzadas en 2025, ampliamente adoptadas en 2026.

```figure
i4-otel-glue
```

## Pruébalo

`code/main.py` simula un día de 1M de trazas bajo distintas estrategias de retención (100% de ingesta, muestreo, muestreo + errores). Informa del coste de almacenamiento y de qué se pierde en cada una.

## Llévalo a producción

Esta lección produce `outputs/skill-observability-stack.md`. Dado el stack, la escala, el presupuesto y la postura de licencias, elige la(s) herramienta(s).

## Ejercicios

1. Tu equipo usa LangChain y quiere observabilidad OSS con self-host. Elige Langfuse u Opik y justifica la elección.
2. Con 5M trazas/día y una cotización de Datadog de $150K/mes, calcula el punto de equilibrio de Arize AX.
3. Diseña un conjunto de atributos GenAI de OpenTelemetry que la guía de tu organización deba exigir en cada llamada a LLM.
4. Argumenta si Phoenix por sí solo es suficiente para producción. ¿Cuándo no basta?
5. Helicone añade 20 ms de sobrecarga de proxy. Con un P99 de TTFT de 300 ms, ¿es aceptable? ¿Y si el SLA es de 100 ms?

## Términos clave

| Término | Lo que dice la gente | Lo que en realidad significa |
|------|----------------|------------------------|
| OpenLLMetry | "OTel para LLMs" | Instrumentación OpenTelemetry de código abierto para LLMs |
| Convenciones GenAI | "Atributos OTel" | Nombres de atributos OTel estándar para llamadas a LLMs |
| LangSmith | "Observabilidad de LangChain" | Plataforma comercial integrada en el ecosistema LangChain |
| Langfuse | "LangSmith en OSS" | OSS con licencia MIT y conjunto de funcionalidades similar |
| Phoenix | "Herramienta dev de Arize" | Plataforma de desarrollo/evaluación nativa de OpenTelemetry |
| Arize AX | "Observabilidad a escala" | Observabilidad comercial zero-copy Iceberg/Parquet |
| Helicone | "Observabilidad por proxy" | Proxy HTTP que recopila telemetría de LLMs + funcionalidades de gateway |
| Opik | "LLM de Comet" | Plataforma de desarrollo OSS Apache 2.0 de Comet |
| Repetición de sesión | "Re-ejecución de trazas" | Reproducir una sesión completa de agente con llamadas a herramientas |
| Eval | "Test offline" | Ejecutar un modelo/prompt candidato sobre un dataset etiquetado |

## Lecturas adicionales

- [SigNoz — Principales herramientas de observabilidad de LLMs 2026](https://signoz.io/comparisons/llm-observability-tools/)
- [Langfuse — Análisis de alternativas a Arize AX](https://langfuse.com/faq/all/best-phoenix-arize-alternatives)
- [PremAI — Configurar Langfuse, LangSmith, Helicone y Phoenix](https://blog.premai.io/llm-observability-setting-up-langfuse-langsmith-helicone-phoenix/)
- [Convenciones semánticas de GenAI de OpenTelemetry](https://opentelemetry.io/docs/specs/semconv/gen-ai/)
- [Documentación de Arize Phoenix](https://docs.arize.com/phoenix)
- [Documentación de Helicone](https://docs.helicone.ai/)