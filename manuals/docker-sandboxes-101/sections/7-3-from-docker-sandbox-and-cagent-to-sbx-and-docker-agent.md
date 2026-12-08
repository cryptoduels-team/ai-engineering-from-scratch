# De docker sandbox y cagent a sbx y docker-agent

> Dos renombras y una reestructura de la CLI cambiaron cada comando del material de 2025 y de principios de 2026, y esta sección mapea cada línea vieja a su forma actual.

Un post de blog del 2026-02-23 te dice que ejecutes `docker sandbox run claude` y apuntes el proxy a `host.docker.internal:3128`. Una charla del 2025-09-24 muestra `cagent run agent.yaml` y `cagent push`. En una máquina con Docker Desktop 4.94.0, sbx 0.47.0 y docker-agent 1.149.0, ninguno de esos comandos existe. Al terminar esta sección puedes mapear cualquier comando de ese material a su forma actual y nombrar la versión que lo cambió.

## Dos líneas de producto y tres eliminaciones

El producto de sandboxes tuvo cuatro vidas. La línea de tiempo del plan fecha un `docker sandbox run` basado en contenedores en Docker Desktop 4.50.0, el 2025-11-06, y el blog de preview siguió el 2025-11-25 {{blog 2025-11-25}}. Desktop 4.58.0 lo reemplazó con microVMs el 2026-01-26 {{docs-desktop 4.58.0}}, y Desktop 4.61.0 incluyó el plugin v0.12.0 el 2026-02-18 {{docs-desktop 4.61.0}}. Ese plugin es el cuya ayuda cita esta sección. El binario independiente `sbx` tuvo su primera tag pública, v0.21.0, el 2026-03-31 {{rel-sbx v0.21.0}}. Después Desktop 4.80.0 terminó con el plugin el 2026-06-29:

```rule
label: la nota de eliminación
source: docs-desktop 4.80.0
---
Docker Desktop removed the experimental `docker sandbox` plugin. Move to `docker sbx`.
```

