# OpenTelemetry GenAI — Trazado de llamadas a herramientas de extremo a extremo

> Un agente llama a cinco herramientas, tres servidores MCP y dos sub-agentes. Necesitas una única traza que cubra todo ello. Las convenciones semánticas GenAI de OpenTelemetry (atributos estables desde v1.37 en adelante) son el estándar de 2026, con soporte nativo en Datadog, Langfuse, Arize Phoenix, OpenLLMetry y AgentOps. Esta lección nombra los atributos requeridos, recorre la jerarquía de spans (agente → LLM → herramienta) y entrega un emisor de spans con la biblioteca estándar que puedes conectar a cualquier exportador de OTel.

**Tipo:** Construir
**Lenguajes:** Python (biblioteca estándar, emisor de spans de OTel), TypeScript
**Prerrequisitos:** Fase 13 · 07 (servidor MCP), Fase 13 · 08 (cliente MCP)
**Tiempo:** ~75 minutos

## Objetivos de aprendizaje

- Nombrar los atributos GenAI de OTel requeridos para un span de LLM y un span de ejecución de herramientas.
- Construir una jerarquía de trazas que cubra el bucle del agente, la llamada al LLM, la llamada a la herramienta y el despacho del cliente MCP.
- Decidir qué contenido capturar (opt-in) y qué redactar (valores por defecto).
- Emitir spans a un colector local (Jaeger, Langfuse) sin reescribir el código de las herramientas.

## El problema

Un caso de depuración de febrero de 2026: el usuario reporta «mi agente a veces tarda 30 segundos en responder; otras veces, 3 segundos». Sin trazas. Los logs muestran la llamada al LLM, pero no el despacho de la herramienta, ni la ida y vuelta al servidor MCP, ni el sub-agente. Adivinas. Al final descubres: un servidor MCP se cuelga ocasionalmente en un arranque en frío.

Sin trazado de extremo a extremo, no puedes encontrar esto. OTel GenAI lo resuelve.

Las convenciones se asentaron en 2025-2026 bajo el grupo semantic-conventions de OpenTelemetry. Definen nombres de atributos estables, de modo que Datadog, Langfuse, Phoenix, OpenLLMetry y AgentOps parsean los mismos spans. Instrumenta una vez; envía a cualquier backend.

## El concepto

### Jerarquía de spans

```
agent.invoke_agent  (top, INTERNAL span)
 ├── llm.chat       (CLIENT span)
 ├── tool.execute   (INTERNAL)
 │    └── mcp.call  (CLIENT span)
 ├── llm.chat       (CLIENT span)
 └── subagent.invoke (INTERNAL)
```

Todo el conjunto se anida bajo un único trace id. Los span ids enlazan las relaciones padre-hijo.

### Atributos requeridos

Según la semconv de 2025-2026:

- `gen_ai.operation.name` — `"chat"`, `"text_completion"`, `"embeddings"`, `"execute_tool"`, `"invoke_agent"`.
- `gen_ai.provider.name` — `"openai"`, `"anthropic"`, `"google"`, `"azure_openai"`.
- `gen_ai.request.model` — la cadena del modelo solicitado (p. ej. `"gpt-4o-2024-08-06"`).
- `gen_ai.response.model` — el modelo realmente servido.
- `gen_ai.usage.input_tokens` / `gen_ai.usage.output_tokens`.
- `gen_ai.response.id` — id de respuesta del proveedor para correlación.

Para los spans de herramienta:

- `gen_ai.tool.name` — identificador de la herramienta.
- `gen_ai.tool.call.id` — el id de la llamada concreta.
- `gen_ai.tool.description` — descripción de la herramienta (opcional).

Para los spans de agente:

- `gen_ai.agent.name` / `gen_ai.agent.id` / `gen_ai.agent.description`.

### Tipos de span

- `SpanKind.CLIENT` para llamadas que cruzan un límite de proceso (proveedor de LLM, servidor MCP).
- `SpanKind.INTERNAL` para los pasos del bucle del propio agente y la ejecución de herramientas.

### Captura de contenido opt-in

Por defecto, los spans llevan métricas y tiempos — no prompts ni completions. Los payloads grandes y los datos personales (PII) están excluidos por defecto. Configura `OTEL_SEMCONV_STABILITY_OPT_IN=gen_ai_latest_experimental` y las variables de entorno específicas de captura de contenido para incluir el contenido. Revísalo con cuidado antes de habilitarlo en producción.

### Eventos en los spans

Los eventos a nivel de token pueden añadirse como eventos del span:

- `gen_ai.content.prompt` — mensajes de entrada.
- `gen_ai.content.completion` — mensajes de salida.
- `gen_ai.content.tool_call` — la llamada a la herramienta tal como se registró.

Los eventos quedan ordenados temporalmente dentro del span para una reproducción detallada.

### Exportadores

Los spans de OTel se exportan a:

- **Jaeger / Tempo.** Código abierto, on-prem.
- **Langfuse.** Específico para observabilidad de LLM; visualiza el uso de tokens.
- **Arize Phoenix.** Evals y trazado combinados.
- **Datadog.** Comercial; parsea de forma nativa los atributos `gen_ai.*`.
- **Honeycomb.** Orientado a columnas; fácil de consultar.

