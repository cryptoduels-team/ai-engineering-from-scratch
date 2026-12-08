---
id: agent-tool-use-skills
title: Agent Tool Use and Skill Libraries
code: AT
subtitle: Define, validate, dispatch and secure tool calls. Store skills as code, retrieve, compose and refine them.
hue: 160
sources: phases/14-agent-engineering/06-tool-use-and-function-calling, phases/14-agent-engineering/10-skill-libraries-voyager, phases/11-llm-engineering/09-function-calling
source_hash: 38005f151c51ea9a
---

## El loop de function calling
type: architecture
from: phases/11-llm-engineering/09-function-calling/docs/en.md

```arch
node | user | 1,1 | User | sends a message | client
node | app | 2,1 | Application | executes tools | process
node | model | 3,1 | Model | decides the call | model
node | tool | 2,2 | Tool | get_weather("Tokyo") | process
node | reg | 3,2 | Tool definitions | JSON Schema | store
edge | user | app | message
edge | app | model | messages + tool definitions
edge | model | app | tool_call
edge | app | tool | execute
edge | tool | app | result
edge | reg | model | schemas
```

## Schema de herramienta
type: annotated-code
lang: json
from: phases/11-llm-engineering/09-function-calling/docs/en.md

```json
{"type": "function", "function": {
  "name": "get_weather",
  "description": "Get current weather for a city.",  # a prompt for tool selection
  "parameters": {"type": "object",  # Anthropic: input_schema
    "properties": {"city": {"type": "string"},
      "units": {"enum": ["celsius", "fahrenheit"]}},
    "required": ["city"]}}}  # missing field: error observation
```

## Providers lado a lado
type: comparison
span: 2
from: phases/11-llm-engineering/09-function-calling/docs/en.md, phases/14-agent-engineering/06-tool-use-and-function-calling/docs/en.md

| Factor | OpenAI | Anthropic | Google |
|---|---|---|---|
| Parámetro de tools | `tools` | `tools` | `function_declarations` |
| Formato de la llamada | `tool_calls[].function` | `content[].type="tool_use"` | `functionCall` |
| Campo del schema | `function.parameters` | `input_schema` | JSON Schema |
| Llamada forzada | `tool_choice="required"` | `tool_choice={"type":"any"}` | `function_calling_config` |
| El resultado vuelve como | `{"role": "tool", "tool_call_id": ...}` | `type: "tool_result"` en un mensaje de usuario | No está en la tabla de la lección |

## Tareas en código
type: task-table
from: phases/14-agent-engineering/06-tool-use-and-function-calling/code/main.py, phases/14-agent-engineering/10-skill-libraries-voyager/code/main.py, phases/11-llm-engineering/09-function-calling/code/function_calling.py, phases/14-agent-engineering/06-tool-use-and-function-calling/docs/en.md, phases/14-agent-engineering/10-skill-libraries-voyager/docs/en.md

| Tarea | Código |
|---|---|
| Registrar una herramienta | `reg.register(ToolDef(...))` |
| Mostrar el catálogo al modelo | `reg.catalog()` |
| Correr las llamadas de un turn | `reg.dispatch_many(calls)` |
| Verificar args contra un schema | `validate(args, schema)` |
| Correr el loop con un tope | `run_function_calling_loop(user_message, max_iterations=5)` |
| Buscar skills para una tarea | `lib.search("I need a pickaxe")` |
| Correr una skill con sus deps | `lib.execute("craft_iron_pickaxe")` |
| Correr la demo | `python3 code/main.py` |

## Registry con errores estructurados
type: annotated-code
lang: python
from: phases/14-agent-engineering/06-tool-use-and-function-calling/code/main.py

```python
reg = ToolRegistry()
reg.register(ToolDef(name="classify", description="<when to use>",
    input_schema={"type": "object", "required": ["status"],
        "properties": {"status": {"type": "string",
            "enum": ["open", "closed", "pending"]}}},
    executor=classify))   # timeout_s defaults to 5.0
calls = [ToolCall("u02", "multiply", {"a": "4", "b": 5}),  # "4" coerces
         ToolCall("u03", "classify", {"status": "in_progress"})]  # not in enum
for result in reg.dispatch_many(calls):
    result.ok, result.content  # errors are strings, never raised
```

## Loop de biblioteca de skills
type: annotated-code
lang: python
from: phases/14-agent-engineering/10-skill-libraries-voyager/code/main.py

```python
lib = SkillLibrary()
lib.register(Skill(name="craft_iron_pickaxe", description="<what it does>",
    code="mine_ore(); place_table(); craft('iron_pickaxe')",
    fn=_craft_iron_pick_v1, tags=("craft", "tool"),
    depends_on=("mine_ore", "place_crafting_table")))  # v1
lib.search("I need a pickaxe")           # token overlap, top_k=3
ctx = lib.execute("craft_iron_pickaxe")  # deps first, topo_order
ctx["failed"]                            # True: need 2 stick, have 0
lib.register(Skill(..., fn=_craft_iron_pick_v2))  # same name: v2
```

