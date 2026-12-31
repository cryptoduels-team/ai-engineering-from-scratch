# Lección de proyecto final 28: Observabilidad con spans de OTel GenAI y métricas de Prometheus

> Un harness de agente sin observabilidad es una caja negra que cuesta dinero. Esta lección implementa a mano un constructor de spans que emite registros conformes a las convenciones semánticas GenAI de OpenTelemetry, los escribe en un archivo JSON Lines con un span por línea, y expone contadores e histogramas en el formato de texto de Prometheus. Todo es Python de la biblioteca estándar y se ejecuta sin conexión.

**Tipo:** Construir
**Lenguajes:** Python (biblioteca estándar), TypeScript
**Prerrequisitos:** Fase 19 · 25 (compuertas de verificación), Fase 19 · 26 (sandbox), Fase 19 · 27 (harness de evaluación), Fase 13 · 20 (OpenTelemetry GenAI), Fase 14 · 23 (convenciones GenAI de OTel)
**Tiempo:** ~90 minutos

## Objetivos de aprendizaje

- Construir una clase de datos de span conforme a las convenciones semánticas GenAI de OpenTelemetry.
- Implementar un exportador JSONL que escriba un span autocontenido por línea.
- Construir contadores e histogramas con etiquetas y exposición en formato de texto de Prometheus.
- Envolver cualquier callable en un gestor de contexto de span que registre duración, estado y excepciones.
- Verificar que los spans emitidos hacen roundtrip a través de `json.loads` y coinciden con la forma de la especificación.

## El problema

Un agente de código en producción genera tres clases de artefacto en cada turno: una llamada al modelo, una ejecución de herramienta y una decisión de compuerta de verificación. Ninguno es útil sin telemetría estructurada.

El primer modo de fallo es la traza ausente. Algo salió mal el martes, pero el único registro es un historial de chat de 500 líneas. No hay constancia de qué herramienta se ejecutó, cuánto tardó, cuántos tokens entraron en el prompt o si la compuerta rechazó algo. El autor del agente tiene que adivinar.

El segundo modo de fallo es la traza no analizable. El harness escribió spans, pero usó sus propios nombres de campo ad hoc. Nada en Grafana, Honeycomb, Jaeger ni la CLI local puede leerlos. Cualquier herramienta que exista en el stack del equipo se desperdicia porque los spans no son estándar.

El tercer modo de fallo es la métrica no agregada. Puedes ver una llamada de herramienta lenta en la traza, pero no puedes responder "¿cuál es la latencia p95 de las llamadas a read_file en la última hora?" porque no hay métricas, solo trazas.

Las convenciones semánticas GenAI de OpenTelemetry existen precisamente para esto. Definen un conjunto pequeño de atributos estándar que los emisores de spans comparten entre los frameworks de LLM. Si tu harness escribe esos atributos, cualquier backend compatible con OTel puede leerlos.

## El concepto

```mermaid
flowchart TD
  Call[llamada a herramienta / llamada al modelo / decisión de compuerta] --> Span["SpanBuilder.span()<br/>context manager"]
  Span --> GenAI[GenAISpan<br/>trace_id / span_id / name<br/>attributes:<br/>gen_ai.system<br/>gen_ai.request.*<br/>gen_ai.usage.*<br/>start, end, status]
  GenAI --> Writer[JSONLWriter]
  GenAI --> Metrics[MetricsRegistry]
  Writer --> Traces[traces.jsonl]
  Metrics --> Prom[/metrics text/]
```

Cada operación del harness produce un span. Un span tiene un trace id (toda la invocación del agente), un span id (esta única operación), un nombre (p. ej. `gen_ai.chat`, `gen_ai.tool.execution`), atributos que siguen las convenciones GenAI, un tiempo de inicio y uno de fin, y un estado.

Las convenciones GenAI estandarizan estas claves de atributos: `gen_ai.system` (qué proveedor, p. ej. `anthropic`, `openai`), `gen_ai.request.model` (el id del modelo), `gen_ai.request.max_tokens`, `gen_ai.usage.input_tokens`, `gen_ai.usage.output_tokens`, `gen_ai.response.model`, `gen_ai.response.id`, `gen_ai.operation.name`, más las claves específicas de herramienta `gen_ai.tool.name` y `gen_ai.tool.call.id`.

El exportador escribe JSONL. Un objeto JSON por línea. Es el formato más simple posible que las herramientas aguas abajo pueden procesar en streaming, filtrar con grep e importar. Un exportador OTel real hablaría OTLP gRPC; el exportador JSONL de la lección es el equivalente sin conexión y termina con código cero en cualquier estación de trabajo.

