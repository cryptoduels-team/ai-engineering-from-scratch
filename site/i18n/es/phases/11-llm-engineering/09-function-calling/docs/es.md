# Function Calling y uso de herramientas

> Los LLMs no pueden hacer nada. Generan texto. Esa es toda su capacidad. No pueden consultar el clima, hacer consultas a una base de datos, enviar un correo, ejecutar código ni leer un archivo. Cada "agente de IA" que has visto es un LLM generando JSON que dice qué función llamar -- y luego tu código llamándola realmente. El modelo es el cerebro. Las herramientas son las manos. Function calling es el sistema nervioso que los conecta.

**Tipo:** Construir
**Lenguajes:** Python
**Prerrequisitos:** Fase 11 Lección 03 (Structured Outputs)
**Tiempo:** ~75 minutos
**Relacionados:** Fase 11 · 14 (Model Context Protocol) — cuando una herramienta se comparte entre hosts, pasa del function calling en línea a un servidor MCP. Esta lección cubre el caso en línea; MCP cubre el caso del protocolo.

## Objetivos de aprendizaje

- Implementar un bucle de function calling: definir esquemas de herramientas, parsear el JSON de tool calls del modelo, ejecutar las funciones y devolver los resultados
- Diseñar esquemas de herramientas con descripciones claras y parámetros tipados que el modelo pueda invocar de forma fiable
- Construir un bucle de agente multiturno que encadene múltiples llamadas a funciones para responder consultas complejas
- Manejar los casos límite del function calling: llamadas a herramientas en paralelo, propagación de errores y prevención de bucles infinitos de herramientas

## El problema

Construyes un chatbot. Un usuario pregunta: "¿Cuál es el clima en Tokio ahora mismo?"

El modelo responde: "No tengo acceso a datos meteorológicos en tiempo real, pero según la temporada, Tokio probablemente esté alrededor de los 15 grados Celsius..."

Eso es una alucinación disfrazada con un descargo de responsabilidad. El modelo no sabe el clima. Nunca lo sabrá. El clima cambia cada hora. Los datos de entrenamiento del modelo tienen meses de antigüedad.

La respuesta correcta requiere llamar a la API de OpenWeatherMap, obtener la temperatura actual y devolver el número real. El modelo no puede llamar a APIs. Tu código sí puede. La pieza que falta: un protocolo estructurado que permita al modelo decir "necesito llamar a la API del clima con estos argumentos" y que permita a tu código ejecutar la llamada y retroalimentar el resultado.

Esto es function calling. El modelo genera JSON estructurado que describe qué función invocar y con qué argumentos. Tu aplicación ejecuta la función. El resultado vuelve a la conversación. El modelo usa el resultado para producir su respuesta final.

Sin function calling, los LLMs son enciclopedias. Con él, se convierten en agentes.

## El concepto

### El bucle de function calling

Cada interacción de uso de herramientas sigue el mismo bucle de 5 pasos.

```mermaid
sequenceDiagram
    participant U as Usuario
    participant A as Aplicación
    participant M as Modelo
    participant T as Herramienta

    U->>A: "¿Qué clima hace en Tokio?"
    A->>M: mensajes + definiciones de herramientas
    M->>A: tool_call: get_weather(city="Tokyo")
    A->>T: Ejecutar get_weather("Tokyo")
    T->>A: {"temp": 18, "condition": "cloudy"}
    A->>M: tool_result + conversación
    M->>A: "Hace 18 °C y está nublado en Tokio."
    A->>U: Respuesta final
```

Paso 1: el usuario envía un mensaje. Paso 2: el modelo recibe el mensaje junto con las definiciones de herramientas (un JSON Schema que describe las funciones disponibles). Paso 3: en lugar de responder con texto, el modelo genera una tool call -- un objeto JSON estructurado con el nombre de la función y los argumentos. Paso 4: tu código ejecuta la función y captura el resultado. Paso 5: el resultado vuelve al modelo, que ahora tiene datos reales para producir su respuesta final.

El modelo nunca ejecuta nada. Solo decide qué llamar y con qué argumentos. Tu código es el ejecutor.

### Definiciones de herramientas: el contrato del JSON Schema

Cada herramienta se define con un JSON Schema que le dice al modelo qué hace la función, qué argumentos recibe y de qué tipos deben ser esos argumentos.

```json
{
  "type": "function",
  "function": {
    "name": "get_weather",
    "description": "Get current weather for a city. Returns temperature in Celsius and conditions.",
    "parameters": {
      "type": "object",
      "properties": {
        "city": {
          "type": "string",
          "description": "City name, e.g. 'Tokyo' or 'San Francisco'"
        },
        "units": {
          "type": "string",
          "enum": ["celsius", "fahrenheit"],
          "description": "Temperature units"
        }
      },
      "required": ["city"]
    }
  }
}
```

Los campos `description` son críticos. El modelo los lee para decidir cuándo y cómo usar la herramienta. Una descripción vaga como "obtiene el clima" produce una peor selección de herramientas que "Obtiene el clima actual de una ciudad. Devuelve la temperatura en grados Celsius y las condiciones." La descripción es un prompt para la selección de herramientas.

