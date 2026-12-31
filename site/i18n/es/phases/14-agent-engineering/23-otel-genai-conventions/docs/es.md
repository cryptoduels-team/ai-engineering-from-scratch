# Convenciones semánticas GenAI de OpenTelemetry

> El GenAI SIG de OpenTelemetry (lanzado en abril de 2024) define el esquema estándar para la telemetría de agentes. Nombres de spans, atributos y reglas de captura de contenido convergen entre proveedores, de modo que las trazas de agentes significan lo mismo en Datadog, Grafana, Jaeger y Honeycomb.

**Tipo:** Aprender + Construir
**Lenguajes:** Python (stdlib), TypeScript
**Prerrequisitos:** Fase 14 · 13 (LangGraph), Fase 14 · 24 (Plataformas de observabilidad)
**Tiempo:** ~60 minutos

## Objetivos de aprendizaje

- Nombrar las categorías de spans GenAI: modelo/cliente, agente y herramienta.
- Distinguir los spans `invoke_agent` CLIENT e INTERNAL y cuándo aplica cada uno.
- Enumerar los atributos GenAI de primer nivel: nombre del proveedor, modelo solicitado, ID de la fuente de datos.
- Explicar el contrato de captura de contenido: opt-in, `OTEL_SEMCONV_STABILITY_OPT_IN`, recomendación de referencias externas.

## El problema

Cada proveedor inventa sus propios nombres de spans. Los equipos de operaciones acaban construyendo dashboards específicos por framework. El GenAI SIG de OpenTelemetry lo corrige definiendo un único estándar al que apunta todo el ecosistema.

## El concepto

### Categorías de spans

1. **Spans de modelo / cliente.** Cubren las llamadas LLM en bruto. Los emiten los SDK de los proveedores (Anthropic, OpenAI, Bedrock) y los adaptadores de modelo de los frameworks.
2. **Spans de agente.** `create_agent` (cuando se construye el agente) y `invoke_agent` (cuando se ejecuta).
3. **Spans de herramienta.** Uno por cada invocación de herramienta; conectado al span de agente mediante la relación padre-hijo.

### Nomenclatura de los spans de agente

- Nombre del span: `invoke_agent {gen_ai.agent.name}` si tiene nombre; con fallback a `invoke_agent`.
- Tipo de span:
  - **CLIENT** — para servicios de agentes remotos (OpenAI Assistants API, Bedrock Agents).
  - **INTERNAL** — para frameworks de agentes en proceso (LangChain, CrewAI, ReAct local).

### Atributos clave

- `gen_ai.provider.name` — `anthropic`, `openai`, `aws.bedrock`, `google.vertex`.
- `gen_ai.request.model` — el ID del modelo.
- `gen_ai.response.model` — el modelo resuelto (puede diferir del solicitado por el enrutamiento).
- `gen_ai.agent.name` — identificador del agente.
- `gen_ai.operation.name` — `chat`, `completion`, `invoke_agent`, `tool_call`.
- `gen_ai.data_source.id` — para RAG: qué corpus o almacén se consultó.

Existen convenciones específicas por tecnología para Anthropic, Azure AI Inference, AWS Bedrock y OpenAI.

### Captura de contenido

La regla por defecto: las instrumentaciones SHOULD NOT capturar entradas/salidas de forma predeterminada. La captura es opt-in mediante:

- `gen_ai.system_instructions`
- `gen_ai.input.messages`
- `gen_ai.output.messages`

Patrón recomendado para producción: almacenar el contenido de forma externa (S3, tu almacén de logs) y registrar referencias en los spans (IDs de puntero, no prosa). Esta es la defensa contra el envenenamiento de contenido de la Lección 27, integrada en la observabilidad.

### Estabilidad

La mayoría de las convenciones son experimentales a fecha de marzo de 2026. Activa la vista previa estable (opt-in) con:

```
OTEL_SEMCONV_STABILITY_OPT_IN=gen_ai_latest_experimental
```

Datadog v1.37+ mapea los atributos GenAI de forma nativa a su esquema de LLM Observability. Otros backends (Grafana, Honeycomb, Jaeger) admiten los atributos en bruto.

### Dónde falla este patrón

