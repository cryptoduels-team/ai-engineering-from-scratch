# Salidas estructuradas: JSON, validación de esquemas y decodificación restringida

> Tu LLM devuelve una cadena. Tu aplicación necesita JSON. Esa brecha ha tumbado más sistemas en producción que cualquier alucinación de un modelo. La salida estructurada es el puente entre el lenguaje natural y los datos tipados. Si lo haces bien, tu LLM se convierte en una API fiable. Si lo haces mal, estarás parseando texto libre con regex a las 3 de la mañana.

**Tipo:** Construir
**Lenguajes:** Python
**Prerrequisitos:** Fase 10, Lecciones 01-05 (LLMs from Scratch)
**Tiempo:** ~90 minutos
**Relacionado:** La Fase 5 · 20 (Structured Outputs & Constrained Decoding) cubre la teoría a nivel de decodificador (procesadores de logits FSM/CFG, Outlines, XGrammar). Esta lección se centra en la superficie del SDK de producción (OpenAI `response_format`, tool use de Anthropic, Instructor) — lee antes la Fase 5 · 20 si quieres entender qué está ocurriendo por debajo de la API.

## Objetivos de aprendizaje

- Implementar el modo JSON y salidas restringidas por esquema usando los parámetros de la API de OpenAI y Anthropic
- Construir una capa de validación con Pydantic que rechace salidas malformadas del LLM y reintente con retroalimentación de errores
- Explicar cómo la decodificación restringida fuerza JSON válido a nivel de token sin postprocesamiento
- Diseñar prompts de extracción robustos que conviertan de forma fiable texto no estructurado en estructuras de datos tipadas

## El problema

Le pides a un LLM: «Extrae el nombre del producto, el precio y la disponibilidad de este texto.» Responde:

```
The product is the Sony WH-1000XM5 headphones, which cost $348.00 and are currently in stock.
```

Esa es una respuesta perfectamente correcta. Y también es completamente inútil para tu aplicación. Tu sistema de inventario necesita `{"product": "Sony WH-1000XM5", "price": 348.00, "in_stock": true}`. Necesitas un objeto JSON con claves específicas, tipos específicos y restricciones de valores específicas. No necesitas una frase.

La solución ingenua: añadir «Responde en JSON» a tu prompt. Esto funciona el 90% de las veces. En el otro 10% el modelo envuelve el JSON en bloques de código markdown, o añade un preámbulo como «Aquí está el JSON:», o produce JSON sintácticamente inválido porque cierra un corchete antes de tiempo. Tu parser de JSON falla. Tu pipeline se rompe. Añades try/except y un bucle de reintentos. El reintento a veces produce datos diferentes. Ahora tienes un problema de consistencia encima de un problema de parsing.

Esto no es un problema de ingeniería de prompts. Es un problema de decodificación. El modelo genera tokens de izquierda a derecha. En cada posición, elige el siguiente token más probable de un vocabulario de más de 100 000 opciones. La mayoría de esas opciones producirían JSON inválido en cualquier posición dada. Si el modelo acaba de emitir `{"price":`, el siguiente token debe ser un dígito, una comilla (para un string), `null`, `true`, `false` o un signo negativo. Cualquier otra cosa produce JSON inválido. Sin restricciones, el modelo podría elegir una palabra en inglés perfectamente razonable que sea catastróficamente incorrecta a nivel sintáctico.

## El concepto

### El espectro de la salida estructurada

Hay cuatro niveles de control de la salida estructurada, cada uno más fiable que el anterior.

```mermaid
graph LR
    subgraph Spectrum["Espectro de salida estructurada"]
        direction LR
        A["Basado en prompt\n'Devuelve JSON'\n~90% válido"] --> B["Modo JSON\nJSON válido garantizado\nSin garantía de esquema"]
        B --> C["Modo de esquema\nJSON + coincide con el esquema\nCumplimiento garantizado"]
        C --> D["Decodificación restringida\nRefuerzo a nivel de token\n100% de cumplimiento"]
    end

    style A fill:#1a1a2e,stroke:#ff6b6b,color:#fff
    style B fill:#1a1a2e,stroke:#ffa500,color:#fff
    style C fill:#1a1a2e,stroke:#51cf66,color:#fff
    style D fill:#1a1a2e,stroke:#0f3460,color:#fff
```