Ningún comando `docker sbx` existe en ningún árbol de ayuda, y el binario es `sbx` ([conflicto C1](#s-ref-sources-and-the-conflicts-register)).

El producto de agentes tuvo tres nombres. Se lanzó como cagent con un blog el 2025-09-18 {{blog 2025-09-18}}, y Desktop 4.49.0 lo incluyó el 2025-10-23. Las notas de Desktop para 4.49.0 ahora usan el nombre actual, Docker Agent {{docs-desktop 4.49.0}}. Las docs del agente dicen que Docker Desktop 4.49 a 4.62 llamaban a la función cagent {{docs-agent Installation}}, y el plugin `docker agent` llegó con v1.23.3 el 2026-02-16 {{rel-agent v1.23.3}}.

La versión 1.23.4 reestructuró los comandos tres días después, y v1.30.0 terminó el cambio de nombre el 2026-03-09 {{rel-agent v1.30.0}}. Las docs fechan Docker Agent en Desktop hasta 4.63, mientras que la primera nota de release que lo nombra es 4.64.0 con v1.27.1 ([conflicto C49](#s-ref-sources-and-the-conflicts-register)). Desktop 4.81.0 eliminó el binario obsoleto `cagent` el 2026-07-06 {{docs-desktop 4.81.0}}. Desktop 4.94.0 incluye Docker Agent v1.144.0 {{docs-desktop 4.94.0}}, cinco releases por detrás del binario v1.149.0 que fija este manual. Muchas notas de Desktop no dicen ninguna versión incluida ([conflicto C50](#s-ref-sources-and-the-conflicts-register)).

```figure
id: fig-7-3
kind: timeline
title: dos líneas de producto de 2025-09 a 2026-10
claim: Cada nombre viejo sobrevivió meses a su sucesor, y Docker Desktop eliminó los dos con una semana de diferencia, el 2026-06-29 y el 2026-07-06.
caption: Lee de izquierda a derecha sobre un eje de fechas. Las barras grises son los nombres viejos, las azules y violetas los actuales, y las líneas rosa marcan las tres eliminaciones. La clave numerada de abajo nombra cada evento con su versión. De research/sources/docs-desktop-release-notes.md, sbx-releases.md y docker-agent-CHANGELOG.md.
```

## Los árboles de comandos viejos

```listing
title: el plugin docker sandbox, v0.12.0
source: research/sources/help-legacy-docker-sandbox.md
lang: text
note: La ayuda raíz y las flags del proxy, grabadas el 2026-10-08 desde el plugin que incluyó Desktop 4.61.0. Las secciones create, exec y save se cortan.
---
Management Commands:
  create      Create a sandbox for an agent
  network     Manage sandbox networking

Commands:
  exec        Execute a command inside a sandbox
  ls          List VMs
  reset       Reset all VM sandboxes and clean up state
  rm          Remove one or more sandboxes
  run         Run an agent in a sandbox
  save        Save a snapshot of the sandbox as a template
  stop        Stop one or more sandboxes without removing them
  version     Show sandbox version information
…
      --bypass-cidr string   Bypass MITM proxy for an IP range in CIDR
                             notation (can be specified multiple times)
      --bypass-host string   Bypass MITM proxy for a domain or IP (can be
                             specified multiple times)
…
      --policy allow|deny    Set the default policy
```

```listing
title: el plugin docker agent, v1.32.4
source: research/sources/help-legacy-docker-agent.md
lang: text
note: La ayuda raíz y tres flags de run, grabadas el 2026-10-08. Las flags globales ya nombran los directorios de cagent.
---
Core Commands:
  new         Create a new agent configuration
  run         Run an agent
  share       Share agents

Advanced Commands:
  alias       Manage aliases
  eval        Run evaluations for an agent
  serve       Start an agent as a server
…
      --sandbox                   Run the agent inside a Docker sandbox (requires Docker Desktop with sandbox support)
…
      --template string           Template image for the sandbox (passed to docker sandbox create -t)
…
      --yolo                      Automatically approve all tool calls without prompting
```

Al lado, el árbol v0.47.0 de [la ayuda de sbx capturada](manuals/docker-sandboxes-101/capture/out/01-help-sbx.txt) agrupa `policy`, `secret`, `template` y `mcp` bajo Management Commands, y `network` y `save` desaparecieron. El árbol v1.149.0 de [la ayuda de docker-agent capturada](manuals/docker-sandboxes-101/capture/out/01-help-docker-agent.txt) agrega `setup`, `doctor`, `models`, `toolsets`, `sessions`, `debug`, `sandbox` y `serve chat`, que cubre [la Parte 5](#s-docker-agent-run-new-and-doctor).

## El mapa de comandos

| Comando o costumbre vieja | Dónde aparece | Dejé de ser cierto | Haz esto ahora |
|---|---|---|---|
| `docker sandbox run <agent>` | docs de Desktop, blogs, videos | Desktop 4.80.0, 2026-06-29 | `sbx run <agent>` |
| `docker sandbox run --mount-docker-socket kiro` | blog de re:Invent, 2025-12-12 | Desktop 4.58.0, 2026-01-26 | nada: cada sandbox trae un Docker Engine privado |
| `--load-local-template` | Desktop 4.58 a 4.60 | Desktop 4.61, 2026-02-18 | `sbx template load FILE`, y después `--pull never -t TAG` |
| `--pull-template missing`, el default | plugin v0.12.0 | v0.21.0, 2026-03-31 | `--pull always`, `missing` o `never`, default `always` |
| `docker sandbox create cagent .` | plugin v0.12.0, blog 2026-03-11 | Desktop 4.80.0 | `sbx create docker-agent .`, y `cagent` queda como alias |
| `docker sandbox network proxy S --allow-host api.example.com` | docs heredadas, blog 2026-02-23 | Desktop 4.80.0 | `sbx policy allow network api.example.com --sandbox S` |
| `--bypass-host`, `--bypass-cidr` | plugin v0.12.0 | Desktop 4.80.0 | sin reemplazo en la ayuda de v0.47.0, mira [la captura](manuals/docker-sandboxes-101/capture/out/09-bypass-grep.txt) |
| `docker sandbox network log --json` | docs heredadas | Desktop 4.80.0 | `sbx policy log S --json` |
| `docker sandbox save S TAG` a Docker del host | plugin v0.12.0, blog 2026-02-23 | Desktop 4.80.0 | `sbx template save S TAG -o FILE` al almacén propio del runtime de la sandbox |
| `docker sandbox exec -d` | plugin v0.12.0 | sbx | `sbx exec -d` está "not supported" |
| nombres con `_`, `+` o `.` | plugin v0.12.0 | v0.43.0, 2026-09-15 | de 2 a 63 caracteres, letras, dígitos, guiones y puntos, y sin puntos con `--cloud` |
| un proxy fijado a mano en `host.docker.internal:3128` | blogs 2026-02-23 y 2026-05-26 | sbx | nada: el daemon fija `gateway.docker.internal:3128`, mira [la captura](manuals/docker-sandboxes-101/capture/out/04-env.txt) |
| API keys en `~/.zshrc` y luego reiniciar Desktop | tutoriales anteriores a 2026-07 | v0.35.0, 2026-07-10 | `sbx secret set SERVICE` o `sbx secret import` |
| `sbx run claude --branch` | blog 2026-05-26, videos | v0.31.0, 2026-05-28 | `sbx run claude --clone` |
| gramática de kit v1, `schemaVersion: "1"`, `network.allowedDomains` | blog 2026-08-03 | v2 el 2026-09-09, v3 el 2026-09-24 | `spec.yaml` v2 para `sbx kit`, `kit.yaml` v3 con `# syntax=docker/sandbox-kit:3` |
| `sbx mcp catalog` | docs anteriores a 0.45.0 | v0.45.0, 2026-09-21 | `sbx mcp add --url URL` |
| `sbx mcp enable github-official` | página del producto, 2026-10-07 | nunca existió | `sbx mcp add`, y después `--static-mcp` o `sbx mcp load` |
| `-p 3000:8080` une IPv4 e IPv6 | antes de v0.42.0 | v0.42.0, 2026-09-07 | tcp4 por defecto, escribe `3000:8080/tcp` para los dos |
| kits de cualquier registry | antes de v0.34.0 | v0.34.0, 2026-06-26 | agrega el prefijo a `kit.allowedSources` |
| una fuente de secreto `--command ./helper` relativa | docs anteriores a v0.46.0 | v0.46.0, 2026-09-28 | una ruta absoluta fuera de los mounts writes de la sandbox |
| Windows 10 | principios de 2026 | v0.35.0, 2026-07-10 | Windows 11 con Windows Hypervisor Platform |
| gateway del Toolkit en `host.docker.internal:8811`, cinco pasos manuales | blog de re:Invent, 2025-12-12 | v0.38.0, 2026-08-06 | `sbx mcp add` y `sbx mcp load`; el gateway del Toolkit es aparte |
| "una sandbox por workspace" | blog 2026-03-11 | los nombres de sbx usan `<agent>-<workdir>` por defecto | `--name` para una segunda sandbox sobre un directorio, mira [la captura](manuals/docker-sandboxes-101/capture/out/04-second-sandbox.txt) |
| `cagent run agent.yaml`, `cagent new`, `cagent exec` | blogs y charlas de 2025 | v1.23.4, 2026-02-19, y Desktop 4.81.0 | `docker agent run`, `docker agent new`, `docker agent run --exec` |
| `cagent push`, `cagent pull`, `cagent acp`, `api`, `mcp`, `a2a` | blogs de 2025 | v1.23.4 | `docker agent share push` y `pull`, `docker agent serve acp`, `api`, `mcp`, `a2a` |
| `cagent config`, `feedback`, `build`, `catalog` | 2025 a principios de 2026 | v1.23.4 | eliminados, y el catálogo es el namespace del Hub `agentcatalog/*` |
| `cagent version`, `brew install cagent` | blog 2025-11-13 | v1.30.0 y Desktop 4.81.0 | `docker agent version`, `brew install docker-agent`, `winget install Docker.Agent` |
| "Docker Agent v2.x renombró la CLI" | un tutorial de terceros | nunca fue cierto | la tag más nueva es v1.149.0 |
| `docs.docker.com/ai/cagent/` | blog 2026-03-11, enlaces viejos | v1.30.0 | `docs.docker.com/ai/docker-agent/` |
| `CAGENT_MODELS_GATEWAY`, `CAGENT_CONFIG_DIR`, `CAGENT_PPROF_ADDR` | docs y issues más viejos | v1.30.0, aún se aceptan | `DOCKER_AGENT_MODELS_GATEWAY`, `DOCKER_AGENT_CONFIG_DIR`, `DOCKER_AGENT_PPROF_ADDR` |
| `docker/sandbox-templates:cagent` | página vieja del agente | el cambio de nombre | `docker/sandbox-templates:docker-agent` |
| `docker cp` del binario del agente a una sandbox, y después `agent run dev-team.yaml` dentro | blog 2026-03-11 | la plantilla `docker-agent` | `sbx run docker-agent .` o `docker agent run --sandbox agent.yaml` |
| `--yolo` | en todas partes | aún se acepta | `--safety autonomous`, de la que `--yolo` es el alias |
| el juez de eval es un modelo Anthropic de pago | ayuda de v1.32.4 | v1.147.0, 2026-10-05 | default `openai/gpt-5.6-terra`, o cualquier `provider/model` |
| `--sandbox` necesita Docker Desktop con soporte de sandbox | ayuda de v1.32.4 | sbx | `--sbx` sale true por defecto, y `--sbx=false` no tiene destino después de Desktop 4.80.0 |
| mcp-gateway v0.22.0 en la GitHub Action | los defaults de la action | el repositorio está en v0.44.1 | fija la versión del gateway tú mismo |

Las filas repiten la lista de consejos obsoletos S1 a S30 del registro y las filas del plugin C107 a C112, que [la sección de fuentes](#s-ref-sources-and-the-conflicts-register) imprime completas.

## Lo que conservó el nombre viejo

El cambio de nombre no tocó los directorios. `docker-agent --help` sigue usando por defecto `~/.cagent` para `--data-dir`, `~/.config/cagent` para `--config-dir` y `~/Library/Caches/cagent` para `--cache-dir` {{help-agent docker-agent}}. El plugin v1.32.4 imprimía los mismos tres valores, y el log de debug sigue en `~/.cagent/cagent.debug.log` ([conflicto C54](#s-ref-sources-and-the-conflicts-register)). Las variables `CAGENT_*` todavía se leen junto con `DOCKER_AGENT_*` {{rel-agent v1.30.0}}.

La anotación OCI pasó a `io.docker.agent.version` conservando el nombre viejo {{rel-agent v1.23.3}}. La imagen del Hub se mudó de `docker/cagent` a `docker/docker-agent`, y la imagen conserva `cagent` como symlink {{rel-agent v1.30.0}}. En `sbx`, `cagent` sigue siendo un alias del subcomando create `docker-agent` {{help-sbx sbx create docker-agent}}.

El estado de las sandboxes no migró. El plugin guardaba el estado de las VMs bajo `~/.docker/sandboxes/vm/` y una caché de imágenes bajo `~/.docker/sandboxes/image-cache/`, como dice su propia ayuda de `reset`. `sbx` guarda su socket y su log bajo `~/Library/Application Support/com.docker.sandboxes/sandboxes/sandboxd/` ([la captura](manuals/docker-sandboxes-101/capture/out/02-daemon-status.txt)), y ninguna página describe una migración ([conflicto C17](#s-ref-sources-and-the-conflicts-register)). Ninguna captura lista los directorios sobrantes.

En Desktop 4.94.0, `docker info` todavía lista el plugin como `sandbox v0.13.0` (`29-docker-plugins.txt`), y cada uno de sus comandos imprime el aviso de eliminación:

```listing
title: docker sandbox en Docker Desktop 4.94.0
source: capture/out/29-docker-sandbox.txt
lang: text
note: docker sandbox version imprime el mismo aviso y se corta.
---
$ docker sandbox --help
"docker sandbox" is deprecated and has been removed.

Please migrate to Docker Sandboxes: https://www.docker.com/products/docker-sandboxes
[exit 1]
```

El aviso nombra la página del producto, no el `docker sbx` de la nota de 4.80.0. En el mismo host, el `docker agent version` incluido imprime v1.144.0 y el `docker-agent version` de Homebrew imprime v1.149.0 (`29-docker-agent-plugin.txt`).

```takeaways
- Reemplaza `docker sandbox` por `sbx` y `cagent` por `docker agent` antes de seguir cualquier post de 2025 o de principios de 2026.
- Cruza la fecha de un post contra la columna de versión antes de teclear su comando.
- Inspecciona `~/.docker/sandboxes/` después de Desktop 4.80.0, y haz una copia antes de eliminarlo, porque nada lo migra.
- Deja `~/.cagent` y `~/.config/cagent` donde están, porque el cambio de nombre los dejó en paz.
```

Sources: docs-desktop 4.49.0, 4.58.0, 4.61.0, 4.64.0, 4.80.0, 4.81.0, 4.94.0 (research/sources/docs-desktop-release-notes.md); rel-agent v1.23.3, v1.23.4, v1.30.0, v1.147.0 (research/sources/docker-agent-CHANGELOG.md); rel-sbx v0.21.0, v0.31.0, v0.35.0, v0.42.0, v0.43.0, v0.45.0 (research/sources/sbx-releases.md); docs-agent Installation (research/sources/docs-docker-agent.md); help-sbx sbx create docker-agent (research/sources/help-sbx.md); help-agent docker-agent (research/sources/help-docker-agent.md); research/sources/help-legacy-docker-sandbox.md; research/sources/help-legacy-docker-agent.md; blog 2025-09-18, 2025-11-25, and research/conflicts-register.md rows C1, C17, C49, C50, C54, C107 to C112, S1 to S30; research/plan.md (the timeline); capture/out/01-help-sbx.txt, 01-help-docker-agent.txt, 02-daemon-status.txt, 04-env.txt, 04-second-sandbox.txt, 09-bypass-grep.txt, 29-docker-sandbox.txt, 29-docker-plugins.txt, 29-docker-agent-plugin.txt