### Comparación de proveedores

Cada proveedor importante soporta function calling, pero la superficie de la API difiere.

| Proveedor | Parámetro de API | Formato de tool call | Llamadas en paralelo | Llamada forzada |
|----------|--------------|-----------------|---------------|----------------|
| OpenAI (GPT-5, o4) | `tools` | `tool_calls[].function` | Sí (múltiples por turno) | `tool_choice="required"` |
| Anthropic (Claude 4.6/4.7) | `tools` | `content[].type="tool_use"` | Sí (múltiples bloques) | `tool_choice={"type":"any"}` |
| Google (Gemini 3) | `function_declarations` | `functionCall` | Sí | `function_calling_config` |
| Open-weight (Llama 4, Qwen3, DeepSeek-V3) | `tools` nativo en Llama 4; Hermes o ChatML en otros | Mixto | Depende del modelo | Basado en prompt o `tool_choice` si está soportado |

Para 2026, los tres proveedores cerrados han convergido en formatos basados en JSON Schema casi idénticos. Llama 4 incluye un campo `tools` nativo que coincide con el formato de OpenAI. Los fine-tunes de pesos abiertos aún varían — el formato Hermes (NousResearch) es el más común para fine-tunes de terceros. Para herramientas compartidas entre hosts, prefiere MCP (Fase 11 · 14) al function calling en línea — el servidor es el mismo para todos.

### Elección de herramienta: Auto, Required, Specific

Controlas cuándo el modelo usa las herramientas.

**Auto** (predeterminado): el modelo decide si llama a una herramienta o responde directamente. "¿Cuánto es 2+2?" -- responde directamente. "¿Cuál es el clima?" -- llama a la herramienta.

**Required**: el modelo debe llamar a al menos una herramienta. Úsalo cuando sabes que la intención del usuario requiere una herramienta. Evita que el modelo adivine en lugar de consultar datos reales.

**Función específica**: obliga al modelo a llamar a una función en concreto. `tool_choice={"type":"function", "function": {"name": "get_weather"}}` garantiza que se invoque la herramienta del clima, sin importar la consulta. Úsalo para el enrutamiento -- cuando la lógica aguas arriba ya determinó qué herramienta se necesita.

### Function calling en paralelo

GPT-4o y Claude pueden llamar a varias funciones en un solo turno. Un usuario pregunta: "¿Cuál es el clima en Tokio y Nueva York?" El modelo genera dos llamadas a herramientas simultáneamente:

```json
[
  {"name": "get_weather", "arguments": {"city": "Tokyo"}},
  {"name": "get_weather", "arguments": {"city": "New York"}}
]
```

Tu código ejecuta ambas (idealmente de forma concurrente), devuelve ambos resultados y el modelo sintetiza una única respuesta. Esto reduce los round trips de 2 a 1. Para agentes con 5-10 llamadas a herramientas por consulta, las llamadas en paralelo reducen la latencia en un 60-80%.

### Structured Outputs vs Function Calling

La Lección 03 cubrió los structured outputs. Function calling usa la misma maquinaria de JSON Schema, pero para un propósito distinto.

**Structured outputs**: fuerzan al modelo a producir datos con una forma específica. La salida es el producto final. Ejemplo: extraer la información de un producto de un texto como `{name, price, in_stock}`.

**Function calling**: el modelo declara la intención de ejecutar una acción. La salida es un paso intermedio. Ejemplo: `get_weather(city="Tokyo")` -- el modelo está solicitando una acción, no produciendo la respuesta final.

Usa structured outputs cuando quieras extracción de datos. Usa function calling cuando quieras que el modelo interactúe con sistemas externos.

### Seguridad: las reglas innegociables

Function calling es la capacidad más peligrosa que puedes darle a un LLM. El modelo elige qué se ejecuta. Si tu conjunto de herramientas incluye consultas a bases de datos, el modelo construye las consultas. Si incluye comandos de shell, el modelo los escribe.

**Regla 1: Nunca pases SQL generado por el modelo directamente a una base de datos.** El modelo puede y va a generar DROP TABLE, inyecciones UNION o consultas que devuelven todas las filas. Parametriza siempre. Valida siempre. Usa siempre una allowlist de operaciones.

**Regla 2: Usa una allowlist de funciones.** El modelo solo puede llamar a las funciones que defines explícitamente. Nunca construyas una herramienta genérica del tipo "ejecutar cualquier función por nombre". Si tienes 50 funciones internas, expón solo las 5 que el usuario necesita.

**Regla 3: Valida los argumentos.** El modelo podría pasar como nombre de ciudad `"; DROP TABLE users; --"`. Valida cada argumento contra los tipos, rangos y formatos esperados antes de la ejecución.

**Regla 4: Sanitiza los resultados de las herramientas.** Si una herramienta devuelve datos sensibles (claves de API, PII, errores internos), filtra antes de enviarlos de vuelta al modelo. El modelo incluirá los resultados de las herramientas textualmente en su respuesta.