Todos hablan OTLP, el formato de transmisión. A tu código no le importa.

### Propagación a través de MCP

Cuando un cliente MCP llama a un servidor, inyecta la cabecera traceparent del W3C en la petición. Streamable HTTP admite cabeceras estándar. Stdio no transporta cabeceras HTTP de forma nativa; el roadmap 2026 de la especificación contempla añadir un campo `_meta.traceparent` en las llamadas JSON-RPC.

Hasta que eso llegue: incluye el traceparent en el `_meta` de cada petición manualmente. El servidor registra el trace id en su log.

### Métricas

Junto con los spans, la semconv GenAI define métricas:

- `gen_ai.client.token.usage` — histograma.
- `gen_ai.client.operation.duration` — histograma.
- `gen_ai.tool.execution.duration` — histograma.

Úsalas para dashboards que no necesiten detalle por llamada.

### Capa de AgentOps

AgentOps (fundada en 2024) se especializa en observabilidad GenAI. Envuelve frameworks populares (LangGraph, Pydantic AI, CrewAI) para emitir spans de OTel automáticamente. Útil si tu stack usa un framework soportado; usa instrumentación manual en caso contrario.

```figure
t3-span-waterfall
```

## Úsalo

`code/main.py` emite spans con forma de OTel a stdout (en un formato similar a OTLP-JSON) para un agente que llama a un LLM, despacha dos herramientas y hace una ida y vuelta MCP. Sin exportador real — la lección se centra en la forma del span y el conjunto de atributos. Pega la salida en un visor compatible con OTLP o simplemente léela.

Qué observar:

- El trace id se comparte entre todos los spans.
- Los enlaces padre-hijo se codifican vía `parentSpanId`.
- Los atributos requeridos `gen_ai.*` están poblados.
- La captura de contenido está desactivada por defecto; un escenario la activa mediante una variable de entorno.

## Entrégalo

Esta lección produce `outputs/skill-otel-genai-instrumentation.md`. Dada una base de código de un agente, la skill produce un plan de instrumentación: dónde añadir spans, qué atributos poblar y qué exportadores usar como destino.

## Ejercicios

1. Ejecuta `code/main.py`. Cuenta los spans e identifica cuál es CLIENT y cuál INTERNAL.

2. Activa la captura de contenido (variable de entorno) y confirma que aparecen los eventos `gen_ai.content.prompt` y `gen_ai.content.completion`. Ten en cuenta las implicaciones para la PII.

3. Añade la métrica de ejecución de herramientas `gen_ai.tool.execution.duration` y emítela como una muestra de histograma por llamada.

4. Propaga un traceparent desde un span de agente padre al campo `_meta.traceparent` de una petición MCP. Verifica que el servidor MCP vería el mismo trace id.

5. Lee la especificación de la semconv GenAI de OTel. Identifica un atributo listado en la semconv que el código de esta lección NO emite. Añádelo.

## Términos clave

| Término | Lo que dice la gente | Lo que realmente significa |
|------|----------------|------------------------|
| OTel | "OpenTelemetry" | Estándar abierto para trazas, métricas y logs |
| GenAI semconv | "convenciones semánticas GenAI" | Nombres de atributos estables para spans de LLM / herramienta / agente |
| `gen_ai.*` | "el espacio de nombres de atributos" | Todos los atributos GenAI comparten este prefijo |
| Span | "operación temporizada" | Una unidad de trabajo con inicio, fin y atributos |
| Trace | "ascendencia entre spans" | Árbol de spans que comparten un trace id |
| SpanKind | "CLIENT / SERVER / INTERNAL" | Indicios sobre la dirección del span |
| OTLP | "OpenTelemetry Protocol" | Formato de transmisión para exportadores |
| Contenido opt-in | "captura de prompts / completions" | Desactivado por defecto; variable de entorno para activarlo |
| traceparent | "cabecera W3C" | Propaga el contexto de traza entre servicios |
| Exportador | "emisor específico por backend" | Componente que envía spans a Jaeger / Datadog / etc. |

## Lecturas adicionales

- [OpenTelemetry — GenAI semconv](https://opentelemetry.io/docs/specs/semconv/gen-ai/) — convenciones canónicas para spans, métricas y eventos GenAI
- [OpenTelemetry — GenAI spans](https://opentelemetry.io/docs/specs/semconv/gen-ai/gen-ai-spans/) — lista de atributos de los spans de LLM y de ejecución de herramientas
- [OpenTelemetry — GenAI agent spans](https://opentelemetry.io/docs/specs/semconv/gen-ai/gen-ai-agent-spans/) — span `invoke_agent` a nivel de agente
- [open-telemetry/semantic-conventions — GenAI spans](https://github.com/open-telemetry/semantic-conventions/blob/main/docs/gen-ai/gen-ai-spans.md) — fuente canónica alojada en GitHub
- [Datadog — LLM OTel semantic convention](https://www.datadoghq.com/blog/llm-otel-semantic-convention/) — guía de integración en-producing producción