**Basado en prompts** («Responde en JSON válido»): sin imposición. El modelo suele cumplir, pero a veces no. Fiabilidad: ~90%. Modos de fallo: bloques de código markdown, texto de preámbulo, salida truncada, estructura incorrecta.

**Modo JSON**: la API garantiza que la salida es JSON válido. El `response_format: { type: "json_object" }` de OpenAI lo habilita. La salida se parseará sin errores. Pero puede no coincidir con el esquema esperado -- claves extra, tipos incorrectos, campos faltantes.

**Modo esquema**: la API toma un JSON Schema y garantiza que la salida coincide con él. En 2026 todos los grandes proveedores lo soportan de forma nativa: el `response_format: { type: "json_schema", json_schema: {...} }` de OpenAI (también como `tool_choice="required"`), el tool use de Anthropic con `input_schema` y el `response_schema` + `response_mime_type: "application/json"` de Gemini. La salida tiene las claves, tipos y restricciones exactas que especificaste.

**Decodificación restringida**: en cada posición de token durante la generación, el decodificador enmascara todos los tokens que producirían una salida inválida. Si el esquema requiere un número y el modelo está a punto de emitir una letra, a ese token se le asigna probabilidad cero. El modelo solo puede producir tokens que conducen a una salida válida. Esto es lo que implementan internamente el modo de salida estructurada de OpenAI y bibliotecas como Outlines y Guidance.

### JSON Schema: el lenguaje del contrato

JSON Schema es la manera de indicar al modelo (o a la capa de validación) qué forma debe tener la salida. Todos los sistemas principales de salida estructurada lo usan.

```json
{
  "type": "object",
  "properties": {
    "product": { "type": "string" },
    "price": { "type": "number", "minimum": 0 },
    "in_stock": { "type": "boolean" },
    "categories": {
      "type": "array",
      "items": { "type": "string" }
    }
  },
  "required": ["product", "price", "in_stock"]
}
```

Este esquema dice: la salida debe ser un objeto con un string `product`, un número no negativo `price`, un booleano `in_stock` y un array opcional de strings `categories`. Cualquier salida que no coincida se rechaza.

Los esquemas manejan los casos difíciles: objetos anidados, arrays con elementos tipados, enums (restringen un string a valores específicos), coincidencia de patrones (regex sobre strings) y combinadores (oneOf, anyOf, allOf para salidas polimórficas).

### El patrón Pydantic

En Python no escribes JSON Schema a mano. Defines un modelo de Pydantic y este te genera el esquema.

```python
from pydantic import BaseModel

class Product(BaseModel):
    product: str
    price: float
    in_stock: bool
    categories: list[str] = []
```

Esto produce el mismo JSON Schema que el de arriba. La biblioteca Instructor (y el SDK de OpenAI) aceptan modelos de Pydantic directamente: pasas la clase del modelo y obtienes una instancia validada. Si la salida del LLM no coincide, Instructor reintenta automáticamente.

### Function Calling / Tool Use

Una interfaz alternativa para el mismo problema. En lugar de pedirle al modelo que produzca JSON directamente, defines «tools» (funciones) con parámetros tipados. El modelo produce una llamada de función con argumentos estructurados. OpenAI llama a esto «function calling». Anthropic lo llama «tool use». El resultado es el mismo: datos estructurados.