- **Capturar prompts completos en los spans.** PII, secretos y datos de clientes en trazas que el equipo de operaciones puede leer. Almacenarlos de forma externa.
- **Sin `gen_ai.provider.name`.** Los dashboards multi-proveedor se rompen cuando falta la atribución.
- **Spans sin enlaces de padre.** Spans de herramienta huérfanos. Propagar siempre el contexto.
- **No activar el opt-in de estabilidad.** Tus atributos pueden renombrarse al actualizar el backend.

```figure
ae-genai-span-tree
```

## Constrúyelo

`code/main.py` implementa un emisor de spans con la stdlib que sigue las convenciones GenAI:

- `Span` con el esquema de atributos GenAI.
- `Tracer` con `start_span`, contextos anidados.
- Una ejecución de agente por script que emite: `create_agent`, `invoke_agent` (INTERNAL), spans por herramienta, spans `chat` para llamadas LLM.
- Un modo de captura de contenido que almacena los prompts de forma externa y registra IDs en los spans.

Ejecútalo:

```
python3 code/main.py
npx tsx code/main.ts
```

Salida: un árbol de spans con todos los atributos GenAI requeridos y un "almacén externo" que muestra las referencias de contenido opt-in.

## Úsalo

- **Datadog LLM Observability** (v1.37+) mapea los atributos de forma nativa.
- **Langfuse / Phoenix / Opik** (Lección 24) — auto-instrumentan el ecosistema.
- **Jaeger / Honeycomb / Grafana Tempo** — trazas OTel en bruto; construye dashboards a partir de los atributos GenAI.
- **Autoalojado** — ejecuta el OTel Collector con un procesador GenAI.

## Lánzalo

`outputs/skill-otel-genai.md` integra los spans GenAI de OTel en un agente existente, con valores por defecto de captura de contenido y almacenamiento de referencias externas.

## Ejercicios

1. Instrumenta tu bucle ReAct de la Lección 01 con `invoke_agent` (INTERNAL) + spans por herramienta. Envíalo a una instancia de Jaeger.
2. Añade captura de contenido en modo "solo referencias": prompts a SQLite, los atributos de span llevan únicamente IDs de fila.
3. Lee la especificación de `gen_ai.data_source.id`. Intégralo en tu búsqueda Mem0 de la Lección 09.
4. Configura `OTEL_SEMCONV_STABILITY_OPT_IN=gen_ai_latest_experimental` y verifica que el collector no renombre tus atributos.
5. Construye un dashboard: "qué errores de herramientas se correlacionan con qué modelos" solo con los atributos GenAI.

## Términos clave

| Término | Lo que dice la gente | Lo que realmente significa |
|---------|----------------------|----------------------------|
| GenAI SIG | "Grupo GenAI de OpenTelemetry" | Grupo de trabajo de OTel que define el esquema |
| invoke_agent | "Span de agente" | Nombre del span que representa una ejecución de agente |
| CLIENT span | "Llamada remota" | Span para una llamada a un servicio de agente remoto |
| INTERNAL span | "En proceso" | Span para una ejecución de agente en proceso |
| gen_ai.provider.name | "Proveedor" | anthropic / openai / aws.bedrock / google.vertex |
| gen_ai.data_source.id | "Fuente RAG" | A qué corpus/almacén pertenece un resultado de recuperación |
| Captura de contenido | "Registro de prompts" | Captura opt-in de mensajes; en producción, almacenar externamente |
| Opt-in de estabilidad | "Modo preview" | Variable de entorno para fijar las convenciones experimentales |

## Lecturas adicionales

- [OpenTelemetry GenAI semantic conventions](https://opentelemetry.io/docs/specs/semconv/gen-ai/) — la especificación
- [OpenAI Agents SDK](https://openai.github.io/openai-agents-python/) — spans GenAI por defecto
- [AutoGen v0.4 (Microsoft Research)](https://www.microsoft.com/en-us/research/articles/autogen-v0-4-reimagining-the-foundation-of-agentic-ai-for-scale-extensibility-and-robustness/) — spans OTel integrados
- [Claude Agent SDK](https://platform.claude.com/docs/en/agent-sdk/overview) — propagación de contexto de trazas W3C