---
id: read-this-span
title: Review one span from a new instrumentation branch
card: production-mlops
kind: code-reading
level: 3
roles: [ai-evaluation-reliability-engineer, inference-engineer, ai-data-engineer]
rounds: [coding, design-review]
tags: [opentelemetry, genai-conventions, pii, tracing]
minutes: 12
lessons: [phases/13-tools-and-protocols/20-opentelemetry-genai, phases/14-agent-engineering/23-otel-genai-conventions, phases/19-capstone-projects/28-observability-otel-traces]
manuals: []
practice: []
cheatsheet: [genai-observability]
related: [production-mlops/span-kind-client-or-internal, production-mlops/prompts-in-span-attributes]
updated: 2026-11-03
---

Un compañero abre una revisión que añade tracing al agente. La rama emite este span por cada llamada al modelo. Lista cada problema que encuentres antes de aprobarla.

```json
{
  "traceId": "abcdefabcdefabcdefabcdefabcdefab",
  "spanId": "abcdefabcdefabcd",
  "parentSpanId": "",
  "name": "chat",
  "kind": "INTERNAL",
  "attributes": {
    "gen_ai.operation.name": "chat",
    "gen_ai.request.model": "our_smart_model",
    "gen_ai.usage.prompt_tokens": 500,
    "gen_ai.content.prompt": "You are a support agent. The customer's card number is ..."
  }
}
```

## Respuesta corta

El span marca una llamada al modelo como INTERNAL, no tiene padre, y usa un nombre de attribute viejo para los tokens de entrada. Omite el proveedor, los tokens de salida, el modelo de respuesta y el response id, y escribe el texto del prompt, con un número de tarjeta dentro, en el trace. Arregla el kind y el enlace al padre, usa los nombres de attribute actuales, añade los attributes faltantes, y saca el contenido del span.

## Respuesta completa

### Los problemas, en orden de daño

| Línea | Problema | Arreglo |
|---|---|---|
| `parentSpanId: ""` | un span huérfano; ningún backend puede mostrar qué paso del agente hizo la llamada | pasa el contexto del padre desde el span `invoke_agent` |
| `kind: INTERNAL` | una llamada al modelo cruza una frontera de proceso | `CLIENT` |
| `gen_ai.content.prompt` | texto de prompt con datos de cliente en un store que los operadores leen | capture apagado por defecto; almacena el contenido fuera y pon un reference id en el span |
| `gen_ai.usage.prompt_tokens` | el attribute fue renombrado; los backends leen `gen_ai.usage.input_tokens` | usa el nombre actual y añade `gen_ai.usage.output_tokens` |
| sin `gen_ai.provider.name` | los dashboards de costo y error no pueden dividir por proveedor | fíjalo en cada span de modelo |
| sin `gen_ai.response.model` | con ruteo, el modelo servido puede diferir del alias solicitado | registra lo que devolvió el proveedor |
| sin `gen_ai.response.id` | ninguna manera de emparejar el span con el log propio del proveedor | registra el response id |

### Por qué la línea del contenido es la que hay que pelear

Las convenciones dicen que las instrumentaciones no deberían capturar entradas y salidas por defecto. El capture es opt-in mediante una variable de ambiente, y el patrón de producción almacena el contenido en tu propio log store y registra un puntero en el span. Un prompt con un número de tarjeta en un backend de traces es una fuga de datos con una política de retención que no escogiste.

### Por qué el attribute renombrado volverá

Las convenciones GenAI aún están marcadas como in development, y ya han renombrado attributes antes. Fija la versión de convenciones que emites, activa el stability opt-in, y prueba los nombres de attribute de los spans emitidos, o el siguiente upgrade de SDK reabre esta revisión.

## Preguntas de seguimiento

- **Nivel 3:** ¿Por qué el padre vacío importa más que el kind equivocado? Esperado: sin padre el span es un huérfano, el trace ya no es un árbol, y no puedes ver qué paso hizo la llamada.
- **Nivel 3:** El equipo necesita el texto del prompt para debuguear fallas. ¿Qué ofreces? Esperado: almacena los prompts en un store separado con control de acceso y pon un reference id en el span, que es el patrón que recomiendan las convenciones para producción.
- **Nivel 4:** ¿Cómo evitas que el nombre de attribute viejo vuelva después de un upgrade? Esperado: fija la versión de convenciones, activa la variable de stability opt-in, y añade un test que afirme los nombres de attribute en los spans emitidos.

## Respuestas incorrectas

- "Tiene un trace id y un nombre de modelo, así que está bien." Un trace id solo no enlaza el span con su padre, y un nombre de modelo sin proveedor no se puede atribuir.
- "Mantén el prompt en el span, es útil." Los prompts llevan datos personales y secretos a un store que los operadores leen. El valor predeterminado es apagado, y producción almacena el contenido fuera del span.
- "Los dos nombres de token son sinónimos." Los backends leen el nombre actual. El viejo aterriza en un attribute desconocido, y el dashboard de tokens no muestra nada.

## Enseñado en

La [lección de OpenTelemetry GenAI](../../../phases/13-tools-and-protocols/20-opentelemetry-genai/) lista los attributes requeridos, la [lección de convenciones](../../../phases/14-agent-engineering/23-otel-genai-conventions/) da la regla de content capture, y la [lección capstone de traces](../../../phases/19-capstone-projects/28-observability-otel-traces/) nota el attribute de tokens renombrado.