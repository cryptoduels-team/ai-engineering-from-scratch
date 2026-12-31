---
id: span-kind-client-or-internal
title: Which agent spans are CLIENT and which are INTERNAL
card: production-mlops
kind: concept
level: 1
roles: [ai-evaluation-reliability-engineer, inference-engineer, ai-data-engineer]
rounds: [screen, ml-breadth]
tags: [opentelemetry, tracing, spans, genai-conventions]
minutes: 5
lessons: [phases/13-tools-and-protocols/20-opentelemetry-genai, phases/14-agent-engineering/23-otel-genai-conventions]
manuals: []
practice: []
cheatsheet: [genai-observability]
related: [production-mlops/read-this-span, production-mlops/trace-context-over-stdio]
updated: 2026-11-03
---

Añades tracing a un agente. En una ejecución llama a una API de modelo dos veces, corre dos tools dentro de su propio proceso y envía una solicitud a un tool server en otra máquina. ¿Cuáles de estas operaciones reciben un span CLIENT, cuáles reciben un span INTERNAL, y por qué a alguien le importa?

## Respuesta corta

Una llamada que sale del proceso recibe un span CLIENT: las dos llamadas a la API de modelo y la solicitud al tool server remoto. El paso del bucle del agente y una herramienta que corre en tu propio proceso reciben spans INTERNAL. El kind le dice a un backend la dirección de cada llamada, para que pueda mostrar qué operaciones salieron del proceso y cuáles no.

## Respuesta completa

### El árbol para esta ejecución

```text
invoke_agent            INTERNAL
 ├── chat               CLIENT
 ├── execute_tool       INTERNAL
 │    └── remote call   CLIENT
 ├── execute_tool       INTERNAL
 └── chat               CLIENT
```

Cada span comparte un trace id. Cada hijo lleva el id de su padre. Eso es lo que hace de la ejecución un solo árbol en vez de seis registros sueltos.

### La regla

CLIENT marca una llamada a través de una frontera de proceso: un proveedor de modelo, un tool server, un servicio de agente hosted. INTERNAL marca los pasos del bucle del agente mismo y cualquier tool que corre en el mismo proceso. Las convenciones aplican la misma regla al span del agente mismo: un agente que corre como servicio remoto es CLIENT desde quien llama, y un framework de agente in-process es INTERNAL.

### Los attributes que vienen con cada kind

| Span | Attributes |
|---|---|
| llamada al modelo | `gen_ai.operation.name`, `gen_ai.provider.name`, `gen_ai.request.model`, `gen_ai.response.model`, `gen_ai.usage.input_tokens`, `gen_ai.usage.output_tokens`, `gen_ai.response.id` |
| llamada a tool | `gen_ai.tool.name`, `gen_ai.tool.call.id` |
| run de agente | `gen_ai.agent.name`, `gen_ai.agent.id` |

### Por qué importa

Los backends dibujan un waterfall desde los kinds y los enlaces al padre. Un span CLIENT sin response id no se puede emparejar con el log del proveedor. Un span de herramienta sin padre es un huérfano, y ya no puedes ver qué paso del agente causó la llamada.

## Preguntas de seguimiento

- **Nivel 1:** ¿Qué une los spans en un solo árbol? Esperado: un trace id compartido, y un parent span id en cada hijo.
- **Nivel 2:** El agente llama a un servicio de agente hosted en vez de uno local. ¿Qué kind es ese span? Esperado: CLIENT, porque el agente corre en otro proceso.
- **Nivel 2:** ¿Qué attribute le deja a un dashboard dividir el costo por proveedor? Esperado: `gen_ai.provider.name`, y los dashboards multi-proveedor se rompen cuando falta.
- **Nivel 3:** Un sub-agente corre dentro del mismo proceso. ¿Arranca un trace nuevo? Esperado: no. Es un span hijo bajo el span del agente padre, así que toda la ejecución se queda en un solo trace.

## Respuestas incorrectas

- "Cada llamada a tool es un span CLIENT." Una herramienta que corre en tu proceso es INTERNAL. Solo la llamada que sale del proceso es CLIENT.
- "El kind es decoración." Los backends leen el kind para mostrar dirección, y las convenciones lo fijan por categoría de span.
- "Arranca un trace nuevo por cada llamada a tool, para aislamiento." Traces separados pierden el enlace al padre, así que no puedes ver qué paso causó la llamada.

## Enseñado en

La [lección de OpenTelemetry GenAI](../../../phases/13-tools-and-protocols/20-opentelemetry-genai/) dibuja la jerarquía de spans, y la [lección de convenciones](../../../phases/14-agent-engineering/23-otel-genai-conventions/) nombra las categorías de span y sus kinds.