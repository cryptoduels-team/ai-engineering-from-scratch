# agents, models y providers

> `agents` es el único bloque requerido, una referencia de modelo es `provider/model` o un nombre de `models`, y `providers` fija un endpoint reutilizable como Docker Model Runner.

Abres `capture/fixtures/agents/files.yaml` y encuentras `model: local` en el agente, una entrada `local` bajo `models` y `provider: dmr` dentro de esa entrada. Un segundo archivo, `dmr.yaml`, agrega un bloque `providers` con una URL, y su run nunca llega al grabador.

Al terminar esta sección puedes seguir el valor `model` de un agente hasta el endpoint que llama, y predecir qué elige `auto`.

## El archivo y su esquema

**Agent file:** un documento YAML o HCL que coincide con `agent-schema.json`, el esquema de Docker Agent v16. Su raíz permite 16 claves y requiere una: `agents`, un mapa de configuraciones de agente con al menos un agente {{schema agents}}. Una clave de primer nivel mal escrita falla la carga, porque el parser rechaza claves de primer nivel desconocidas {{docs-agent Configuration Overview}}.

`version` es una cadena de `"0"` a `"16"` en el enum del esquema. La misma página de docs todavía da `15` como la versión actual {{docs-agent Configuration Overview}}. Los archivos de la captura declaran `"16"` y cargan, así que este manual sigue el esquema. Cuando cargas una config más antigua, Docker Agent la migra al esquema más reciente {{docs-agent Configuration Overview}}. El agente que `share pull` trajo de `agentcatalog/pirate` declara `version: "2"` y nombra `openai/gpt-4.1` inline (`16-share-pull-agent.yaml`).

```listing
title: el agent file de los runs de un solo agente
source: capture/fixtures/agents/files.yaml
lang: yaml
note: No se corta nada. El mismo archivo maneja los runs en las secciones de session, eval y share.
---
version: "16"

agents:
  root:
    model: local
    description: Lists the files of a small repository and counts lines.
    instruction: |
      You answer questions about the files in the working directory.
      Use the tools to look; never guess. Answer in one sentence that
      names the files and gives the line count.
    max_iterations: 8
    toolsets:
      - type: filesystem
      - type: shell

models:
  local:
    provider: dmr
    model: ai/qwen3:4b
    temperature: 0
```

## Claves del agente

**Agente:** una entrada bajo `agents`, nombrada por su clave. El primer agente del equipo corre salvo que `--agent` nombre a otro {{help-agent docker-agent run}}. El esquema `AgentConfig` lista las claves, y estas son las que usan o dependen los archivos de la captura.

