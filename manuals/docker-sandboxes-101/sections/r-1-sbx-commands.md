# comandos de sbx

> Cada verbo de sbx 0.47.0 en los cuatro grupos de `sbx --help`, con su propósito, las flags que importan, su scope y la sección que lo explica.

El help raíz de sbx 0.47.0 lista 31 comandos en cuatro grupos: Sandbox, Management, Experimental y Other {{help-sbx sbx}}. El árbol vendorizado guarda 115 páginas de help, una por cada comando y subcomando que respondió `--help`. Las tablas de abajo conservan el orden del help raíz. Scope dice dónde corre un verbo: sandboxes locales a través de `sandboxd`, sandboxes en la nube a través de `sbx --cloud`, o ambos. `sbx --cloud --help` esconde `daemon`, `prune`, `settings` y `skills`, y `attach`, `ttl` y `volume` corren solo con `--cloud` ([el conflicto C47](#s-ref-sources-and-the-conflicts-register)).

Tres flags aplican a todo comando {{help-sbx sbx}}.

| Flag global | Significado |
|---|---|
| `--cloud` | Despacha a la API de Docker Cloud Sandboxes en lugar del `sandboxd` local |
| `-D, --debug` | Activa el logging de debug |
| `-h, --help` | Imprime el help del comando |

## Comandos Sandbox

| Comando | Propósito | Flags que importan | Scope | Sección |
|---|---|---|---|---|
| `attach SANDBOX` | Adjunta un terminal a una sandbox en la nube, y la inicia primero cuando está detenida {{help-sbx sbx attach}} | `--detach-keys` (defecto `Ctrl-\`) | solo nube | [§7.1](#s-sbx-cloud-run-move-and-ttl) |
| `cp SRC DST` | Copia un archivo o un directorio entre una sandbox y el host, con un lado escrito como `SANDBOX:PATH` {{help-sbx sbx cp}} | `-L, --follow-link` | ambos | [§2.2](#s-sbx-exec-cp-and-ports) |
| `create AGENT\|SANDBOX_KIT [PATH...]` | Crea una sandbox para uno de los 11 agentes o desde una referencia de kit, sin adjuntarse {{help-sbx sbx create}} | `--name` (defecto `<agent>-<workdir>`), `--clone`, `--cpus` (0 es auto), `-m, --memory` (defecto 50% de la memoria del host (50% of host memory), 512 MiB a 32 GiB), `-e, --env`, `--env-file`, `--deny-network`, `-p, --publish`, `--pull always\|missing\|never` (defecto `always`), `--skills off\|readonly\|readwrite` (defecto `readonly`), `--static-mcp`, `-t, --template`, `--profile`, `--kit` (experimental), `--kit-arg`, `--kit-args-file`, `-q` | ambos | [§2.1](#s-sbx-run-create-stop-and-rm) |
| `create <agent> [PATH...]` | Los ocho subcomandos `claude`, `codex`, `cursor`, `devin`, `docker-agent`, `gemini`, `opencode`, `shell`, con las mismas flags, y `cagent` como alias de `docker-agent` {{help-sbx sbx create docker-agent}} | las flags de `create` | ambos | [§2.1](#s-sbx-run-create-stop-and-rm) |
| `create` con `--cloud` | Crea una sandbox en la nube sin workspace del host, 2 CPUs y 4 GiB salvo que se defina el tamaño {{help-sbx sbx create}} | `--allow-network`, `--image-ref`, `--on-timeout stop\|restart\|delete`, `--platform`, `--ttl`, `-v, --volume` (experimental) | solo nube | [§7.1](#s-sbx-cloud-run-move-and-ttl) |
| `exec SANDBOX COMMAND` | Ejecuta un comando dentro de una sandbox, e inicia primero una detenida {{help-sbx sbx exec}} | `-i`, `-t`, `-u, --user`, `-w, --workdir`, `-e`, `--env-file`, `--privileged`, `--detach-keys`. `-d` no se soporta. `-d`, `--user` y `--privileged` se rechazan con `--cloud` | ambos | [§2.2](#s-sbx-exec-cp-and-ports) |
| `ls` | Lista sandboxes con agente, estado, puertos publicados y workspace {{help-sbx sbx ls}} | `--json`, `-q` | ambos | [§2.1](#s-sbx-run-create-stop-and-rm) |
| `move SANDBOX` | Mueve una sandbox entre el host y la nube como una imagen de sistema de archivos {{help-sbx sbx move}} | `--to local\|cloud`, `--name` (defecto `moved-` más el nombre de origen), `--ttl` (15s a 24h), `--on-timeout stop\|delete`, `-f` | ambos | [§7.1](#s-sbx-cloud-run-move-and-ttl) |
| `ports SANDBOX` | Lista, publica o despublica puertos de la sandbox {{help-sbx sbx ports}} | `--publish`, `--unpublish`, `--json`. Un puerto sin protocolo liga `tcp4` | ambos | [§2.2](#s-sbx-exec-cp-and-ports) |
| `prune` | Elimina todas las sandboxes detenidas y sus secretos con scope de sandbox {{help-sbx sbx prune}} | `--dry-run`, `--filter until=TIMESTAMP`, `-f`, `--json` | solo local | [§2.1](#s-sbx-run-create-stop-and-rm) |
| `rm [SANDBOX...]` | Elimina sandboxes, sus contenedores, worktrees de git, estado y secretos con scope {{help-sbx sbx rm}} | `--all` (deshabilitada con `--cloud`), `-f` | ambos | [§2.1](#s-sbx-run-create-stop-and-rm) |
| `run [AGENT\|SANDBOX_KIT] [PATH...] [-- AGENT_ARGS...]` | Ejecuta un agente y crea la sandbox cuando no existe {{help-sbx sbx run}} | las flags de `create`, más `-d, --detached`, `--rm`, `--name` para re-adjuntarse, `--new` (nube), `--detach-keys` (nube). `--clone` funciona solo en la creación | ambos | [§2.1](#s-sbx-run-create-stop-and-rm) |
| `stop SANDBOX...` | Detiene sandboxes y conserva su estado {{help-sbx sbx stop}} | ninguna | ambos | [§2.1](#s-sbx-run-create-stop-and-rm) |
| `ttl [+DURATION] SANDBOX` | Imprime o extiende el TTL de una sandbox en la nube bajo su techo de 24 horas {{help-sbx sbx ttl}} | `--json` | solo nube | [§7.1](#s-sbx-cloud-run-move-and-ttl) |

Los 11 nombres de agente que aceptan `run` y `create` son claude, codex, copilot, cursor, devin, docker-agent, droid, gemini, kiro, opencode y shell {{help-sbx sbx run}}. Solo ocho de ellos tienen un subcomando `create`, porque copilot, droid y kiro son kits públicos ([el conflicto C9](#s-ref-sources-and-the-conflicts-register)).

## Comandos Management

| Comando | Propósito | Flags que importan | Scope | Sección |
|---|---|---|---|---|
| `daemon start` | Inicia `sandboxd` {{help-sbx sbx daemon start}} | `-d, --detach`, `--policy allow-all\|balanced\|deny-all` | solo local | [§2.4](#s-sandboxd-diagnose-and-reset) |
| `daemon stop`, `daemon restart` | Detiene o reinicia `sandboxd` {{help-sbx sbx daemon}} | ninguna | solo local | [§2.4](#s-sandboxd-diagnose-and-reset) |
| `daemon status` | Imprime el estado del daemon, su socket y la ruta de su log {{help-sbx sbx daemon status}} | `--json` | solo local | [§2.4](#s-sandboxd-diagnose-and-reset) |
| `daemon log-level set <target> <level>` | Fija el nivel de log de `proxy`, `general` o `all` {{help-sbx sbx daemon log-level set}} | ninguna | solo local | [§2.4](#s-sandboxd-diagnose-and-reset) |
| `diagnose` | Ejecuta las 13 comprobaciones de instalación {{help-sbx sbx diagnose}} | `--json`, `-o json\|github-issue`, `--upload` | ambos | [§2.4](#s-sandboxd-diagnose-and-reset) y [§7.4](#s-kit-tck-diagnose-and-the-claims-this-manual-checked) |
| `mcp add <name> (--url \| --command)` | Registra un servidor MCP desde un endpoint remoto, una URL de registry, una URL de manifiesto, una imagen `dhi.io` o un comando del host {{help-sbx sbx mcp add}} | `--url`, `--command`, `--args`, `--dir`, `--local`, `--header`, `--client-id`, `--oauth-authorization-server`, `--scope`, `--no-scope`, `--resource`, `--callback-port`, `--skip-auth`, `--skip-ssrf-check`, `--disable-http2` | ambos | [§3.6](#s-sbx-mcp-add-load-and-static-mcp) |
| `mcp auth [server-name]` | Autoriza o reautoriza servidores remotos a través del plano de control hospedado {{help-sbx sbx mcp auth}} | `--all`, `--scope`, `--no-scope`, `--verbose`, `--format text\|json`, `--json` | ambos | [§3.6](#s-sbx-mcp-add-load-and-static-mcp) |
| `mcp auth rm`, `mcp auth status` | Elimina credenciales OAuth hospedadas, o muestra su estado sin iniciar OAuth {{help-sbx sbx mcp auth status}} | `--all`, `-f` (solo rm), `--format`, `--json` | ambos | [§3.6](#s-sbx-mcp-add-load-and-static-mcp) |
| `mcp inspect <name>` | Muestra un registro, sus headers y el valor efectivo de `resource` {{help-sbx sbx mcp inspect}} | `--json` | ambos | [§3.6](#s-sbx-mcp-add-load-and-static-mcp) |
| `mcp load <name> --sandbox S` | Adjunta un servidor registrado a una sandbox en marcha, con una notificación `tools/list_changed` al agente {{help-sbx sbx mcp load}} | `--sandbox` (requerida) | ambos | [§3.6](#s-sbx-mcp-add-load-and-static-mcp) |
| `mcp ls` | Lista servidores registrados bajo el gateway que los sirve {{help-sbx sbx mcp ls}} | `--json`, `-q` | ambos | [§3.6](#s-sbx-mcp-add-load-and-static-mcp) |
| `mcp rm <name>` | Elimina un registro {{help-sbx sbx mcp rm}} | `-f` | ambos | [§3.6](#s-sbx-mcp-add-load-and-static-mcp) |
| `policy init <allow-all\|balanced\|deny-all>` | Fija la política de red global una sola vez, antes de la primera sandbox {{help-sbx sbx policy init}} | `--sandbox` (solo nube) | ambos | [§3.3](#s-sbx-policy-init-allow-deny-and-check-network) |
| `policy allow network RESOURCES` | Agrega una regla allow para hosts, dominios, direcciones IP o prefijos CIDR, TCP por defecto {{help-sbx sbx policy allow network}} | `--sandbox`, `--protocol tcp\|udp` | ambos | [§3.3](#s-sbx-policy-init-allow-deny-and-check-network) |
| `policy deny network RESOURCES` | Agrega una regla deny, TCP y UDP por defecto, que gana sobre allow {{help-sbx sbx policy deny network}} | `--sandbox`, `--protocol tcp\|udp` | ambos | [§3.3](#s-sbx-policy-init-allow-deny-and-check-network) |
| `policy check network TARGET` | Pregunta al autorizador del daemon si un host y puerto están permitidos, sin enviar nada {{help-sbx sbx policy check network}} | `--sandbox`, `--protocol`, `--verbose`, `--json` | ambos | [§3.3](#s-sbx-policy-init-allow-deny-and-check-network) |
| `policy inspect <policy-or-rule>` | Muestra una política o una regla con su `RULE_ID` y su comando de eliminación {{help-sbx sbx policy inspect}} | `--json` | ambos | [§3.3](#s-sbx-policy-init-allow-deny-and-check-network) |
| `policy log [SANDBOX]` | Muestra qué hosts permitió o bloqueó el proxy, con regla, tipo de proxy y conteo {{help-sbx sbx policy log}} | `--json`, `--limit`, `-q`, `--type all\|network\|filesystem` (los logs de filesystem aún no se soportan) | ambos | [§3.4](#s-sbx-policy-log-and-the-proxy) |
| `policy ls [SANDBOX]` | Lista políticas, una fila de resumen por política, o las reglas de una sandbox {{help-sbx sbx policy ls}} | `--wide`, `--json`, `--source local\|org\|kit`, `--decision allow\|deny`, `--type`, `--created-via default\|added\|provisioned\|approval`, `--profile`, `--protocol`, `--include-inactive` | ambos | [§3.3](#s-sbx-policy-init-allow-deny-and-check-network) y [§7.2](#s-org-policies-profiles-and-the-audit-log) |
| `policy profile ls` | Lista los perfiles que aportan las políticas de gobernanza remotas {{help-sbx sbx policy profile ls}} | `--json`, `-q` | ambos | [§7.2](#s-org-policies-profiles-and-the-audit-log) |
| `policy reset` | Borra el almacén local de política y detiene el daemon, o borra la política de la cuenta en la nube {{help-sbx sbx policy reset}} | `-f` | ambos | [§3.3](#s-sbx-policy-init-allow-deny-and-check-network) |
| `policy rm network` | Elimina una regla por `RULE_ID` o por recurso {{help-sbx sbx policy rm network}} | `--id`, `--resource`, `--sandbox`, `-f` | ambos | [§3.3](#s-sbx-policy-init-allow-deny-and-check-network) |
| `reset` | Devuelve sbx a un estado recién instalado, incluyendo secretos y el inicio de sesión {{help-sbx sbx reset}} | `-f`, `--preserve-secrets` | solo local | [§2.4](#s-sandboxd-diagnose-and-reset) |
| `secret set [SERVICE]` | Guarda un secreto de servicio para uno de 13 servicios, una fuente dinámica o una credencial de registry {{help-sbx sbx secret set}} | `-t`, stdin, `--ref`, `--command`, `--refresh` (defecto `55m`), `--no-verify`, `--show-error`, `--oauth` (solo openai, localmente), `--sandbox`, `-f`, `--registry`, `--username`, `--password-stdin`, `--registry-auth-endpoint`, `--all-sandboxes` | ambos | [§3.5](#s-sbx-secret-set-import-and-set-custom) |
| `secret import [SERVICE]` | Importa secretos encontrados en variables de entorno del host, con una vista previa de los últimos cuatro caracteres {{help-sbx sbx secret import}} | `--all`, `--force`, `--dry-run` | ambos | [§3.5](#s-sbx-secret-set-import-and-set-custom) |
| `secret ls` | Lista secretos guardados entre los scopes global y de sandbox {{help-sbx sbx secret ls}} | `-g`, `--sandbox`, `--service`, `--json`, `-q` | ambos | [§3.5](#s-sbx-secret-set-import-and-set-custom) |
| `secret rm [SERVICE]` | Elimina un secreto, una credencial de registry o todos los secretos {{help-sbx sbx secret rm}} | `--sandbox`, `--all`, `--all-sandboxes`, `--registry`, `-f`. Los ejemplos también muestran `--placeholder`, que la lista de flags omite | ambos | [§3.5](#s-sbx-secret-set-import-and-set-custom) |
| `secret set-custom` | Guarda un secreto para un servicio que sbx no conoce, detrás de un placeholder que el proxy intercambia {{help-sbx sbx secret set-custom}} | `--host` (repetible), `--env`, `--value`, `-t`, `--command`, `--ref`, `--placeholder` (sufijo `{rand}`), `--refresh`, `--sandbox`. Solo nube: `--header`, `--format`, `--name` | ambos, experimental | [§3.5](#s-sbx-secret-set-import-and-set-custom) |
| `settings get <key>` | Imprime un valor evaluado {{help-sbx sbx settings get}} | `--json` | solo local | [§2.5](#s-sbx-settings-list) |
| `settings list` | Lista cada configuración con valor, tipo, fuente, flag de reinicio y descripción {{help-sbx sbx settings list}} | `--json`, `--no-trunc` | solo local | [§2.5](#s-sbx-settings-list) y [R.3](#s-ref-settings-keys-environment-variables-and-paths) |
| `settings set <key> <value>`, `settings unset <key>` | Escribe o elimina un override de usuario {{help-sbx sbx settings set}} | ninguna | solo local | [§2.5](#s-sbx-settings-list) |
| `template save SANDBOX TAG` | Guarda un snapshot en el almacén de imágenes del runtime de sandboxes {{help-sbx sbx template save}} | `-o, --output` (también exporta un tar), `--capture-mode disk\|all` (nube), `-d, --description` (nube) | ambos | [§2.3](#s-sbx-template-save-and-load) |
| `template load FILE [NAME]` | Carga un tar en el almacén de imágenes, o lo sube como plantilla de nube {{help-sbx sbx template load}} | `--cpus` y `--memory-mib` (requeridas con `--cloud`, deben nombrar una forma facturable), `--capture-mode`, `--description` | ambos | [§2.3](#s-sbx-template-save-and-load) |
| `template ls`, `template rm TAG\|ID\|NAME` | Lista o elimina imágenes de plantilla {{help-sbx sbx template ls}} | `--json`, `-q`, `-f` | ambos | [§2.3](#s-sbx-template-save-and-load) |
| `template inspect NAME\|ID` | Muestra la metadata completa de una plantilla de nube {{help-sbx sbx template inspect}} | `--json` | solo nube en v1 | [§2.3](#s-sbx-template-save-and-load) |
| `tui` | Abre el dashboard interactivo {{help-sbx sbx tui}} | ninguna | ambos | [§1.1](#s-sbx-and-docker-agent) |
| `volume create\|inspect\|ls\|rm` | Administra volúmenes persistentes de nube, guardados como snapshot cuando una sandbox sale {{help-sbx sbx volume}} | `--json`, `-q`, `-f` | solo nube | [§7.1](#s-sbx-cloud-run-move-and-ttl) |

`sbx` sin comando abre el modo interactivo, y `sbx tui` abre el dashboard por nombre ([el conflicto C44](#s-ref-sources-and-the-conflicts-register)) {{help-sbx sbx}}.

## Comandos Experimental

Cada uno de estos imprime la línea `EXPERIMENTAL: this command may change or be removed in future releases.` al inicio de su help {{help-sbx sbx kit}}.

| Comando | Propósito | Flags que importan | Scope | Sección |
|---|---|---|---|---|
| `env create [PATH...]` | Aprovisiona los secretos y bindings de un `sbxenv.yaml` y crea la sandbox {{help-sbx sbx env create}} | `-y, --auto-approve`, `--clone`, `--env-arg`, `--env-args-file`, `--kit-arg`, `--kit-args-file`, `--name`, `--skip-host-commands` | ambos, experimental | [§4.4](#s-sbxenv-yaml-and-sbx-env-plan) |
| `env run [PATH...]` | Crea cuando haga falta, y luego se adjunta a la sandbox del entorno {{help-sbx sbx env run}} | las flags de `env create`, más `-d, --detached` | ambos, experimental | [§4.4](#s-sbxenv-yaml-and-sbx-env-plan) |
| `env plan [PATH...]` | Imprime lo que aplicarlo cambiaría, y no cambia nada {{help-sbx sbx env plan}} | `--clone`, `--env-arg`, `--kit-arg`, `--name`, `--skip-host-commands` | ambos, experimental | [§4.4](#s-sbxenv-yaml-and-sbx-env-plan) |
| `env exec [PATH...] -- COMMAND` | Ejecuta un comando en la sandbox del entorno {{help-sbx sbx env exec}} | las flags de `exec`, más `--env-arg`, `--env-args-file`, `--name` | ambos, experimental | [§4.4](#s-sbxenv-yaml-and-sbx-env-plan) |
| `env rm [PATH...]` | Elimina la sandbox del entorno y los secretos que aprovisionó {{help-sbx sbx env rm}} | `-f`, `--prune-bindings`, `--env-arg`, `--name`, `--skip-host-commands` | ambos, experimental | [§4.4](#s-sbxenv-yaml-and-sbx-env-plan) |
| `kit add SANDBOX REFERENCE` | Vuelve a crear una sandbox con un mixin agregado a su lista de kits {{help-sbx sbx kit add}} | `--kit-arg`, `--kit-args-file` | ambos, experimental | [§4.3](#s-sbx-kit-pack-push-sign-and-verify) |
| `kit builder status\|rm` | Muestra o elimina la sandbox `sbx-kit-builder` y su caché de build {{help-sbx sbx kit builder}} | `-f` (rm) | local, experimental | [§4.3](#s-sbx-kit-pack-push-sign-and-verify) |
| `kit builder history export\|inspect\|logs\|ls\|rm\|trace` | Ejecuta el comando `docker buildx history` correspondiente dentro de la sandbox del builder {{help-sbx sbx kit builder history}} | se pasa tal cual | local, experimental | [§4.3](#s-sbx-kit-pack-push-sign-and-verify) |
| `kit inspect REFERENCE` | Carga y muestra un kit desde un directorio, ZIP, referencia OCI o repositorio git {{help-sbx sbx kit inspect}} | `--json`, `--kit-arg`, `--kit-args-file` | ambos, experimental | [§4.2](#s-com-docker-sandbox-capabilities) |
| `kit pack DIRECTORY` | Valida un directorio `spec.yaml` y lo empaqueta como ZIP {{help-sbx sbx kit pack}} | `-o, --output` (defecto `<name>.zip`) | ambos, experimental | [§4.3](#s-sbx-kit-pack-push-sign-and-verify) |
| `kit provenance REFERENCE` | Imprime la procedencia SLSA adjunta a un kit OCI, `UNSIGNED` o `VERIFIED` {{help-sbx sbx kit provenance}} | `--key`, `--certificate-identity`, `--certificate-identity-regexp`, `--certificate-oidc-issuer`, `--certificate-oidc-issuer-regexp`, `--insecure-ignore-tlog`, `--json` | ambos, experimental | [§4.3](#s-sbx-kit-pack-push-sign-and-verify) |
| `kit pull REFERENCE` | Trae un artifact de kit v1 ZIP o v2 tar.gz desde un registry HTTPS {{help-sbx sbx kit pull}} | `-o, --output` | ambos, experimental | [§4.3](#s-sbx-kit-pack-push-sign-and-verify) |
| `kit push DIRECTORY REFERENCE` | Empaqueta y empuja un kit `spec.yaml`, y adjunta la procedencia SLSA como referrer OCI {{help-sbx sbx kit push}} | `--sign`, `--key`, `--identity-token`, `--identity-token-file`, `--tlog-upload` (defecto `true`) | ambos, experimental | [§4.3](#s-sbx-kit-pack-push-sign-and-verify) |
| `kit sign REFERENCE` | Firma un kit con una firma Sigstore compatible con cosign, keyless por defecto {{help-sbx sbx kit sign}} | `--key`, `--identity-token`, `--identity-token-file`, `--tlog-upload` | ambos, experimental | [§4.3](#s-sbx-kit-pack-push-sign-and-verify) |
| `kit validate REFERENCE` | Comprueba que un directorio, ZIP o referencia git sea un kit válido {{help-sbx sbx kit validate}} | `--json`, `--kit-arg`, `--kit-args-file` | ambos, experimental | [§4.3](#s-sbx-kit-pack-push-sign-and-verify) |
| `kit verify REFERENCE` | Verifica una firma en un directorio, una referencia git o un kit OCI {{help-sbx sbx kit verify}} | `--key`, las cuatro flags `--certificate-*`, `--insecure-ignore-tlog`, `--json` | ambos, experimental | [§4.3](#s-sbx-kit-pack-push-sign-and-verify) |
| `setup` | Detecta secretos de agente en el entorno del host e importa los aceptados {{help-sbx sbx setup}} | ninguna | local, experimental | [§3.5](#s-sbx-secret-set-import-and-set-custom) |
| `setup ssh`, `setup ssh remove` | Escribe o elimina la configuración del cliente SSH que hace funcionar `ssh <name>.sbx` {{help-sbx sbx setup ssh}} | `--alias` (defecto `*.sbx`) | local, experimental | [§2.4](#s-sandboxd-diagnose-and-reset) |
| `skills add <repository>` | Instala skills desde un repositorio git o la forma corta `owner/repo` en el almacén compartido {{help-sbx sbx skills add}} | `-s, --skill`, `-f` | local, experimental | [§4.5](#s-sbx-skills-add-and-skills-true) |
| `skills import` | Importa skills desde seis directorios de agente en el host {{help-sbx sbx skills import}} | `--dry-run`, `-f` | local, experimental | [§4.5](#s-sbx-skills-add-and-skills-true) |
| `skills ls`, `skills rm <skill>...`, `skills update [skill]...` | Lista, elimina o refresca skills instaladas {{help-sbx sbx skills ls}} | `--json`, `-q`, `-f` | local, experimental | [§4.5](#s-sbx-skills-add-and-skills-true) |

`sbx kit ls` no es un comando, y la sonda respondió `unknown command` ([el conflicto C46](#s-ref-sources-and-the-conflicts-register)). Las seis páginas de `kit builder history` en el árbol vendorizado guardan un error en lugar de help text. El daemon no pudo ligar su socket bajo la sandbox de la captura {{help-sbx sbx kit builder history ls}}.

## Comandos Other

| Comando | Propósito | Flags que importan | Scope | Sección |
|---|---|---|---|---|
| `completion` | Genera el script de autocompletado para un shell {{help-sbx sbx}} | su página de help no está en el árbol vendorizado | ambos | ninguna |
| `help` | Help sobre cualquier comando {{help-sbx sbx}} | su página de help no está en el árbol vendorizado | ambos | ninguna |
| `login` | Inicia sesión en Docker {{help-sbx sbx login}} | `--username`, `--password-stdin` | ambos | [§1.1](#s-sbx-and-docker-agent) |
| `logout` | Detiene sandboxes locales en marcha y cierra sesión {{help-sbx sbx logout}} | `-y, --yes` | solo local | [§1.1](#s-sbx-and-docker-agent) |
| `version` | Imprime la versión de la CLI, y con `--json` las versiones del servidor y de los componentes del runtime {{help-sbx sbx version}} | `--json` | ambos | [§2.4](#s-sandboxd-diagnose-and-reset) |

## Nombres que aparecen en el texto pero no en el árbol

El help de `secret set` nombra `sbx mount`, y las docs nombran `sbx ssh proxy`, `sbx policy approval`, `--model`, `--provider` y `--usb` ([el conflicto C16](#s-ref-sources-and-the-conflicts-register)). Ninguno tiene página en el árbol vendorizado. El manual documenta solo lo que imprime `--help`, y [§2.4](#s-sandboxd-diagnose-and-reset) nombra los comandos ocultos una sola vez. Cada llamada `sbx ... --help` también intentó abrir una conexión TLS a `login.docker.com:443` durante la captura. La sandbox de la captura rechazó la conexión, y el texto impreso no cambió ([nuestro registro de fuente](manuals/docker-sandboxes-101/research/sources/help-sbx-cloud.md)).

Sources: research/sources/help-sbx.md (every `sbx` help page, 115 pages, sbx v0.47.0 0411f50ee4700fe7bd37e6e7e3aced563e850ca9); research/sources/help-sbx-cloud.md (`sbx --cloud --help` and the network note); research/sources/probes/sbx-kit-ls.txt, sbx-version.txt; research/conflicts-register.md rows C9, C16, C44, C46, C47; manual.json (section files and ids)