**Regla 5: Limita la tasa de llamadas a herramientas.** Un modelo en un bucle puede llamar a herramientas cientos de veces. Establece un máximo (10-20 llamadas por conversación es razonable). Rompe los bucles infinitos.

### Manejo de errores

Las herramientas fallan. Las APIs agotan el tiempo de espera. Las bases de datos se caen. Los archivos no existen. El modelo necesita saber cuándo falla una herramienta y por qué.

Devuelve los errores como resultados de herramientas estructurados, no como excepciones:

```json
{
  "error": true,
  "message": "City 'Toky' not found. Did you mean 'Tokyo'?",
  "code": "CITY_NOT_FOUND"
}
```

El modelo lee esto, ajusta sus argumentos y reintenta. Los modelos son buenos autocorrigiéndose a partir de mensajes de error estructurados. Son malos recuperándose de respuestas vacías o errores genéricos del tipo "algo salió mal".

### MCP: Model Context Protocol

MCP es el estándar abierto de Anthropic para la interoperabilidad de herramientas. En lugar de que cada aplicación defina sus propias herramientas, MCP proporciona un protocolo universal: las herramientas se sirven desde servidores MCP y se consumen desde clientes MCP (como Claude Code, Cursor o tu aplicación).

Un servidor MCP puede exponer herramientas a cualquier cliente compatible. Un servidor MCP de Postgres da acceso a bases de datos a cualquier agente compatible con MCP. Un servidor MCP de GitHub da a cualquier agente acceso a repositorios. Las herramientas se definen una vez y se usan en todas partes.

MCP es al function calling lo que HTTP es a las redes. Estandariza la capa de transporte para que las herramientas se vuelvan portables.

```figure
mx-tool-call-loop
```

## Constrúyelo

### Paso 1: Define el registro de herramientas

Construye un registro que almacene las definiciones de las herramientas y sus implementaciones. Cada herramienta tiene una definición JSON Schema (lo que ve el modelo) y una función de Python (lo que ejecuta tu código).

```python
import ast
import json
import math
import time
import hashlib


TOOL_REGISTRY = {}


def register_tool(name, description, parameters, function):
    TOOL_REGISTRY[name] = {
        "definition": {
            "type": "function",
            "function": {
                "name": name,
                "description": description,
                "parameters": parameters,
            },
        },
        "function": function,
    }
```

### Paso 2: Implementa 5 herramientas

Construye una calculadora, una consulta del clima, un simulador de búsqueda web, un lector de archivos y un ejecutor de código.

