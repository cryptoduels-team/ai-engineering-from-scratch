# Claves del agent file

> Cada clave del agent file en la versión de esquema 16, agrupada por bloque, con su tipo, defecto, requisito y significado de `agent-schema.json` en v1.149.0.

El esquema se titula Docker Agent Configuration, y la copia fijada es el archivo en el tag v1.149.0, commit bf4169cdd31229d52385410c52c3dcc59b497858 {{schema Docker Agent Configuration}}. Su enum `version` va de `"0"` a `"16"`, así que `"16"` es la forma actual {{schema version}}. El nivel superior y cada bloque de abajo fijan `additionalProperties` en `false`, así que una clave desconocida falla la carga. La única clave requerida de nivel superior es `agents` {{schema agents}}. Requerida dice si el esquema lista la clave bajo `required`. Defecto es el valor `default` del esquema, y `none` significa que el esquema no afirma ninguno.

## Claves de nivel superior

Las 16 claves vienen del objeto `properties` raíz {{schema properties}}. La página de docs `configuration/overview` explica los bloques reutilizables `mcps`, `rag`, `commands`, `skills` y `toolsets`.

| Clave | Tipo | Defecto | Requerida | Significado |
|---|---|---|---|---|
| `version` | string, `"0"` a `"16"` | none | no | Versión de la configuración |
| `providers` | mapa de ProviderConfig | none | no | Defectos de provider reutilizables: `base_url`, `token_key`, `api_type` |
| `agents` | mapa de AgentConfig | none | sí | Los agentes. Se requiere al menos uno |
| `models` | mapa de ModelConfig | none | no | Configuraciones de modelo con nombre |
| `mcps` | mapa de MCPToolset | none | no | Definiciones de servidor MCP reutilizables, referidas por nombre desde un toolset |
| `rag` | mapa de RAGToolset | none | no | Definiciones de fuente RAG reutilizables |
| `commands` | mapa de Commands | none | no | Grupos de comandos con nombre, fusionados con `use_commands` |
| `skills` | mapa de SkillsConfig | none | no | Grupos de skills con nombre, fusionados con `use_skills` |
| `toolsets` | mapa de Toolset | none | no | Definiciones de toolset con nombre, agregadas con `use_toolsets` |
| `metadata` | Metadata | none | no | Autor, licencia, readme, descripción, versión, tags |
| `permissions` | PermissionsConfig | none | no | Patrones de aprobación de herramientas para todo el archivo |
| `runtime` | RuntimeDefaults | none | no | Defectos de ejecución que quiere el autor. Ganan las flags de la CLI y las configuraciones de usuario |
| `budget` | BudgetConfig | none | no | Techos para una ejecución, compartidos por cada sub-sesión dentro de él |
| `budgets` | mapa de BudgetConfig | none | no | Presupuestos con nombre. Los agentes que comparten nombre comparten un techo |
| `flavors` | mapa de objeto o null | none | no | Parches YAML con nombre aplicados con `--flavor`, con reglas JSON Merge Patch, `key+` agrega, `key-` elimina |
| `evaluators` | mapa de EvaluatorConfig | none | no | Evaluaciones con nombre respaldadas por provider para `tool_guard` y hooks de routing |

## Claves bajo agents

Cada clave de un agente viene de `AgentConfig` {{schema AgentConfig}}. La página de docs `configuration/agents` las explica, `configuration/structured-output` cubre `structured_output`, y `features/harnesses` cubre `harness`.

