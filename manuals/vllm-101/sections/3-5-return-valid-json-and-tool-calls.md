# Regresa JSON válido y tool calls

> La salida estructurada hace que el modelo produzca JSON válido, a un costo que puedes medir en tu propio schema.

Tu aplicación necesita JSON que siempre se pueda parsear. Al terminar esta sección puedes pedir salida estructurada y comprobar su costo.

## Pide un schema

Con salida estructurada, vLLM limita cada siguiente token a los tokens que mantienen la salida válida para tu schema. El modelo no puede producir texto que rompa el schema. Lo pides en la petición, no con un flag del servidor.

Con el cliente OpenAI, usa `response_format`:

```python
from openai import OpenAI

client = OpenAI(base_url="http://localhost:8000/v1", api_key="EMPTY")
schema = {
    "type": "object",
    "properties": {"city": {"type": "string"}, "days": {"type": "integer"}},
    "required": ["city", "days"],
}
reply = client.chat.completions.create(
    model="Qwen/Qwen3-8B",
    messages=[{"role": "user", "content": "Plan a trip to Lisbon. Answer in JSON."}],
    response_format={"type": "json_schema", "json_schema": {"name": "trip", "schema": schema}},
)
print(reply.choices[0].message.content)
```

Para otros límites, envía `structured_outputs` en `extra_body`. Toma uno de `json`, `json_object`, `regex`, `choice`, `grammar`, o `structural_tag`. La versión 0.12.0 eliminó los campos `guided_json` y `guided_*` anteriores. Una receta que los usa está desactualizada.

## Sepa qué corre en el servidor

El valor por defecto del backend es `auto`, que elige un backend para la petición. También puedes nombrar uno: `xgrammar`, `guidance`, `outlines`, o `lm-format-enforcer`. El servidor compila tu schema en una gramática la primera vez que ve el schema, y guarda el resultado en caché. En cada paso construye una máscara de los tokens permitidos y la aplica antes del muestreo.

Siguen dos costos:

- La primera petición con un schema nuevo espera la compilación.
- Cada paso construye una máscara, lo que agrega tiempo de CPU por cada token.

Sin medir en nuestro hardware. No hemos cronometrado el costo de la compilación ni de la máscara en la L4 ni en la GB10.

## Regresa tool calls

Para tool calls, arranca el servidor con un parser para el formato de tools de tu modelo:

```bash
vllm serve Qwen/Qwen3-8B --enable-auto-tool-choice --tool-call-parser hermes
```

El parser convierte el texto del modelo en el campo `tool_calls` de la respuesta. Elige el parser que coincida con tu familia de modelos. La documentación de vLLM los lista.

## Evita dos problemas conocidos

- **Decodificación especulativa.** Un schema y un método de especulación pueden discrepar sobre los siguientes tokens. Un issue en 0.31 mostró JSON inválido con especulación MTP para un modelo, y el issue ya está cerrado. Prueba tu schema con y sin `--speculative-config` antes de confiar en ambos.
- **Modelos de razonamiento.** Un modelo que razona antes de responder necesita que el schema se aplique solo a la respuesta. Fija el parser de razonamiento para tu modelo, para que el límite empiece después de que termina el razonamiento. [La página de modelos de razonamiento](#s-serve-reasoning-models) muestra el flag.

## Comprueba el resultado

Parsea cada respuesta en tu cliente, incluso con salida estructurada encendida. Cuenta los fallos de parseo y las peticiones que chocan con `max_tokens` antes de que el JSON se cierre. Una respuesta cortada por el límite de tokens no es JSON válido.

```takeaways
- Pide un schema en la petición, con response_format o structured_outputs.
- No uses los campos guided_*, que se eliminaron en 0.12.0.
- Prueba un schema con decodificación especulativa y con modelos de razonamiento antes de confiar en él.
```

Sources: the vLLM source at v0.31.0 (vllm/config/structured_outputs.py, vllm/v1/structured_output/), vLLM documentation at v0.31.0 (docs/features/structured_outputs.md, docs/features/tool_calling.md), vLLM issue 60830.