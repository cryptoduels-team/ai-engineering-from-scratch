# serve api y serve chat

> `serve api` es el plano de control nativo, con sesiones y un stream de run SSE en el puerto 8080, y `serve chat` es el subconjunto compatible con OpenAI en el puerto 8083.

Tu agent file responde bien en un terminal, y ahora una página web y un job de CI deben llamarlo por HTTP. La página quiere cada evento de un turno, y el job de CI solo habla el formato de chat de OpenAI.

Al terminar esta sección puedes iniciar ambos servidores sobre un solo agent file, correr un turno por cada uno y leer el stream de eventos.

## Un agent file, cinco servidores

Los comandos `a2a`, `acp`, `api` y `mcp` se mudaron bajo `serve` en v1.23.4 {{rel-agent v1.23.4}}, y v1.53.0 agregó `chat` {{rel-agent v1.53.0}}. El help de v1.149.0 lista los cinco {{help-agent docker-agent serve}}. Esta parte sirve un archivo pequeño de las cinco maneras. Su único agente, `root`, responde cada mensaje con la palabra pong:

```listing
title: el agent file servido en las secciones 6.1 a 6.3
source: capture/fixtures/agents/pong.yaml
lang: yaml
---
version: "16"

agents:
  root:
    model: local
    description: Answers every message with the word pong.
    instruction: Reply with exactly the word pong and nothing else.

models:
  local:
    provider: dmr
    model: ai/qwen3:4b
    temperature: 0
```

## serve api: una sesión y luego un run

**serve api:** el comando que sirve tus agentes a través de una API estilo REST con streaming de Server-Sent Events (SSE) {{docs-agent API Server}}. Escucha en `127.0.0.1:8080`, y un `--auth-token` vacío significa sin autenticación {{help-agent docker-agent serve api}}. `--max-request-size` rechaza un body de más de 1 MiB con HTTP 413, y `--session-workingdir-root` confina el `working_dir` de las sesiones nuevas {{help-agent docker-agent serve api}}.

