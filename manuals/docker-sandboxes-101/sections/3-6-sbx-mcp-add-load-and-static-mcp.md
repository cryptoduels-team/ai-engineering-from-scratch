# sbx mcp add, sbx mcp load y --static-mcp

> Los servidores MCP se registran en el host, se sirven a la sandbox a través de un endpoint de gateway, y quedan fijados en la creación o se cargan en vivo con un aviso `tools/list_changed`.

Quieres que el agente lea documentación a través de un servidor MCP, y no quieres el token de ese servidor dentro de la VM. `sbx mcp` mantiene el registro, los tokens de OAuth y cualquier proceso de servidor local en el host, y le da a la sandbox una URL.

Al terminar esta sección puedes registrar un servidor, elegir modo estático o dinámico, y cargar un servidor en una sandbox en marcha.

## Registrar en el host

**sbx mcp add:** registra un servidor MCP por nombre. `sbx` valida el servidor y guarda su especificación para `--static-mcp` en `sbx create` y `sbx run` {{help-sbx sbx mcp add}}.

`--url` acepta cuatro formas: un endpoint remoto, una URL del registry de la comunidad, una URL de manifiesto `server.json` o `server.yaml`, y una referencia de imagen `dhi.io/`. Otras referencias de imagen se rechazan, y `--local` ejecuta un servidor OCI del registry en el host con `docker run` {{help-sbx sbx mcp add}}. La captura registró un servidor remoto y lo listó:

```listing
title: el servidor registrado y su gateway
source: capture/out/11-mcp-ls.json
lang: json
---
{
  "gateway": {
    "name": "LOCAL",
    "local": true,
    "operator": "managed by you",
    "decision": "local",
    "signed_in_as": "<docker-user>"
  },
  "servers": [
    {
      "name": "m101-deepwiki",
      "transport": "remote http",
      "status": "ready",
      "type": "remote"
    }
  ]
}
```

