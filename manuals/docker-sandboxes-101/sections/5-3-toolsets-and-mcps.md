# toolsets y mcps

> Una toolset es un `type` de una lista fija de 27 que le da herramientas a un agente, y `mcp` alcanza un servidor por referencia Docker, comando o URL.

Tu agente responde preguntas sobre un repositorio de memoria, y sospechas que nunca recibió una herramienta de archivos. El agent file dice `filesystem`, pero el modelo ve nombres de herramientas, no toolsets.

Al terminar esta sección puedes listar las herramientas que un agente le da a su modelo, llamar una sin modelo y elegir una forma de MCP.

## Los 27 tipos

**Toolset:** una entrada bajo el `toolsets` de un agente, con un `type` y opciones, que el runtime convierte en una o más herramientas. `docker-agent toolsets` imprime 27 tipos, y el enum `Toolset` del esquema tiene los mismos 27 {{schema Toolset}}.

```listing
title: seis de los 27 tipos de toolset
source: capture/out/16-toolsets.txt
lang: text
note: Cortado al encabezado y seis filas. Los otros 21 tipos se listan en la tabla de referencia de toolsets.
---
$ docker-agent toolsets
TYPE                SUMMARY
…
background_agents   Dispatch work to sub-agents concurrently and collect results
…
filesystem          Read, write, list, search, and navigate files and directories
…
mcp                 Extend agents with external tools via the Model Context Protocol
mcp_catalog         Discover and activate remote MCP servers from the Docker MCP Catalog
…
plan                Shared persistent scratchpad for multi-agent collaboration
…
shell               Execute shell commands in the user's environment
…
[exit 0]
```