```python
def calculator(expression, precision=2):
    allowed = set("0123456789+-*/.() ")
    if not all(c in allowed for c in expression):
        return {"error": True, "message": f"Invalid characters in expression: {expression}"}
    try:
        result = eval(expression, {"__builtins__": {}}, {"math": math})
        return {"result": round(float(result), precision), "expression": expression}
    except Exception as e:
        return {"error": True, "message": str(e)}


WEATHER_DB = {
    "tokyo": {"temp_c": 18, "condition": "cloudy", "humidity": 72, "wind_kph": 14},
    "new york": {"temp_c": 22, "condition": "sunny", "humidity": 45, "wind_kph": 8},
    "london": {"temp_c": 12, "condition": "rainy", "humidity": 88, "wind_kph": 22},
    "san francisco": {"temp_c": 16, "condition": "foggy", "humidity": 80, "wind_kph": 18},
    "sydney": {"temp_c": 25, "condition": "sunny", "humidity": 55, "wind_kph": 10},
}


def get_weather(city, units="celsius"):
    key = city.lower().strip()
    if key not in WEATHER_DB:
        suggestions = [c for c in WEATHER_DB if c.startswith(key[:3])]
        return {
            "error": True,
            "message": f"City '{city}' not found.",
            "suggestions": suggestions,
            "code": "CITY_NOT_FOUND",
        }
    data = WEATHER_DB[key].copy()
    if units == "fahrenheit":
        data["temp_f"] = round(data["temp_c"] * 9 / 5 + 32, 1)
        del data["temp_c"]
    data["city"] = city
    return data


SEARCH_DB = {
    "python function calling": [
        {"title": "OpenAI Function Calling Guide", "url": "https://platform.openai.com/docs/guides/function-calling", "snippet": "Learn how to connect LLMs to external tools."},
        {"title": "Anthropic Tool Use", "url": "https://docs.anthropic.com/en/docs/tool-use", "snippet": "Claude can interact with external tools and APIs."},
    ],
    "MCP protocol": [
        {"title": "Model Context Protocol", "url": "https://modelcontextprotocol.io", "snippet": "An open standard for connecting AI models to data sources."},
    ],
    "weather API": [
        {"title": "OpenWeatherMap API", "url": "https://openweathermap.org/api", "snippet": "Free weather API with current, forecast, and historical data."},
    ],
}


def web_search(query, max_results=3):
    key = query.lower().strip()
    for db_key, results in SEARCH_DB.items():
        if db_key in key or key in db_key:
            return {"query": query, "results": results[:max_results], "total": len(results)}
    return {"query": query, "results": [], "total": 0}


FILE_SYSTEM = {
    "data/config.json": '{"model": "gpt-4o", "temperature": 0.7, "max_tokens": 4096}',
    "data/users.csv": "name,email,role\nAlice,alice@example.com,admin\nBob,bob@example.com,user",
    "README.md": "# My Project\nA tool-use agent built from scratch.",
}


def read_file(path):
    if ".." in path or path.startswith("/"):
        return {"error": True, "message": "Path traversal not allowed.", "code": "FORBIDDEN"}
    if path not in FILE_SYSTEM:
        available = list(FILE_SYSTEM.keys())
        return {"error": True, "message": f"File '{path}' not found.", "available_files": available, "code": "NOT_FOUND"}
    content = FILE_SYSTEM[path]
    return {"path": path, "content": content, "size_bytes": len(content), "lines": content.count("\n") + 1}


def run_code(code, language="python"):
    if language != "python":
        return {"error": True, "message": f"Language '{language}' not supported. Only 'python' is available."}
    try:
        tree = ast.parse(code)
    except SyntaxError as e:
        return {"error": True, "message": f"SyntaxError: {e}", "code": "SYNTAX_ERROR"}
    unsafe_names = {"exec", "eval", "compile", "__import__", "open", "globals", "locals", "vars", "getattr", "setattr", "delattr"}
    for node in ast.walk(tree):
        if isinstance(node, (ast.Import, ast.ImportFrom)):
            return {"error": True, "message": "Forbidden operation: import is not allowed", "code": "SECURITY_VIOLATION"}
        if isinstance(node, ast.Attribute) and node.attr.startswith("__") and node.attr.endswith("__"):
            return {"error": True, "message": "Forbidden operation: dunder attribute access is not allowed", "code": "SECURITY_VIOLATION"}
        if isinstance(node, ast.Name) and node.id in unsafe_names:
            return {"error": True, "message": f"Forbidden operation: {node.id} is not allowed", "code": "SECURITY_VIOLATION"}
    try:
        local_vars = {}
        exec(code, {"__builtins__": {"print": print, "range": range, "len": len, "str": str, "int": int, "float": float, "list": list, "dict": dict, "sum": sum, "min": min, "max": max, "abs": abs, "round": round, "sorted": sorted, "enumerate": enumerate, "zip": zip, "map": map, "filter": filter, "math": math}}, local_vars)
        result = local_vars.get("result", None)
        return {"success": True, "result": result, "variables": {k: str(v) for k, v in local_vars.items() if not k.startswith("_")}}
    except Exception as e:
        return {"error": True, "message": f"{type(e).__name__}: {e}"}
```

Una blocklist de subcadenas lee el código como texto, por lo que pasa por alto todo aquello que la coincidencia de cadena no escriba literalmente. Parsear el código a un árbol de sintaxis y recorrerlo permite que el guard rechace las sentencias `import`, el acceso a atributos dunder (las cadenas `__class__` y `__globals__` que remontan hasta el intérprete real) y los nombres de builtins inseguros por su estructura y no por su ortografía. Aun así, trata esto como un filtro didáctico, no como una frontera real. Cualquier guard en el mismo proceso comparte el intérprete con el código que ejecuta, y un llamador con la suficiente determinación todavía puede encontrar objetos alcanzables. Los sistemas de producción ejecutan código no confiable en un proceso o contenedor separado (un subproceso con privilegios reducidos, gVisor, Firecracker o un ejecutor de código alojado), donde un escape deja al atacante en una caja desechable y no en tu servicio.

### Paso 3: Registra todas las herramientas

```python
def register_all_tools():
    register_tool(
        "calculator", "Evaluate a mathematical expression. Supports +, -, *, /, parentheses, and decimals. Returns the numeric result.",
        {"type": "object", "properties": {"expression": {"type": "string", "description": "Math expression, e.g. '(10 + 5) * 3'"}, "precision": {"type": "integer", "description": "Decimal places in result", "default": 2}}, "required": ["expression"]},
        calculator,
    )
    register_tool(
        "get_weather", "Get current weather for a city. Returns temperature, condition, humidity, and wind speed.",
        {"type": "object", "properties": {"city": {"type": "string", "description": "City name, e.g. 'Tokyo' or 'San Francisco'"}, "units": {"type": "string", "enum": ["celsius", "fahrenheit"], "description": "Temperature units, defaults to celsius"}}, "required": ["city"]},
        get_weather,
    )
    register_tool(
        "web_search", "Search the web for information. Returns a list of results with title, URL, and snippet.",
        {"type": "object", "properties": {"query": {"type": "string", "description": "Search query"}, "max_results": {"type": "integer", "description": "Maximum results to return", "default": 3}}, "required": ["query"]},
        web_search,
    )
    register_tool(
        "read_file", "Read the contents of a file. Returns the file content, size, and line count.",
        {"type": "object", "properties": {"path": {"type": "string", "description": "Relative file path, e.g. 'data/config.json'"}}, "required": ["path"]},
        read_file,
    )
    register_tool(
        "run_code", "Run a small Python snippet behind a static-analysis guard and a restricted interpreter. This is a teaching filter, not real isolation. Set a 'result' variable to return output.",
        {"type": "object", "properties": {"code": {"type": "string", "description": "Python code to execute"}, "language": {"type": "string", "enum": ["python"], "description": "Programming language"}}, "required": ["code"]},
        run_code,
    )
```