Las métricas viven junto a las trazas. Un contador se incrementa en cada llamada de herramienta: `tools_called_total{tool="read_file"}`. Un histograma registra la latencia observada: `tool_latency_ms{tool="read_file"}`. Ambos se serializan en el formato de exposición de texto de Prometheus, que es el estándar de facto para métricas basadas en pull.

```figure
trace-spans
```

## Arquitectura

```mermaid
flowchart LR
  Harness[AgentHarness<br/>lessons 25-27] --> Span[SpanBuilder<br/>context mgr / attrs / status]
  Span --> Exporter[JSONLExporter<br/>traces.jsonl]
  Span --> Metrics[MetricsRegistry<br/>counters / histograms]
  Metrics --> Prom[texto de Prometheus<br/>exposición]
```

El constructor de spans es una clase pequeña con un método `span(name, attrs)` que devuelve un gestor de contexto. El gestor de contexto registra la hora de inicio al entrar, registra la hora de fin al salir, adjunta una excepción si se lanzó alguna y envía el span finalizado al exportador.

El registro de métricas son dos diccionarios. Los contadores son `{(name, frozen_labels): int}`. Los histogramas guardan las muestras crudas en una lista y se serializan en los buckets del histograma de Prometheus al momento de la exposición.

## Qué construirás

`main.py` incluye:

1. `GenAISpan`, una dataclass: trace_id, span_id, parent_span_id, name, attributes, start_unix_nano, end_unix_nano, status, status_message, events.
2. `SpanBuilder`, una clase con el gestor de contexto `span(name, attrs, parent=None)`.
3. `JSONLExporter`, una clase con `export(span)`, que añade una línea.
4. Las clases `Counter` y `Histogram`, más `MetricsRegistry`.
5. `prometheus_exposition(registry)`, que produce la salida en formato de texto.
6. `wrap_tool_call(name)`, un decorador que emite un span y actualiza las métricas.
7. Demo: sintetiza una invocación completa del agente (un span gen_ai.chat alrededor de spans de herramientas), escribe traces.jsonl, imprime la exposición de Prometheus y termina con código cero.

El trace id es un valor de 16 bytes (32 caracteres hexadecimales) y el span id es un valor de 8 bytes (16 caracteres hexadecimales), ambos cortados del hexadecimal aleatorio de `uuid4`. Eso coincide con los tamaños de W3C Trace Context que usa OTel. El exportador nunca lanza excepciones; los errores de IO se muestran, pero el harness sigue ejecutándose.

El histograma tiene un conjunto fijo de buckets para la latencia en milisegundos: 5, 10, 25, 50, 100, 250, 500, 1000, 2500, 5000, 10000, +Inf. Es una versión recortada de los límites por defecto del SDK de OTel, que también incluyen 0, 75, 750 y 7500. Las muestras se almacenan en una lista; la exposición calcula los conteos por bucket a demanda.

## Por qué hacerlo a mano en lugar de usar opentelemetry-sdk

El SDK de OTel para Python es una dependencia real. También son varios miles de líneas de código, un hilo de exportación en segundo plano para el exportador OTLP y un costo en tiempo de ejecución que desborda el presupuesto de una lección. La versión hecha a mano enseña el formato de transmisión. En producción conectas los mismos atributos al SDK real y obtienes gratis el exportador OTLP, el batching y la detección de recursos.

Las convenciones GenAI siguen marcadas como Development en la especificación, y ya han renombrado atributos antes: `gen_ai.usage.prompt_tokens` pasó a ser `gen_ai.usage.input_tokens`. Fija la versión de semantic-conventions que emites y verifícala cuando actualices el SDK.

## Cómo encaja esto con el resto del Track A

La lección 25 produjo la cadena de compuertas. La lección 26 produjo el sandbox. La lección 27 produjo el harness de evaluación. La lección 28 hace que los tres sean observables. La lección 29 envuelve cada paso del demo de extremo a extremo en spans e imprime el texto de Prometheus al final.

## Cómo ejecutarlo

```bash
cd phases/19-capstone-projects/28-observability-otel-traces
python3 code/main.py
npx tsx code/main.ts
python3 -m pytest code/tests/ -v
```

El demo genera `traces.jsonl` en el directorio de trabajo de la lección (se limpia al final), luego imprime una muestra de tres spans y después imprime la exposición de Prometheus para los contadores y los histogramas. Las pruebas verifican que los spans pasan por un round-trip de serialización sin pérdida, que los atributos GenAI canónicos están presentes, que los contadores se incrementan correctamente y que la exposición del histograma contiene los conteos de bucket esperados.