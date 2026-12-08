# Sirve modelos de razonamiento

> Un modelo de razonamiento escribe su razonamiento antes de la respuesta, y el parser de razonamiento mantiene el razonamiento fuera del texto de la respuesta.

Tu servidor Qwen3 regresa un bloque largo de razonamiento donde esperabas una respuesta corta. Al terminar esta sección puedes separar el razonamiento de la respuesta, apagar el razonamiento, y limitar su longitud.

No medimos la velocidad de modelos de razonamiento para este manual. Comprobamos los campos e interruptores de esta página en una L4 con Qwen3-8B-FP8. Eso cubre el campo `reasoning`, `enable_thinking` por petición y por servidor, el presupuesto de razonamiento, y el orden del stream. El resto viene de la documentación de vLLM y del código fuente en 0.31.0.

## Sepa qué escribe el modelo

**Modelo de razonamiento:** un modelo que escribe sus pasos de razonamiento primero, entre marcadores como `<think>` y `</think>`, y luego la respuesta final. Qwen3, DeepSeek-R1, y QwQ son ejemplos. Qwen3 razona por defecto.

Sin un parser de razonamiento, vLLM regresa toda la salida en `content`. La respuesta entonces empieza con el razonamiento. El razonamiento también cuenta contra `max_tokens`, así que un límite corto puede terminar la petición antes de que empiece la respuesta.

## Enciende el parser

Arranca el servidor con el parser para tu familia de modelos. Para Qwen3, el parser es `qwen3`:

```bash
vllm serve Qwen/Qwen3-8B --reasoning-parser qwen3 2>&1 | tee server.log
```

El valor por defecto es sin parser. vLLM no elige uno a partir del nombre del modelo. La documentación de vLLM lista el nombre del parser para cada familia soportada, como `deepseek_r1` para DeepSeek-R1 y QwQ.

Con el parser, una respuesta de chat tiene dos campos de texto:

| Campo | Qué guarda |
|---|---|
| `choices[0].message.reasoning` | el razonamiento, sin los marcadores |
| `choices[0].message.content` | la respuesta final |

En un stream, cada chunk trae el texto nuevo en `delta.reasoning` o en `delta.content`. Versiones anteriores llamaban al campo `reasoning_content`. En 0.31.0 el campo de la respuesta es `reasoning`, así que actualiza un cliente que lea el nombre viejo.

## Apaga el razonamiento o limitarlo

Tienes tres controles:

- **Para una petición.** Envía `"chat_template_kwargs": {"enable_thinking": false}` en el cuerpo de la petición. Con el cliente OpenAI, ponlo en `extra_body`.
- **Para todo el servidor.** Arranca el servidor con `--default-chat-template-kwargs '{"enable_thinking": false}'`. Una petición aún puede encender el razonamiento de nuevo con su propio `chat_template_kwargs`.
- **Un presupuesto para el razonamiento.** Envía `thinking_token_budget` en la petición. Cuando el razonamiento alcanza esa cantidad de tokens, vLLM hace que el modelo cierre el razonamiento y empiece la respuesta. El parser debe estar encendido.

El nombre `enable_thinking` viene del chat template de Qwen3. Otras familias usan otros nombres, así que lee el chat template de tu modelo.

## Sepa qué cambia para JSON y tools

Con un parser de razonamiento encendido, la salida estructurada se aplica solo a la respuesta, después de que termina el razonamiento. El razonamiento mismo es texto libre. El parser de Qwen3 también funciona con tool calls, así que una petición puede regresar `reasoning` y `tool_calls` juntos. Para tool calls, también arranca el servidor con `--enable-auto-tool-choice` y un parser de tool calls, como `--tool-call-parser hermes` para Qwen3. [La página de JSON](#s-return-valid-json-and-tool-calls) muestra cómo pedir un schema.

Dale a una petición con razonamiento un `max_tokens` grande. Si el límite termina la petición dentro del razonamiento, `content` está vacío y `finish_reason` es `length`. Una respuesta que un límite cortó no es JSON válido.

## Comprueba la configuración

Envía una petición con el razonamiento encendido y una con él apagado:

```bash
curl -s http://localhost:8000/v1/chat/completions -H "Content-Type: application/json" \
  -d '{"model": "Qwen/Qwen3-8B", "messages": [{"role": "user", "content": "Is 91 a prime number?"}], "max_tokens": 2048}'
```

La primera respuesta tiene texto tanto en `reasoning` como en `content`. Agrega `"chat_template_kwargs": {"enable_thinking": false}` al cuerpo y envíala de nuevo. La segunda respuesta tiene el campo `reasoning` vacío o ausente y un `content` corto.

```takeaways
- Arranca un modelo de razonamiento con --reasoning-parser, para que el razonamiento salga del texto de la respuesta.
- Lee la respuesta desde content y el razonamiento desde reasoning.
- Apaga el razonamiento con enable_thinking, o limitándolo con thinking_token_budget.
```

Sources: vLLM documentation at v0.31.0 (docs/features/reasoning_outputs.md, docs/features/structured_outputs.md), the vLLM source at v0.31.0 (vllm/reasoning/, vllm/config/structured_outputs.py, vllm/config/reasoning.py, vllm/entrypoints/launchers/cli_args.py, vllm/entrypoints/openai/chat_completion/protocol.py, vllm/sampling_params.py), capture/gpu/out-l4/livecheck-2026-10-22.txt.