### Paso 4: Construye el bucle de function calling

Este es el motor central. Simula al modelo decidiendo qué herramienta llamar, ejecuta la herramienta y retroalimenta los resultados.

```python
def simulate_model_decision(user_message, tools, conversation_history):
    msg = user_message.lower()

    if any(word in msg for word in ["weather", "temperature", "forecast"]):
        cities = []
        for city in WEATHER_DB:
            if city in msg:
                cities.append(city)
        if not cities:
            for word in msg.split():
                if word.capitalize() in [c.title() for c in WEATHER_DB]:
                    cities.append(word)
        if not cities:
            cities = ["tokyo"]
        calls = []
        for city in cities:
            calls.append({"name": "get_weather", "arguments": {"city": city.title()}})
        return calls

    if any(word in msg for word in ["calculate", "compute", "math", "what is", "how much"]):
        for token in msg.split():
            if any(c in token for c in "+-*/"):
                return [{"name": "calculator", "arguments": {"expression": token}}]
        if "+" in msg or "-" in msg or "*" in msg or "/" in msg:
            expr = "".join(c for c in msg if c in "0123456789+-*/.() ")
            if expr.strip():
                return [{"name": "calculator", "arguments": {"expression": expr.strip()}}]
        return [{"name": "calculator", "arguments": {"expression": "0"}}]

    if any(word in msg for word in ["search", "find", "look up", "google"]):
        query = msg.replace("search for", "").replace("look up", "").replace("find", "").strip()
        return [{"name": "web_search", "arguments": {"query": query}}]

    if any(word in msg for word in ["read", "file", "open", "cat", "show"]):
        for path in FILE_SYSTEM:
            if path.split("/")[-1].split(".")[0] in msg:
                return [{"name": "read_file", "arguments": {"path": path}}]
        return [{"name": "read_file", "arguments": {"path": "README.md"}}]

    if any(word in msg for word in ["run", "execute", "code", "python"]):
        return [{"name": "run_code", "arguments": {"code": "result = 'Hello from the sandbox!'", "language": "python"}}]

    return []


def execute_tool_call(tool_call):
    name = tool_call["name"]
    args = tool_call["arguments"]

    if name not in TOOL_REGISTRY:
        return {"error": True, "message": f"Unknown tool: {name}", "code": "UNKNOWN_TOOL"}

    tool = TOOL_REGISTRY[name]
    func = tool["function"]
    start = time.time()

    try:
        result = func(**args)
    except TypeError as e:
        result = {"error": True, "message": f"Invalid arguments: {e}"}

    elapsed_ms = round((time.time() - start) * 1000, 2)
    return {"tool": name, "result": result, "execution_time_ms": elapsed_ms}


def run_function_calling_loop(user_message, max_iterations=5):
    conversation = [{"role": "user", "content": user_message}]
    tool_definitions = [t["definition"] for t in TOOL_REGISTRY.values()]
    all_tool_results = []

    for iteration in range(max_iterations):
        tool_calls = simulate_model_decision(user_message, tool_definitions, conversation)

        if not tool_calls:
            break

        results = []
        for call in tool_calls:
            result = execute_tool_call(call)
            results.append(result)

        conversation.append({"role": "assistant", "content": None, "tool_calls": tool_calls})

        for result in results:
            conversation.append({"role": "tool", "content": json.dumps(result["result"]), "tool_name": result["tool"]})

        all_tool_results.extend(results)
        break

    return {"conversation": conversation, "tool_results": all_tool_results, "iterations": iteration + 1 if tool_calls else 0}
```

### Paso 5: Validación de argumentos

Construye un validador que compruebe los argumentos de las llamadas a herramientas contra el JSON Schema antes de la ejecución.

```python
def validate_tool_arguments(tool_name, arguments):
    if tool_name not in TOOL_REGISTRY:
        return [f"Unknown tool: {tool_name}"]

    schema = TOOL_REGISTRY[tool_name]["definition"]["function"]["parameters"]
    errors = []

    if not isinstance(arguments, dict):
        return [f"Arguments must be an object, got {type(arguments).__name__}"]

    for required_field in schema.get("required", []):
        if required_field not in arguments:
            errors.append(f"Missing required argument: {required_field}")

    properties = schema.get("properties", {})
    for arg_name, arg_value in arguments.items():
        if arg_name not in properties:
            errors.append(f"Unknown argument: {arg_name}")
            continue

        prop_schema = properties[arg_name]
        expected_type = prop_schema.get("type")

        type_checks = {"string": str, "integer": int, "number": (int, float), "boolean": bool, "array": list, "object": dict}
        if expected_type in type_checks:
            if not isinstance(arg_value, type_checks[expected_type]):
                errors.append(f"Argument '{arg_name}': expected {expected_type}, got {type(arg_value).__name__}")

        if "enum" in prop_schema and arg_value not in prop_schema["enum"]:
            errors.append(f"Argument '{arg_name}': '{arg_value}' not in {prop_schema['enum']}")

    return errors
```