```mermaid
graph TD
    subgraph ToolUse["Flujo de llamadas a herramientas"]
        U["Usuario: Extrae la información del producto\nde este texto de reseña"] --> M["El modelo procesa la entrada"]
        M --> TC["Llamada de herramienta:\nextract_product(\n  product='Sony WH-1000XM5',\n  price=348.00,\n  in_stock=true\n)"]
        TC --> V["Validar contra\nel esquema de la función"]
        V --> R["Resultado estructurado:\n{product, price, in_stock}"]
    end

    style U fill:#1a1a2e,stroke:#0f3460,color:#fff
    style TC fill:#1a1a2e,stroke:#e94560,color:#fff
    style V fill:#1a1a2e,stroke:#ffa500,color:#fff
    style R fill:#1a1a2e,stroke:#51cf66,color:#fff
```

El tool use se prefiere cuando el modelo necesita elegir qué función llamar, no solo rellenar parámetros. Si tienes 10 esquemas de extracción diferentes y el modelo debe escoger el correcto según la entrada, el tool use te da tanto la selección del esquema como la salida estructurada.

### Modos de fallo comunes

Incluso con la imposición del esquema, las salidas estructuradas pueden fallar de maneras sutiles.

**Valores alucinados**: la salida coincide con el esquema pero contiene datos inventados. El modelo produce `{"price": 299.99}` cuando el texto dice $348. La validación de esquema no puede detectar esto -- el tipo es correcto, el valor es incorrecto.

**Confusión de enums**: restringes un campo a `["in_stock", "out_of_stock", "preorder"]`. El modelo produce `"available"` -- semánticamente correcto, pero fuera del conjunto permitido. Una buena decodificación restringida evita esto. Los enfoques basados en prompts, no.

**Profundidad de objetos anidados**: los esquemas profundamente anidados (4+ niveles) producen más errores. Cada nivel de anidamiento es otro punto donde el modelo puede perder la pista de la estructura.

**Longitud de arrays**: el modelo puede producir demasiados o muy pocos elementos en un array. Los esquemas soportan `minItems` y `maxItems`, pero no todos los proveedores los aplican a nivel de decodificación.

**Omisión de campos opcionales**: el modelo omite campos que son técnicamente opcionales pero semánticamente importantes para tu caso de uso. Decláralos como requeridos en el esquema aunque los datos a veces falten -- fuerza al modelo a producir `null` explícitamente.

```figure
mx-schema-funnel
```

## Constrúyelo

### Paso 1: Validador de JSON Schema

Construye desde cero un validador que compruebe si un objeto de Python coincide con un JSON Schema. Esto es lo que se ejecuta del lado de la salida para verificar el cumplimiento.

```python
import json

def validate_schema(data, schema):
    errors = []
    _validate(data, schema, "", errors)
    return errors

def _validate(data, schema, path, errors):
    schema_type = schema.get("type")

    if schema_type == "object":
        if not isinstance(data, dict):
            errors.append(f"{path}: expected object, got {type(data).__name__}")
            return
        for key in schema.get("required", []):
            if key not in data:
                errors.append(f"{path}.{key}: required field missing")
        properties = schema.get("properties", {})
        for key, value in data.items():
            if key in properties:
                _validate(value, properties[key], f"{path}.{key}", errors)

    elif schema_type == "array":
        if not isinstance(data, list):
            errors.append(f"{path}: expected array, got {type(data).__name__}")
            return
        min_items = schema.get("minItems", 0)
        max_items = schema.get("maxItems", float("inf"))
        if len(data) < min_items:
            errors.append(f"{path}: array has {len(data)} items, minimum is {min_items}")
        if len(data) > max_items:
            errors.append(f"{path}: array has {len(data)} items, maximum is {max_items}")
        items_schema = schema.get("items", {})
        for i, item in enumerate(data):
            _validate(item, items_schema, f"{path}[{i}]", errors)

    elif schema_type == "string":
        if not isinstance(data, str):
            errors.append(f"{path}: expected string, got {type(data).__name__}")
            return
        enum_values = schema.get("enum")
        if enum_values and data not in enum_values:
            errors.append(f"{path}: '{data}' not in allowed values {enum_values}")

    elif schema_type == "number":
        if not isinstance(data, (int, float)):
            errors.append(f"{path}: expected number, got {type(data).__name__}")
            return
        minimum = schema.get("minimum")
        maximum = schema.get("maximum")
        if minimum is not None and data < minimum:
            errors.append(f"{path}: {data} is less than minimum {minimum}")
        if maximum is not None and data > maximum:
            errors.append(f"{path}: {data} is greater than maximum {maximum}")

    elif schema_type == "boolean":
        if not isinstance(data, bool):
            errors.append(f"{path}: expected boolean, got {type(data).__name__}")

    elif schema_type == "integer":
        if not isinstance(data, int) or isinstance(data, bool):
            errors.append(f"{path}: expected integer, got {type(data).__name__}")
```

