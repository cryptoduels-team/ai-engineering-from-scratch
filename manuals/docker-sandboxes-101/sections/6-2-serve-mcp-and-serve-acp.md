# serve mcp y serve acp

> `serve mcp` expone cada agente como una herramienta MCP por stdio o HTTP en streaming en el puerto 8081, y `serve acp` habla el Agent Client Protocol con un editor por stdio.

Tu cliente MCP ya llama herramientas, y tu editor ya habla con agentes de código. Ninguno de los dos lee un agent file. `serve mcp` convierte al agente en una herramienta para el primero, y `serve acp` lo convierte en un agente de editor para el segundo.

Al terminar esta sección puedes servir un agente como herramienta MCP, leer su esquema y abrir una sesión ACP desde un editor.

## serve mcp: un agente, una herramienta

**serve mcp:** inicia un servidor MCP que sirve al agente por el Model Context Protocol, con transporte stdio por defecto {{help-agent docker-agent serve mcp}}. `--http` cambia a HTTP en streaming en `127.0.0.1:8081`. Sin `-a`, cada agente de un archivo de equipo se convierte en su propia herramienta, y `--tool-name` renombra la herramienta cuando se expone un solo agente {{help-agent docker-agent serve mcp}}.

`--attach` expone la sesión de un TUI en marcha, encontrada por pid, dirección o id de sesión. `--mcp-keepalive` funciona solo por stdio, mientras que `--auth-token`, `--insecure-no-auth` y `--safety` funcionan solo con `--http` {{help-agent docker-agent serve mcp}}. Por HTTP la política de seguridad toma su defecto en `restricted` {{docs-agent MCP Mode}}.

