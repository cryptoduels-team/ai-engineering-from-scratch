# Claves de configuración, variables de entorno y paths

> Cada clave que `sbx settings list` imprimió el 2026-10-08, cada variable de entorno que ambas herramientas leen y cada path que usan en macOS, cada una con su fuente.

`sbx settings list` imprimió 31 claves en la máquina de la captura, todas con SOURCE `default` ([nuestro registro de fuente](manuals/docker-sandboxes-101/research/sources/probes/sbx-settings-list.txt)). Un valor viene, en orden, de la variable de entorno de la clave, luego de un override de usuario escrito con `sbx settings set`, y luego del defecto integrado {{docs-sbx Settings}}. RESTART `yes` significa que los consumidores del lado del daemon que ya existen necesitan `sbx daemon restart`, mientras que las sandboxes nuevas y los clientes CLI soportados usan el valor nuevo de inmediato {{help-sbx sbx settings list}}. La tabla de la CLI corta las descripciones largas. La columna Significado las completa desde la página de settings de las docs cuando la página tiene una entrada. Cuando la página no tiene ninguna, la columna lo dice y da el texto completo de `sbx settings list --json` ([la captura](manuals/docker-sandboxes-101/capture/out/02-settings.json)).

## Las claves de configuración

| Clave | Tipo | Defecto | Reinicio | Significado |
|---|---|---|---|---|
| `claude.remoteControl` | bool | `false` | no | Deja que el canal `/remote-control` de Claude Code se autentique con su propio token de sesión en lugar de que el proxy intercambie la credencial del host (docs) |
| `clipboard.imagePaste` | bool | `false` | no | Deja que agentes en sandbox lean imágenes del portapapeles del host, para que una captura se pegue con Ctrl+V (docs) |
| `diagnostics.autoUpload` | string | empty | no | Consentimiento para subidas automáticas de diagnóstico tras errores del daemon: `yes`, `no` o vacío para ninguna decisión aún (docs) |
| `env.rememberHostCommands` | bool | `false` | no | Pregunta por los comandos del host de un archivo de entorno solo cuando cambian, después de una primera aprobación (docs) |
| `kit.allowExtractedAgents` | bool | `true` | no | Admite las referencias de kit fijadas de agentes que se mudaron de sbx a kits, incluso fuera de `kit.allowedSources`, y los exenta de `kit.requireSignature` (docs) |
| `kit.allowLocalKits` | bool | `true` | no | Permite kits desde directorios locales y archivos ZIP (docs) |
| `kit.allowedSources` | json | `["docker.io/"]` | no | Array JSON de prefijos de origen remoto de kits permitidos, emparejados en un límite de segmento de path. `["*"]` permite cualquier origen (docs) |
| `kit.ignoreTransparencyLog` | bool | `false` | no | Verifica firmas keyless de kits sin una entrada de Rekor, para kits firmados con `--tlog-upload=false` (docs) |
| `kit.requireSignature` | bool | `false` | no | Rechaza kits sin firmar y kits firmados por un firmante no confiable. Los kits ZIP no pueden llevar firma y se rechazan (docs) |
| `kit.trustedSigners` | json | identidades terminadas en `@docker.com` a través del issuer de Google | no | Array JSON de políticas de firmantes: una identidad keyless con su issuer, o un archivo de clave pública (docs) |
| `mcp.forceLocalGateway` | bool | `false` | sí | Usa el gateway MCP local cuando la cuenta de otro modo usaría el hospedado (docs) |
| `model.providers` | json | `{}` | no | Objeto JSON de endpoints de inferencia para `sbx run --model`, cada uno con `url`, `wire` y `apiKeyEnv` (docs) |
| `no_proxy` | string | empty | sí | Lista compartida de excepciones de proxy para tráfico de sandbox, daemon y CLI soportada (docs) |
| `no_proxy.daemon` | string | empty | sí | Lista de excepciones solo para peticiones del daemon y de la CLI. Un valor no vacío reemplaza la lista compartida para ese scope (docs) |
| `no_proxy.sandbox` | string | empty | sí | Lista de excepciones solo para egress de sandbox. Un valor no vacío reemplaza la lista compartida para las sandboxes (docs) |
| `platform.allowExperimentalFeatures` | bool | `true` | no | Permite features experimentales. El texto de la CLI está completo. Las docs dicen que el defecto es `false` ([el conflicto C18](#s-ref-sources-and-the-conflicts-register)) |
| `platform.images.registryMirror` | string | empty | no | Host espejo para referencias de plantilla y de kit que resuelven a Docker Hub, sin esquema de URL (docs) |
| `platform.images.useDHI` | bool | `false` | no | Usa la variante Docker Hardened Image `dhi/sbx-templates:<tag>` para las plantillas de agente por defecto (docs) |
| `proxy` | string | empty | sí | Proxy upstream para tráfico de sandbox, daemon y CLI: una URL HTTP, HTTPS o SOCKS5, una fuente PAC, `system` o `direct` (docs) |
| `proxy.daemon` | string | empty | sí | Proxy upstream solo para peticiones del daemon y peticiones de CLI soportadas (docs) |
| `proxy.integratedAuth` | bool | `false` | sí | Autenticación NTLM o Kerberos con la identidad de inicio de sesión de Windows. Sin efecto en macOS o Linux (docs) |
| `proxy.sandbox` | string | empty | sí | Proxy upstream solo para egress de sandbox. Sobrescribe `proxy` para ese scope (docs) |
| `sandbox.disk.dockerVolume` | string | `10g` | no | Tamaño del volumen `/var/lib/docker` de una sandbox nueva, al menos 512 MiB. Los volúmenes existentes conservan su tamaño (docs) |
| `skills.defaultMode` | string | `readonly` | no | Modo del almacén compartido de skills cuando se omite `--skills`: `readonly`, `readwrite` u `off` (docs) |
| `ssh.agentForwardingEnabled` | bool | `true` | sí | Deja que los clientes reenvíen un agente SSH hacia sandboxes. Las claves privadas se quedan en el host (docs) |
| `ssh.agentSocketPath` | string | empty | sí | Path fijo del socket del agente SSH del host. Vacío usa el socket que aporte cada cliente (docs) |
| `ssh.autoCreate` | bool | `false` | sí | Crea una sandbox al conectar por SSH cuando no existe. Las docs no tienen entrada ([el conflicto C20](#s-ref-sources-and-the-conflicts-register)) |
| `ssh.defaultAgent` | string | `shell` | sí | Agente integrado usado para sandboxes creadas automáticamente por SSH. Las docs no tienen entrada |
| `ssh.defaultTemplate` | string | empty | sí | Override de imagen de plantilla para sandboxes creadas automáticamente por SSH (defecto del agente si está vacío). Las docs no tienen entrada |
| `ssh.workspaceRoot` | string | empty | sí | Directorio del host que guarda los workspaces de sandboxes creadas automáticamente por SSH (vacío = sin mount, dentro del contenedor). Las docs no tienen entrada |
| `tls.allowNegativeSerial` | bool | `false` | sí | Acepta certificados de servidor con número de serie negativo, como emiten algunos proxies que inspeccionan TLS (docs) |

Los tipos de valor son `bool`, `int`, `float`, `string` y `json`, y un override que entre en conflicto con una restricción del administrador se rechaza {{help-sbx sbx settings set}}. La mayoría de los cambios aplican en unos cinco segundos {{help-sbx sbx settings}}.

## Claves que nombran las docs que la CLI no imprimió

La página de settings de las docs, tres guías y una nota de versión nombran claves que `sbx settings list` no devolvió ([el conflicto C19](#s-ref-sources-and-the-conflicts-register)). El manual las imprime aquí y en ningún otro lugar.

| Clave | Dónde la usan las docs | Qué dicen las docs |
|---|---|---|
| `feature.model` | la guía del modelo local | `sbx settings set feature.model true` después de `platform.allowExperimentalFeatures true` enciende `sbx run --model` {{docs-sbx Run a local model}} |
| `feature.sandbox-gpu` | la guía de GPU | el mismo par de comandos revela la flag oculta `--gpu` {{docs-sbx Turn on the feature}} |
| `feature.udp-egress` | la página de política de red | el mismo par de comandos permite `sbx policy allow network --protocol udp` {{docs-sbx Allow outbound UDP}} |
| `diagnostics.autoUploadErrorCooldownInDays` | la página de settings | entero, defecto `1`, el número de días entre subidas automáticas, aplicado solo cuando `diagnostics.autoUpload` es `yes` {{docs-sbx Settings}} |
| `feature.ssh` | la nota de versión v0.34.0 | `sbx settings set feature.ssh true` activa el endpoint SSH nativo experimental {{rel-sbx v0.34.0}} |

## Variables de entorno que lee sbx

Estas variables configuran el lado del host. Nunca fijan una variable dentro de una sandbox, y el daemon las lee solo cuando arranca {{docs-sbx Settings}}.

| Variable | Fija |
| --- | --- |
| `DOCKER_SANDBOXES_CLIPBOARD_IMAGE_PASTE` | `clipboard.imagePaste` |
| `DOCKER_SANDBOXES_CLAUDE_REMOTE_CONTROL` | `claude.remoteControl` |
| `DOCKER_SANDBOXES_USE_DHI` | `platform.images.useDHI` |
| `DOCKER_SANDBOXES_KIT_ALLOWED_SOURCES` | `kit.allowedSources` |
| `DOCKER_SANDBOXES_KIT_ALLOW_LOCAL` | `kit.allowLocalKits` |
| `DOCKER_SANDBOXES_KIT_ALLOW_EXTRACTED_AGENTS` | `kit.allowExtractedAgents` |
| `DOCKER_SANDBOXES_KIT_REQUIRE_SIGNATURE` | `kit.requireSignature` |
| `DOCKER_SANDBOXES_KIT_TRUSTED_SIGNERS` | `kit.trustedSigners` |
| `DOCKER_SANDBOXES_KIT_IGNORE_TLOG` | `kit.ignoreTransparencyLog` |
| `DOCKER_SANDBOXES_PROXY` | `proxy.sandbox`, solo tráfico de sandbox |
| `DOCKER_SANDBOXES_NO_PROXY` | `no_proxy.sandbox`, solo tráfico de sandbox |
| `DOCKER_SANDBOXES_SSH_AUTO_CREATE` | `ssh.autoCreate` |
| `DOCKER_SANDBOXES_SSH_DEFAULT_AGENT` | `ssh.defaultAgent` |
| `DOCKER_SANDBOXES_SSH_DEFAULT_TEMPLATE` | `ssh.defaultTemplate` |
| `DOCKER_SANDBOXES_SSH_WORKSPACE_ROOT` | `ssh.workspaceRoot` |
| `DOCKER_SANDBOXES_MODEL_PROVIDERS` | `model.providers` |
| `DOCKER_SANDBOXES_ALLOW_EXPERIMENTAL_FEATURES` | `platform.allowExperimentalFeatures` |
| `DOCKER_SANDBOXES_TLS_ALLOW_NEGATIVE_SERIAL` | `tls.allowNegativeSerial` |
| `HTTP_PROXY`, `HTTPS_PROXY`, `NO_PROXY`, y sus formas en minúsculas | el proxy upstream cuando ninguna configuración `proxy` o `no_proxy` está fijada |
| `DOCKER_SANDBOXES_DOCKER_SIZE` | el tamaño del disco de datos de Docker de una creación, como `30g` |
| `DOCKER_SANDBOXES_ROOT_SIZE` | el tamaño del sistema de archivos raíz de una creación, como `40g` |
| `DOCKER_SANDBOXES_CLONED_WORKSPACE_SIZE` | el tamaño del clon privado de una sandbox `--clone` |
| `DOCKER_SANDBOXES_ENABLE_VIRTIOFS_CACHE` | `0` apaga la caché virtiofs del mount del workspace |
| `SBX_NO_TELEMETRY` | `1` apaga las analíticas de uso de la CLI |
| `DOCKER_ACCESS_TOKEN` | la identidad Docker de los comandos `sbx env`, con un scope de estado por token |
| `SBX_MCP_URL` | `none` selecciona el plano de datos MCP local en lugar del gateway hospedado |
| `SANDBOXES_STORAGE_ROOT` | no documentada en las fuentes vendorizadas. Las notas de investigación la nombran desde la nota de versión v0.29.0, cuyo cuerpo la lista vendorizada de versiones no conserva |

Los comandos de ciclo de vida del host de un archivo de entorno reciben `SBX_LIFECYCLE_PHASE`, `SBX_ENV_FILE`, `SBX_ENV_FILES`, `SBX_ENV_DIR`, `SBX_SANDBOX_NAME`, `SBX_AGENT` y `SBX_WORKSPACE` {{docs-sbx Environment files}}. Tras una creación en la nube también reciben `SBX_SANDBOX_ID` {{help-sbx sbx env}}.

## Variables de entorno que lee docker-agent

El renombrado de v1.30.0 cambió el prefijo de `CAGENT_` a `DOCKER_AGENT_`, y los nombres antiguos siguen aceptados ([el conflicto C53](#s-ref-sources-and-the-conflicts-register)) {{rel-agent v1.30.0}}.

| Variable | Nombre heredado | Significado |
| --- | --- | --- |
| `DOCKER_AGENT_DATA_DIR` | ninguno | El directorio de datos, lo mismo que `--data-dir`. Agregada en v1.147.0. |
| `DOCKER_AGENT_CONFIG_DIR` | `CAGENT_CONFIG_DIR` | El directorio de config, lo mismo que `--config-dir`. Agregada en v1.100.0. |
| `DOCKER_AGENT_MODELS_GATEWAY` | `CAGENT_MODELS_GATEWAY` | Enruta tráfico de modelo por un gateway, lo mismo que `--models-gateway` |
| `DOCKER_AGENT_DEFAULT_MODEL` | `CAGENT_DEFAULT_MODEL` | El modelo usado cuando no se da ninguno, como `provider/model` |
| `DOCKER_AGENT_HIDE_TELEMETRY_BANNER` | `CAGENT_HIDE_TELEMETRY_BANNER` | `1` oculta solo el aviso de telemetría de primera ejecución |
| `TELEMETRY_ENABLED` | ninguno, sin prefijo | `false` apaga la telemetría ([el conflicto C67](#s-ref-sources-and-the-conflicts-register)) |
| `DOCKER_AGENT_AUTO_UPDATE` | ninguno | `1`, `true`, `yes` u `on` deja que un binario de versión standalone se actualice a sí mismo. Agregada en v1.74.0. |
| `DOCKER_AGENT_NO_TOKEN_EXCHANGE` | ninguno | `1` detiene el intercambio del access token de `docker login` por un token de Docker |
| `DOCKER_AGENT_HUB_LOGIN_URL` | ninguno | Apunta el intercambio de tokens a un entorno de staging de Docker, solo URLs HTTPS de `docker.com` |
| `DOCKER_AGENT_AUTO_INSTALL` | ninguno | `false` apaga la instalación automática de herramientas desde el registry aqua |
| `DOCKER_AGENT_TOOLS_DIR` | ninguno | El directorio de las herramientas instaladas, defecto `~/.cagent/tools/` |
| `DOCKER_AGENT_NO_SETUP` | ninguno | `1` detiene que se ofrezca el asistente de configuración cuando ningún modelo es utilizable |
| `DOCKER_AGENT_BOARD_EDITOR` | `BOARD_EDITOR`, conservado por una versión | El editor en el que el board abre un worktree, defecto `code` |
| `DOCKER_AGENT_PPROF_ADDR` | `CAGENT_PPROF_ADDR` | Una dirección loopback para un servidor pprof de Go. Las docs todavía imprimen el nombre heredado |
| `DOCKER_AGENT_ENCRYPT_KEY` | ninguno | La clave de `share push --key` y `share pull --key` |
| `GITHUB_TOKEN` | ninguno | Sube el límite de rate de la API de GitHub del auto-instalador |
| `CAGENT_ASKPASS_SOCKET`, `CAGENT_ASKPASS_TOKEN` | ninguno, todavía con prefijo `CAGENT_` | El puente sudo del toolset `shell`, fijado solo en comandos que llaman `sudo` |
| `CAGENT_EXP_DEBUG_LAYOUT`, `CAGENT_HIDE_TELEMETRY` | renombradas en v1.30.0 | Los nombres nuevos no están documentados en las fuentes vendorizadas |

Las variables de credencial de provider como `ANTHROPIC_API_KEY` están listadas en [R.6](#s-ref-providers-and-models).

## Paths en macOS

La máquina de la captura corre macOS, así que la tabla da primero los paths de macOS y las formas de Linux y Windows donde las docs las afirman. Reemplaza `rohitghumare` con tu nombre de usuario.

| Path | Guarda | Herramienta |
| --- | --- | --- |
| `~/Library/Application Support/com.docker.sandboxes/` | el directorio de estado de sbx, borrado como último recurso tras `sbx reset` | sbx |
| `.../com.docker.sandboxes/sandboxes/sandboxd/sandboxd.sock` | el socket Unix de `sandboxd` | sbx |
| `.../com.docker.sandboxes/sandboxes/sandboxd/daemon.log` | el log del daemon | sbx |
| `.../com.docker.sandboxes/sandboxes/agent-skills` | el almacén compartido de skills. Linux `~/.local/state/sandboxes/sandboxes/agent-skills`, Windows `%LOCALAPPDATA%\DockerSandboxes\sandboxes\state\agent-skills` | sbx |
| `~/Library/Logs/com.docker.sandboxes/sandboxes/auditkit/` | registros de auditoría escritos por el daemon. Linux `${XDG_STATE_HOME:-~/.local/state}/sandboxes/sandboxes/auditkit/`, Windows `%LOCALAPPDATA%\DockerSandboxes\sandboxes\logs\auditkit\` | sbx |
| `~/.config/sbx/credentials.yaml` | el archivo de bindings de credenciales. Windows `%APPDATA%\sbx\credentials.yaml` | sbx |
| el Keychain de macOS | el almacén de secretos detrás de `sbx secret set`. Windows usa el Credential Manager, Linux el Secret Service, o el archivo `~/.config/com.docker.sandboxes` si no hay uno | sbx |
| `~/.sbx/run/d/containerd/containerd.sock.ttrpc` | el socket ttrpc de containerd que el daemon liga al arrancar, nombrado en el error que registró la captura | sbx |
| `~/.sbxenv.yaml` | un archivo de entorno base fusionado debajo de cada archivo de proyecto | sbx |
| `/opt/homebrew/Caskroom/sbx/0.47.0/Sbx.app/Contents/MacOS/sbx` | el binario CLI del cask de Homebrew, con `mkfs.erofs` bajo `Contents/libexec` | sbx |
| `~/.local/state/sandboxes/`, `~/.cache/sandboxes/`, `~/.config/sandboxes/` | los tres directorios de estado de Linux, bajo `XDG_*` cuando están fijados. Windows usa `%LOCALAPPDATA%\DockerSandboxes` | sbx |
| `~/.config/cagent/config.yaml` | configuraciones de usuario, aliases, permisos y hooks globales, proyectos del board | docker-agent |
| `~/.config/cagent/.env` | el archivo env en el que `docker agent setup` escribe claves de provider | docker-agent |
| `~/.config/cagent/hooks.d/` | archivos drop-in de hooks, cargados en orden lexicográfico | docker-agent |
| `~/.cagent/` | el directorio de datos, que guarda `session.db`, worktrees y planes | docker-agent |
| `~/.cagent/session.db` | cada sesión, como SQLite | docker-agent |
| `~/.cagent/cagent.debug.log` | el log de debug, con `--debug` | docker-agent |
| `~/.cagent/tools/bin/` | binarios que descarga el auto-instalador aqua | docker-agent |
| `~/.cagent/plans/`, `~/.cagent/session_plans/` | planes compartidos y planes por sesión | docker-agent |
| `~/.cagent/memory/<config-name>/memory.db` | la base de datos por defecto del toolset `memory` | docker-agent |
| `~/.cagent/themes/<name>.yaml` | temas de TUI personalizados | docker-agent |
| `<data-dir>/runs/<pid>.json` | el registro de descubrimiento de un run iniciado con `--listen` | docker-agent |
| `~/Library/Caches/cagent/` | el directorio de caché en macOS | docker-agent |
| `~/Library/Caches/cagent/sandbox-kits/<hash>` | el kit que prepara `run --sandbox`, con clave la referencia del agente | docker-agent |
| un archivo privado bajo el directorio de caché | el bearer token de Docker en caché. Su nombre no está documentado | docker-agent |
| `~/.codex/skills/`, `~/.claude/skills/`, `~/.agents/skills/`, y el `.claude/skills/`, `.github/skills/`, `.agents/skills/` del proyecto | los directorios `SKILL.md` que docker-agent descubre | docker-agent |

Los directorios de docker-agent conservan el nombre `cagent` tras el renombrado ([el conflicto C54](#s-ref-sources-and-the-conflicts-register)). Nada migra estado desde los directorios de la era del plugin `~/.docker/sandboxes/` y `~/.sandboxd/` hacia el directorio de estado de sbx ([el conflicto C17](#s-ref-sources-and-the-conflicts-register)).

Sources: research/sources/probes/sbx-settings-list.txt, sbx-daemon-status.txt, sbx-diagnose.txt; capture/out/02-settings.json (the full descriptions of the four `ssh.*` keys, and the environment variables of the `ssh.*`, `model.providers`, and `platform.allowExperimentalFeatures` keys); research/sources/help-sbx.md (`sbx settings`, `sbx settings list`, `sbx settings set`, `sbx env`, `sbx env create`, `sbx mcp add`, `sbx kit builder history ls`); research/sources/docs-sandboxes.md (pages configuration/settings, configuration/environment-files, troubleshooting, governance/audit, workflows/agent-skills, the credentials and local model and GPU and network policy guides); research/sources/sbx-releases.md (v0.34.0); research/sources/help-docker-agent.md (root, `board`, `setup`, `share push`); research/sources/docs-docker-agent.md (pages features/cli, configuration/user-settings, configuration/hooks, configuration/tools, configuration/sandbox, features/sessions, guides/secrets, tools/memory, tools/shell); research/sources/docker-agent-CHANGELOG.md (v1.30.0, v1.74.0, v1.100.0, v1.102.0, v1.139.0, v1.147.0); research/conflicts-register.md rows C17, C18, C19, C20, C53, C54, C67