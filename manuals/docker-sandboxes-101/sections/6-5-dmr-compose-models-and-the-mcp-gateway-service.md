# DMR, Compose models y el servicio docker/mcp-gateway

> Un modelo local es un endpoint compatible con OpenAI sin autenticación en el puerto 12434, Compose lo liga a un servicio como dos variables, y cuatro cosas llamadas gateway siguen siendo distintas.

Toda llamada al modelo en la Parte 5 y en esta parte corrió sin API key y sin cuenta de cloud. El modelo era `ai/qwen3:4b` en Docker Model Runner, en el mismo Mac que el agente.

Al terminar esta sección puedes alcanzar el runner desde el host, desde un contenedor y desde una sandbox, y dárselo a un servicio de Compose.

## Docker Model Runner on port 12434

**Docker Model Runner (DMR):** el componente de Docker que baja modelos desde Docker Hub, un registry OCI o Hugging Face {{docs-dmr Docker Model Runner}}. Los sirve por APIs compatibles con OpenAI, Anthropic y Ollama {{docs-dmr DMR REST API}}. Desde Desktop 4.71.0, Docker Model Runner viene desactivado por defecto, y se activa en Settings {{docs-desktop 4.71.0}}. `docker desktop enable model-runner --tcp <port>` activa el TCP del host {{docs-dmr DMR REST API}}, y la captura usó el puerto 12434.

```listing
title: el runner tal como lo reporta docker model status --json
source: capture/out/25-model-status.json
lang: json
note: Los otros backends se cortan.
---
{
  "running": true,
  "backends": {
…
    "llama.cpp": "Running: llama.cpp b9879-metal (sha256:<digest>) 72874f5",
…
  },
  "kind": "Docker Desktop",
  "endpoint": "http://model-runner.docker.internal/v1/",
  "endpointHost": "http://localhost/exp/vDD4.40/v1/"
}
```