El ejemplo de registry del propio help no resolvió el 2026-10-08: el add de `https://registry.modelcontextprotocol.io/v0/servers/fetch-mcp/versions/latest` falló con `registry returned status 404` ([la captura](manuals/docker-sandboxes-101/capture/out/11-mcp-add-registry.txt)). `--command` es la otra entrada, y corre en el host con todos los permisos de tu usuario del host {{help-sbx sbx mcp add}}. Un servidor local que inicia un contenedor usa el Docker del host, fuera del límite del engine de [la microVM](#s-sbx-diagnose-and-the-microvm-boundary) {{docs-sbx Local stdio server}}.

Los metadatos de OAuth se descubren por RFC 9728 y RFC 8414, o se aportan a mano con `--oauth-authorization-server`. `--client-id` nombra un cliente pre-registrado, y el registro dinámico sigue RFC 7591. `--scope` guarda scopes por defecto con una precedencia documentada, `--resource` fija el indicator de RFC 8707, y `--callback-port` fija el listener {{help-sbx sbx mcp add}}. Los tokens se quedan en el host, y `sbx mcp auth [server|--all]`, `auth status` y `auth rm` los administran {{help-sbx sbx mcp auth}}.

El servidor deepwiki no necesita ninguno: `sbx mcp inspect` reporta `requires_oauth: false`, y `auth status --all --json` imprimió `[]`, así que no se capturó ningún flujo OAuth. El secreto de un cliente confidencial y cualquier valor de `--header 'Name: ${placeholder}'` vienen del almacén de secretos como `mcp:<server>:client_secret` y `mcp:<server>:<placeholder>`. Un registro con headers se rechaza en el gateway hospedado {{help-sbx sbx mcp add}}.

## Un gateway por sandbox

**MCP gateway:** un endpoint en el host que da a los agentes acceso a los servidores MCP registrados {{docs-sbx MCP gateway}}. Dentro de `m101-mcp`, el entorno guarda `MCP_GATEWAY_URL=http://mcp-gateway.docker.internal/mcp` y `MCP_SENTINEL_TOKEN_NAME=proxy-managed` ([la captura](manuals/docker-sandboxes-101/capture/out/11-static-inside.txt)). Las docs listan los agentes que leen esa URL al iniciar: Claude Code, Codex, Devin, Gemini, Kiro y OpenCode {{docs-sbx Prerequisites}}. Docker Agent está ausente de esa lista. Una sandbox `shell` simple alcanzó el gateway con curl de todos modos ([la captura](manuals/docker-sandboxes-101/capture/fixtures/mcp-probe.sh)):

```listing
title: la respuesta initialize del gateway dentro de m101-mcp
source: capture/out/11-gateway-initialize.http
lang: http
note: Tres headers y el texto de instructions se cortan.
---
HTTP/1.1 200 OK
…
Content-Type: text/event-stream
…
Mcp-Session-Id: <session>
…
event: message
id: <event-id>
data: {"jsonrpc":"2.0","id":1,"result":{"capabilities":{"logging":{},"prompts":{"listChanged":true},"resources":{"listChanged":true},"tools":{"listChanged":true}},"instructions":"### m101-deepwiki…"protocolVersion":"2025-11-25","serverInfo":{"name":"mcp-gateway-m101-mcp","version":"0.1.0"}}}
```

El gateway se nombra a sí mismo `mcp-gateway-m101-mcp`, uno por sandbox, responde la versión de protocolo `2025-11-25` y declara `tools.listChanged: true`. `sbx mcp ls` agrega una columna `GATEWAY`, `LOCAL, managed by you`, con `signed_in_as` en el JSON {{help-sbx sbx mcp ls}}. `mcp.forceLocalGateway`, por defecto `false`, y `SBX_MCP_URL=none` seleccionan el plano de datos local cuando una cuenta usaría el gateway hospedado de otro modo {{docs-sbx mcp.forceLocalGateway}}.

Las docs lo separan del producto Desktop: `sbx mcp` funciona sin el MCP Toolkit de Docker Desktop {{docs-sbx MCP gateway}}. La política de red no aplica a un servidor que registró el host, como dijo Kevin Wittek el 2026-09-04 {{talk 2026-09-04 T02}}. Un servidor que el agente inicia dentro de la VM sí está sujeto a ella. [DMR, modelos de Compose y el servicio MCP gateway](#s-dmr-compose-models-and-the-mcp-gateway-service) cubre el gateway del Toolkit.

## Estático y dinámico

**Modo estático:** `--static-mcp a,b` en `create` o `run` fija el conjunto una sola vez en la creación {{help-sbx sbx create}}. La sandbox estática expuso las tres herramientas deepwiki más `code-mode` y `mcp-exec`, y ninguna herramienta de descubrimiento. La sandbox dinámica arrancó solo con herramientas de descubrimiento, y `sbx mcp load m101-deepwiki --sandbox m101-mcp-dyn` agregó las tres:

| Sandbox y momento | `tools/list` names | Captura |
|---|---|---|
| `m101-mcp`, estática | `ask_wiki_question code-mode mcp-exec read_wiki_contents read_wiki_structure` | [captura](manuals/docker-sandboxes-101/capture/out/11-gateway-probe-static.txt) |
| `m101-mcp-dyn`, antes de load | `code-mode mcp-add mcp-config-set mcp-exec mcp-find` | [captura](manuals/docker-sandboxes-101/capture/out/11-gateway-probe-dynamic-before.txt) |
| `m101-mcp-dyn`, después de load | `ask_wiki_question code-mode mcp-add mcp-config-set mcp-exec mcp-find read_wiki_contents read_wiki_structure` | [captura](manuals/docker-sandboxes-101/capture/out/11-gateway-probe-dynamic-after.txt) |

```listing
title: cargar un servidor registrado en una sandbox en marcha
source: capture/out/11-load.txt
lang: text
---
$ sbx mcp load m101-deepwiki --sandbox m101-mcp-dyn
MCP server "m101-deepwiki" loaded into sandbox "m101-mcp-dyn" (live)
```

El help promete el aviso: los agentes conectados ven las herramientas del servidor nuevo de inmediato, a través de la notificación MCP estándar `tools/list_changed` {{help-sbx sbx mcp load}}. La sonda abrió una sesión nueva para cada run, así que registró las dos listas y no la notificación en sí. Las herramientas integradas pertenecen al gateway: `mcp-exec`, `code-mode`, `mcp-find`, `mcp-add`, `mcp-config-set` y `<server>-authorize` para servidores OAuth {{docs-sbx Built-in gateway tools}}. En las políticas MCP de Cedar, esas son recursos `MCP::Primordial` y las herramientas de un servidor son recursos `MCP::Tool` {{docs-sbx Built-in gateway tools}}, a las que regresan [las políticas de org](#s-org-policies-profiles-and-the-audit-log).

`sbx mcp catalog` se eliminó en v0.45.0 {{rel-sbx v0.45.0}}, y el `sbx mcp enable` de la página del producto nunca existió ([el conflicto C11](#s-ref-sources-and-the-conflicts-register)). [La figura](#fig-3-7) dibuja el almacén, los dos gateways y la carga. Para el protocolo en sí, lee [la lección de MCP](phases/13-tools-and-protocols/06-mcp-fundamentals).

```figure
id: fig-3-7
kind: flow
title: un registro, dos gateways, dos listas de herramientas
claim: El almacén del host guarda m101-deepwiki una sola vez, cada sandbox recibe su propio gateway en una URL, y un conjunto estático queda fijado mientras load cambia uno dinámico en vivo.
caption: Lee desde el almacén a la izquierda hasta las dos sandboxes a la derecha. Las flechas ink sólidas son el registro que llega a un gateway. La flecha indigo punteada es el aviso tools/list_changed, y la flecha olive discontinua es el servidor remoto fuera de la VM. De capture/out/11-mcp-inspect.json, 11-static-inside.txt, 11-gateway-probe-static.txt, 11-gateway-probe-dynamic-before.txt, 11-load.txt y 11-gateway-probe-dynamic-after.txt.
```

```takeaways
- Registra con `sbx mcp add`, y luego elige `--static-mcp` para un conjunto fijo o `sbx mcp load` para un cambio en vivo.
- Trata un servidor `--command` como un proceso del host con tus permisos, nunca como sandboxeado.
- Comprueba `sbx mcp inspect NAME --json` en busca de `requires_oauth`, y guarda los secretos de cliente como `mcp:NAME:client_secret`.
- Lee `MCP_GATEWAY_URL` dentro de la sandbox cuando un agente no está en la lista de integración.
```

Sources: help-sbx sbx mcp, sbx mcp add, sbx mcp auth, sbx mcp inspect, sbx mcp load, sbx mcp ls, sbx create (research/sources/help-sbx.md); docs-sbx MCP gateway, Architecture, Security model, Settings (research/sources/docs-sandboxes.md); rel-sbx v0.45.0 (research/sources/sbx-releases.md); research/conflicts-register.md rows C11, C91; talk T02 (2026-09-04), T23 (2026-09-29) from research/plan.md; capture/fixtures/mcp-probe.sh; capture/out/11-mcp-add.txt, 11-mcp-add-registry.txt, 11-mcp-ls.json, 11-mcp-inspect.json, 11-mcp-auth-status.json, 11-static-create.txt, 11-static-inside.txt, 11-gateway-initialize.http, 11-gateway-probe-static.txt, 11-dynamic-create.txt, 11-gateway-probe-dynamic-before.txt, 11-load.txt, 11-gateway-probe-dynamic-after.txt, 11-mcp-rm.txt