### Paso 6: Ejecuta la demo

```python
def run_demo():
    register_all_tools()

    print("=" * 60)
    print("  Function Calling & Tool Use Demo")
    print("=" * 60)

    print("\n--- Registered Tools ---")
    for name, tool in TOOL_REGISTRY.items():
        desc = tool["definition"]["function"]["description"][:60]
        params = list(tool["definition"]["function"]["parameters"].get("properties", {}).keys())
        print(f"  {name}: {desc}...")
        print(f"    params: {params}")

    print(f"\n--- Argument Validation ---")
    validation_tests = [
        ("get_weather", {"city": "Tokyo"}, "Valid call"),
        ("get_weather", {}, "Missing required arg"),
        ("get_weather", {"city": "Tokyo", "units": "kelvin"}, "Invalid enum value"),
        ("calculator", {"expression": 123}, "Wrong type (int for string)"),
        ("unknown_tool", {"x": 1}, "Unknown tool"),
    ]
    for tool_name, args, label in validation_tests:
        errors = validate_tool_arguments(tool_name, args)
        status = "VALID" if not errors else f"ERRORS: {errors}"
        print(f"  {label}: {status}")

    print(f"\n--- Tool Execution ---")
    direct_tests = [
        {"name": "calculator", "arguments": {"expression": "(10 + 5) * 3 / 2"}},
        {"name": "get_weather", "arguments": {"city": "Tokyo"}},
        {"name": "get_weather", "arguments": {"city": "Mars"}},
        {"name": "web_search", "arguments": {"query": "python function calling"}},
        {"name": "read_file", "arguments": {"path": "data/config.json"}},
        {"name": "read_file", "arguments": {"path": "../etc/passwd"}},
        {"name": "run_code", "arguments": {"code": "result = sum(range(1, 101))"}},
        {"name": "run_code", "arguments": {"code": "import os; os.system('rm -rf /')"}},
    ]
    for call in direct_tests:
        result = execute_tool_call(call)
        print(f"\n  {call['name']}({json.dumps(call['arguments'])})")
        print(f"    -> {json.dumps(result['result'], indent=None)[:100]}")
        print(f"    time: {result['execution_time_ms']}ms")

    print(f"\n--- Full Function Calling Loop ---")
    test_queries = [
        "What's the weather in Tokyo?",
        "Calculate (100 + 250) * 0.15",
        "Search for MCP protocol",
        "Read the config file",
        "Run some Python code",
        "Tell me a joke",
    ]
    for query in test_queries:
        print(f"\n  User: {query}")
        result = run_function_calling_loop(query)
        if result["tool_results"]:
            for tr in result["tool_results"]:
                print(f"    Tool: {tr['tool']} ({tr['execution_time_ms']}ms)")
                print(f"    Result: {json.dumps(tr['result'], indent=None)[:90]}")
        else:
            print(f"    [No tool called -- direct response]")
        print(f"    Iterations: {result['iterations']}")

    print(f"\n--- Parallel Tool Calls ---")
    multi_city_query = "What's the weather in tokyo and london?"
    print(f"  User: {multi_city_query}")
    result = run_function_calling_loop(multi_city_query)
    print(f"  Tool calls made: {len(result['tool_results'])}")
    for tr in result["tool_results"]:
        city = tr["result"].get("city", "unknown")
        temp = tr["result"].get("temp_c", "N/A")
        print(f"    {city}: {temp}C, {tr['result'].get('condition', 'N/A')}")

    print(f"\n--- Security Checks ---")
    security_tests = [
        ("read_file", {"path": "../../etc/passwd"}),
        ("run_code", {"code": "import subprocess; subprocess.run(['ls'])"}),
        ("calculator", {"expression": "__import__('os').system('ls')"}),
    ]
    for tool_name, args in security_tests:
        result = execute_tool_call({"name": tool_name, "arguments": args})
        blocked = result["result"].get("error", False)
        print(f"  {tool_name}({list(args.values())[0][:40]}): {'BLOCKED' if blocked else 'ALLOWED'}")
```

## Úsalo

### Function calling de OpenAI