La API de Model Runner no tiene autenticación {{docs-dmr Docker Model Runner}}. Cualquier cliente que alcance el puerto puede bajar, cargar y correr modelos. La base URL depende de dónde corre quien llama, y [la figura](#fig-6-5) mapea las cinco que encontró este manual:

| Caller | Base URL | Evidence |
|---|---|---|
| a process on the host | `http://localhost:12434` | [capture](manuals/docker-sandboxes-101/capture/out/25-models.json) |
| a container on Docker Desktop | `http://model-runner.docker.internal` | [capture](manuals/docker-sandboxes-101/capture/out/26-compose-up.txt) |
| a container on Docker Engine | `http://172.17.0.1:12434` | {{docs-dmr DMR REST API}}, not captured |
| a process on the host, through the Docker socket | `http://localhost/exp/vDD4.40` | [capture](manuals/docker-sandboxes-101/capture/out/25-model-status.json), `endpointHost` |
| `docker-agent` inside a sandbox, through its proxy | `http://host.docker.internal:12434` | [capture](manuals/docker-sandboxes-101/capture/out/27-inside-run.txt) |

Después de la base URL vienen los prefijos de ruta y los endpoints completos. Las rutas de OpenAI viven bajo `/engines/v1/`, y `/engines/llama.cpp/v1/` nombra el engine {{docs-dmr DMR REST API}}. La tabla de Anthropic lista `/anthropic/v1/messages`, mientras sus ejemplos llaman a `/v1/messages` ([conflicto C79](#s-ref-sources-and-the-conflicts-register)). Ninguna captura probó ninguna de las dos rutas. Los clientes de Ollama usan `/api/`. La captura también encontró la raíz `/v1/`, que `status` reporta como `endpoint`.

```figure
id: fig-6-5
kind: structure
title: cinco base URLs para un Docker Model Runner
claim: Cinco callers alcanzan al mismo runner por cinco base URLs, y toda ruta después de ellas queda abierta a cualquier cliente que alcance el puerto.
caption: Lee cada fila de izquierda a derecha, del caller al runner. El caller discontinuo viene de las docs y no se capturó. Las rutas de la derecha siguen a cualquier base URL. De capture/out/25-model-status.json, 25-models.json, 26-compose-up.txt, capture/fixtures/agents/files-sandbox.yaml y research/sources/docs-model-runner.md.
```

La tag 8B `ai/qwen3:latest` falló al hacer pull en el Mac de la grabación, como explica [docker-agent run, new y doctor](#s-docker-agent-run-new-and-doctor) ([la captura](manuals/docker-sandboxes-101/capture/out/25-model-pull-latest.txt)). Con solo la tag 4B en pull, `doctor` resuelve `auto` a `dmr/docker.io/ai/qwen3:4b` ([la captura](manuals/docker-sandboxes-101/capture/out/25-doctor.txt)). Por defecto, Model Runner descarga un modelo ocioso después de unos minutos {{docs-agent Docker Model Runner}}, y `provider_opts.keep_alive` cambia ese tiempo. `provider_opts.context_size` fija la ventana de contexto por el endpoint `_configure` del runner {{docs-agent Docker Model Runner}}. Ninguna captura corrió `docker model configure`, así que [el conflicto C77](#s-ref-sources-and-the-conflicts-register) queda abierto.

Un agent file también puede nombrar al runner en un bloque `providers:`. `fixtures/agents/dmr.yaml` fija `base_url: http://localhost:12434/engines/llama.cpp/v1`, y su run respondió `Hello` ([la captura](manuals/docker-sandboxes-101/capture/out/25-run-dmr.txt)). Un `base_url` explícito se salta el proxy de `--record`, así que ese run va en vivo en cada captura ([la captura](manuals/docker-sandboxes-101/capture/README.md)).

## Compose models

```listing
title: el archivo Compose de la captura
source: capture/fixtures/compose/compose.yaml
lang: yaml
note: El comando de printer se corta.
---
name: m101

models:
  llm:
    model: ai/qwen3:4b

services:
  mcp-gateway:
    image: docker/mcp-gateway
    use_api_socket: true
    command: ["--transport=streaming", "--port=8811"]

  printer:
    image: alpine:3.22
    depends_on: [mcp-gateway]
    models:
      llm:
        endpoint_var: LLM_URL
        model_var: LLM_MODEL
…
```

**models:** el elemento de primer nivel de Compose que declara un modelo, que un servicio liga por nombre. La sintaxis corta deriva `LLM_URL` y `LLM_MODEL` del nombre `llm`, y `endpoint_var` y `model_var` eligen los nombres. Se requiere Compose v2.38 o posterior ([nuestro registro de fuente](manuals/docker-sandboxes-101/research/sources/docs-compose-models.md)). `docker compose up` bajó y configuró el modelo antes de iniciar un contenedor:

```listing
title: el paso del modelo y lo que vio printer
source: capture/out/26-compose-up.txt
lang: text
note: Los pasos de los contenedores, el log del gateway y las líneas de salida se cortan.
---
 llm Pulling
 llm Pulled
 llm Configuring
 llm Configured
…
printer-1 | LLM_MODEL=ai/qwen3:4b
printer-1 | LLM_URL=http://model-runner.docker.internal/v1/
printer-1 | {"object":"list","data":[{"id":"docker.io/ai/qwen3:4b","object":"model","created":0,"owned_by":"docker","dmr":{}}]}
printer-1 | wget: server returned error: HTTP/1.1 401 Unauthorized
```

Compose inyectó la raíz `/v1/`, donde el plan, leído de la fuente de model-runner, esperaba `/engines/v1/`. Aun así, `GET ${LLM_URL}models` respondió desde dentro del contenedor. Compose no puede iniciar sandboxes ([conflicto C96](#s-ref-sources-and-the-conflicts-register)), y ninguna captura corrió `models:` en el engine privado dentro de una sandbox ([conflicto C95](#s-ref-sources-and-the-conflicts-register)).

## El servicio docker/mcp-gateway

El servicio `mcp-gateway` ejecuta el MCP gateway de código abierto con el socket de la API de Docker del host, para poder iniciar servidores MCP como contenedores. En la captura no encontró ningún profile ni ningún servidor, listó 0 herramientas y agregó sus propias herramientas de management como `mcp-find` y `mcp-add`. Imprimió `Gateway URL: http://localhost:8811/mcp` y un bearer token, y la petición de `printer` sin ese token recibió 401 ([la captura](manuals/docker-sandboxes-101/capture/out/26-compose-up.txt)). [La figura](#fig-6-6) dibuja el stack.

```figure
id: fig-6-6
kind: flow
title: el compose.yaml de la captura, con un modelo y un gateway
claim: Compose baja el modelo, inyecta dos variables en printer y ejecuta el gateway con el socket de la API, que rechaza una petición sin su bearer token.
caption: Lee desde el elemento models arriba a la izquierda. Las flechas de tinta sólida son llamadas, y la flecha discontinua rosa es la petición rechazada. De capture/fixtures/compose/compose.yaml y capture/out/26-compose-config.txt y 26-compose-up.txt.
```

## Cuatro cosas llamadas gateway

| Nombre en este manual | Qué es | Dirección en las capturas |
|---|---|---|
| models gateway | la dirección que fija `--models-gateway` o `DOCKER_AGENT_MODELS_GATEWAY`, que envía todo el tráfico de providers por una sola URL de models gateway {{docs-agent A2A Protocol}} | `http://localhost:12434/engines`, que `--record` con `dmr` necesita ([la captura](manuals/docker-sandboxes-101/capture/README.md)) |
| sbx MCP gateway | un gateway del lado del host por sandbox, que arma `sbx mcp`, aparte del MCP Toolkit {{docs-sbx MCP gateway}} | `http://mcp-gateway.docker.internal/mcp` dentro de la VM |
| servicio MCP gateway | `docker mcp gateway run` o la imagen `docker/mcp-gateway`, mcp v0.44.1 en el host de la grabación | `http://localhost:8811/mcp` dentro del servicio |
| MCP gateway hospedado | el gateway de Docker AI Governance, "an invite-only feature" {{docs-mcp MCP Gateway}} | sin capturar |

El gateway del Toolkit ejecuta cada servidor MCP en su propio contenedor. Cada contenedor de herramienta MCP tiene un límite de 2 GB {{docs-mcp MCP Toolkit}}, y cada uno recibe 1 CPU. Un toolset de docker-agent con `ref: docker:<name>` toma esa ruta, y ejecuta el servidor MCP como un contenedor Docker detrás del MCP Gateway {{docs-agent MCP Tool}}. El sbx MCP gateway es [sbx mcp add, sbx mcp load y --static-mcp](#s-sbx-mcp-add-load-and-static-mcp), y [la lección de los MCP gateways](phases/13-tools-and-protocols/17-mcp-gateways-and-registries) cubre el patrón.

```takeaways
- Activa el TCP del host para Docker Model Runner antes de que un agente en el host llame a `dmr`.
- Mantén el puerto 12434 fuera de redes en las que no confíes, porque el runner no comprueba credenciales.
- Lee `LLM_URL` dentro del servicio, nunca una ruta que escribiste a mano.
- Di a qué gateway te refieres: models, sbx MCP, servicio MCP o hospedado.
```

Sources: docs-dmr Docker Model Runner, DMR REST API, Get started (research/sources/docs-model-runner.md); docs-desktop 4.71.0 (research/sources/docs-desktop-release-notes.md); docs-agent Docker Model Runner, A2A Protocol, MCP Tool (research/sources/docs-docker-agent.md); docs-mcp MCP Gateway, MCP Toolkit (research/sources/docs-mcp.md); docs-sbx MCP gateway (research/sources/docs-sandboxes.md); research/sources/docs-compose-models.md; research/sources/mcp-gateway-README.md; research/conflicts-register.md rows C77, C79, C82, C84, C88, C91, C94, C95, C96; research/plan.md, Part 6; capture/README.md; capture/fixtures/agents/dmr.yaml, files-sandbox.yaml; capture/fixtures/compose/compose.yaml; capture/out/25-model-status.json, 25-models.json, 25-model-ls.txt, 25-model-pull-latest.txt, 25-doctor.txt, 25-run-dmr.txt, 26-compose-config.txt, 26-compose-up.txt, 26-compose-down.txt, 27-inside-run.txt, 11-static-inside.txt