| Clave | Tipo | Defecto | Requerida | Significado |
|---|---|---|---|---|
| `model` | string | none | no | Un nombre de modelo de `models` o `provider/model` |
| `fallback` | FallbackConfig: `models` (array), `retries` (defecto `2`), `cooldown` (defecto `1m`) | none | no | Modelos probados en orden cuando el principal falla, con reglas de reintento y cool-down |
| `description` | string | none | no | Descripción del agente |
| `welcome_message` | string | none | no | Mensaje mostrado cuando el agente arranca |
| `toolsets` | array de Toolset | none | no | Los toolsets del agente |
| `instruction` | string o array de strings | none | no | El prompt de sistema. Una lista se une con líneas en blanco |
| `instruction_file` | string o array de strings | none | no | Archivos, relativos al archivo de config, cuyo contenido es la instrucción. Exclusivo con `instruction` |
| `harness` | HarnessConfig: `type` (requerido, `claude-code`, `codex`, `pi`, `opencode`), `model`, `effort`, `agent`, `thinking` | none | no | Un CLI de código externo que ejecuta al agente en lugar de un provider de modelo |
| `code_mode_tools` | boolean | none | no | Expone una herramienta que llama a las otras a través de JavaScript |
| `sub_agents` | array de strings | none | no | Agentes a los que el padre delega con `transfer_task`: nombres locales, referencias OCI o `name:reference` |
| `handoffs` | array de strings | none | no | Agentes que pueden recibir toda la conversación |
| `force_handoff` | string | none | no | El agente que siempre recibe la conversación después de una respuesta final |
| `routing` | AgentRouting: `allowed_agents` (requerido), `default_agent` | none | no | Los agentes que un hook de routing puede seleccionar, y el que se usa cuando un evaluator está incierto |
| `add_date` | boolean | none | no | Agrega la fecha al contexto |
| `add_environment_info` | boolean | none | no | Agrega cwd, git, OS y arch al contexto |
| `readonly` | boolean | none | no | Conserva solo herramientas con anotación de solo lectura en cada toolset |
| `safety` | `strict`, `balanced`, `restricted`, `autonomous` | none | no | Modo de seguridad por defecto de las sesiones nuevas en este agente, por debajo de cualquier elección de usuario |
| `redact_secrets` | boolean | `true` | no | Instala el builtin `redact_secrets` en la entrada de herramienta, la entrada de modelo y la salida de herramienta |
| `max_iterations` | integer | none | no | Iteraciones máximas del bucle |
| `budgets` | array de strings | none | no | Nombres de `budgets` de nivel superior contra los que gasta este agente |
| `max_consecutive_tool_calls` | integer | `0`, que significa `5` | no | Llamadas a herramienta idénticas seguidas antes de que el agente se detenga |
| `max_old_tool_call_tokens` | integer | none, truncado apagado | no | Tokens conservados de argumentos y resultados de herramientas antiguas. `-1` apaga el truncado |
| `max_tool_result_tokens` | integer | none | no | Tokens conservados de cada resultado de herramienta, cortados por en medio hacia afuera |
| `num_history_items` | integer | none | no | Elementos de historia a conservar |
| `session_compaction` | boolean | `true` | no | Compacta la sesión en el umbral y tras un desborde de contexto |
| `compaction_threshold` | number | `0.9` | no | Fracción de la ventana de contexto que inicia la compactación. Gana el valor del modelo |
| `compaction_model` | string | none | no | Modelo que escribe el resumen. Máxima prioridad de los tres niveles |
| `add_prompt_files` | array de strings | none | no | Archivos de prompt, como `AGENTS.md`, agregados al contexto |
| `add_prompt_files_depth` | integer | `0` | no | Niveles debajo del directorio de trabajo en los que se listan por path los mismos nombres de archivo |
| `commands` | objeto o array | none | no | Prompts con nombre para comandos slash |
| `structured_output` | objeto: `name`, `description`, `schema`, `strict` | none | no | Un JSON schema que restringe la respuesta, nativo en OpenAI y Gemini |
| `add_description_parameter` | boolean | none | no | Agrega un parámetro `description` a cada llamada a herramienta |
| `hooks` | HooksConfig | none | no | Hooks de ciclo de vida de este agente |
| `cache` | CacheConfig: `enabled` (defecto `false`), `case_sensitive` (`false`), `trim_spaces` (`false`), `path` | none | no | Reproduce la respuesta anterior a la misma pregunta |
| `skills` | boolean o array | none | no | `true` carga cada skill descubierta. Una lista mezcla fuentes, nombres y skills inline |
| `use_commands` | array de strings | none | no | Grupos de comandos de nivel superior a fusionar |
| `use_skills` | array de strings | none | no | Grupos de skills de nivel superior a fusionar |
| `use_toolsets` | array de strings | none | no | Toolsets de nivel superior a agregar después de los inline |