```python
# from openai import OpenAI
#
# client = OpenAI()
#
# tools = [{
#     "type": "function",
#     "function": {
#         "name": "get_weather",
#         "description": "Get current weather for a city",
#         "parameters": {
#             "type": "object",
#             "properties": {
#                 "city": {"type": "string"},
#                 "units": {"type": "string", "enum": ["celsius", "fahrenheit"]}
#             },
#             "required": ["city"]
#         }
#     }
# }]
#
# response = client.chat.completions.create(
#     model="gpt-4o",
#     messages=[{"role": "user", "content": "Weather in Tokyo?"}],
#     tools=tools,
#     tool_choice="auto",
# )
#
# tool_call = response.choices[0].message.tool_calls[0]
# args = json.loads(tool_call.function.arguments)
# result = get_weather(**args)
#
# final = client.chat.completions.create(
#     model="gpt-4o",
#     messages=[
#         {"role": "user", "content": "Weather in Tokyo?"},
#         response.choices[0].message,
#         {"role": "tool", "tool_call_id": tool_call.id, "content": json.dumps(result)},
#     ],
# )
# print(final.choices[0].message.content)
```

OpenAI devuelve las llamadas a herramientas como `response.choices[0].message.tool_calls`. Cada llamada tiene un `id` que debes incluir al devolver el resultado. El modelo usa este ID para emparejar los resultados con las llamadas. GPT-4o puede devolver múltiples llamadas a herramientas en una sola respuesta -- itera y ejecuta todas.

### Tool use de Anthropic

```python
# import anthropic
#
# client = anthropic.Anthropic()
#
# response = client.messages.create(
#     model="claude-sonnet-5",
#     max_tokens=1024,
#     tools=[{
#         "name": "get_weather",
#         "description": "Get current weather for a city",
#         "input_schema": {
#             "type": "object",
#             "properties": {
#                 "city": {"type": "string"},
#                 "units": {"type": "string", "enum": ["celsius", "fahrenheit"]}
#             },
#             "required": ["city"]
#         }
#     }],
#     messages=[{"role": "user", "content": "Weather in Tokyo?"}],
# )
#
# tool_block = next(b for b in response.content if b.type == "tool_use")
# result = get_weather(**tool_block.input)
#
# final = client.messages.create(
#     model="claude-sonnet-5",
#     max_tokens=1024,
#     tools=[...],
#     messages=[
#         {"role": "user", "content": "Weather in Tokyo?"},
#         {"role": "assistant", "content": response.content},
#         {"role": "user", "content": [{"type": "tool_result", "tool_use_id": tool_block.id, "content": json.dumps(result)}]},
#     ],
# )
```

Anthropic devuelve las llamadas a herramientas como bloques de contenido con `type: "tool_use"`. El resultado de la herramienta va en un mensaje de usuario con `type: "tool_result"`. Fíjate en la diferencia clave: Anthropic usa `input_schema` para las definiciones de los parámetros de las herramientas, mientras que OpenAI usa `parameters`.

### Integración de MCP

```python
# MCP servers expose tools over a standardized protocol.
# Cualquier cliente compatible con MCP puede descubrir e invocar estas herramientas.
#
# Ejemplo: conexión a un servidor MCP de Postgres
#
# from mcp import ClientSession, StdioServerParameters
# from mcp.client.stdio import stdio_client
#
# server_params = StdioServerParameters(
#     command="npx",
#     args=["-y", "@modelcontextprotocol/server-postgres", "postgresql://localhost/mydb"],
# )
#
# async with stdio_client(server_params) as (read, write):
#     async with ClientSession(read, write) as session:
#         await session.initialize()
#         tools = await session.list_tools()
#         result = await session.call_tool("query", {"sql": "SELECT count(*) FROM users"})
```

MCP desacopla la implementación de las herramientas de su consumo. El servidor de Postgres sabe SQL. El servidor de GitHub conoce la API. Tu agente solo descubre y llama a herramientas -- no necesita código específico del proveedor para cada integración.

## Publícalo

Esta lección produce `outputs/prompt-tool-designer.md` -- una plantilla de prompt reutilizable para diseñar definiciones de herramientas. Le das una descripción de lo que quieres que haga una herramienta y produce la definición JSON Schema completa, con descripciones, tipos y restricciones.

También produce `outputs/skill-function-calling-patterns.md` -- un marco de decisión para implementar function calling en producción, que cubre el diseño de herramientas, el manejo de errores, la seguridad y los patrones específicos de cada proveedor.

## Ejercicios

1. **Añade una sexta herramienta: consulta de base de datos.** Implementa una herramienta SQL simulada con una tabla en memoria. La herramienta acepta un nombre de tabla y condiciones de filtro (no SQL crudo). Valida que el nombre de la tabla esté en una allowlist y que los operadores de filtro se restrinjan a `=`, `>`, `<`, `>=`, `<=`. Devuelve las filas coincidentes como JSON.

2. **Implementa el reintento con retroalimentación de errores.** Cuando una llamada a una herramienta falla (p. ej., ciudad no encontrada), retroalimenta el mensaje de error a la función de decisión del modelo y deja que corrija sus argumentos. Registra cuántos reintentos necesita cada llamada. Establece un máximo de 3 reintentos por cada llamada a herramienta.

