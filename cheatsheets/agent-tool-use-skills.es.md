---
id: agent-tool-use-skills
title: Agent Tool Use and Skill Libraries
code: AT
subtitle: Valida y ejecuta llamadas a herramientas. Guarda, recupera, combina y mejora habilidades en forma de código.
hue: 160
sources: phases/14-agent-engineering/06-tool-use-and-function-calling, phases/14-agent-engineering/10-skill-libraries-voyager, phases/11-llm-engineering/09-function-calling
source_hash: 38005f151c51ea9a
---

## Bucle de llamadas a funciones
type: architecture
from: phases/11-llm-engineering/09-function-calling/docs/en.md

```arch
node | user | 1,1 | Usuario | envía un mensaje | client
node | app | 2,1 | Aplicación | ejecuta herramientas | process
node | model | 3,1 | Modelo | decide la llamada | model
node | tool | 2,2 | Herramienta | get_weather("Tokyo") | process
node | reg | 3,2 | Definiciones de herramientas | JSON Schema | store
edge | user | app | mensaje
edge | app | model | mensajes + definiciones de herramientas
edge | model | app | tool_call
edge | app | tool | ejecutar
edge | tool | app | resultado
edge | reg | model | esquemas
```

## Esquema de la herramienta
type: annotated-code
lang: json
from: phases/11-llm-engineering/09-function-calling/docs/en.md

```json
{"type": "function", "function": {
  "name": "get_weather",
  "description": "Get current weather for a city.",  # un prompt para elegir la herramienta
  "parameters": {"type": "object",  # Anthropic: input_schema
    "properties": {"city": {"type": "string"},
      "units": {"enum": ["celsius", "fahrenheit"]}},
    "required": ["city"]}}}  # si falta un campo: observación de error
```

## Proveedores lado a lado
type: comparison
span: 2
from: phases/11-llm-engineering/09-function-calling/docs/en.md, phases/14-agent-engineering/06-tool-use-and-function-calling/docs/en.md

| Factor | OpenAI | Anthropic | Google |
|---|---|---|---|
| Parámetro de herramientas | `tools` | `tools` | `function_declarations` |
| Formato de la llamada | `tool_calls[].function` | `content[].type="tool_use"` | `functionCall` |
| Campo del esquema | `function.parameters` | `input_schema` | JSON Schema |
| Llamada forzada | `tool_choice="required"` | `tool_choice={"type":"any"}` | `function_calling_config` |
| El resultado vuelve como | `{"role": "tool", "tool_call_id": ...}` | `type: "tool_result"` en un mensaje de usuario | No está en la tabla de la lección |

## Tareas en código
type: task-table
from: phases/14-agent-engineering/06-tool-use-and-function-calling/code/main.py, phases/14-agent-engineering/10-skill-libraries-voyager/code/main.py, phases/11-llm-engineering/09-function-calling/code/function_calling.py, phases/14-agent-engineering/06-tool-use-and-function-calling/docs/en.md, phases/14-agent-engineering/10-skill-libraries-voyager/docs/en.md

| Tarea | Código |
|---|---|
| Registrar una herramienta | `reg.register(ToolDef(...))` |
| Mostrar el catálogo al modelo | `reg.catalog()` |
| Ejecutar las llamadas de un turno | `reg.dispatch_many(calls)` |
| Verificar argumentos contra un esquema | `validate(args, schema)` |
| Ejecutar el bucle con un límite | `run_function_calling_loop(user_message, max_iterations=5)` |
| Buscar skills para una tarea | `lib.search("I need a pickaxe")` |
| Ejecutar una skill con sus dependencias | `lib.execute("craft_iron_pickaxe")` |
| Ejecutar la demo | `python3 code/main.py` |

## Registro con errores estructurados
type: annotated-code
lang: python
from: phases/14-agent-engineering/06-tool-use-and-function-calling/code/main.py

```python
reg = ToolRegistry()
reg.register(ToolDef(name="classify", description="<when to use>",
    input_schema={"type": "object", "required": ["status"],
        "properties": {"status": {"type": "string",
            "enum": ["open", "closed", "pending"]}}},
    executor=classify))   # timeout_s vale 5.0 por defecto
calls = [ToolCall("u02", "multiply", {"a": "4", "b": 5}),  # "4" se convierte
         ToolCall("u03", "classify", {"status": "in_progress"})]  # fuera del enum
for result in reg.dispatch_many(calls):
    result.ok, result.content  # los errores son cadenas, nunca se lanzan
```

## Bucle de la biblioteca de habilidades
type: annotated-code
lang: python
from: phases/14-agent-engineering/10-skill-libraries-voyager/code/main.py

```python
lib = SkillLibrary()
lib.register(Skill(name="craft_iron_pickaxe", description="<what it does>",
    code="mine_ore(); place_table(); craft('iron_pickaxe')",
    fn=_craft_iron_pick_v1, tags=("craft", "tool"),
    depends_on=("mine_ore", "place_crafting_table")))  # v1
lib.search("I need a pickaxe")           # solapamiento de tokens, top_k=3
ctx = lib.execute("craft_iron_pickaxe")  # dependencias primero, topo_order
ctx["failed"]                            # True: se necesitan 2 palos, hay 0
lib.register(Skill(..., fn=_craft_iron_pick_v2))  # mismo nombre: v2
```