La base de datos de sesiones tiene aquí un defecto diferente. `serve api -s` escribe `session.db` en el directorio actual, mientras que `run`, `serve a2a` y `serve acp` usan `<data-dir>/session.db` {{help-agent docker-agent serve api}} ([el conflicto C63](#s-ref-sources-and-the-conflicts-register)). La captura pasó `-s work/api-session.db` y `--fake work/cassettes/23-api`, así que un cassette grabado dio la respuesta del modelo ([la captura](manuals/docker-sandboxes-101/capture/out/23-serve-api.log)).

```listing
title: lista los agentes, crea una sesión, inicia un run
source: capture/out/23-api.http
lang: http
note: El intercambio ping, la lectura final de la sesión, los headers Host y Date, y la mayoría de los campos del objeto de sesión se cortan.
---
GET /api/agents HTTP/1.1
…
    "name": "pong",
    "description": "Answers every message with the word pong.",
    "multi": false
…
POST /api/sessions HTTP/1.1
…
{}
…
  "id": "<uuid>",
  "origin": "run",
…
  "tools_approved": false,
…
POST /api/sessions/<uuid>/agent/pong HTTP/1.1
…
Accept: text/event-stream
…
      "role": "user",
      "content": "ping"
…
HTTP/1.1 200 OK
…
Content-Type: text/event-stream
```

El identificador de agente en el path es el nombre del archivo sin `.yaml`, así que `pong`, mientras que los eventos nombran al agente `root` {{docs-agent API Server}}. El body del run es un array `messages` con un campo `model` opcional, que fija un override de modelo para ese agente en la sesión {{docs-agent API Server}}. Una sesión nueva tiene `tools_approved: false`. Una llamada a herramienta entonces eleva `tool_call_confirmation`, y el cliente responde con `POST /api/sessions/:id/resume` {{docs-agent API Server}}.

## El stream del run

```listing
title: los diez frames de un turno
source: capture/out/23-api-run.sse
lang: sse
note: El objeto usage del frame token_usage se corta. El kit descartó los frames de reasoning antes de escribir el archivo.
---
data: {"agent_name": "root", "available_agents": [{"description": "Answers every message with the word pong.", "model": "ai/qwen3:4b", "name": "root", "provider": "dmr"}], "current_agent": "root", "timestamp": "<ts>", "type": "team_info"}
data: {"agent_name": "root", "available_tools": 0, "loading": false, "timestamp": "<ts>", "type": "toolset_info"}
data: {"message": "ping", "session_id": "<uuid>", "session_position": 0, "timestamp": "<ts>", "type": "user_message"}
data: {"agent_name": "root", "session_id": "<uuid>", "timestamp": "<ts>", "type": "stream_started"}
data: {"agent_name": "root", "available_tools": 0, "loading": false, "timestamp": "<ts>", "type": "toolset_info"}
data: {"agent_name": "root", "description": "Answers every message with the word pong.", "model": "dmr/ai/qwen3:4b", "timestamp": "<ts>", "type": "agent_info"}
data: {"agent_name": "root", "content": "pong", "message_id": "<uuid>", "session_id": "<uuid>", "timestamp": "<ts>", "type": "agent_choice"}
data: {"agent_name": "root", "session_id": "<uuid>", "timestamp": "<ts>", "type": "message_added"}
data: {"agent_name": "root", "session_id": "<uuid>", "timestamp": "<ts>", "type": "token_usage", …}
data: {"agent_name": "root", "finish_reason": "stop", "reason": "normal", "session_id": "<uuid>", "timestamp": "<ts>", "type": "stream_stopped"}
```

Las docs listan ocho tipos de evento, de `stream_started` a `error` {{docs-agent API Server}}. La captura agrega seis más: `team_info`, `toolset_info`, `user_message`, `agent_info`, `message_added` y `token_usage`. El agente pong no tiene herramientas, así que no aparece ningún frame `tool_call`. La última petición del archivo lee la sesión de vuelta, y el mensaje asistente almacenado conserva el `reasoning_content` del modelo junto a la respuesta ([la captura](manuals/docker-sandboxes-101/capture/out/23-api.http)). [La figura](#fig-6-1) dibuja todo el intercambio.

```figure
id: fig-6-1
kind: sequence
title: una sesión de serve api y un run en streaming
claim: Una sesión se crea primero y se almacena, y un POST al path del agente devuelve el turno entero como frames SSE de team_info a stream_stopped.
caption: Lee de arriba hacia abajo. Las flechas ink sólidas son peticiones y las flechas ink discontinuas son respuestas. Las flechas indigo punteadas son frames SSE, la flecha teal almacena la sesión, y la flecha plum es la llamada al modelo que responde el cassette. De capture/out/23-api.http y 23-api-run.sse.
```

Un run es una petición, y la sesión sobrevive más que él. `/steer` inyecta mensajes en un turno en marcha, `/followup` los pone en cola con un `Idempotency-Key` opcional, y `/fork` copia una sesión hasta un mensaje de usuario {{docs-agent API Server}}. `GET /api/sessions/:id/events` es un stream de toda la sesión que reanuda desde `Last-Event-ID` o `?since=` {{docs-agent API Server}}. Un `docker-agent run --listen ADDR` interactivo sirve el mismo plano de control, con un límite fijo de body de 1 MiB y sin `--auth-token`. El help no lista esa flag, y cada run así escribe `<data-dir>/runs/<pid>.json` para descubrimiento {{docs-agent API Server}}.

## serve chat: el subconjunto compatible con OpenAI

**serve chat:** el comando que sirve al agente a través de una API compatible con OpenAI en `/v1/chat/completions` y `/v1/models` {{help-agent docker-agent serve chat}}. El id de modelo es el nombre del agente, así que la captura lista `root`, el nombre dentro del archivo, donde `serve api` usó `pong`, el nombre del archivo.

```listing
title: la lista de modelos, una completion y una petición sin el token
source: capture/out/23-chat.http
lang: http
note: Headers, ids, timestamps y el objeto usage se cortan.
---
GET /v1/models HTTP/1.1
…
Authorization: Bearer m101-chat-key
…
      "id": "root",
…
      "owned_by": "docker-agent",
…
POST /v1/chat/completions HTTP/1.1
…
        "role": "assistant",
        "content": "pong"
…
HTTP/1.1 401 Unauthorized
…
    "message": "missing or invalid bearer token",
```

Por defecto el servidor no guarda conversación alguna, así que cada petición lleva toda la historia. `--conversations-max` cachea hasta N conversaciones con clave `X-Conversation-Id`, y `--conversation-ttl` las desaloja después de 30 minutos {{help-agent docker-agent serve chat}}. Un turno fallido deja la conversación cacheada intacta, así que un cliente puede reintentar con el mismo id {{docs-agent Chat Server}}. Con `stream: true` en el body, la respuesta es un stream SSE de deltas `chat.completion.chunk` {{docs-agent Chat Server}}. `--max-idle-runtimes` mantiene cuatro runtimes inactivos por agente, y `--request-timeout` acota cada petición a cinco minutos, llamadas al modelo y a herramientas incluidas {{help-agent docker-agent serve chat}}. Un listener que no esté en loopback necesita `--api-key`, `--api-key-env` o `--insecure-no-auth` {{docs-agent Chat Server}}.

| | `serve api` | `serve chat` |
|---|---|---|
| Dirección por defecto | `127.0.0.1:8080` | `127.0.0.1:8083` |
| Flag de token | `--auth-token` | `--api-key` o `--api-key-env` |
| Id de agente en la captura | `pong`, el nombre del archivo | `root`, el nombre del agente |
| Estado | sesiones en `-s`, defecto `session.db` | ninguno, o una caché con clave `X-Conversation-Id` |
| Aprobación de herramientas | `tool_call_confirmation`, luego `resume` | `--safety`, defecto `restricted` {{docs-agent Chat Server}} |
| Cassettes | `--fake` y `--record` | ninguno |

```takeaways
- Usa `serve api` cuando el cliente deba ver confirmaciones de herramientas y cada evento del stream.
- Usa `serve chat` para clientes que solo hablan el formato de chat de OpenAI.
- Pásale `-s` a `serve api`, o escribirá `session.db` en el directorio actual.
- Define un token antes de ligar cualquiera de los dos servidores a una dirección que no sea loopback.
```

Sources: help-agent docker-agent serve, serve api, serve chat (research/sources/help-docker-agent.md); docs-agent API Server, Chat Server (research/sources/docs-docker-agent.md); rel-agent v1.23.4, v1.53.0 (research/sources/docker-agent-CHANGELOG.md); research/conflicts-register.md row C63; research/plan.md, Part 6; capture/README.md; capture/fixtures/agents/pong.yaml; capture/out/23-serve-api.log, 23-api.http, 23-api-run.sse, 23-chat.http