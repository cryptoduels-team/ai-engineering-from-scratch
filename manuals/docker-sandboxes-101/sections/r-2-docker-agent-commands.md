# comandos de docker-agent

> Cada comando de docker-agent 1.149.0 en los cuatro grupos de su help raíz, cada flag global y cada subcomando `serve` con su dirección de escucha por defecto.

El help raíz de docker-agent 1.149.0 lista 19 comandos en cuatro grupos: Core, Diagnose, Advanced y Additional {{help-agent docker-agent}}. Con subcomandos, el árbol vendorizado guarda 47 páginas. El binario es el build de Homebrew. El plugin de Desktop `docker agent` ejecuta los mismos comandos con un espacio en el nombre ([el conflicto C48](#s-ref-sources-and-the-conflicts-register)). La página de docs `features/cli` es la única otra referencia, porque `/reference/cli/docker/agent/` no existe ([el conflicto C68](#s-ref-sources-and-the-conflicts-register)).

## Flags globales

Cada comando acepta estas flags {{help-agent docker-agent}}.

| Flag | Defecto | Significado |
|---|---|---|
| `--cache-dir` | `~/Library/Caches/cagent` en macOS | Sobrescribe el directorio de caché |
| `--config-dir` | `~/.config/cagent` | Sobrescribe el directorio de config. Las docs agregan que `DOCKER_AGENT_CONFIG_DIR` y el heredado `CAGENT_CONFIG_DIR` fijan la misma ruta {{docs-agent features/cli}} |
| `--data-dir` | `~/.cagent`, o `DOCKER_AGENT_DATA_DIR` | Sobrescribe el directorio de datos, que guarda `session.db`, worktrees y planes {{docs-agent features/cli}} |
| `-d, --debug` | desactivado | Activa el logging de debug |
| `--log-file` | `~/.cagent/cagent.debug.log` | Ruta del log de debug, usada solo con `--debug` |
| `-o, --otel` | desactivado | Activa el tracing de OpenTelemetry |
| `-h, --help` | ninguna | Imprime el help del comando |

## Comandos Core

| Comando | Propósito | Flags que importan | Necesita | Sección |
|---|---|---|---|---|
| `getting-started` | Aprende docker agent con un tour interactivo práctico {{help-agent docker-agent}} | ninguna. El árbol no tiene página para él ([el conflicto C75](#s-ref-sources-and-the-conflicts-register)). Las docs describen un tour de dos minutos que se puede saltar, alcanzable también como `docker agent tour` {{docs-agent features/cli}} | un terminal interactivo | [§5.1](#s-docker-agent-run-new-and-doctor) |
| `run [<agent-file>\|<registry-ref>] [message]...` | Ejecuta un agente desde un archivo, una referencia de registry, un alias o el defecto integrado {{help-agent docker-agent run}} | mira la tabla de abajo | un modelo con una credencial, Docker Model Runner o `--fake` | [§5.1](#s-docker-agent-run-new-and-doctor) |
| `setup` | Configura un modelo por una de cuatro vías: un provider integrado, Docker Model Runner, un endpoint personalizado compatible con OpenAI o el harness de Claude Code {{help-agent docker-agent setup}} | ninguna | un terminal. La vía del provider escribe `~/.config/cagent/.env` | [§5.1](#s-docker-agent-run-new-and-doctor) |
| `share push <agent-file> <registry-ref>` | Empuja un agent file a un registry OCI, en claro, con una firma o MAC opcional en las anotaciones {{help-agent docker-agent share push}} | `--key` (PEM, OpenSSH o un secreto de 16 bytes, o `DOCKER_AGENT_ENCRYPT_KEY`), `--encrypt` | acceso al registry | [§6.4](#s-share-push-and-share-pull) |
| `share pull <registry-ref>` | Trae un agent file y, con una clave, lo verifica o lo descifra {{help-agent docker-agent share pull}} | `--key`, `--force` | acceso al registry | [§6.4](#s-share-push-and-share-pull) |

## Las flags de ejecución

La página de `run` lista 54 flags {{help-agent docker-agent run}}. Esta tabla agrupa las que usa el manual, con sus valores por defecto.

| Grupo | Flags |
|---|---|
| Agente y entrada | `-a, --agent` (el primer agente del equipo), `--agent-picker [refs]`, `--prompt-file` (repetible), `--attach <image>`, `-` lee el mensaje de stdin |
| Salida | `--exec` (sin TUI), `--last` (solo la respuesta final, necesita `--exec`), `--json` (eventos NDJSON), `--hide-tool-calls`, `--hide-tool-results`, `--on-event <type>=<cmd>` |
| Aprobación | `--safety strict\|balanced\|restricted\|autonomous`, `--yolo` (igual que `--safety autonomous`, [el conflicto C59](#s-ref-sources-and-the-conflicts-register)) |
| Modelo | `--model [agent=]provider/model` (repetible), `--models-gateway`, `--dry-run` |
| Sesión | `--session <id or -1>`, `-s, --session-db` (defecto `<data-dir>/session.db`), `--session-read-only`, `--working-dir` |
| Grabación y reproducción | `--record [path]` (un cassette más un test e2e de TUI), `--fake <path>`, `--fake-stream [15]` ms entre chunks |
| Sandbox | `--sandbox`, `--sbx` (defecto `true`, y `--sbx=false` fuerza el plugin `docker sandbox` eliminado, [el conflicto C60](#s-ref-sources-and-the-conflicts-register)), `--template` (defecto `docker/docker-agent-sbx-templates:latest`), `--sandbox-kit`, `--kit` (repetible), `--kit-arg`, `--no-kit`, `--cloud` (implica `--sandbox`), `--sandbox-ttl` (defecto `1h0m0s`) |
| Hooks | `--hook-pre-tool-use`, `--hook-post-tool-use`, `--hook-session-start`, `--hook-session-end`, `--hook-on-user-input`, `--hook-stop`, todas repetibles |
| Config | `--flavor` (repetible, aplicadas en orden), `--env-from-file`, `--code-mode-tools`, `--mcp-oauth-redirect-uri`, `--remote <addr>` |
| Worktree | `-w, --worktree [name]` (defecto `auto`), `--worktree-base <ref>`, `--worktree-pr <number or URL>` (necesita la CLI de GitHub) |
| TUI | `--lean`, `--sidebar` (defecto `true`), `--theme`, `--app-name`, `--disable-commands` |

## Comandos Diagnose

| Comando | Propósito | Flags que importan | Necesita | Sección |
|---|---|---|---|---|
| `doctor [agent-file]` | Reporta qué providers tienen credenciales, si Docker Model Runner responde y qué modelo elige `auto`, y sale con cero distinto ante un problema {{help-agent docker-agent doctor}} | `--json`, `--env-from-file`, `--models-gateway` | nada. Ejecuta `docker model status --json` para comprobar el runner | [§5.1](#s-docker-agent-run-new-and-doctor) |
| `models [list\|ls]` | Lista los modelos que acepta `--model`, primero desde el gateway `/v1/models`, y luego desde los providers con credenciales {{help-agent docker-agent models}} | `-a, --all`, `-p, --provider`, `--format table\|json`, `--models-gateway` | nada | [§5.1](#s-docker-agent-run-new-and-doctor) |
| `toolsets` | Lista los 27 tipos de toolset integrados {{help-agent docker-agent toolsets}} | `--format table\|json` | nada | [§5.3](#s-toolsets-and-mcps) y [R.5](#s-ref-toolsets) |

## Comandos Advanced

| Comando | Propósito | Flags que importan | Necesita | Sección |
|---|---|---|---|---|
| `alias add <alias-name> <agent-path>` | Guarda un nombre para un agent file o una referencia de registry con opciones de ejecución {{help-agent docker-agent alias add}} | `--yolo`, `--safety` (gana sobre `--yolo`), `--model`, `--hide-tool-results`, `--sandbox` | nada | [§5.1](#s-docker-agent-run-new-and-doctor) |
| `alias list\|ls`, `alias remove\|rm <alias-name>` | Lista o elimina aliases {{help-agent docker-agent alias list}} | `--json` | nada | [§5.1](#s-docker-agent-run-new-and-doctor) |
| `board` | Abre un TUI Kanban donde cada tarjeta ejecuta un agente en una sesión tmux sobre su propio worktree de git {{help-agent docker-agent board}} | ninguna | tmux, git y proyectos en `~/.config/cagent/config.yaml` | ninguna |
| `debug auth` | Imprime el token de Docker en uso y de dónde vino {{help-agent docker-agent debug auth}} | `--json` | nada | [R.6](#s-ref-providers-and-models) |
| `debug config <agent-file> [flavor...]` | Imprime la forma canónica de un agent file con los flavors aplicados {{help-agent docker-agent debug config}} | las flags del grupo `debug` | nada | [§5.2](#s-agents-models-and-providers) |
| `debug oauth list\|login\|remove` | Lista tokens OAuth guardados, inicia sesión en un servidor MCP remoto o elimina un token {{help-agent docker-agent debug oauth}} | `--json` (list) | un navegador para `login` | [§5.3](#s-toolsets-and-mcps) |
| `debug skills <agent-file>` | Muestra las skills que descubre un agente {{help-agent docker-agent debug skills}} | `--json` | nada | [§4.5](#s-sbx-skills-add-and-skills-true) |
| `debug title <agent-file> <question>` | Genera un título de sesión a partir de una pregunta {{help-agent docker-agent debug title}} | `--model` | un modelo | [§5.6](#s-session-db-sessions-diff-and-eval) |
| `debug tool <agent-file> <tool-name> [parameters-json]` | Llama una herramienta directamente, con efectos secundarios reales y sin turno de modelo {{help-agent docker-agent debug tool}} | `-a, --agent`, `--json`, `--no-hook` | lo que la herramienta necesite | [§5.3](#s-toolsets-and-mcps) |
| `debug toolsets <agent-file>` | Lista las herramientas y esquemas de parámetros de un agente {{help-agent docker-agent debug toolsets}} | `--json` | nada | [§5.3](#s-toolsets-and-mcps) |
| `eval <agent-file> [<eval-dir>]` | Reproduce sesiones guardadas en contenedores y las puntúa {{help-agent docker-agent eval}} | `-c, --concurrency` (defecto `10`), `--judge-model` (defecto `openai/gpt-5.6-terra`), `--judge-type llm\|evaluator` (defecto `llm`), `--agent-image` (defecto el `docker/docker-agent:<version>` fijado), `--base-image`, `--container-runtime` (defecto `docker`), `-e, --env`, `--keep-containers`, `--only`, `--output` (defecto `<eval-dir>/results`), `--repeat` (defecto `1`), `--baseline`, `--regression-tolerance` ([el conflicto C65](#s-ref-sources-and-the-conflicts-register)) | un runtime de contenedores y un modelo juez | [§5.6](#s-session-db-sessions-diff-and-eval) |
| `new [description]` | Escribe un agent file nuevo a partir de una descripción {{help-agent docker-agent new}} | `--model` (anthropic, openai, google, dmr o un provider personalizado, [el conflicto C66](#s-ref-sources-and-the-conflicts-register)), `--max-iterations` (defecto 20 para DMR, ilimitado en otros casos) | un modelo | [§5.1](#s-docker-agent-run-new-and-doctor) |
| `plans create\|delete\|export\|get\|list\|status\|update` | Edita los planes compartidos del toolset `plan` desde el host, con un lock optimista {{help-agent docker-agent plans}} | `--file` (`-` es stdin), `--title`, `--author`, `--status`, `--expected-version` (código de salida 3 en conflicto), `--force`, `--output`, `--json` | nada | [sub_agents, transfer_task y background_agents](#s-sub-agents-transfer-task-and-background-agents) |
| `sandbox allow <host>...` | Agrega hosts a la lista de allow persistente de cada ejecución `--sandbox` posterior {{help-agent docker-agent sandbox allow}} | ninguna | nada | [§1.2](#s-docker-agent-run-sandbox-end-to-end) |
| `sandbox deny\|remove\|rm <host>`, `sandbox list\|ls` | Elimina un host, o lista la lista de allow {{help-agent docker-agent sandbox}} | ninguna | nada | [§1.2](#s-docker-agent-run-sandbox-end-to-end) |
| `serve a2a\|acp\|api\|chat\|mcp` | Inicia un agente como servidor {{help-agent docker-agent serve}} | mira la tabla de abajo | un modelo | [§6.1](#s-serve-api-and-serve-chat) a [§6.3](#s-serve-a2a) |
| `sessions diff <session-a> <session-b>` | Reporta la primera llamada a herramienta donde dos sesiones grabadas difieren {{help-agent docker-agent sessions diff}} | `--json`, `--fail-on-divergence`, `-s, --session-db` | nada | [§5.6](#s-session-db-sessions-diff-and-eval) |

El grupo `debug` comparte un set de flags: `--code-mode-tools`, `--env-from-file`, `--flavor`, las seis flags `--hook-*`, `--mcp-oauth-redirect-uri`, `--models-gateway` y `--working-dir` {{help-agent docker-agent debug}}. Las mismas flags aparecen en `eval`, `new` y cada subcomando `serve`.

## Los subcomandos serve

| Subcomando | Transporte | Dirección de escucha por defecto | Base de datos de sesiones | Flags de auth y seguridad | Sección |
|---|---|---|---|---|---|
| `serve a2a <agent-file>` | HTTP, el protocolo Agent-to-Agent {{help-agent docker-agent serve a2a}} | `127.0.0.1:8082` | `<data-dir>/session.db` | `--auth-token`, `--insecure-no-auth`, `--cors-origin`, `--safety`, `-a` (el primer agente del equipo, [el conflicto C64](#s-ref-sources-and-the-conflicts-register)) | [§6.3](#s-serve-a2a) |
| `serve acp <agent-file>` | stdio, el Agent Client Protocol {{help-agent docker-agent serve acp}} | ninguna | `<data-dir>/session.db` | ninguna | [§6.2](#s-serve-mcp-and-serve-acp) |
| `serve api <agent-file>\|<agents-dir>` | HTTP, sesiones y SSE {{help-agent docker-agent serve api}} | `127.0.0.1:8080` | `session.db` en el directorio actual ([el conflicto C63](#s-ref-sources-and-the-conflicts-register)) | `--auth-token` (vacío desactiva la auth), `--max-request-size` (defecto `1048576`), `--session-workingdir-root`, `--pull-interval` (0 desactiva), `--fake`, `--record` | [§6.1](#s-serve-api-and-serve-chat) |
| `serve chat <agent-file>` | HTTP, `/v1/chat/completions` y `/v1/models` {{help-agent docker-agent serve chat}} | `127.0.0.1:8083` | sin flag | `--api-key`, `--api-key-env`, `--insecure-no-auth`, `--cors-origin`, `--safety`, `--conversations-max`, `--conversation-ttl` (defecto `30m0s`), `--request-timeout` (defecto `5m0s`), `--max-idle-runtimes` (defecto `4`), `--max-request-size`, `-a` (todos los agentes si no se define) | [§6.1](#s-serve-api-and-serve-chat) |
| `serve mcp <agent-file>` | stdio por defecto, HTTP en streaming con `--http` {{help-agent docker-agent serve mcp}} | `127.0.0.1:8081` con `--http` | sin flag | `--auth-token`, `--insecure-no-auth` y `--safety` solo con `--http`, `--attach [latest]` para exponer un TUI en marcha, `--tool-name`, `--mcp-keepalive` (solo stdio), `-a` (todos los agentes si no se define) | [§6.2](#s-serve-mcp-and-serve-acp) |

El help text nombra los cuatro modos de seguridad en `serve a2a`, `serve chat` y `serve mcp --http`, y no afirma ningún defecto para ellos. El defecto dentro de cada servidor por lo tanto no está documentado en el help.

## Comandos Additional

| Comando | Propósito | Flags que importan | Necesita | Sección |
|---|---|---|---|---|
| `completion` | Genera el script de autocompletado para un shell {{help-agent docker-agent}} | su página no está en el árbol vendorizado | nada | ninguna |
| `help` | Help sobre cualquier comando {{help-agent docker-agent}} | su página no está en el árbol vendorizado | nada | ninguna |
| `version` | Imprime la versión y el hash del commit {{help-agent docker-agent version}} | ninguna | nada | [§1.1](#s-sbx-and-docker-agent) |

En la máquina de la captura, `docker-agent version` imprimió `v1.149.0` y `Commit: Homebrew` ([nuestro registro de fuente](manuals/docker-sandboxes-101/research/sources/probes/docker-agent-version.txt)).

Sources: research/sources/help-docker-agent.md (every `docker-agent` help page, docker-agent v1.149.0, Commit: Homebrew); research/sources/docs-docker-agent.md (page features/cli for `getting-started`, `--config-dir`, and `--data-dir`); research/sources/probes/docker-agent-version.txt, docker-agent-toolsets.txt; research/conflicts-register.md rows C48, C59, C60, C63, C64, C65, C66, C68, C75; manual.json (section files and ids)