### Paso 2: De modelo estilo Pydantic a esquema

Construye un conversor mínimo de clase a esquema. Define una clase de Python y genera automáticamente su JSON Schema.

```python
class SchemaField:
    def __init__(self, field_type, required=True, default=None, enum=None, minimum=None, maximum=None):
        self.field_type = field_type
        self.required = required
        self.default = default
        self.enum = enum
        self.minimum = minimum
        self.maximum = maximum

def python_type_to_schema(field):
    type_map = {
        str: "string",
        int: "integer",
        float: "number",
        bool: "boolean",
    }

    schema = {}

    if field.field_type in type_map:
        schema["type"] = type_map[field.field_type]
    elif field.field_type == list:
        schema["type"] = "array"
        schema["items"] = {"type": "string"}
    elif isinstance(field.field_type, dict):
        schema = field.field_type

    if field.enum:
        schema["enum"] = field.enum
    if field.minimum is not None:
        schema["minimum"] = field.minimum
    if field.maximum is not None:
        schema["maximum"] = field.maximum

    return schema

def model_to_schema(name, fields):
    properties = {}
    required = []

    for field_name, field in fields.items():
        properties[field_name] = python_type_to_schema(field)
        if field.required:
            required.append(field_name)

    return {
        "type": "object",
        "properties": properties,
        "required": required,
    }
```

### Paso 3: Filtro de restricción de tokens

Simula la decodificación restringida. Dada una cadena JSON parcial y un esquema, determina qué categorías de tokens son válidas en la posición actual.

```python
def next_valid_tokens(partial_json, schema):
    stripped = partial_json.strip()

    if not stripped:
        return ["{"]

    try:
        json.loads(stripped)
        return ["<EOS>"]
    except json.JSONDecodeError:
        pass

    last_char = stripped[-1] if stripped else ""

    if last_char == "{":
        return ['"', "}"]
    elif last_char == '"':
        if stripped.endswith('":'):
            return ['"', "0-9", "true", "false", "null", "[", "{"]
        return ["a-z", '"']
    elif last_char == ":":
        return [" ", '"', "0-9", "true", "false", "null", "[", "{"]
    elif last_char == ",":
        return [" ", '"', "{", "["]
    elif last_char in "0123456789":
        return ["0-9", ".", ",", "}", "]"]
    elif last_char == "}":
        return [",", "}", "]", "<EOS>"]
    elif last_char == "]":
        return [",", "}", "<EOS>"]
    elif last_char == "[":
        return ['"', "0-9", "true", "false", "null", "{", "[", "]"]
    else:
        return ["any"]

def demonstrate_constrained_decoding():
    partial_states = [
        '',
        '{',
        '{"product"',
        '{"product":',
        '{"product": "Sony"',
        '{"product": "Sony",',
        '{"product": "Sony", "price":',
        '{"product": "Sony", "price": 348',
        '{"product": "Sony", "price": 348}',
    ]

    print(f"{'Partial JSON':<45} {'Valid Next Tokens'}")
    print("-" * 80)
    for state in partial_states:
        valid = next_valid_tokens(state, {})
        display = state if state else "(empty)"
        print(f"{display:<45} {valid}")
```