## Loop de refinamiento de Voyager
type: flow
from: phases/14-agent-engineering/10-skill-libraries-voyager/docs/en.md

1. **Curriculum**: propone una tarea apenas por encima de la capacidad actual.
2. **Library**: devuelve las top-k skills por similitud query-descripción.
3. **Agent**: escribe o compone una skill como código ejecutable.
4. **Environment**: corre la skill y devuelve `success`, `error` o `self-verification failure`.
5. **Agent**: reescribe la skill usando la señal como contexto.
6. **Library**: guarda la nueva versión. El loop para en éxito o rondas máximas.

## Fallos de validación y arreglos
type: troubleshooting
from: phases/14-agent-engineering/06-tool-use-and-function-calling/code/main.py, phases/14-agent-engineering/06-tool-use-and-function-calling/docs/en.md, phases/14-agent-engineering/10-skill-libraries-voyager/docs/en.md, phases/11-llm-engineering/09-function-calling/docs/en.md

| Síntoma | Causa | Arreglo |
|---|---|---|
| `error: unknown tool 'subtract'` | El modelo llama una herramienta que no existe | Devuelve el error. Agrega una herramienta no-op para rechazar |
| `missing required: <name>` | Falta un campo requerido | Reenvía el error. El modelo reintenta |
| `'in_progress' not in [...]` | Valor fuera del enum | Rechaza con un error descriptivo |
| Se elige la herramienta equivocada | Descripción de herramienta mala | Di qué hace la herramienta y cuándo usarla |
| Resultados ruteados a llamadas equivocadas | Valores de `tool_use_id` intercambiados | Correlaciona cada resultado por su ID |
| El retrieval empeora | Biblioteca con más de unas cuantascientas skills | Agrega filtros por tag y restricciones duras |

## Valores por defecto en el código de las lecciones
type: defaults
from: phases/14-agent-engineering/06-tool-use-and-function-calling/code/main.py, phases/14-agent-engineering/10-skill-libraries-voyager/code/main.py, phases/11-llm-engineering/09-function-calling/code/function_calling.py

| Ajuste | Valor por defecto | Nota |
|---|---|---|
| `timeout_s` | `5.0` | Por herramienta en `ToolDef` |
| `version` | `1` | Skill nueva |
| `dedup` | `True` | Con el mismo nombre se refina la skill |
| `top_k` | `3` | Resultados de búsqueda de skills |
| `tag_filter` | `None` | Defínelo para limitar la búsqueda a un tag |
| `max_iterations` | `5` | `run_function_calling_loop` |

## Números que importan
type: concepts
from: phases/14-agent-engineering/06-tool-use-and-function-calling/docs/en.md, phases/14-agent-engineering/10-skill-libraries-voyager/docs/en.md, phases/11-llm-engineering/09-function-calling/docs/en.md

- **BFCL V4**: 40% agéntica, 30% multi-turn, 10% live, 10% non-live, 10% alucinación.
- **Llamadas paralelas**: cortan los round trips de 2 a 1.
- **Latencia paralela**: 60-80% menos con 5-10 llamadas de herramienta por query.
- **Budget de llamadas**: 10-20 llamadas por conversación es razonable.
- **Voyager**: 3.3x más items únicos, herramientas de piedra 8.5x más rápido, de hierro 6.4x más rápido.
- **Toolformer**: conserva una llamada de herramienta solo si su resultado reduce la pérdida del siguiente token.

## Reglas de seguridad
type: tips
from: phases/11-llm-engineering/09-function-calling/docs/en.md, phases/11-llm-engineering/09-function-calling/code/function_calling.py, phases/14-agent-engineering/06-tool-use-and-function-calling/docs/en.md

- Nunca pases SQL generado por el modelo directamente a una base de datos. Parametrízalo.
- Usa allowlist de funciones. Expón solo las herramientas que el usuario necesita.
- Valida cada argumento por tipo, rango y formato.
- Sanea los resultados de herramientas. Remueve API keys, PII y errores internos.
- `run_code` parsea el código con `ast.parse` y bloquea imports y acceso dunder.
- Corre código no confiable en un proceso o contenedor separado.

## Preguntas
type: qa
from: phases/11-llm-engineering/09-function-calling/docs/en.md, phases/14-agent-engineering/06-tool-use-and-function-calling/docs/en.md, phases/14-agent-engineering/10-skill-libraries-voyager/docs/en.md

- **¿Quién ejecuta la herramienta?** Tu código. El modelo solo decide qué llamar.
- **¿Structured outputs o function calling?** Structured outputs para extracción de datos. Function calling para actuar sobre sistemas externos.
- **¿Por qué devolver los errores como resultados?** Los modelos se autocorrigen con errores estructurados. Fallan con errores vacíos o genéricos.
- **¿Qué es una skill?** Un fragmento de código con nombre más una descripción, recuperable por similitud.
- **¿Por qué versionar skills?** Un padre fijo en v1 no recoge la v3 de un hijo.