3. **Construye un agente de varios pasos.** Algunas consultas requieren encadenar llamadas a herramientas: "Lee el archivo de configuración y dime qué modelo hay configurado; luego busca en la web el precio de ese modelo." Implementa un bucle que se ejecute hasta que el modelo decida que no se necesitan más herramientas, pasando los resultados acumulados a cada paso de decisión. Limita a 10 iteraciones para prevenir bucles infinitos.

4. **Mide la precisión de la selección de herramientas.** Crea 30 consultas de prueba con nombres de herramientas esperados. Ejecuta tu función de decisión sobre las 30 y mide qué porcentaje de las veces selecciona la herramienta correcta. Identifica qué consultas causan más confusión entre herramientas.

5. **Implementa caché para las llamadas a herramientas.** Si se llama a la misma herramienta con argumentos idénticos dentro de 60 segundos, devuelve el resultado en caché en lugar de reejecutarla. Usa un diccionario con clave `(tool_name, frozenset(args.items()))`. Mide las tasas de aciertos de la caché a lo largo de una conversación con 20 consultas.

## Términos clave

| Término | Lo que dice la gente | Lo que realmente significa |
|------|----------------|----------------------|
| Function calling | "Uso de herramientas" | El modelo genera JSON estructurado que describe una función a invocar con argumentos específicos -- tu código la ejecuta, no el modelo |
| Definición de herramienta | "Esquema de función" | Un objeto JSON Schema que describe el nombre, el propósito, los parámetros y los tipos de una herramienta -- el modelo lo lee para decidir cuándo y cómo usar la herramienta |
| Elección de herramienta | "Modo de llamada" | Controla si el modelo debe llamar a una herramienta (required), puede llamar a una herramienta (auto) o debe llamar a una herramienta específica (named) |
| Llamadas en paralelo | "Multi-tool" | El modelo genera múltiples llamadas a herramientas en un solo turno, reduciendo los round trips -- tanto GPT-4o como Claude lo soportan |
| Resultado de herramienta | "Salida de función" | El valor devuelto al ejecutar una herramienta, enviado de vuelta al modelo como mensaje para que pueda usar datos reales en su respuesta |
| Validación de argumentos | "Verificación de entradas" | Verificar que los argumentos generados por el modelo coincidan con los tipos, rangos y restricciones esperados antes de ejecutar la herramienta |
| MCP | "Protocolo de herramientas" | Model Context Protocol -- el estándar abierto de Anthropic para exponer herramientas mediante servidores que cualquier cliente compatible puede descubrir y llamar |
| Bucle de agente | "Bucle ReAct" | El ciclo iterativo de modelo-decide-herramienta, código-ejecuta-herramienta, resultado-retroalimenta, hasta que el modelo tiene suficiente información para responder |
| Envenenamiento de herramientas | "Inyección de prompt vía herramientas" | Un ataque en el que los resultados de las herramientas contienen instrucciones que manipulan el comportamiento del modelo -- sanitiza todas las salidas de las herramientas |
| Limitación de tasa | "Presupuesto de llamadas" | Establecer un número máximo de llamadas a herramientas por conversación para prevenir bucles infinitos y costos de API descontrolados |

## Lecturas adicionales

- [OpenAI Function Calling Guide](https://platform.openai.com/docs/guides/function-calling) -- la referencia definitiva sobre el uso de herramientas con GPT-4o, incluidas las llamadas en paralelo, la llamada forzada y los argumentos estructurados
- [Anthropic Tool Use Guide](https://docs.anthropic.com/en/docs/tool-use) -- la implementación de tool use de Claude, con input_schema, respuestas multi-herramienta y la configuración de tool_choice
- [Model Context Protocol Specification](https://modelcontextprotocol.io) -- el estándar abierto para la interoperabilidad de herramientas entre aplicaciones de IA, con arquitectura servidor/cliente
- [Schick et al., 2023 -- "Toolformer: Language Models Can Teach Themselves to Use Tools"](https://arxiv.org/abs/2302.04761) -- el artículo fundacional sobre cómo entrenar a los LLMs para decidir cuándo y cómo llamar a herramientas externas
- [Patil et al., 2023 -- "Gorilla: Large Language Model Connected with Massive APIs"](https://arxiv.org/abs/2305.15334) -- ajuste fino de LLMs para llamadas precisas a APIs en 1645 APIs con reducción de alucinaciones
- [Berkeley Function Calling Leaderboard](https://gorilla.cs.berkeley.edu/leaderboard.html) -- benchmark en tiempo real que compara la precisión del function calling entre GPT-4o, Claude, Gemini y los modelos abiertos
- [Yao et al., "ReAct: Synergizing Reasoning and Acting in Language Models" (ICLR 2023)](https://arxiv.org/abs/2210.03629) -- el bucle Thought-Action-Observation que constituye el bucle externo del agente alrededor de cada llamada a herramienta; donde esta lección termina, la Fase 14 continúa.
- [Anthropic — Building effective agents (dic. 2024)](https://www.anthropic.com/research/building-effective-agents) -- cinco patrones componibles (prompt chaining, routing, parallelization, orchestrator-workers, evaluator-optimizer) construidos a partir de la única primitiva de uso de herramientas.