### Paso 4: Pipeline de extracción

Combina todo en un pipeline de extracción: define un esquema, simula un LLM que produce salida estructurada, valida la salida y gestiona los reintentos.

```python
def simulate_llm_extraction(text, schema, attempt=0):
    if "headphones" in text.lower() or "sony" in text.lower():
        if attempt == 0:
            return '{"product": "Sony WH-1000XM5", "price": 348.00, "in_stock": true, "categories": ["audio", "headphones"]}'
        return '{"product": "Sony WH-1000XM5", "price": 348.00, "in_stock": true}'

    if "laptop" in text.lower():
        return '{"product": "MacBook Pro 16", "price": 2499.00, "in_stock": false, "categories": ["computers"]}'

    return '{"product": "Unknown", "price": 0, "in_stock": false}'

def extract_with_retry(text, schema, max_retries=3):
    for attempt in range(max_retries):
        raw = simulate_llm_extraction(text, schema, attempt)

        try:
            data = json.loads(raw)
        except json.JSONDecodeError as e:
            print(f"  Attempt {attempt + 1}: JSON parse error -- {e}")
            continue

        errors = validate_schema(data, schema)
        if not errors:
            return data

        print(f"  Attempt {attempt + 1}: Schema validation errors -- {errors}")

    return None

product_schema = {
    "type": "object",
    "properties": {
        "product": {"type": "string"},
        "price": {"type": "number", "minimum": 0},
        "in_stock": {"type": "boolean"},
        "categories": {"type": "array", "items": {"type": "string"}},
    },
    "required": ["product", "price", "in_stock"],
}
```

### Paso 5: Ejecutar el pipeline completo

```python
def run_demo():
    print("=" * 60)
    print("  Structured Output Pipeline Demo")
    print("=" * 60)

    print("\n--- Schema Definition ---")
    product_fields = {
        "product": SchemaField(str),
        "price": SchemaField(float, minimum=0),
        "in_stock": SchemaField(bool),
        "categories": SchemaField(list, required=False),
    }
    generated_schema = model_to_schema("Product", product_fields)
    print(json.dumps(generated_schema, indent=2))

    print("\n--- Schema Validation ---")
    test_cases = [
        ({"product": "Test", "price": 10.0, "in_stock": True}, "Valid object"),
        ({"product": "Test", "price": -5.0, "in_stock": True}, "Negative price"),
        ({"product": "Test", "in_stock": True}, "Missing price"),
        ({"product": "Test", "price": "ten", "in_stock": True}, "String as price"),
        ("not an object", "String instead of object"),
    ]

    for data, label in test_cases:
        errors = validate_schema(data, product_schema)
        status = "PASS" if not errors else f"FAIL: {errors}"
        print(f"  {label}: {status}")

    print("\n--- Constrained Decoding Simulation ---")
    demonstrate_constrained_decoding()

    print("\n--- Extraction Pipeline ---")
    texts = [
        "The Sony WH-1000XM5 headphones are priced at $348 and currently available.",
        "The new MacBook Pro 16-inch laptop costs $2499 but is sold out.",
        "This is a random sentence with no product info.",
    ]

    for text in texts:
        print(f"\n  Input: {text[:60]}...")
        result = extract_with_retry(text, product_schema)
        if result:
            print(f"  Output: {json.dumps(result)}")
        else:
            print(f"  Output: FAILED after retries")
```

## Úsalo

### OpenAI Structured Outputs

```python
# from openai import OpenAI
# from pydantic import BaseModel
#
# client = OpenAI()
#
# class Product(BaseModel):
#     product: str
#     price: float
#     in_stock: bool
#
# response = client.beta.chat.completions.parse(
#     model="gpt-5-mini",
#     messages=[
#         {"role": "system", "content": "Extract product information."},
#         {"role": "user", "content": "Sony WH-1000XM5, $348, in stock"},
#     ],
#     response_format=Product,
# )
#
# product = response.choices[0].message.parsed
# print(product.product, product.price, product.in_stock)
```