La captura corrió `serve mcp fixtures/agents/pong.yaml --http --listen 127.0.0.1:8081 --tool-name pong`, con el archivo de [serve api y serve chat](#s-serve-api-and-serve-chat):

```listing
title: initialize, tools/list y tools/call contra /mcp
source: capture/out/23-mcp.http
lang: http
note: Headers, la info del cliente y el intercambio notifications/initialized se cortan. La línea tools/list se corta dentro de la definición de la herramienta.
---
POST /mcp HTTP/1.1
…
  "method": "initialize",
  "params": {
    "protocolVersion": "2026-07-28",
…
Content-Type: text/event-stream
…
event: message
data: {"jsonrpc":"2.0","id":1,"result":{"capabilities":{"logging":{},"tools":{"listChanged":true}},"protocolVersion":"2025-11-25","serverInfo":{"name":"docker agent","version":"v1.149.0"}}}
…
data: {"jsonrpc":"2.0","id":2,"result":{"ttlMs":0,"cacheScope":"public","tools":[{"annotations":{"destructiveHint":false,"idempotentHint":true,"openWorldHint":false,"readOnlyHint":true,…"inputSchema":{…"properties":{"message":{"description":"the message to send to the agent","type":"string"}},"required":["message"],"type":"object"},"name":"pong","outputSchema":{…
…
data: {"jsonrpc":"2.0","id":3,"result":{"content":[{"type":"text","text":"{\"response\":\"pong\"}"}],"structuredContent":{"response":"pong"}}}
```

El cliente pidió la revisión `2026-07-28`, que v1.129.0 agregó junto con un transporte Streamable HTTP sin estado {{rel-agent v1.129.0}}. El servidor respondió `2025-11-25`, así que lee la versión del resultado, nunca de tu petición. Ninguna respuesta llevaba un header `Mcp-Session-Id`. Cada respuesta llegó como un evento SSE `message`, y la notificación recibió `202 Accepted` ([la captura](manuals/docker-sandboxes-101/capture/out/23-mcp.http)).

La herramienta toma una cadena, `message`, y devuelve `structuredContent.response`, con el mismo texto como cadena JSON en `content`. Sus anotaciones la marcan como de solo lectura e idempotente, y su título es el `description` del agente. La respuesta de `tools/call` llegó como un evento después del turno entero, sin notificación de progreso antes. El README del kit agrega que el servidor respondió en `/` además de `/mcp` ([la captura](manuals/docker-sandboxes-101/capture/README.md)). Las docs registran la forma stdio en Claude Code con `claude mcp add --transport stdio`, seguido de `-- docker agent serve mcp` y la referencia del agente {{docs-agent MCP Mode}}.

## serve acp: líneas JSON-RPC a un editor

**serve acp:** un servidor que habla por stdio, la entrada y la salida estándar {{docs-agent ACP}}. El editor lanza `docker-agent serve acp FILE`, escribe peticiones JSON-RPC en su stdin, y lee respuestas y notificaciones desde su stdout. Las sesiones persisten en `<data-dir>/session.db` salvo que `-s` nombre otro archivo {{help-agent docker-agent serve acp}}. Un archivo de equipo también funciona, y las docs dicen que sus subagentes no necesitan cambio para ACP {{docs-agent ACP}}.

```listing
title: initialize y session/new por stdio
source: capture/out/23-acp.jsonl
lang: jsonl
note: Las líneas marcadas >> se escribieron en stdin, y las líneas marcadas << se leyeron de stdout. Cada objeto se corta por dentro, en cada marca.
---
>> {"jsonrpc": "2.0", "id": 1, "method": "initialize", "params": {"protocolVersion": 1, …}}
<< {"id": 1, "jsonrpc": "2.0", "result": {"agentCapabilities": {"auth": {"logout": {}}, "loadSession": true, …, "agentInfo": {"name": "docker agent", "title": "docker agent", "version": "v1.149.0"}, …, "protocolVersion": 1}}
>> {"jsonrpc": "2.0", "id": 2, "method": "session/new", "params": {"cwd": "$CAPTURE", "mcpServers": []}}
<< {"jsonrpc": "2.0", "method": "session/update", "params": {"sessionId": "<uuid>", "update": {"availableCommands": [{"description": "Summarize and compact session history", …, "name": "compact"}, {"description": "Display current context token usage and session cost", "name": "usage"}], "sessionUpdate": "available_commands_update"}}}
<< {"id": 2, "jsonrpc": "2.0", "result": {"configOptions": [{"category": "mode", "currentValue": "default", …}], "modes": {…, "currentModeId": "default"}, "sessionId": "<uuid>"}}
```

`initialize` devuelve `agentCapabilities`: `loadSession`, servidores MCP por HTTP y SSE, prompts de audio, imagen y contexto embebido, y las operaciones de sesión `close`, `delete`, `list` y `resume`. Ofrece un método de autenticación, `host-credentials`, que v1.144.0 agregó junto con el borrado de sesiones {{rel-agent v1.144.0}}. Antes del resultado de `session/new`, una notificación `session/update` lista los comandos slash. La versión v1.143.0 anunció `/compact`, `/usage` y `/new` {{rel-agent v1.143.0}}, y la lista capturada no tiene `new`.

La sesión arranca en el modo `default`, que aprueba automáticamente las herramientas de solo lectura y pregunta por el resto. La lista de modos agrega `default` a los cuatro valores de `--safety`. Un cliente cambia el modo con `session/set_config_option` o el más antiguo `session/set_mode` {{rel-agent v1.144.0}}. La captura se detiene en `session/new`, así que no muestra ningún turno de prompt por ACP. Las docs bosquejan el lado del host con un método `agent/run` y llaman a ese código pseudocódigo {{docs-agent ACP}}. Usa los nombres de método de la captura.

```figure
id: fig-6-2
kind: flow
title: un agent file servido por ACP y por MCP
claim: El mismo pong.yaml responde a un editor por stdin y stdout, y a un cliente MCP por POSTs HTTP al puerto 8081, con nombres de método distintos en cada ruta.
caption: Lee cada banda de izquierda a derecha. Las cajas bajo cada banda listan los mensajes capturados en orden, con >> para una petición y << para una respuesta o notificación. De capture/out/23-acp.jsonl y 23-mcp.http.
```

Para el protocolo bajo `serve mcp`, lee [la lección de transportes MCP](phases/13-tools-and-protocols/09-mcp-transports).

```takeaways
- Lee `protocolVersion` del resultado de `initialize`, nunca de tu propia petición.
- Dale a un agente servido un `--tool-name` que diga qué hace la herramienta.
- Define `--safety` y `--auth-token` en `serve mcp --http`, porque stdio no toma ninguna de las dos.
- Elige el modo ACP por sesión con `session/set_config_option`.
```

Sources: help-agent docker-agent serve mcp, serve acp (research/sources/help-docker-agent.md); docs-agent MCP Mode, ACP (research/sources/docs-docker-agent.md); rel-agent v1.129.0, v1.143.0, v1.144.0 (research/sources/docker-agent-CHANGELOG.md); research/plan.md, Part 6; capture/README.md; capture/fixtures/agents/pong.yaml; capture/out/23-mcp.http, 23-acp.jsonl