## Bucle de mejora de Voyager
type: flow
from: phases/14-agent-engineering/10-skill-libraries-voyager/docs/en.md

1. **Curriculum**: propone una tarea apenas por encima de la capacidad actual.
2. **Biblioteca**: devuelve las k skills mejores por similitud entre consulta y descripción.
3. **Agente**: escribe o compone una skill como código ejecutable.
4. **Entorno**: ejecuta la skill y devuelve `success`, `error` o `self-verification failure`.
5. **Agente**: reescribe la skill usando la señal como contexto.
6. **Biblioteca**: guarda la nueva versión. El bucle se detiene al lograr éxito o al agotar las rondas máximas.

## Fallos de validación y arreglos
type: troubleshooting
from: phases/14-agent-engineering/06-tool-use-and-function-calling/code/main.py, phases/14-agent-engineering/06-tool-use-and-function-calling/docs/en.md, phases/14-agent-engineering/10-skill-libraries-voyager/docs/en.md, phases/11-llm-engineering/09-function-calling/docs/en.md

| Síntoma | Causa | Arreglo |
|---|---|---|
| `error: unknown tool 'subtract'` | El modelo llama una herramienta que no existe | Devuelve el error. Agrega una herramienta no-op para rechazar |
| `missing required: <name>` | Falta un campo requerido | Reenvía el error. El modelo reintenta |
| `'in_progress' not in [...]` | Valor fuera del enum | Rechaza con un error descriptivo |
| Se elige la herramienta equivocada | Descripción de herramienta mala | Di qué hace la herramienta y cuándo usarla |
| Resultados enrutados a llamadas equivocadas | Valores de `tool_use_id` intercambiados | Correlaciona cada resultado por su ID |
| La recuperación empeora | Biblioteca con más de unos cientos de skills | Agrega filtros por etiqueta y restricciones duras |

## Valores por defecto en el código de las lecciones
type: defaults
from: phases/14-agent-engineering/06-tool-use-and-function-calling/code/main.py, phases/14-agent-engineering/10-skill-libraries-voyager/code/main.py, phases/11-llm-engineering/09-function-calling/code/function_calling.py

| Ajuste | Valor por defecto | Nota |
|---|---|---|
| `timeout_s` | `5.0` | Por herramienta en `ToolDef` |
| `version` | `1` | Nueva `Skill` |
| `dedup` | `True` | Con el mismo nombre se refina la skill |
| `top_k` | `3` | Resultados de búsqueda de skills |
| `tag_filter` | `None` | Defínelo para limitar la búsqueda a una etiqueta |
| `max_iterations` | `5` | `run_function_calling_loop` |

## Números que importan
type: concepts
from: phases/14-agent-engineering/06-tool-use-and-function-calling/docs/en.md, phases/14-agent-engineering/10-skill-libraries-voyager/docs/en.md, phases/11-llm-engineering/09-function-calling/docs/en.md

- **BFCL V4**: 40% agéntica, 30% multiturno, 10% en vivo, 10% fuera de línea, 10% alucinación.
- **Llamadas paralelas**: reducen los viajes de ida y vuelta de 2 a 1.
- **Latencia paralela**: 60-80% menos con 5-10 llamadas de herramienta por consulta.
- **Presupuesto de llamadas**: 10-20 llamadas por conversación es razonable.
- **Voyager**: 3.3x más objetos únicos, herramientas de piedra 8.5x más rápido, de hierro 6.4x más rápido.
- **Toolformer**: conserva una llamada de herramienta solo si su resultado reduce la pérdida del siguiente token.

## Reglas de seguridad
type: tips
from: phases/11-llm-engineering/09-function-calling/docs/en.md, phases/11-llm-engineering/09-function-calling/code/function_calling.py, phases/14-agent-engineering/06-tool-use-and-function-calling/docs/en.md

- Nunca pases SQL generado por el modelo directamente a una base de datos. Parametrízalo.
- Usa una lista de funciones permitidas. Expón solo las herramientas que el usuario necesita.
- Valida cada argumento por tipo, rango y formato.
- Sanea los resultados de herramientas. Quita API keys, PII y errores internos.
- `run_code` analiza el código con `ast.parse` y bloquea importaciones y acceso a atributos dunder.
- Ejecuta código no confiable en un proceso o contenedor separado.

## Preguntas
type: qa
from: phases/11-llm-engineering/09-function-calling/docs/en.md, phases/14-agent-engineering/06-tool-use-and-function-calling/docs/en.md, phases/14-agent-engineering/10-skill-libraries-voyager/docs/en.md

- **¿Quién ejecuta la herramienta?** Tu código. El modelo solo decide qué llamar.
- **¿Salidas estructuradas o llamadas a funciones?** Salidas estructuradas para extracción de datos. Llamadas a funciones para actuar sobre sistemas externos.
- **¿Por qué devolver los errores como resultados?** Los modelos se autocorrigen con errores estructurados. Fallan con errores vacíos o genéricos.
- **¿Qué es una skill?** Un fragmento de código con nombre más una descripción, recuperable por similitud.
- **¿Por qué versionar skills?** Un padre fijo en v1 no recoge la v3 de un hijo.