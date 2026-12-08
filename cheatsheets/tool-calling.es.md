---
id: tool-calling
title: Tool Calling and Structured Outputs
code: TC
subtitle: Declare tools, read calls, return results, run calls in parallel, stream arguments, and force JSON that validates.
hue: 30
sources: phases/11-llm-engineering/03-structured-outputs, phases/11-llm-engineering/09-function-calling, phases/13-tools-and-protocols/01-the-tool-interface, phases/13-tools-and-protocols/02-function-calling-deep-dive, phases/13-tools-and-protocols/03-parallel-and-streaming-tool-calls, phases/13-tools-and-protocols/04-structured-output, phases/13-tools-and-protocols/05-tool-schema-design, phases/19-capstone-projects/21-tool-registry-schema-validation, phases/19-capstone-projects/23-function-call-dispatcher, projects/tool-contract-migration-checker
source_hash: ba9bf49229d13a30
---

## Tareas de function call
type: task-table
from: phases/11-llm-engineering/09-function-calling/docs/en.md

| Tarea | Código |
|---|---|
| Declarar una herramienta, OpenAI | `{"type": "function", "function": {...}}` |
| Declarar una herramienta, Anthropic | `{"name": ..., "input_schema": {...}}` |
| Dejar que el modelo decida | `tool_choice="auto"` |
| Exigir una llamada a herramienta | `tool_choice="required"` |
| Forzar una herramienta | `tool_choice={"type":"function", ...}` |
| Leer llamadas OpenAI | `message.tool_calls` |
| Encontrar una llamada Anthropic | `b.type == "tool_use"` |
| Devolver un resultado Anthropic | `{"type": "tool_result", "tool_use_id": ...}` |

## Tareas de structured output
type: task-table
from: phases/11-llm-engineering/03-structured-outputs/docs/en.md, phases/13-tools-and-protocols/04-structured-output/docs/en.md

| Tarea | Código |
|---|---|
| JSON válido, sin schema | `{ type: "json_object" }` |
| JSON que encaja en un schema | `{type: "json_schema", strict: true}` |
| Parsear a un modelo Pydantic | `response_format=Product` |
| Leer el resultado tipado | `message.parsed` |
| Reintentar ante errores de validación | `instructor.from_openai(OpenAI())` |

## El loop de herramientas
type: architecture
from: phases/13-tools-and-protocols/01-the-tool-interface/docs/en.md, phases/11-llm-engineering/09-function-calling/docs/en.md

```arch
node | user | 1,1 | User | message
node | host | 2,1 | Host | registry, loop bound
node | model | 3,1 | Model | text, call or refuse
node | result | 1,2 | Tool result | tool message, same id
node | exec | 2,2 | Executor | your code runs it
node | valid | 3,2 | Validator | JSON Schema 2020-12
edge | user | host | message
edge | host | model | tools
edge | model | valid | tool call
edge | valid | exec | valid args
edge | exec | result | result
edge | result | host | observe
```

## Una llamada a herramienta
type: flow
from: phases/13-tools-and-protocols/01-the-tool-interface/docs/en.md, phases/13-tools-and-protocols/01-the-tool-interface/code/main.py, phases/11-llm-engineering/09-function-calling/docs/en.md

1. **Host**: declara nombre, descripción e input schema.
2. **Modelo**: responde, llama herramientas, o se rehúsa.
3. **Modelo**: cada llamada trae `id`, `name`, `arguments`.
4. **Host**: valida los argumentos contra el schema.
5. **Executor**: ejecuta el código, devuelve un resultado serializable.
6. **Host**: añade un mensaje `tool` con el mismo id.
7. **Host**: repite hasta que no haya llamadas o se llegue a `MAX_TURNS`.

## Ida y vuelta OpenAI
type: annotated-code
lang: python
from: phases/11-llm-engineering/09-function-calling/docs/en.md

```python
response = client.chat.completions.create(
    model="gpt-4o", messages=messages,
    tools=tools, tool_choice="auto",           # model picks tool or text
)
tool_call = response.choices[0].message.tool_calls[0]
args = json.loads(tool_call.function.arguments)  # arguments are a string
result = get_weather(**args)                   # your code executes
messages += [
    response.choices[0].message,               # keep the assistant turn
    {"role": "tool", "tool_call_id": tool_call.id,  # same id as the call
     "content": json.dumps(result)},
]
final = client.chat.completions.create(model="gpt-4o", messages=messages)
```

## Validar, luego reparar o rechazar
type: annotated-code
lang: python
from: phases/13-tools-and-protocols/04-structured-output/code/main.py, phases/13-tools-and-protocols/04-structured-output/docs/en.md

```python
def process_model_output(raw: str, schema: dict) -> ParsedResult:
    if raw.startswith("__REFUSAL__"):            # model declined: no retry
        return ParsedResult("refusal", raw.removeprefix("__REFUSAL__").strip(), [])
    try:
        parsed = json.loads(raw)
    except json.JSONDecodeError as e:            # failure 1: not JSON
        return ParsedResult("parse_error", None, [ValidationError("$", str(e))])
    errs = validate(schema, parsed)              # list of path and message
    if errs:
        return ParsedResult("violation", parsed, errs)  # inject errs, retry
    return ParsedResult("ok", parsed, [])
```

## Formas por provider
type: concepts
from: phases/13-tools-and-protocols/02-function-calling-deep-dive/docs/en.md

