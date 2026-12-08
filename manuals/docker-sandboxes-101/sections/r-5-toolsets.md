# Toolsets

> Los 27 tipos de toolset de docker-agent 1.149.0, cada uno con las herramientas que expone, sus opciones y lo que necesita fuera del agent file.

`docker-agent toolsets` imprimió 27 tipos el 2026-10-08 ([nuestro registro de fuente](manuals/docker-sandboxes-101/research/sources/probes/docker-agent-toolsets.txt)), y el enum `type` del esquema guarda los mismos 27 nombres {{schema Toolset}}. La columna Herramientas viene de la página de docs de cada tipo bajo `tools/`, y `not documented` marca un tipo sin página. Las opciones son las claves de [R.4](#s-ref-agent-file-keys) que lee el tipo, con los defectos que afirman las docs. Necesita dice qué alcanza el toolset más allá del agent file: nada, el shell del host, la red, una credencial, un binario o Docker. Las claves compartidas `instruction`, `tools`, `readonly`, `model`, `defer` y `toon` aplican a cada tipo y no se repiten {{docs-agent Tool Configuration}}.

## Los 27 tipos

| Tipo | Herramientas | Opciones | Necesita |
|---|---|---|---|
| `a2a` | una herramienta por agente remoto, nombrada por `name` o desde la agent card {{docs-agent A2A Tool}} | `url` (requerido), `name`, `headers`, `allow_private_ips` | la red y el servidor A2A remoto. Un token en `headers` cuando el servidor se inició con `--auth-token` |
| `api` | una herramienta por `api_config`, nombrada por `api_config.name` {{docs-agent API Tool}} | `api_config` con `name`, `endpoint`, `method` (`GET` o `POST` en las docs, cinco verbos en el esquema), `instruction`, `args`, `required`, `headers`, `output_schema`. `timeout` (`30`), `allow_private_ips` | la red. Tokens en `headers` a través de `${env.VAR}` |
| `background_agents` | `run_background_agent`, `list_background_agents`, `view_background_agent`, `stop_background_agent` {{docs-agent Background Agents Tool}} | ninguna | agentes listados bajo `sub_agents` |
| `background_jobs` | `run_background_job`, `list_background_jobs`, `view_background_job`, `stop_background_job`, `wait_background_job` (`timeout` defecto `60`) {{docs-agent Background Jobs Tool}} | `env`, `recall` (`false`) | el shell del host |
| `environment` | not documented. El resumen de la sonda dice que reporta el OS y el shell resuelto, de solo lectura, sin argumentos | ninguna documentada | nada |
| `fetch` | `fetch` con `urls`, `format` (`text`, `markdown`, `html`), `timeout` (`1` a `300`) {{docs-agent Fetch Tool}} | `timeout` (`30`), `allowed_domains`, `blocked_domains`, `allow_private_ips` (`false`), `headers`, `escape_html` (`false`) | la red. Solo `GET`. Las direcciones no públicas se rechazan por defecto |
| `file` | not documented. El resumen de la sonda dice que lee, escribe y edita archivos individuales | `post_edit`, `allow_list`, `deny_list`, que el esquema nombra para `filesystem` y `file` | nada |
| `filesystem` | `read_file`, `read_multiple_files`, `write_file`, `edit_file`, `list_directory`, `directory_tree`, `create_directory`, `remove_directory`, `search_files_content` {{docs-agent Filesystem Tool}} | `ignore_vcs` (`true`), `post_edit` (`path`, `cmd`), `allow_list`, `deny_list` | nada |
| `git` | `git_status`, `git_log` (`limit` defecto `20`, `path`), `git_branches`, `git_show` (`ref`), `git_blame` (`path` requerido, `rev`) {{docs-agent Git Tool}} | ninguna | nada. Usa go-git y no necesita el binario `git` |
| `lsp` | `lsp_workspace`, `lsp_hover`, `lsp_definition`, `lsp_references`, `lsp_document_symbols`, `lsp_workspace_symbols`, `lsp_diagnostics`, `lsp_code_actions`, `lsp_rename`, `lsp_format`, `lsp_call_hierarchy`, `lsp_type_hierarchy`, `lsp_implementations`, `lsp_signature_help`, `lsp_inlay_hints` {{docs-agent LSP Tool}} | `command` (requerido), `args`, `env`, `file_types`, `working_dir`, `version`, `lifecycle` | un binario de language server, instalado desde el registry aqua cuando falta |
| `mcp` | las herramientas que lista el servidor, filtradas por `tools` {{docs-agent MCP Tool}} | `ref` (`docker:<name>` o un nombre de `mcps`), o `command`, `args`, `env`, `version`, `working_dir`, o `remote` con `url`, `transport_type` (`streamable` o `sse`), `headers`, `oauth`. `config`, `lifecycle`, `allow_private_ips` | `ref: docker:` necesita el MCP Gateway y Docker. `command` necesita el binario. `remote` necesita la red y un login OAuth cuando el servidor lo pide |
| `mcp_catalog` | `search_remote_mcp_servers`, `enable_remote_mcp_server`, `list_remote_mcp_servers`, `disable_remote_mcp_server`, `reset_remote_mcp_server_auth` {{docs-agent MCP Catalog Tool}} | `allowed_servers`, `blocked_servers` | la red. OAuth para servidores que lo requieren. Sin gateway, porque el subconjunto del catálogo es solo HTTP streamable |
| `memory` | `add_memory`, `get_memories`, `delete_memory`, `search_memories`, `update_memory` {{docs-agent Memory Tool}} | `path` (`~/.cagent/memory/<config-name>/memory.db`) | un archivo SQLite en disco |
| `model_picker` | `change_model` (`model` requerido), `revert_model` {{docs-agent Model Picker Tool}} | `models` (requerido) | credenciales para los modelos listados |
| `open_url` | una herramienta, `open_url` por defecto {{docs-agent Open URL Tool}} | `url` (requerido), `name` | un navegador en el host, a través de `open`, `xdg-open` o `rundll32` |
| `openapi` | una herramienta por operación del documento {{docs-agent OpenAPI Tool}} | `url` (requerido), `headers`, `timeout` (`30`), `max_output_bytes` (`30000`), `allow_private_ips` | la red, para el documento y cada llamada |
| `plan` | `write_plan`, `read_plan`, `list_plans`, `delete_plan`, `update_plan_from_file`, `export_plan_to_file`, `set_plan_status`, `get_plan_status` {{docs-agent Plan Tool}} | ninguna | el almacén bajo `~/.cagent/plans/`, compartido por cada agente con el tipo |
| `rag` | una herramienta de búsqueda nombrada en `rag_config.tool` {{docs-agent RAG Tool}} | `rag_config` con `docs`, `strategies` (`chunked-embeddings`, `semantic-embeddings`, `bm25`), `results`, `respect_vcs` (`true`), `indexing_timeout` | un modelo de embedding, así que una credencial de provider o Docker Model Runner, y una base de datos SQLite por estrategia |
| `scheduler` | `create_schedule` (`prompt`, `when` requeridos, `name`), `list_schedules`, `cancel_schedule` (`id` requerido) {{docs-agent Scheduler Tool}} | ninguna | una sesión en marcha que soporte recall. Los horarios no se persisten |
| `script` | una herramienta por entrada bajo `shell`, nombrada por la clave {{docs-agent Script Tool}} | `shell.<name>.cmd`, `description`, `args`, `required`, `env`, `working_dir` | el shell del host |
| `session_context` | `list_sessions`, `read_session` {{docs-agent Session Context Tool}} | ninguna | la base de datos de sesiones |
| `shell` | `shell` con `cmd` (requerido), `cwd` (`.`), `timeout` (`30`) {{docs-agent Shell Tool}} | `env`, `sudo_askpass` (`false`), `safer` (en desuso e ignorado) | el shell del host. Cada comando se clasifica `safe`, `destructive` o `unknown` antes de la aprobación |
| `tasks` | `create_task`, `get_task`, `update_task`, `delete_task`, `list_tasks`, `next_task`, `add_dependency`, `remove_dependency` {{docs-agent Tasks Tool}} | `path` (`tasks.json`) | un archivo JSON en disco |
| `think` | una herramienta de razonamiento. La página no nombra ninguna herramienta {{docs-agent Think Tool}} | `shared` en el esquema | nada. Sin efectos secundarios |
| `todo` | `create_todo`, `create_todos`, `update_todos`, `list_todos` {{docs-agent Todo Tool}} | `shared` (`false`) | nada |
| `user_prompt` | `user_prompt` con `message` (requerido), `title`, `schema` {{docs-agent User Prompt Tool}} | ninguna | un handler de elicitation, que proveen el TUI y la CLI y algunos clientes MCP no |
| `webhook` | `send_webhook` con `message` {{docs-agent Webhook Tool}} | `webhook_config` con `url` (requerido), `provider` (`generic` por defecto, o `slack`, `discord`, `ifttt`, `telegram`, `mattermost`, `rocketchat`, `googlechat`, `teams`), `headers`, `chat_id` | la red. La URL es en sí misma la credencial en Slack y Mattermost |

## Nombres que no son tipos

Dos herramientas llegan sin una entrada `toolsets`. `sub_agents` inyecta `transfer_task`, y `handoffs` inyecta la herramienta del mismo nombre ([el conflicto C56](#s-ref-sources-and-the-conflicts-register)). La tabla built-in de las docs lista ambas como tipos, y el enum del esquema y la sonda excluyen ambas.

| Nombre | Herramienta | Inyectada por | Necesita |
|---|---|---|---|
| `transfer_task` | `transfer_task` con `agent`, `task`, `expected_output` (todos requeridos), siempre auto-aprobada {{docs-agent Transfer Task Tool}} | `sub_agents` en el que llama | el subagente nombrado |
| la herramienta de `handoffs` | una herramienta con `agent` (requerido) que mueve la conversación a un agente local y no abre conexión de red {{docs-agent Handoff Tool}} | `handoffs` en el que llama | el agente nombrado en el mismo archivo |
| `session_plan` | `write_session_plan`, `read_session_plan`, `exit_plan_mode` {{docs-agent Session Plan Tool}} | las docs la listan como tipo integrado. El enum de v1.149.0 y la sonda no la nombran, así que el binario fijado no la acepta como `type` | un archivo por sesión bajo `~/.cagent/session_plans/` |

Las docs nombran `session_plan` como un tipo, y el esquema nombra 27 tipos sin él. El esquema tiene rango sobre las docs en este manual, así que el manual trata `session_plan` como no disponible en el pin.

Sources: research/sources/probes/docker-agent-toolsets.txt; research/sources/agent-schema.json (`Toolset`, `MCPToolset`, `Remote`, `ApiConfig`, `WebhookConfig`, `RAGConfig`, `ScriptShellToolConfig`, `PostEditConfig`, `Lifecycle`); research/sources/docs-docker-agent.md (page configuration/tools and the 28 pages under tools/: a2a, api, background-agents, background-jobs, fetch, filesystem, git, handoff, lsp, mcp-catalog, mcp, memory, model-picker, open-url, openapi, plan, rag, scheduler, script, session_context, session_plan, shell, tasks, think, todo, transfer-task, user-prompt, webhook); research/conflicts-register.md row C56