`transfer_task` y `handoff` no son tipos. La tabla built-in de las docs lista ambos, el enum del esquema y la lista de la CLI los dejan fuera, y `sub_agents` y `handoffs` los inyectan ([el conflicto C56](#s-ref-sources-and-the-conflicts-register)). La misma tabla de las docs lista `session_plan`, que la CLI no imprime, y deja fuera `environment` y `file` {{docs-agent Tool Configuration}}. [La tabla de toolsets](#s-ref-toolsets) sigue a la CLI.

## De toolsets a herramientas

`files.yaml` declara dos toolsets, `filesystem` y `shell`. Cada evento `toolset_info` de su run reporta `"available_tools": 10` (`18-run-json.ndjson`). La petición en el cassette `18-files.yaml` las lista: nueve herramientas filesystem de `directory_tree` a `remove_directory`, y luego `shell`. El modelo eligió `list_directory` y `read_file` de esa lista.

`debug toolsets FILE --json` imprime los mismos nombres y esquemas sin modelo {{help-agent debug toolsets}}. Para `guarded.yaml` imprime una herramienta:

```listing
title: la única herramienta de guarded.yaml
source: capture/out/20-debug-toolsets.json
lang: json
note: La descripción y el esquema de salida se cortan.
---
[
  {
    "agent": "root",
    "tools": [
      {
        "name": "shell",
        "category": "shell",
…
        "parameters": {
          "additionalProperties": false,
          "properties": {
            "cmd": {
              "description": "Shell command",
              "type": "string"
            },
            "cwd": {
              "description": "Working directory (default \".\")",
              "type": "string"
            },
            "timeout": {
              "description": "Timeout in seconds (default 30)",
              "type": "integer"
            }
          },
…
        "annotations": {
          "idempotentHint": false,
          "readOnlyHint": false,
          "title": "Shell"
        },
…
```

`debug tool FILE TOOL JSON` llama una herramienta sin turno de modelo, y la llamada tiene efectos secundarios reales y se salta los otros hooks y las comprobaciones de aprobación {{help-agent debug tool}}. En `20-debug-tool.txt`, `shell` con `{"cmd":"echo m101-direct"}` imprimió `m101-direct`. Úsala para probar una herramienta antes de que ningún modelo la llame.

## Claves que comparten todas las toolsets

**Filtro de herramientas:** una clave que estrecha lo que una toolset le da al modelo. `tools` conserva solo los nombres listados, y `readonly` conserva solo las herramientas cuyas anotaciones llevan una pista de solo lectura {{schema Toolset}}. `defer` oculta herramientas hasta que el modelo las encuentra con `search_tool` y `add_tool`. `instruction` reemplaza las instrucciones integradas de la toolset salvo que el texto contenga `{ORIGINAL_INSTRUCTIONS}`. `model` nombra el modelo para el turno después de un resultado de herramienta. Desde v1.148.0 un resultado de herramienta completo está acotado a 50 KiB {{rel-agent v1.148.0}}.

El `readOnlyHint: false` en `shell` vuelve a importar en [permisos, --safety y hooks](#s-permissions-safety-and-hooks).

## El tipo mcp

**Toolset MCP:** una toolset con `type: mcp` que se conecta a un servidor MCP y le da sus herramientas al agente. Las docs nombran tres formas {{docs-agent Tool Configuration}}:

- `ref: docker:duckduckgo` ejecuta un servidor del catálogo en un contenedor a través del MCP Gateway.
- `command`, `args` y `env` inician un proceso local por stdio, y un binario faltante se instala en `~/.cagent/tools/bin/` desde el registry aqua.
- `remote.url` con `transport_type` en `streamable` o `sse` alcanza un servidor por la red, con `headers` opcionales.

`lifecycle.profile` fija las reconexiones para cada toolset `mcp`: `resilient` por defecto, `strict` o `best-effort`. Una entrada `mcps` de primer nivel guarda una definición de servidor a la que los agentes referencian como `{type: mcp, ref: <name>}` {{schema mcps}}. Una entrada `toolsets` de primer nivel, nombrada en `use_toolsets`, hace lo mismo para cualquier tipo {{schema toolsets}}.

Ninguna toolset `mcp` corrió en las capturas de esta edición, así que las tres formas vienen de las docs y del esquema. Si `ref: docker:` necesita el MCP Toolkit de Docker Desktop queda abierto ([el conflicto C73](#s-ref-sources-and-the-conflicts-register)). El lado de sandbox de MCP es [sbx mcp add, load y --static-mcp](#s-sbx-mcp-add-load-and-static-mcp). Un agente servido como servidor MCP es [serve mcp y serve acp](#s-serve-mcp-and-serve-acp).

```figure
id: fig-5-3
kind: flow
title: lo que le da cada entrada de toolset al modelo
claim: Cada entrada de `toolsets` se convierte en herramientas con nombre en la petición al modelo: los tipos integrados corren en proceso, y `mcp` pasa por un gateway, un proceso hijo o una URL.
caption: Lee cada fila de izquierda a derecha, desde la entrada del agent file hasta los nombres de herramientas en la petición al modelo. Las filas sólidas corrieron en la captura JSON del run, con nombres del array tools del cassette. Las filas discontinuas vienen de la página de docs Tool Configuration y no se ejecutaron.
```

```takeaways
- Ejecuta `docker-agent debug toolsets FILE --json` para ver los nombres de herramientas y esquemas que recibe el modelo.
- Prueba una herramienta con `docker-agent debug tool` antes de que un modelo la llame, y espera efectos secundarios reales.
- Define `tools` o `readonly` para darle a un agente menos herramientas de las que guarda su toolset.
- Pon un servidor MCP repetido bajo `mcps` de primer nivel y referéncialo por nombre.
```

Sources: schema Toolset, mcps (research/sources/agent-schema.json); docs-agent Tool Configuration (research/sources/docs-docker-agent.md, page configuration/tools); help-agent docker-agent toolsets, debug toolsets, debug tool (research/sources/help-docker-agent.md); rel-agent v1.148.0 (research/sources/docker-agent-CHANGELOG.md); conflicts C56, C73 (research/conflicts-register.md); capture/fixtures/agents/files.yaml, guarded.yaml; capture/cassettes/18-files.yaml.gz; capture/out/16-toolsets.txt, 18-run-json.ndjson, 20-debug-toolsets.json, 20-debug-tool.txt