- **Campo de schema**: `parameters`, `input_schema`, `parameters` de Gemini.
- **Llamada**: `tool_calls[]`, un bloque `tool_use`, una parte `functionCall`.
- **Argumentos**: OpenAI envía un string. Los demás envían un objeto.
- **Enlace del resultado**: `tool_call_id`, `tool_use_id`, id de `functionResponse`.
- **Prohibir herramientas**: `tool_choice: "none"`, `{type: "none"}`, `mode: "NONE"`.
- **Strict**: `strict: true`, siempre activo, `responseSchema`.

## Llamadas paralelas y en streaming
type: concepts
from: phases/13-tools-and-protocols/03-parallel-and-streaming-tool-calls/docs/en.md, phases/13-tools-and-protocols/03-parallel-and-streaming-tool-calls/code/main.py

- **Activar**: `parallel_tool_calls: true` es el default de OpenAI.
- **Serial**: apágalo cuando las llamadas dependan entre sí.
- **Correlacionar**: cada resultado lleva su id de llamada. El orden es libre.
- **Stream OpenAI**: une los chunks por `index` hasta `finish_reason = "tool_calls"`.
- **Stream Anthropic**: chunks `input_json_delta` hasta `content_block_stop`.
- **Parsear tarde**: el JSON parcial lanza excepción. Parsea en la señal final.
- **Latencia**: 400, 600, 800 ms: 1800 ms en serial, 800 ms en paralelo.

## Reglas de diseño de schema
type: concepts
from: phases/13-tools-and-protocols/05-tool-schema-design/docs/en.md, phases/13-tools-and-protocols/04-structured-output/docs/en.md

- **Nombre**: `snake_case`, verbo luego sustantivo: `get_weather`. Sin argumentos en el nombre.
- **Descripción**: "Use when {condition}. Do not use for {close-but-wrong-cases}."
- **Enums**: pon todo set cerrado en un `enum`.
- **Herramientas atómicas**: divide una herramienta cuando `action` tenga más de tres valores.
- **Modo strict**: cada property en `required`, `additionalProperties: false`, sin `$ref`.

## Límites y valores por defecto
type: defaults
from: phases/13-tools-and-protocols/02-function-calling-deep-dive/docs/en.md, phases/13-tools-and-protocols/05-tool-schema-design/docs/en.md, phases/13-tools-and-protocols/01-the-tool-interface/code/main.py, phases/13-tools-and-protocols/04-structured-output/docs/en.md, phases/19-capstone-projects/21-tool-registry-schema-validation/code/main.py

| Ajuste | Valor por defecto | Nota |
|---|---|---|
| Herramientas OpenAI por petición | 128 | Límite duro |
| Herramientas Anthropic por petición | 64 | Límite duro |
| Profundidad de schema OpenAI | 5 | Modo strict |
| String de argumento OpenAI | 8192 bytes | Tamaño máximo |
| Longitud de descripción | 1024 caracteres | El texto más largo se trunca |
| `MAX_TURNS` | 5 | Límite del loop de la lección |
| Retries de reparación | 3x | Más significa un schema malo |
| `timeout_ms` | 30_000 | Por registro de herramienta |

## Solución de problemas
type: troubleshooting
from: phases/13-tools-and-protocols/03-parallel-and-streaming-tool-calls/docs/en.md, phases/13-tools-and-protocols/04-structured-output/docs/en.md, phases/13-tools-and-protocols/05-tool-schema-design/docs/en.md, phases/13-tools-and-protocols/02-function-calling-deep-dive/docs/en.md, phases/11-llm-engineering/03-structured-outputs/docs/en.md, phases/19-capstone-projects/23-function-call-dispatcher/docs/en.md

| Síntoma | Causa | Arreglo |
|---|---|---|
| `json.loads` explota a mitad del stream | Los argumentos son JSON parcial | Parsea tras la señal de fin de llamada |
| 400 en tiempo de petición, modo strict | Regla de schema strict rota | Todo en `required`, sin `$ref` |
| Se elige la herramienta equivocada | Dos descripciones se solapan | Añade una línea "Do not use for" |
| Valor fuera del `enum` | Salida basada en prompt | Usa constrained decoding |
| `refusal` en la respuesta | La entrada no encaja en el schema | Trátalo como un resultado tipado |
| Campos extra en `input` | El schema de Anthropic es consultivo | Valida en el servidor |
| Errores de schema reintentados | Los errores son deterministas | Arregla los argumentos, sin retry |
| Resultados en la llamada equivocada | Casados por nombre, no por id | Devuelve cada resultado con su id |

## Preguntas y respuestas
type: qa
from: phases/11-llm-engineering/09-function-calling/docs/en.md, phases/13-tools-and-protocols/01-the-tool-interface/docs/en.md, phases/13-tools-and-protocols/04-structured-output/docs/en.md, phases/11-llm-engineering/03-structured-outputs/docs/en.md

- **¿Structured output o llamada?** La salida son datos finales. Una llamada pide actuar.
- **¿Por qué no pedir JSON por prompt?** Falla entre 5 y 15 por ciento de las veces.
- **¿Por qué un id de llamada?** Los resultados paralelos vuelven fuera de orden.
- **¿Puede un schema cazar un valor erróneo?** No. Tipo correcto, valor inventado.

## Consejos
type: tips
from: phases/11-llm-engineering/09-function-calling/docs/en.md, phases/13-tools-and-protocols/05-tool-schema-design/docs/en.md, phases/11-llm-engineering/03-structured-outputs/docs/en.md, phases/19-capstone-projects/21-tool-registry-schema-validation/docs/en.md

- Devuelve errores como resultados: `{"error": true, "code": "CITY_NOT_FOUND"}`.
- Escribe errores para el modelo: "'city' is required."
- Reporta errores como rutas de JSON pointer: `/user/email`.
- Haz los campos clave requeridos. El modelo escribe `null`.
- Expón solo las funciones que el usuario necesita.