El modo de salida estructurada de OpenAI usa decodificación restringida internamente. Hay garantía de que cada token que genera el modelo produce una salida que coincide con el esquema de Pydantic. No se necesitan reintentos. No se necesita validación. La restricción está integrada en el proceso de decodificación.

### Anthropic Tool Use

```python
# import anthropic
#
# client = anthropic.Anthropic()
#
# response = client.messages.create(
#     model="claude-opus-4-7",
#     max_tokens=1024,
#     tools=[{
#         "name": "extract_product",
#         "description": "Extract product information from text",
#         "input_schema": {
#             "type": "object",
#             "properties": {
#                 "product": {"type": "string"},
#                 "price": {"type": "number"},
#                 "in_stock": {"type": "boolean"},
#             },
#             "required": ["product", "price", "in_stock"],
#         },
#     }],
#     messages=[{"role": "user", "content": "Extract: Sony WH-1000XM5, $348, in stock"}],
# )
```

Anthropic logra la salida estructurada mediante tool use. El modelo emite una llamada de herramienta con argumentos estructurados que coinciden con el input_schema. Mismo resultado, otra superficie de API.

### Biblioteca Instructor

```python
# pip install instructor
# import instructor
# from openai import OpenAI
# from pydantic import BaseModel
#
# client = instructor.from_openai(OpenAI())
#
# class Product(BaseModel):
#     product: str
#     price: float
#     in_stock: bool
#
# product = client.chat.completions.create(
#     model="gpt-5-mini",
#     response_model=Product,
#     messages=[{"role": "user", "content": "Sony WH-1000XM5, $348, in stock"}],
# )
```

Instructor envuelve cualquier cliente de LLM y añade reintentos automáticos con validación. Si el primer intento no pasa la validación, envía los errores de vuelta al modelo como contexto y le pide que corrija la salida. Esto funciona con cualquier proveedor, no solo con OpenAI.

## Lánzalo

Esta lección produce `outputs/prompt-structured-extractor.md` -- una plantilla de prompt reutilizable que extrae datos estructurados de cualquier texto dada una definición de esquema. Le pasas un JSON Schema y texto no estructurado, y devuelve JSON validado.

También produce `outputs/skill-structured-outputs.md` -- un marco de decisión para elegir la estrategia de salida estructurada adecuada según tu proveedor, tus requisitos de fiabilidad y la complejidad del esquema.

## Ejercicios

1. Extiende el validador de esquemas para soportar `oneOf` (los datos deben coincidir exactamente con uno de varios esquemas). Esto maneja salidas polimórficas -- por ejemplo, un campo que puede ser un `Product` o un objeto `Service` con formas diferentes.

2. Construye una herramienta de «schema diff» que compare dos esquemas e identifique cambios que rompen la compatibilidad (campos requeridos eliminados, tipos modificados) frente a cambios que no la rompen (campos opcionales añadidos, restricciones relajadas). Esto es esencial para versionar tus esquemas de extracción en producción.

3. Implementa un simulador de decodificación restringida más realista. Dado un JSON Schema y un vocabulario de 100 tokens (letras, dígitos, puntuación, palabras clave), recorre la generación paso a paso, enmascarando los tokens inválidos en cada posición. Mide qué porcentaje del vocabulario es válido en cada paso.

4. Construye una suite de evaluación de extracción. Crea 50 descripciones de productos con salidas JSON etiquetadas manualmente. Ejecuta tu pipeline de extracción sobre las 50 y mide la coincidencia exacta, la precisión por campo y el cumplimiento de tipos. Identifica qué campos son más difíciles de extraer correctamente.

5. Añade «puntuaciones de confianza» a tu pipeline de extracción. Para cada campo extraído, estima el nivel de confianza del modelo (basándote en las probabilidades de los tokens, o ejecutando la extracción 3 veces y midiendo la consistencia). Marca los campos de baja confianza para revisión humana.

