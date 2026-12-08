# Glosario e índice de figuras

> Cada término de abajo tiene un solo significado a lo largo del manual y nombra la sección que lo define, y el índice lista cada figura por la afirmación que hace.

Cada término se define una sola vez, en la sección que nombra la última columna, con las fuentes que esa sección cita. Los significados de abajo vienen del help text, el esquema, la especificación del kit y las docs que lista la referencia de fuentes.

## Glosario

| Término | Significado en este manual | Definido en |
|---|---|---|
| Agent | Una entrada bajo `agents`, con un modelo, una instrucción, toolsets y subagentes opcionales | [5.2](#s-agents-models-and-providers) |
| Agent file | El archivo YAML o HCL que `docker-agent run` carga, titulado Docker Agent Configuration en el esquema: `agents`, `models`, `providers`, `toolsets` y las reglas entre ellos | [5.2](#s-agents-models-and-providers) |
| Alloy | Una referencia de modelo de dos modelos con una coma entre ellos, `a,b`, entre los que el runtime alterna en una conversación | [5.2](#s-agents-models-and-providers) |
| Attestation | Una declaración firmada adjunta a un artifact: la procedencia SLSA de un kit, o la declaración de publicación DSSE de un agente compartido | [4.3](#s-sbx-kit-pack-push-sign-and-verify) y [6.4](#s-share-push-and-share-pull) |
| Audit record | Una línea JSONL que el daemon escribe por cada decisión bajo el directorio auditkit, rotada por tiempo, conteo y tamaño | [7.2](#s-org-policies-profiles-and-the-audit-log) |
| Background agent | Un subagente iniciado por `run_background_agent` que corre mientras el padre continúa | [sub_agents, transfer_task y background_agents](#s-sub-agents-transfer-task-and-background-agents) |
| Binding | Un registro en `credentials.yaml` del mecanismo de credencial y los dominios aprobados para un servicio | [3.5](#s-sbx-secret-set-import-and-set-custom) |
| Capability | Una petición tipada y versionada que un kit hace del host, `com.docker.sandbox/<name>@N`, respondida como concedida, rechazada o con prompt | [4.2](#s-com-docker-sandbox-capabilities) |
| Cassette | El archivo que `--record` escribe con las interacciones de la API del modelo de un run, y que `--fake` reproduce | [5.1](#s-docker-agent-run-new-and-doctor) |
| Clone mode | El modo de workspace `--clone`: el repositorio del host se monta de solo lectura en `/run/sandbox/source` y el agente trabaja sobre un clon privado, cuyos commits regresan por el remote `sandbox-<name>` | [3.2](#s-clone-and-run-sandbox-source) |
| Cloud sandbox | Una sandbox corrida por `sbx --cloud` en la infraestructura de cómputo de Docker, sin workspace del host, con una forma y un TTL | [7.1](#s-sbx-cloud-run-move-and-ttl) |
| Delegation | La herramienta `transfer_task`: el padre envía una tarea a un subagente, que corre en una sub-sesión y devuelve un resultado | [sub_agents, transfer_task y background_agents](#s-sub-agents-transfer-task-and-background-agents) |
| Environment file | `sbxenv.yaml`, que declara el agente, los kits, el workspace, los secretos, los puertos, los servidores MCP y los comandos del host de una sandbox | [4.4](#s-sbxenv-yaml-and-sbx-env-plan) |
| Environment plan | La lista de todo lo que aplicarlo configuraría un archivo de entorno, impresa por `sbx env plan` y aprobada antes de que `create` o `run` actúen | [4.4](#s-sbxenv-yaml-and-sbx-env-plan) |
| Eval | Una sesión guardada que `docker-agent eval` reproduce en un contenedor y puntúa | [5.6](#s-session-db-sessions-diff-and-eval) |
| Flavor | Un parche YAML con nombre bajo `flavors`, aplicado con `--flavor` antes de parsear el archivo | [5.2](#s-agents-models-and-providers) |
| Forward proxy | El proxy del host por el que pasan las peticiones HTTP y HTTPS de una sandbox. Aplica la política e inyecta credenciales | [3.4](#s-sbx-policy-log-and-the-proxy) |
| Gateway | El único endpoint MCP que ve una sandbox, servido en el host, por el que se alcanza cada servidor registrado. El gateway del Toolkit y el gateway hospedado son cosas separadas con el mismo nombre | [3.6](#s-sbx-mcp-add-load-and-static-mcp) |
| Governance profile | Un perfil nombrado de políticas de gobernanza remotas, asignado a una sandbox con `--profile` | [7.2](#s-org-policies-profiles-and-the-audit-log) |
| `handoff` | La herramienta que inyecta `handoffs:`. Mueve toda la conversación a otro agente en la misma sesión, y el agente anterior sale del bucle | [sub_agents, transfer_task y background_agents](#s-sub-agents-transfer-task-and-background-agents) |
| Harness | Un CLI de código externo, `claude-code`, `codex`, `pi` u `opencode`, que ejecuta un agente en lugar de un provider de modelo | [5.1](#s-docker-agent-run-new-and-doctor) |
| Hook | Un comando, builtin, modelo o evaluator que corre en uno de los 33 eventos de ciclo de vida de un agente | [5.5](#s-permissions-safety-and-hooks) |
| Kit | Una imagen OCI cuyo manifest lleva sus declaraciones en la anotación `vnd.docker.sandbox.kit.descriptor`. Para los comandos `sbx kit`, un artifact v1 o v2 con un `spec.yaml` | [4.1](#s-syntax-docker-sandbox-kit-3-and-kit-yaml) |
| Kit argument | Un valor para un argumento que declara un kit, dado como `--kit-arg name=value` | [4.1](#s-syntax-docker-sandbox-kit-3-and-kit-yaml) |
| Kit set | Un descriptor `kind: set` que lista kits y nunca se publica | [4.1](#s-syntax-docker-sandbox-kit-3-and-kit-yaml) |
| Mixin | Un kit de `kind: mixin`: una superposición sobre el sistema de archivos de una workload, cero o más por composición | [4.1](#s-syntax-docker-sandbox-kit-3-and-kit-yaml) |
| Model reference | `provider/model`, un nombre de `models`, `auto`, un alloy o una lista `first_available` | [5.2](#s-agents-models-and-providers) |
| Models gateway | Una dirección fijada con `--models-gateway` por la que se enruta el tráfico de modelo, con un token de Docker | [R.6](#s-ref-providers-and-models) |
| Permission rule | Un patrón `allow`, `ask` o `deny` sobre un nombre de herramienta y sus argumentos, evaluado deny, luego allow, luego ask | [5.5](#s-permissions-safety-and-hooks) |
| Policy | Un conjunto de reglas que controla a qué pueden llegar las sandboxes. Las reglas locales aplican a todas las sandboxes o a una | [3.3](#s-sbx-policy-init-allow-deny-and-check-network) |
| Policy scope | `global`, todas las sandboxes, o `local`, una sandbox nombrada con `--sandbox` | [3.3](#s-sbx-policy-init-allow-deny-and-check-network) |
| Preset | `allow-all`, `balanced` o `deny-all`, elegido una sola vez con `sbx policy init` | [3.3](#s-sbx-policy-init-allow-deny-and-check-network) |
| Provider | Una API de modelo que docker-agent conoce por id, como `anthropic` o `dmr`, o una entrada bajo `providers` con su propia URL base | [5.2](#s-agents-models-and-providers) |
| Proxy type | La columna `PROXY` de `sbx policy log`: `forward`, `forward-bypass`, `transparent`, `network` o `browser-open` | [3.4](#s-sbx-policy-log-and-the-proxy) |
| Proxy-managed | Una credencial cuyo valor real se queda en el host mientras el proxy intercambia su sentinel en las peticiones salientes. También el valor sentinel literal `proxy-managed` | [3.5](#s-sbx-secret-set-import-and-set-custom) |
| Rule | Una entrada allow o deny de una política, con un `RULE_ID`, un patrón de recurso y un protocolo | [3.3](#s-sbx-policy-init-allow-deny-and-check-network) |
| Safety mode | `strict`, `balanced`, `restricted` o `autonomous`: qué hace el runtime con una llamada a herramienta que ninguna regla de permisos emparejó | [5.5](#s-permissions-safety-and-hooks) |
| Sandbox | Una microVM con su propio kernel y un Docker Engine privado, en la que el agente corre como contenedor. Tiene un nombre, un workspace, una plantilla y un ciclo de vida | [2.1](#s-sbx-run-create-stop-and-rm) |
| `sandboxd` | El daemon del host que posee toda sandbox local, alcanzado por un socket Unix | [2.4](#s-sandboxd-diagnose-and-reset) |
| Secret | Un valor que `sbx secret set` guarda en el keychain del host para uno de 13 servicios, un host personalizado o un registry. Nunca entra a la sandbox | [3.5](#s-sbx-secret-set-import-and-set-custom) |
| Sentinel | El valor placeholder que ve el agente en lugar de un secreto, como `proxy-managed` | [3.5](#s-sbx-secret-set-import-and-set-custom) |
| Session | El registro de una conversación en `session.db`: cada mensaje, llamada a herramienta, run de subagente y costo | [5.6](#s-session-db-sessions-diff-and-eval) |
| Shape | Un tamaño de nube facturable, `micro`, `small`, `medium`, `large` o `xl`, de 1 vCPU y 2048 MiB a 16 vCPU y 32768 MiB | [7.1](#s-sbx-cloud-run-move-and-ttl) |
| Skills store | El directorio compartido de skills `SKILL.md` que sbx linkea en cada sandbox, de solo lectura por defecto | [4.5](#s-sbx-skills-add-and-skills-true) |
| Static set | Los servidores MCP fijados en la creación con `--static-mcp`, en oposición a servidores adjuntados después con `sbx mcp load` | [3.6](#s-sbx-mcp-add-load-and-static-mcp) |
| Sub-agent | Un agente listado en `sub_agents` al que el padre delega con `transfer_task` | [sub_agents, transfer_task y background_agents](#s-sub-agents-transfer-task-and-background-agents) |
| Template | Una imagen de contenedor desde la que arranca una sandbox: la imagen por defecto `docker/sandbox-templates:<agent>`, un snapshot guardado o un tar cargado | [2.3](#s-sbx-template-save-and-load) |
| Toolset | Una entrada bajo `toolsets` con un `type` de los 27 tipos integrados, que le da al agente un conjunto de herramientas | [5.3](#s-toolsets-and-mcps) |
| Transparent proxy | El proxy del host que intercepta tráfico TCP distinto de HTTP y HTTPS. Aplica la política e inyecta nada | [3.4](#s-sbx-policy-log-and-the-proxy) |
| TTL | El time-to-live de una sandbox en la nube, 1 hora por defecto, bajo un techo de 24 horas desde la creación | [7.1](#s-sbx-cloud-run-move-and-ttl) |
| Workload | Un kit de `kind: workload`: el sistema de archivos raíz con entrypoint, cmd, env, user y workdir, exactamente uno por composición | [4.1](#s-syntax-docker-sandbox-kit-3-and-kit-yaml) |
| Workspace | El directorio del host que una sandbox monta en el mismo path absoluto, de lectura y escritura por defecto, con paths extra marcados `:ro` | [2.1](#s-sbx-run-create-stop-and-rm) |

## Índice de figuras

Cada número enlaza a su figura, y la afirmación es la oración en negrita que abre el caption.

```figure-index
```

Sources: the definition paragraphs of sections 2.1 to 7.2 as research/plan.md plans them; research/sources/help-sbx.md (`sbx create claude`, `sbx template`, `sbx kit`, `sbx policy`, `sbx policy init`, `sbx policy allow network`, `sbx policy log`, `sbx secret`, `sbx secret set-custom`, `sbx mcp ls`, `sbx run`, `sbx template load`, `sbx ttl`, `sbx policy profile`, `sbx daemon status`, `sbx skills`); research/sources/help-docker-agent.md (`run`, `eval`, `serve`); research/sources/agent-schema.json (`AgentConfig`, `HooksConfig`, `HarnessConfig`, `Toolset`); research/sources/SPEC-v3-at-v3.0.0-m.8.md §1, §3.4, §7; research/sources/docs-sandboxes.md (pages architecture, configuration/credentials, governance/audit); research/sources/docs-docker-agent.md (pages concepts/models, concepts/agents, configuration/flavors, configuration/permissions, features/sessions, features/cli); the figure blocks of front.md and every file under sections/