Una skill inline bajo `skills` tiene `name`, `description` e `instructions` como claves requeridas, más `context: fork`, `model`, `allowed_tools` y `toolsets` {{schema InlineSkill}}. Un comando bajo `commands` es una cadena, o un objeto con `description`, `instruction`, `agent` y `url` {{schema CommandConfig}}.

## Claves bajo models

Cada clave viene de `ModelConfig` {{schema ModelConfig}}. La página de docs `configuration/models` las explica, y `configuration/routing` cubre `routing`.

| Clave | Tipo | Defecto | Requerida | Significado |
|---|---|---|---|---|
| `provider` | string | none | no en el esquema, sí en las docs salvo que esté fijado `first_available` | El id de provider, como `openai`, `anthropic`, `dmr` |
| `model` | string | none | no en el esquema, sí en las docs | El nombre del modelo |
| `description` | string | none | no | Un resumen humano, no enviado al modelo |
| `temperature` | number | none | no | Temperatura de muestreo |
| `max_tokens` | integer | none | no | Tokens de salida máximos por respuesta, no la ventana de contexto |
| `top_p` | number | none | no | Muestreo top-p |
| `frequency_penalty` | number | none | no | Penalidad de frecuencia |
| `presence_penalty` | number | none | no | Penalidad de presencia |
| `base_url` | string | none | no | La URL base de la API, con sustitución `${env.VAR}` |
| `parallel_tool_calls` | boolean | none | no | Permite llamadas a herramienta paralelas |
| `token_key` | string | none | no | Variable de entorno que guarda el token |
| `bypass_models_gateway` | boolean | none | no | Conecta al provider directamente incluso cuando haya un models gateway fijado |
| `provider_opts` | objeto | none | no | Opciones de provider. Para `dmr`: `runtime_flags`, `context_size`, `keep_alive`, y más en [R.6](#s-ref-providers-and-models) |
| `track_usage` | boolean | none | no | Rastrea el uso |
| `thinking_budget` | string o integer | none | no | Esfuerzo de razonamiento o presupuesto de tokens, en las formas que lista [R.6](#s-ref-providers-and-models) |
| `task_budget` | integer u objeto | none | no | Presupuesto total de tokens de una tarea, enviado a Anthropic como `output_config.task_budget` |
| `routing` | array de RoutingRule: `model`, `examples` (ambas requeridas) | none | no | Reglas que eligen un modelo a partir de frases de ejemplo. Este modelo se convierte en el router |
| `auth` | AuthConfig: `type` (requerido, `workload_identity_federation`), `workload_identity_federation` | none | no | Un esquema no-API-key que gana sobre la vía del provider |
| `first_available` | array de strings | none | no | Candidatos en orden de prioridad. Se usa el primero con credenciales. Exclusivo con las otras claves |
| `title_model` | string | none | no | Modelo que escribe títulos de sesión |
| `compaction_model` | string | none | no | Modelo que escribe resúmenes de compactación |
| `compaction_threshold` | number | `0.9` | no | Umbral de compactación para agentes en este modelo |
| `capabilities` | CapabilitiesConfig: `image`, `pdf`, `audio`, `video` | none | no | Capacidades de adjunto, cuando el catálogo models.dev está equivocado o callado |
| `output_capabilities` | OutputCapabilitiesConfig: `image` | none | no | Si el modelo puede generar imágenes |
| `cost` | CostConfig: `input`, `output`, `cache_read`, `cache_write`, USD por millón de tokens | none | no | Precios que sobrescriben el catálogo |

## Claves bajo providers

Cada clave viene de `ProviderConfig` {{schema ProviderConfig}}. La página de docs `providers/custom` las explica.

| Clave | Tipo | Defecto | Requerida | Significado |
|---|---|---|---|---|
| `provider` | string | `openai` cuando no se fija | no | El tipo subyacente: `openai`, `anthropic`, `google`, `amazon-bedrock`, `dmr`, o un alias integrado |
| `api_type` | `openai_chatcompletions`, `openai_responses` | `openai_chatcompletions` en el esquema, dependiente del modelo en las docs | no | El esquema API de un provider compatible con OpenAI |
| `base_url` | string | none | no | El endpoint, requerido para providers compatibles con OpenAI, con sustitución `${env.VAR}` |
| `token_key` | string | none | no | Variable de entorno que guarda el token |
| `unload_api` | string | none | no | Path o URL del endpoint de descarga del modelo, usado por el builtin `unload` |
| `temperature` | number | none | no | Temperatura por defecto |
| `max_tokens` | integer | none | no | Tokens de salida por defecto |
| `top_p` | number | none | no | Top-p por defecto |
| `frequency_penalty` | number | none | no | Penalidad de frecuencia por defecto |
| `presence_penalty` | number | none | no | Penalidad de presencia por defecto |
| `parallel_tool_calls` | boolean | none | no | Defecto para llamadas a herramienta paralelas |
| `provider_opts` | objeto | none | no | Opciones de provider pasadas al cliente |
| `track_usage` | boolean | none | no | Rastreo de uso por defecto |
| `thinking_budget` | integer o string | none | no | Presupuesto de razonamiento por defecto |
| `task_budget` | integer u objeto | none | no | Presupuesto de tarea por defecto |
| `auth` | AuthConfig | none | no | Un esquema no-API-key |
| `compaction_model` | string | none | no | Modelo de compactación por defecto, el más bajo de los tres niveles |

El bloque de federación bajo `auth` requiere `federation_rule_id` (prefijo `fdrl_`), `organization_id` e `identity_token`, y acepta `service_account_id` {{schema FederationAuthConfig}}. La fuente del token tiene `file`, `env`, `command`, `url`, `headers` y `response_field` {{schema IdentityTokenSourceConfig}}.

## Claves bajo toolsets

Cada clave de una entrada de toolset viene de `Toolset` {{schema Toolset}}. La página de docs `configuration/tools` explica las claves compartidas, y [R.5](#s-ref-toolsets) dice qué tipo usa cuál.

| Clave | Tipo | Defecto | Requerida | Significado |
|---|---|---|---|---|
| `type` | uno de 27 nombres | none | no en el esquema | El tipo de toolset |
| `instruction` | string | none | no | Reemplaza las instrucciones integradas, o las extiende con `{ORIGINAL_INSTRUCTIONS}` |
| `toon` | string | none | no | Expresiones regulares separadas por coma de herramientas cuyo output JSON se re-encodea como TOON |
| `readonly` | boolean | none | no | Conserva solo herramientas con anotación de solo lectura |
| `model` | string | none | no | Modelo para el turno que procesa resultados de este toolset |
| `ref` | string | none | no | `docker:<name>` o un nombre de `mcps` |
| `config` | cualquiera | none | no | Configuración específica de la herramienta |
| `command` | string | none | no | Comando de un servidor MCP o LSP stdio |
| `remote` | Remote: `url` (requerido), `transport_type`, `headers`, `oauth` | none | no | Un servidor MCP remoto |
| `args` | array de strings | none | no | Argumentos del comando |
| `tools` | array de strings | none | no | Lista de allow de nombres de herramienta |
| `env` | mapa de strings | none | no | Variables de entorno |
| `shared` | boolean | none | no | Comparte el estado de la herramienta entre agentes, para `think` y `todo` |
| `path` | string | none | no | Path de almacenamiento de `memory` o `tasks` |
| `shell` | objeto | none | no | Definiciones de script de `script`: `cmd`, `description`, `args`, `required`, `env`, `working_dir` |
| `post_edit` | array de PostEditConfig: `path`, `cmd` (ambos requeridos) | none | no | Comandos tras una edición de `filesystem` o `file` |
| `api_config` | ApiConfig: `name`, `endpoint`, `method` (requerido), `instruction`, `headers`, `args`, `required`, `output_schema` | none | no | La herramienta HTTP de `api` |
| `webhook_config` | WebhookConfig: `url` (requerido), `provider`, `headers`, `chat_id` | none | no | El destino de `webhook` |
| `rag_config` | RAGConfig: `strategies` (requerido), `tool`, `docs`, `respect_vcs` (defecto `true`), `indexing_timeout`, `results` | none | no | Las fuentes y estrategias de `rag` |
| `ignore_vcs` | boolean | `true` | no | Excluye patrones `.git` y `.gitignore` de operaciones de filesystem |
| `allow_list` | array de strings | none | no | Directorios a los que las herramientas de archivo pueden llegar |
| `deny_list` | array de strings | none | no | Directorios a los que las herramientas de archivo no pueden llegar. Gana sobre `allow_list` |
| `defer` | boolean o array | none | no | Carga herramientas bajo demanda a través de `search_tool` y `add_tool` |
| `timeout` | integer | `30` cuando se omite | no | Timeout HTTP en segundos para `fetch`, `api`, `openapi` |
| `max_output_bytes` | integer | `30000` | no | Corte de texto del output de `openapi`. `0` lo apaga |
| `escape_html` | boolean | `false` | no | Escape HTML heredado en resultados `fetch` de múltiples URLs |
| `allowed_domains` | array de strings | none | no | Hosts a los que `fetch` puede llegar |
| `blocked_domains` | array de strings | none | no | Hosts a los que `fetch` no puede llegar. Exclusivo con `allowed_domains` |
| `allow_private_ips` | boolean | none | no | Permite direcciones no públicas para `fetch`, `api`, `openapi`, `a2a` y `mcp` remoto |
| `sudo_askpass` | boolean | none | no | Pregunta una contraseña sudo por la UI del host, para `shell` |
| `recall` | boolean | none | no | Expone un parámetro `recall` en `run_background_job` |
| `url` | string | none | no | URL de `a2a`, `openapi` u `open_url` |
| `headers` | mapa de strings | none | no | Headers HTTP para `openapi`, `a2a` y `fetch` |
| `name` | string | none | no | Nombre de herramienta de `a2a` |
| `file_types` | array de strings | none | no | Extensiones que maneja un servidor `lsp` |
| `allowed_servers` | array de strings | none | no | Ids de servidor del catálogo que ofrece `mcp_catalog` |
| `blocked_servers` | array de strings | none | no | Ids de servidor del catálogo eliminados de la oferta |
| `models` | array de strings | none | no | Modelos que `model_picker` puede elegir |
| `version` | string | none | no | `owner/repo@version` para auto-instalación, o `false` para apagarla |
| `working_dir` | string | none | no | Directorio de trabajo de un subprocess `mcp` o `lsp` |
| `lifecycle` | Lifecycle: `profile` (`resilient`, `strict`, `best-effort`), `required`, `startup_timeout`, `call_timeout`, `restart`, `max_restarts`, `backoff` | none | no | Las reglas supervisor de un toolset `mcp` o `lsp` |

Una entrada reutilizable bajo `mcps` tiene `command`, `args`, `ref`, `remote`, `config`, `version`, `env`, `tools`, `instruction`, `name`, `defer`, `working_dir` y `lifecycle` {{schema MCPToolset}}. Un bloque OAuth bajo `remote` tiene `clientId`, `clientSecret`, `callbackPort`, `scopes` y `callbackRedirectURL` {{schema RemoteOAuthConfig}}.

## Claves bajo permissions

Las tres claves vienen de `PermissionsConfig` {{schema PermissionsConfig}}, y la página de docs `configuration/permissions` da la gramática de patrones.

| Clave | Tipo | Defecto | Requerida | Significado |
|---|---|---|---|---|
| `allow` | array de strings | none | no | Patrones aprobados sin confirmación, como `read_*` o `shell:cmd=ls*` |
| `ask` | array de strings | none | no | Patrones que siempre preguntan, incluso para herramientas de solo lectura |
| `deny` | array de strings | none | no | Patrones siempre rechazados. Ganan sobre `allow` |

## Claves bajo hooks

Los eventos vienen de `HooksConfig` {{schema HooksConfig}}, y la página de docs `configuration/hooks` explica cada uno. Cada evento guarda un array. Los eventos de matcher guardan entradas `HookMatcherConfig` con `matcher`, `hooks` (requerido) y `preempt_yolo` {{schema HookMatcherConfig}}. Los otros eventos guardan definiciones de hook directamente.

| Evento | Entradas | Cuándo corre |
|---|---|---|
| `prompt_file_guard` | definiciones | Antes de almacenar o usar un archivo de prompt cargado. Cada hook debe aprobar |
| `skill_content_guard` | definiciones | Antes de expandir texto crudo de skill. Cada hook debe aprobar |
| `pre_tool_use` | matchers | Antes de que una herramienta corra. Puede permitir, denegar o modificar |
| `post_tool_use` | matchers | Después de que una herramienta termina, con su respuesta |
| `permission_request` | matchers | Antes de pedirle al usuario aprobar una llamada |
| `session_start` | definiciones | Cuando comienza una sesión |
| `user_prompt_submit` | definiciones | Una vez por mensaje de usuario, antes de la primera llamada al modelo |
| `user_steering_messages_submit` | definiciones | Cuando se agregan mensajes en cola a mitad de turno |
| `user_followup_submit` | definiciones | Cuando un mensaje de seguimiento inicia un turno nuevo |
| `turn_start` | definiciones | Al inicio de cada llamada al modelo, con contexto transitorio |
| `turn_end` | definiciones | Cuando un turno termina, por cualquier motivo |
| `before_llm_call` | definiciones | Justo antes de cada llamada al modelo |
| `after_llm_call` | definiciones | Después de cada llamada al modelo exitosa |
| `session_end` | definiciones | Cuando una sesión termina |
| `pre_compact` | definiciones | Antes de compactar la transcripción |
| `subagent_stop` | definiciones | Cuando un subagente termina |
| `on_user_input` | definiciones | Cuando el agente necesita entrada de usuario |
| `stop` | definiciones | Cuando el modelo termina de responder |
| `notification` | definiciones | Cuando el agente envía un error o advertencia |
| `on_error` | definiciones | Cuando un turno choca con un error |
| `on_max_iterations` | definiciones | Cuando se alcanza `max_iterations` |
| `on_agent_switch` | definiciones | Cuando cambia el agente activo |
| `on_session_resume` | definiciones | Cuando el usuario deja que la ejecución continúe más allá de `max_iterations` |
| `on_tool_approval_decision` | definiciones | Después de que la cadena de aprobación decide, antes de que la llamada corra o se registre la denegación |
| `before_compaction` | definiciones | Inmediatamente antes de una compactación. Puede vetarla |
| `after_compaction` | definiciones | Después de una compactación exitosa |
| `tool_response_transform` | matchers | Entre la ejecución de una herramienta y el registro de su respuesta. Puede reescribir el output |
| `tool_input_transform` | matchers | Antes de cada llamada a herramienta, por delante de la aprobación. Puede parchear los argumentos |
| `tool_guard` | matchers | Después de la transformación de entrada y antes de la aprobación. Ningún modo de seguridad la evita |
| `before_agent_run` | definiciones de routing | Una vez por activación de agente. Puede rutear a otro agente |
| `after_agent_complete` | definiciones de routing | Después de que un agente completa. Puede rutear a otro agente |
| `worktree_create` | definiciones | Una vez, después de que `--worktree` crea un worktree |

Una definición de hook viene de `HookDefinition` {{schema HookDefinition}}.

| Clave | Tipo | Defecto | Requerida | Significado |
|---|---|---|---|---|
| `type` | `command`, `builtin`, `model`, `evaluator` | none | sí | Qué corre: un comando shell, una función in-process con nombre, un modelo o un evaluator |
| `command` | string | none | no | El comando shell o el nombre del builtin |
| `args` | array de strings | none | no | Argumentos para el handler |
| `name` | string | none | no | Un nombre para logs y eventos |
| `timeout` | integer | `60` | no | Segundos antes de que el hook se corte |
| `env` | mapa de strings | none | no | Entorno solo para este hook |
| `working_dir` | string | none | no | Directorio de trabajo de este hook |
| `on_error` | `warn`, `ignore`, `block` | `warn` | no | Qué hace un error, timeout o mal output. `pre_tool_use` y `tool_guard` siempre fallan cerrados |
| `strict_output` | boolean | `false` | no | Requiere un objeto JSON y rechaza campos desconocidos |
| `model` | string | none | no | El `provider/model` de un hook `model` |
| `prompt` | string | none | no | La plantilla Go que renderiza un hook `model` |
| `schema` | string | none | no | `pre_tool_use_decision` convierte la respuesta del modelo en un veredicto |
| `system_prompt` | string | none | no | Un mensaje de sistema literal para un hook `model` |
| `evaluator` | string | none | no | El evaluator de nivel superior de un hook `evaluator` |
| `evaluator_policy` | EvaluatorPolicy: `decisions`, `min_probability`, `fallback` (todos requeridos) | none | no | Cómo un veredicto de evaluator se mapea a una decisión de guard |
| `routing_policy` | RoutingPolicy: `routes`, `min_probability` (ambos requeridos) | none | no | Cómo una elección del evaluator se mapea a un agente |

La descripción de `type` nombra 17 builtins {{schema HookDefinition}}. Son `add_context`, `add_date`, `add_environment_info`, `add_prompt_files`, `add_git_status`, `add_git_diff`, `add_directory_listing`, `add_user_info`, `add_recent_commits`, `max_iterations`, `redact_secrets`, `transform_json`, `limit_large_tool_results`, `safer_shell`, `http_post`, `snapshot` y `unload`.

## Claves bajo runtime, budget, metadata y evaluators

| Bloque | Clave | Tipo | Defecto | Requerida | Significado |
|---|---|---|---|---|---|
| `runtime` | `sandbox` | boolean | none | no | Corre en una sandbox por defecto, como hace `--sandbox` {{schema RuntimeDefaults}} |
| `runtime` | `network_allowlist` | array de strings | none | no | Hosts agregados a la lista de allow de la sandbox, `host` o `host:port` |
| `runtime` | `safety` | uno de cuatro modos | none | no | Modo de seguridad por defecto del archivo, por debajo de un `safety` por agente |
| `budget` | `max_cost` | number | none | no | USD máximo por ejecución, contando solo respuestas con precio {{schema BudgetConfig}} |
| `budget` | `max_tokens` | integer | none | no | Tokens de entrada más salida máximos a lo largo de la ejecución |
| `budget` | `max_time` | string | none | no | Suma máxima de duraciones de turno, como una Go duration |
| `metadata` | `author`, `license`, `readme`, `description`, `version`, `tags` | strings, `tags` un array | none | no | Campos descriptivos. `version` se usa para publicar en OCI {{schema Metadata}} |
| `evaluators` | `provider`, `model`, `type`, `instructions` | strings, `type` uno de `boolean`, `choice`, `score` | none | sí | Una evaluación con nombre en el backend Decisions de `typesafe` u `openai` {{schema EvaluatorConfig}} |
| `evaluators` | `base_url`, `endpoint`, `token_key`, `bypass_models_gateway`, `choices`, `levels`, `timeout`, `cost` | mixto | `timeout` 10s en la descripción | no | Endpoint, credencial y forma de salida del evaluator |

Las páginas de docs `configuration/budget` y `configuration/flavors` explican `budget` y `flavors` con ejemplos.

Sources: research/sources/agent-schema.json at tag v1.149.0 (root `properties`, and the definitions `AgentConfig`, `ModelConfig`, `ProviderConfig`, `AuthConfig`, `FederationAuthConfig`, `IdentityTokenSourceConfig`, `Toolset`, `MCPToolset`, `Remote`, `RemoteOAuthConfig`, `PostEditConfig`, `ApiConfig`, `WebhookConfig`, `RAGConfig`, `Lifecycle`, `PermissionsConfig`, `HooksConfig`, `HookMatcherConfig`, `HookDefinition`, `RuntimeDefaults`, `BudgetConfig`, `Metadata`, `EvaluatorConfig`, `EvaluatorPolicy`, `AgentRouting`, `RoutingPolicy`, `RoutingRule`, `FallbackConfig`, `CacheConfig`, `CapabilitiesConfig`, `OutputCapabilitiesConfig`, `CostConfig`, `HarnessConfig`, `InlineSkill`, `CommandConfig`); research/sources/docs-docker-agent.md (pages configuration/overview, configuration/agents, configuration/models, providers/custom, configuration/tools, configuration/permissions, configuration/hooks, configuration/budget, configuration/flavors, configuration/routing); research/sources/README.md (the pin of the schema copy)