## Términos clave

| Término | Lo que dice la gente | Lo que realmente significa |
|------|----------------|----------------------|
| Modo JSON | «Devuelve JSON» | Flag de la API que garantiza una salida JSON sintácticamente válida, pero no impone ningún esquema en particular |
| Salida estructurada | «JSON tipado» | Salida que coincide con un JSON Schema específico con claves, tipos y restricciones correctos |
| Decodificación restringida | «Generación guiada» | En cada posición de token se enmascaran los tokens que producirían una salida inválida -- garantiza 100% de cumplimiento del esquema |
| JSON Schema | «Una plantilla JSON» | Un lenguaje declarativo para describir la estructura, los tipos y las restricciones de los datos JSON (usado por OpenAPI, JSON Forms, etc.) |
| Pydantic | «dataclasses de Python+» | Biblioteca de Python que define modelos de datos con validación de tipos, usada por FastAPI e Instructor para generar JSON Schemas |
| Function calling | «Tool use» | El LLM produce una invocación de función estructurada (nombre + argumentos tipados) en lugar de texto libre -- tanto OpenAI como Anthropic lo soportan |
| Instructor | «Pydantic para LLMs» | Biblioteca de Python que envuelve clientes de LLM para devolver instancias de Pydantic validadas, con reintento automático ante fallos de validación |
| Enmascaramiento de tokens | «Filtrar el vocabulario» | Establecer en cero las probabilidades de tokens específicos durante la generación para que el modelo no pueda producirlos |
| Cumplimiento del esquema | «Coincide con la forma» | La salida tiene todos los campos requeridos, tipos correctos, valores dentro de las restricciones y ningún campo extra no permitido |
| Bucle de reintentos | «Reintentar hasta que funcione» | Enviar los errores de validación de vuelta al modelo y pedirle que corrija la salida -- Instructor lo hace automáticamente, hasta un máximo configurable |

## Lecturas adicionales

- [Guía de Structured Outputs de OpenAI](https://platform.openai.com/docs/guides/structured-outputs) -- documentación oficial de la decodificación restringida basada en JSON Schema en la API de OpenAI
- [Willard & Louf, 2023 -- "Efficient Guided Generation for Large Language Models"](https://arxiv.org/abs/2307.09702) -- el paper de Outlines, que describe cómo compilar JSON Schemas en máquinas de estados finitos para restricciones a nivel de token
- [Documentación de Instructor](https://python.useinstructor.com/) -- la biblioteca estándar para obtener salidas estructuradas de cualquier LLM con validación de Pydantic y reintentos
- [Guía de Tool Use de Anthropic](https://docs.anthropic.com/en/docs/tool-use) -- cómo Claude implementa la salida estructurada mediante tool use con un input_schema de JSON Schema
- [Especificación de JSON Schema](https://json-schema.org/) -- la especificación completa del lenguaje de esquemas que usan todos los sistemas principales de salida estructurada
- [Biblioteca Outlines](https://github.com/outlines-dev/outlines) -- generación restringida de código abierto que usa regex y JSON Schema compilados a máquinas de estados finitos
- [Dong et al., "XGrammar: Flexible and Efficient Structured Generation Engine for Large Language Models" (MLSys 2025)](https://arxiv.org/abs/2411.15100) -- el motor de gramáticas del estado del arte actual; compilación a autómatas de pila que enmascara tokens a ~100 ns / token.
- [Beurer-Kellner et al., "Prompting Is Programming: A Query Language for Large Language Models" (LMQL)](https://arxiv.org/abs/2212.06094) -- el paper de LMQL, que plantea la decodificación restringida como un lenguaje de consultas con restricciones de tipo y de valor.
- [Microsoft Guidance (documentación del framework)](https://github.com/guidance-ai/guidance) -- generación restringida dirigida por plantillas; complemento agnóstico del proveedor a Outlines y XGrammar.