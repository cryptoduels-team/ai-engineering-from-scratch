Un agente envía esquemas de herramientas a un modelo y recibe llamadas a herramientas como respuesta. Los argumentos de una respuesta pueden tener tipos equivocados, campos que faltan o claves de más. Antes de ejecutar una herramienta, el agente debe parsear cada llamada y validar sus argumentos. Errores con rutas exactas dejan al modelo corregir la llamada en un turno más.

## Tarea

Escribe tres funciones. Usa solo el módulo `json` de la biblioteca estándar.

1. `parse_tool_calls(reply_text)` parsea el cuerpo JSON crudo de una respuesta de chat completion. Las llamadas están en `body["choices"][0]["message"]["tool_calls"]`. Cada llamada tiene un `id` y una `function` con campos `name` y `arguments`. El campo `arguments` es una cadena JSON, no un objeto. Devuelve un dict `{"id": ..., "name": ..., "arguments": ...}` por cada llamada, en el orden de la respuesta, donde `arguments` es el dict decodificado.
   - Si `tool_calls` falta o es `null`, devuelve `[]`.
   - Si `arguments` es una cadena vacía o en blanco, los argumentos son `{}`.
   - Si `arguments` no es JSON válido, o no decodifica a un objeto JSON, lanza `ValueError`.
2. `validate_args(schema, args)` comprueba un valor contra un subconjunto de JSON Schema y devuelve una lista de strings de error. Una lista vacía significa que el valor es válido.
3. `check_reply(reply_text, schemas)` parsea la respuesta y devuelve un par `(id, errors)` por cada llamada, en el orden de esta. `schemas` mapea un nombre de herramienta a su esquema. Para un nombre que no está en `schemas`, los errores son `["/: unknown tool <name>"]`.

El subconjunto de esquema tiene estas palabras clave: `type`, `properties`, `required`, `enum`, `additionalProperties` y `items`. Un tipo es uno de `object`, `array`, `string`, `integer`, `number`, `boolean` y `null`. El tipo JSON de un valor de Python es:

| Valor de Python | Tipo JSON |
|---|---|
| `None` | `null` |
| `True`, `False` | `boolean` |
| `int` | `integer` |
| `float` | `number` |
| `str` | `string` |
| `list` | `array` |
| `dict` | `object` |

El tipo `integer` coincide solo con el tipo JSON `integer`, así que `1.0` no coincide. El tipo `number` coincide con `integer` y `number`. Un booleano nunca coincide con `integer` ni `number`.

Comprueba un valor en una ruta con estos pasos, en este orden:

1. Si el esquema tiene `type` y el valor no coincide, añade `<path>: expected <type>, got <json type>`. Para. No compruebes los hijos.
2. Si el esquema tiene `enum` y el valor no está en la lista (`==` de Python), añade `<path>: value <json.dumps(value)> is not in <json.dumps(enum)>`. Para.
3. Si el tipo es `object`:
   1. Para cada nombre de `required`, en orden de lista, que no sea clave del valor, añade `<path>/<name>: missing required property`.
   2. Después, para cada clave del valor, en su orden de entrada: si la clave está en `properties`, comprueba el valor hijo en `<path>/<key>`. Si no, y `additionalProperties` es `false`, añade `<path>/<key>: unexpected property`. Sin `additionalProperties: false`, las claves extra están permitidas.
4. Si el tipo es `array` y el esquema tiene `items`, comprueba cada elemento en `<path>/<index>`, en orden de índice.

Una ruta es un JSON pointer. El valor raíz tiene la ruta `/`. Una ruta hija es la ruta del padre, una barra y el segmento. El hijo de la raíz con la clave `city` es `/city`. En un segmento, reemplaza primero `~` por `~0`, y después `/` por `~1`.

## Entrada y salida

| Nombre | Tipo | Significado |
|---|---|---|
| `reply_text` | `str` | el cuerpo JSON crudo de una respuesta |
| `schema` | `dict` | un esquema del subconjunto anterior |
| `args` | cualquier valor JSON | el valor que se debe comprobar, normalmente un diccionario |
| `schemas` | `dict` | un diccionario que asocia cada nombre de herramienta con su esquema |

- `parse_tool_calls` devuelve una `list` de `dict`.
- `validate_args` devuelve una `list` de `str`.
- `check_reply` devuelve una `list` de tuplas `(str, lista de str)`.

## Restricciones

- Los esquemas admiten hasta 5 niveles de anidación.
- No cambies el esquema ni los argumentos.
- Usa solo la biblioteca estándar.

## Ejemplos

```python
REPLY = '{"choices": [{"message": {"role": "assistant", "content": null, "tool_calls": [{"id": "call_abc123", "type": "function", "function": {"name": "get_weather", "arguments": "{\\"city\\":\\"Bengaluru\\",\\"units\\":\\"celsius\\"}"}}, {"id": "call_def456", "type": "function", "function": {"name": "get_weather", "arguments": "{\\"city\\":42,\\"units\\":\\"kelvin\\",\\"days\\":3}"}}]}, "finish_reason": "tool_calls"}]}'
WEATHER = {
    "type": "object",
    "properties": {
        "city": {"type": "string"},
        "units": {"type": "string", "enum": ["celsius", "fahrenheit"]},
    },
    "required": ["city", "units"],
    "additionalProperties": False,
}
parse_tool_calls(REPLY)
```

```text
[{'id': 'call_abc123', 'name': 'get_weather', 'arguments': {'city': 'Bengaluru', 'units': 'celsius'}}, {'id': 'call_def456', 'name': 'get_weather', 'arguments': {'city': 42, 'units': 'kelvin', 'days': 3}}]
```

```python
check_reply(REPLY, {"get_weather": WEATHER})
```

```text
[('call_abc123', []), ('call_def456', ['/city: expected string, got integer', '/units: value "kelvin" is not in ["celsius", "fahrenheit"]', '/days: unexpected property'])]
```

```python
USER = {
    "type": "object",
    "required": ["id", "tags"],
    "properties": {
        "id": {"type": "integer"},
        "tags": {"type": "array", "items": {"type": "string", "enum": ["a", "b"]}},
        "score": {"type": "number"},
        "active": {"type": "boolean"},
    },
    "additionalProperties": False,
}
validate_args(USER, {"id": True, "tags": ["a", "c", 3], "score": 1, "extra/x": 1, "active": 1})
```

```text
['/id: expected integer, got boolean', '/tags/1: value "c" is not in ["a", "b"]', '/tags/2: expected string, got integer', '/extra~1x: unexpected property', '/active: expected boolean, got integer']
```