| Clave | En la captura | Regla del esquema |
|---|---|---|
| `model` | `local`, `qwen`, `dmr/ai/qwen3`, `openai/gpt-4.1` | un nombre de modelo o `provider/model` {{schema AgentConfig}} |
| `instruction` | una cadena de bloque en cada archivo | el system prompt: una cadena, o una lista unida con líneas en blanco |
| `max_iterations` | `8` en `files.yaml`, `3` para `writer` | un entero desde 0 |
| `max_consecutive_tool_calls` | sin definir | llamadas idénticas antes de que el agente pare, y 0 significa el defecto de 5 |
| `redact_secrets` | sin definir | `true` por defecto: un builtin limpia secretos en tres eventos de hook |
| `toolsets`, `sub_agents`, `handoffs`, `hooks` | `files.yaml`, `team.yaml`, `guarded.yaml` | [toolsets](#s-toolsets-and-mcps), [delegación](#s-sub-agents-transfer-task-and-background-agents), [permisos](#s-permissions-safety-and-hooks) |

## Referencias de modelo

**Referencia de modelo:** el valor de `model` en un agente. Toma cinco formas:

- `provider/model` inline, como `dmr/ai/qwen3` en `greeter.yaml` {{docs-agent Models}}.
- un nombre bajo `models`, como `local`, con `provider`, `model` y parámetros como `temperature: 0`.
- una lista `first_available`: en la carga, Docker Agent elige el primer candidato que tiene sus credenciales configuradas {{docs-agent Models}}.
- un alloy: dos referencias con una coma entre ellas, que el runtime alterna en una conversación.
- `auto`: el primer proveedor de nube que tiene una credencial configurada, y luego un modelo de Model Runner traído {{docs-agent Set Up a Model}}.

`run --model [agent=]provider/model` reemplaza la referencia para un solo run {{help-agent docker-agent run}}. En el Mac de la grabación, `doctor` resolvió `auto` a `dmr/docker.io/ai/qwen3:4b` con solo el tag 4B traído (`25-doctor.txt`). Sin Model Runner, nombró `dmr/ai/qwen3:latest` y reportó que no hay ningún modelo usable (`16-doctor.txt`).

## providers y el endpoint de Model Runner

**Definición de provider:** una entrada bajo `providers` con un `provider` subyacente (defecto `openai`), un `base_url`, un `token_key` y valores por defecto que heredan sus modelos {{docs-agent Provider Definitions}}.

```listing
title: un provider con nombre para Docker Model Runner
source: capture/fixtures/agents/dmr.yaml
lang: yaml
note: El bloque agents se corta.
---
version: "16"

providers:
  runner:
    provider: dmr
    base_url: http://localhost:12434/engines/llama.cpp/v1

models:
  qwen:
    provider: runner
    model: ai/qwen3:4b
    temperature: 0
…
```

`files.yaml` nombra `provider: dmr` sin `base_url`, y entonces Docker Agent encuentra el endpoint de DMR por sí solo {{docs-agent Docker Model Runner}}. Ejecuta `docker model status --json`, que `16-dry-run.txt` imprime dentro de su error cuando ningún daemon de Docker responde. Un contenedor de eval no tiene la CLI `docker`, así que el mismo descubrimiento falla ahí, como muestra [eval](#s-session-db-sessions-diff-and-eval).

Con un `base_url` explícito, `dmr.yaml` respondió `Hello` ([la captura](manuals/docker-sandboxes-101/capture/out/25-run-dmr.txt)). Ese run está en vivo en todas las capturas, porque un `base_url` explícito evita el proxy de `--record` y deja el cassette vacío ([notas del kit](manuals/docker-sandboxes-101/capture/README.md)). Define `base_url` cuando el descubrimiento no pueda funcionar, y omítelo cuando quieras un cassette.

Los ids de provider también cambiaron. `doctor` imprime `fireworks-ai`, `togetherai` y `moonshotai`, y la tabla Models de las docs lista `fireworks`, `together` y `moonshot`. Este manual imprime los ids que imprime `doctor` ([el conflicto C58](#s-ref-sources-and-the-conflicts-register)), y [la tabla de providers](#s-ref-providers-and-models) tiene el resto. Un parche con nombre bajo `flavors` cambia cualquiera de estos bloques en tiempo de run con `--flavor` {{help-agent docker-agent run}}, y la captura no corrió ninguno.

```figure
id: fig-5-2
kind: structure
title: dos formas en que una referencia de modelo alcanza a Model Runner
claim: `files.yaml` resuelve `local` al provider `dmr` y encuentra el endpoint por sí solo, mientras que `dmr.yaml` resuelve `qwen` a través de `providers.runner` a una URL fija.
caption: Lee cada columna de arriba hacia abajo, del agente al endpoint. Los bloques violet son entradas de agente y los bloques plum son entradas de modelo y provider. La fila inferior es la decisión de `auto` como la imprimió `doctor`. De capture/fixtures/agents/files.yaml, capture/fixtures/agents/dmr.yaml, capture/out/16-doctor.txt, 16-dry-run.txt y 25-doctor.txt.
```

```takeaways
- Dale a cada agent file una cadena `version` y solo claves de primer nivel del esquema.
- Nombra los modelos bajo `models` para que parámetros como `temperature` vivan en un solo lugar.
- Define `base_url` solo cuando el descubrimiento no pueda funcionar, porque evita `--record`.
- Lee la línea de `auto` de `docker-agent doctor` antes de confiar en `auto`.
```

Sources: schema agents, AgentConfig (research/sources/agent-schema.json); docs-agent Configuration Overview, Models, Set Up a Model, Provider Definitions, Docker Model Runner (research/sources/docs-docker-agent.md, pages configuration/overview, concepts/models, getting-started/set-up-a-model, providers/custom, providers/dmr); help-agent docker-agent run (research/sources/help-docker-agent.md); conflict C58 (research/conflicts-register.md); capture/README.md; capture/fixtures/agents/files.yaml, dmr.yaml, greeter.yaml; capture/out/16-doctor.txt, 16-dry-run.txt, 16-share-pull-agent.yaml, 25-doctor.txt, 25-run-dmr.txt