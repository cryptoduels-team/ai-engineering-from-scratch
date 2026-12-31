# Propuesta de índice: Docker Sandboxes y Docker Agent 101

Escrito el 2026-10-08 solo con el corpus. Los identificadores de fuente siguen `05-conflicts-register.md`: `01:S16` es la fuente S16 de `01-sandboxes.md`, `01:F63` es el hecho 63 de allí, `cli:sbx` y `cli:da` son los árboles de ayuda de v0.47.0 y v1.149.0, `cli:sandbox` y `cli:agent` son las capturas del complemento heredado, `probe:<name>` es un archivo de `cli/probes/`, `C<n>` y `S<n>` son filas del registro, `K<nn>` es una captura de `07-capture-plan.md`. Las fuentes de listado nombran archivos que escribe el kit de captura en `capture/out/`.

## Resumen en doce líneas

1. Siete partes, 33 secciones de cuerpo (32 si 4.5 se pliega en 4.4, véase el presupuesto de páginas), 8 secciones de referencia, 33 figuras numeradas más la figura 0.1 y la lámina, de 47 a 61 listados, unas 106 páginas con la densidad del estándar.
2. La parte 1 pone los dos productos en una página: qué corre dónde, y un `docker-agent run --sandbox` completo desde la preparación del kit hasta la fila de la sesión.
3. La parte 2 es el ciclo de vida del sandbox bajo `sbx run`: create, exec, cp, ports, stop, rm, prune, plantillas, el demonio, su directorio de estado y los ajustes.
4. La parte 3 es una sección por capa de aislamiento: la microVM, los modos de espacio de trabajo y `--clone`, las reglas de política, el proxy y su registro, el almacén de secretos y los centinelas, el gateway de MCP del lado del anfitrión.
5. La parte 4 son kits y archivos de entorno: el descriptor v3, sus capacidades, los comandos de artefactos v2 con firma, `sbxenv.yaml` y el almacén compartido de skills.
6. La parte 5 es el archivo de agente y `docker-agent run`: la CLI, los tres bloques de modelo, los toolsets, multiagente, permisos y ganchos, sesiones y eval.
7. La parte 6 es el agente servido: `serve api` y `serve chat`, `serve mcp` y `serve acp`, `serve a2a` (que enlaza con A2A 101), `share push` con atestación, y el modelo local y la pila de Compose.
8. La parte 7 es la operación: sandboxes de nube y `sbx move`, gobernanza y auditoría, la migración desde el complemento y desde los nombres de cagent, y las comprobaciones de conformidad que ejecutó el manual.
9. Cada título de sección nombra un comando, un archivo, una clave de configuración, un objeto de política o una superficie de protocolo que el lector puede encontrar en `--help` o en la documentación.
10. Cada listado está cortado de un archivo de captura; el kit de captura tiene un nivel sin conexión (casetes de docker-agent, herramientas del kit, YAML) y un nivel con red (microVM reales en este Mac, DMR, un registro local) y un nivel que necesita aprobación (nube, tokens).
11. La fijación: sbx v0.47.0, docker-agent v1.149.0, esquema del archivo de agente 16, Kit Spec v3 hito 3.0.0-m.8, DMR v1.2.8, mcp-gateway v0.44.1, Compose v5.6.0, Docker Desktop 4.94.0, verificado el 2026-10-08.
12. Los cinco conflictos más grandes que el manual resuelve por escrito: generaciones de kit (C13), nombres de agente e imágenes de plantilla por ruta de lanzamiento (C9, C61), secretos que nunca se inyectan desde el anfitrión (C7, C34, C35), claves de ajustes en que la documentación y la CLI discrepan (C16 a C20), dos binarios de agente y el cambio de nombre (C48 a C52).

## La fijación

| Elemento | Valor | Fuente |
|---|---|---|
| Tema | Docker Sandboxes (`sbx`) y Docker Agent (`docker-agent`) | 01:S1, 02:S1 |
| sbx | v0.47.0, commit `0411f50ee4700fe7bd37e6e7e3aced563e850ca9`, publicada el 2026-10-05, instalada desde `/opt/homebrew/Caskroom/sbx/0.47.0/Sbx.app` | probe:sbx-version, probe:sbx-diagnose, 01:S25 |
| fuente de sbx | `https://github.com/docker/sbx-releases` (solo artefactos de versión; licencia propietaria; el código del binario no es público) | 01:S20 |
| docker-agent | v1.149.0, publicada el 2026-10-07, compilación de Homebrew; `https://github.com/docker/docker-agent` (Apache-2.0); commit por leer de la etiqueta al capturar | probe:docker-agent-version, 02:S17 |
| Esquema del archivo de agente | versión 16, `agent-schema.json` en main | 02:S13, 02:S3 |
| Sandbox Kit Spec | v3, hito 3.0.0-m.8 (2026-10-02), frontend `docker/sandbox-kit:3` (etiqueta movida el 2026-10-03), módulo Go `github.com/docker/sandbox-kit-spec/v3`, Apache-2.0 | 01:S21 |
| Docker Model Runner | docker/model-runner v1.2.8 (2026-08-12); la versión de la CLI que imprime `docker model version` tras actualizar Desktop es la fijada | 03:S61, C81 |
| Gateway de MCP | docker/mcp-gateway v0.44.1 (2026-09-23, prerreserva); `docker mcp version` tras actualizar Desktop | 03:S60, C86 |
| Compose | v5.6.0 (2026-10-02); `models` necesita 2.38.0+ | 03:S64, 03:S16 |
| Docker Desktop | 4.94.0 (2026-10-05), incluye Docker Agent v1.144.0 y Offload v0.6.53 | 03:S41 |
| Capturas heredadas | complemento `docker sandbox` v0.12.0 (época de Desktop 4.61), complemento `docker agent` v1.32.4 (2026-03-16) | cli:sandbox, cli:agent |
| Anfitrión | macOS en Apple silicon, `kern.hv_support is 1`, tamaño de página del núcleo invitado 16384 bytes | probe:sbx-diagnose |
| Verificado | 2026-10-08 | este archivo |

Fuentes, jerarquizadas, como las enumerará `manual.json`: (1) los árboles de ayuda distribuidos de sbx v0.47.0 y docker-agent v1.149.0, citados como `help` y un comando; (2) `agent-schema.json` en el commit fijado, citado como `schema` y un nombre de definición; (3) `docs.docker.com/ai/sandboxes/` y `/ai/docker-agent/` tal como se consultaron el 2026-10-08, citados como `docs` y una página; (4) `docker/sandbox-kit-spec` SPEC-v3.md y las páginas de capacidades, citados como `kitspec` y una sección; (5) notas de versión de docker/sbx-releases y el CHANGELOG de docker-agent, citados como `rel` y una versión; (6) entradas de blog y charlas de Docker, citados como `blog` o `talk` con una fecha, solo para historia y posicionamiento; (7) el kit de captura, citado por archivo. Incluir los árboles de ayuda, el esquema, SPEC-v3.md y las páginas de capacidades en `research/sources/` (Apache-2.0 para la especificación y el repositorio del agente; el texto de ayuda se cita como salida de programa).

## Parte 1: Los dos productos en una página

Tesis: `sbx` ejecuta cualquier agente dentro de una microVM que es suya, `docker-agent` ejecuta un archivo de agente, y `docker-agent run --sandbox` los une mediante un kit y el proxy.

Acento: azul.

### 1.1 sbx y docker-agent

- Tesis: Cada binario posee una cosa: sbx posee la microVM, su proxy y su almacén de secretos, y docker-agent posee el bucle entre un modelo, herramientas y subagentes.
- Hechos que la sección debe afirmar:
  1. `sbx` es una CLI independiente; no necesita Docker Desktop ni Engine, sí un inicio de sesión con una cuenta de Docker (01:F1, 01:F15, C15).
  2. Un sandbox es una microVM con su propio núcleo Linux y un Docker Engine privado; el agente es un contenedor dentro; los sandboxes no aparecen en `docker ps` (01:F19, 01:F27).
  3. El demonio del anfitrión es `sandboxd`, alcanzado por un socket Unix bajo `~/Library/Application Support/com.docker.sandboxes/sandboxes/sandboxd/` (probe:sbx-daemon-status, 01:F25).
  4. Los 11 nombres de agente que acepta `sbx run`, los 8 subcomandos de `create` y el alias `cagent` (C9, cli:sbx).
  5. `docker-agent` es «a los agentes de IA lo que `docker run` es a los contenedores»: entra un archivo YAML o HCL, sale una TUI, una CLI, una API HTTP, un servidor MCP, un servidor A2A o un artefacto OCI (02:F17).
  6. Existen dos rutas de lanzamiento: `sbx run docker-agent .` ejecuta `docker-agent run --yolo` sobre `docker/sandbox-templates:docker-agent`; `docker-agent run --sandbox agent.yaml` conduce `sbx` con `docker/docker-agent-sbx-templates:latest` (03:S9, cli:da `run --template`, C61).
  7. Dos binarios de agente pueden coexistir en una máquina: el complemento de Desktop `docker agent` y el `docker-agent` de Homebrew; Desktop 4.94.0 incluye v1.144.0 (C48).
  8. Gordon (`docker ai`) es un asistente aparte construido sobre el mismo entorno de ejecución y queda fuera de alcance (03:(e)1, C72).
- Figuras:
  - fig-1-1, tipo layers: la pila desde el anfitrión (`sbx`, `sandboxd`, llavero, proxy) por Hypervisor.framework hasta el invitado (núcleo, containerd, `dockerd` privado, contenedor del agente, montaje bind en la misma ruta), con `docker-agent` dibujado como el proceso dentro del contenedor. Estática.
  - fig-1-2, tipo comparison: las dos rutas de lanzamiento lado a lado con sus nombres de imagen reales, opciones por omisión y qué binario lee el secreto. Estática.
- Listados:
  - grupos de comandos de `sbx --help`, cortados a los cuatro grupos (capture/out/01-help-sbx.txt).
  - grupos de comandos de `docker-agent --help` (capture/out/01-help-docker-agent.txt).
- Preguntas abiertas por ejecutar: K00 (qué componentes del entorno de ejecución nombra `sbx version --json`), K34 (las versiones de ambos binarios de agente en este anfitrión).

### 1.2 docker-agent run --sandbox, una ejecución de extremo a extremo

- Tesis: Un `docker-agent run --sandbox --exec` muestra el kit preparado, el sandbox creado, la lista blanca construida, el modelo llamado y la sesión guardada.
- Hechos:
  1. `--sandbox` orquesta la CLI `sbx` instalada (`--sbx` por omisión true); `--cloud` implica `--sandbox` con `--sandbox-ttl` por omisión 1h (cli:da `run`).
  2. Un auto-kit prepara skills y archivos de prompt bajo `~/Library/Caches/cagent/sandbox-kits/<hash>`, montados en solo lectura; `--no-kit` lo omite (03:S33, 03:5.5 fila de URL).
  3. La lista blanca de red es la unión de los valores por omisión de la plantilla, los hosts de herramientas resueltos por aqua, `models.dev`, el `--models-gateway`, `runtime.network_allowlist` y las entradas de `docker-agent sandbox allow` (03:S33, cli:da `sandbox allow`).
  4. Un host bloqueado responde «Blocked by network policy» con HTTP 403; la solución es `docker agent sandbox allow <host>` (cli:da `sandbox allow`).
  5. La llamada al modelo sale de la VM por el proxy; con `dmr/ai/qwen3` llega al anfitrión en el puerto 12434 solo cuando la política permite `localhost:12434` (03:S36, K31).
  6. La sesión se escribe en `<data-dir>/session.db` del lado del anfitrión de la ejecución (cli:da `run -s`).
  7. El modo de seguridad dentro de la VM se captura, no se supone (C62).
- Figuras:
  - fig-1-3, tipo sequence: operador, `docker-agent`, `sbx`, `sandboxd`, la VM, el proxy, DMR, `session.db`, numerados desde el hash del kit hasta la sesión guardada. Animada.
- Listados:
  - el resumen de lanzamiento con la ruta del kit y las líneas de «resulting allowlist» (capture/out/30-sandbox-launch.txt).
  - el 403 y la solución de `sandbox allow` (capture/out/30-blocked-403.txt, 30-sandbox-allow.txt).
  - los eventos NDJSON de la ejecución, cortados a `stream_started`, una `tool_call`, `stream_stopped` (capture/out/30-run.ndjson).
- Preguntas abiertas: K30 (valor por omisión de seguridad dentro, formato exacto de la línea de la lista blanca, si DMR en el anfitrión es alcanzable desde dentro sin un cambio de política).

## Parte 2: sbx run

Tesis: Un sandbox tiene nombre, espacio de trabajo, plantilla y un ciclo de vida que controlan siete verbos y un demonio.

Acento: violeta.

### 2.1 sbx run, sbx create, sbx stop y sbx rm

- Tesis: `sbx run` crea cuando hace falta y se conecta, `sbx create` solo crea, y `stop`, `rm` y `prune` terminan un sandbox de tres formas distintas.
- Hechos:
  1. El primer posicional es un nombre de agente o una referencia de kit (directorio, ZIP, git, OCI); las rutas relativas de kit deben ser explícitas, como `./my-kit` (cli:sbx `run`).
  2. PATH es el espacio de trabajo, montado en la misma ruta absoluta; las rutas adicionales pueden llevar `:ro`; un argumento de solo lectura puede nombrar un archivo; omitir PATH en `create` da un sandbox sin montaje (cli:sbx `create`, 01:F34, 01:F35).
  3. Los nombres son `<agent>-<workdir>` por omisión, de 2 a 63 caracteres, letras, dígitos, guiones, puntos; `default` está reservado (cli:sbx, C25).
  4. `--name` vuelve a conectar; el posicional de agente es entonces opcional y se verifica contra la especificación (cli:sbx `run`).
  5. `-e KEY=VALUE` y `--env-file` aplican a la sesión y quedan fijados al crear; `--pull` vale `always` por omisión; `--rm` elimina al terminar la sesión; `-d` imprime el id y sale (cli:sbx `run`, 01:F41).
  6. `--cpus`, `--memory` (por omisión 50 % del anfitrión, entre 512 MiB y 32 GiB), `--deny-network`, `-p`, `--skills`, `--static-mcp`, `--profile` se fijan al crear (cli:sbx `create`).
  7. `stop` conserva el estado; `rm` borra contenedores, árboles de trabajo, estado y secretos acotados al sandbox; `prune` elimina solo sandboxes detenidos, con `--filter until=` (cli:sbx `stop`, `rm`, `prune`).
  8. Dos agentes en un directorio son dos sandboxes (S27, 04:T21).
- Figuras:
  - fig-2-1, tipo state: ausente, creado, en ejecución, detenido, eliminado, con el verbo en cada arista y los nombres `shell-capture` y `claude-capture` de la captura. Estática.
- Listados:
  - la salida de `sbx create shell . --name demo` y `sbx ls --json` (capture/out/04-create.txt, 04-ls.json).
  - `sbx prune --dry-run --json` tras `stop` (capture/out/04-prune-dry-run.json).
- Preguntas abiertas: K04 (qué guarda `ls --json`: id, estado, puertos, campos del espacio de trabajo).

### 2.2 sbx exec, sbx cp y sbx ports

- Tesis: Tres verbos alcanzan un sandbox en ejecución: un comando, un archivo y un puerto, y cada uno tiene una regla que difiere de `docker`.
- Hechos:
  1. `exec` arranca primero un sandbox detenido; `-d` no está admitido; `-u`, `--privileged` se rechazan con `--cloud` (cli:sbx `exec`, C31).
  2. `cp` necesita exactamente un lado `SANDBOX:PATH`; sandbox a sandbox no está admitido; `-L` sigue enlaces; CVE-2026-17106 se corrigió en v0.38.0 (cli:sbx `cp`, 01:F40).
  3. `ports` lista, publica y despublicha; publicar arranca un sandbox detenido (cli:sbx `ports`).
  4. Un puerto sin protocolo vincula tcp4 en 127.0.0.1; `tcp` vincula ambas familias; omitir `HOST_PORT` significa efímero (cli:sbx `ports`, C39).
  5. `SANDBOX_NAME` y `SANDBOX_ID` se fijan dentro (01:F84).
  6. `sbx exec -u root` es como la captura inspecciona al invitado (cli:sbx `exec` ejemplo).
- Figuras: ninguna (la regla de puertos es una tabla).
- Listados:
  - `sbx ports demo --publish 18081:8080` y luego `sbx ports demo --json` y el `curl` del anfitrión (capture/out/05-ports.json, 05-ports-curl.txt).
  - `sbx cp` hacia dentro y hacia fuera (capture/out/06-cp.txt).
- Preguntas abiertas: K05 (los nombres de campo JSON de un puerto publicado).

### 2.3 sbx template save y sbx template load

- Tesis: Una plantilla es una instantánea en el almacén de imágenes del entorno de ejecución del sandbox, reutilizada con `--pull never -t TAG`, exportada como tar y cargada en otro sitio.
- Hechos:
  1. `template save SANDBOX TAG` lo guarda en el almacén de imágenes del entorno de ejecución; `-o FILE` exporta además un tar; `template load FILE` importa (cli:sbx `template`).
  2. La reutilización es `sbx run --pull never -t TAG AGENT [WORKSPACE]` (cli:sbx `template`).
  3. `template ls --json`, `template rm TAG|ID`; `template inspect` es solo de nube en v1 (cli:sbx).
  4. Las plantillas de nube necesitan `--cpus` y `--memory-mib` que nombren una forma facturable y `--capture-mode disk|all` (cli:sbx `template load`).
  5. Las plantillas por omisión son `docker/sandbox-templates:<agent>` con etiquetas `*-0.7.0` y variantes `-docker`; `platform.images.useDHI` cambia a `dhi/sbx-templates:*` (01:F72, 01:F73, 01:F79).
  6. El antiguo `docker sandbox save` cargaba en el demonio del anfitrión (C32).
- Figuras:
  - fig-2-2, tipo flow: sandbox en ejecución, `template save`, almacén de imágenes, archivo tar, `template load` en otro anfitrión, `run --pull never -t`. Estática.
- Listados:
  - `template save demo demo-tpl:v1 -o out/demo-tpl.tar` y `template ls --json` (capture/out/07-template-save.txt, 07-template-ls.json).
  - una ejecución desde la plantilla (capture/out/07-template-run.txt).
- Preguntas abiertas: K07 (formato del id de imagen en `template ls --json`).

### 2.4 sandboxd, sbx diagnose y sbx reset

- Tesis: Un demonio posee cada sandbox, su socket y su registro viven en un mismo directorio de estado, y dos comandos lo comprueban y lo borran.
- Hechos:
  1. `sbx daemon start|stop|restart|status|log-level set <proxy|general|all> <level>`; `start --policy` inicializa la política global (cli:sbx `daemon`).
  2. Rutas de socket y registro en macOS: `.../sandboxes/sandboxd/sandboxd.sock` y `daemon.log` (probe:sbx-daemon-status).
  3. Directorios de estado por sistema operativo y `SANDBOXES_STORAGE_ROOT`; `~/.sbx/run/` es un enlace simbólico; el demonio también usa `~/.sbx/run/d/containerd/containerd.sock.ttrpc` (01:F30, texto de error de cli:sbx `kit builder history`).
  4. `sbx diagnose` imprime 13 comprobaciones, incluidas `kern.hv_support`, `mkfs.erofs`, tamaño de página del invitado 16384, almacenamiento, socket, autenticación; `-o json|github-issue`, `--upload` (probe:sbx-diagnose, cli:sbx).
  5. `sbx reset` detiene los sandboxes (30 s), limpia cachés y registros, elimina políticas, configuración de SSH y secretos salvo con `--preserve-secrets`, cierra sesión, detiene el demonio (cli:sbx `reset`).
  6. Comandos ocultos o ausentes: `sbx mount`, `sbx ssh proxy`, `sbx policy approval`, `--model`, `--provider`, `--usb` (C16).
  7. La ayuda de `sbx reset` nombra sesiones de Gordon (C33).
- Figuras:
  - fig-2-3, tipo tree: el directorio de estado de macOS con `sandboxd/`, `agent-skills/`, `auditkit/` (bajo Logs), el enlace `~/.sbx/run` y los directorios de la época del complemento en gris. Estática.
- Listados:
  - `sbx diagnose` (capture/out/02-diagnose.json cortado al bloque Platform).
  - `sbx daemon status --json` (capture/out/02-daemon-status.json).
- Preguntas abiertas: K02 (la forma JSON de diagnose; si los comandos ocultos responden a `--help`).

### 2.5 sbx settings list

- Tesis: Cada ajuste tiene un valor por omisión, un alias de entorno, una sobrescritura de usuario y una marca RESTART, y `sbx settings list --json` es la única lista completa.
- Hechos:
  1. SOURCE es `default`, `envvar` u `override`; las variables de entorno ganan a las sobrescrituras; la mayoría de cambios aplican en unos cinco segundos (cli:sbx `settings list`, `settings set`).
  2. Las claves con RESTART=yes necesitan `sbx daemon restart`: `mcp.forceLocalGateway`, `proxy*`, `no_proxy*`, `ssh.*`, `tls.allowNegativeSerial` (probe:sbx-settings-list).
  3. Claves que la documentación no enumera: `ssh.autoCreate`, `ssh.defaultAgent` (`shell`), `ssh.defaultTemplate`, `ssh.workspaceRoot` (C20).
  4. Claves que la documentación enumera y la CLI no imprimió: `feature.model`, `feature.sandbox-gpu`, `feature.udp-egress`, `feature.ssh`, `diagnostics.autoUploadErrorCooldownInDays` (C19).
  5. `platform.allowExperimentalFeatures` imprimió `true` como valor por omisión (C18).
  6. `kit.allowedSources` por omisión `["docker.io/"]`, `kit.trustedSigners` confía en `@docker.com` mediante el emisor de Google, `kit.requireSignature` falso (probe:sbx-settings-list).
  7. Tipos de valor bool, int, float, string, json; las restricciones de administrador rechazan sobrescrituras en conflicto (cli:sbx `settings set`).
- Figuras: ninguna (R.3 guarda la tabla).
- Listados:
  - `sbx settings list --json` cortado a cinco registros (capture/out/02-settings.json).
  - `sbx settings get --json platform.allowExperimentalFeatures` (capture/out/02-settings-experimental.json).
- Preguntas abiertas: K02 (C18, C19).

## Parte 3: sbx policy, sbx secret, sbx mcp

Tesis: Cinco capas aíslan al agente, y cada capa tiene una superficie de comandos: el hipervisor, el espacio de trabajo, la política, el proxy y el almacén de secretos, con el gateway de MCP como quinta puerta.

Acento: verde.

### 3.1 sbx diagnose y la frontera de la microVM

- Tesis: El agente corre como contenedor dentro de un núcleo invitado sobre el hipervisor del anfitrión, con un Docker Engine privado, y nada de lo que hace alcanza al demonio del anfitrión.
- Hechos:
  1. Hypervisor.framework, WHP, KVM; Docker escribió el VMM; no es Firecracker (01:F20, 01:F21, C4).
  2. Cada VM tiene su propio núcleo y Docker Engine; el agente es root con sudo dentro por diseño (01:F19, 04:B16).
  3. `kern.hv_support is 1` y tamaño de página del invitado 16384 bytes (probe:sbx-diagnose, C45).
  4. Nombres internos: `sandboxd`, `nerdbox`, `containerd-shim-nerdbox-v1`, EROFS, virtiofs (01:F22).
  5. Límites de memoria y CPU por sandbox (01:F28).
  6. Ninguna API de Moby se expone desde el anfitrión; Testcontainers sobre la API REST no funciona de forma transparente (04:T06 [07:30]).
  7. Dentro de la VM `docker ps` enumera solo los contenedores del propio sandbox (04:B20).
- Figuras:
  - fig-3-1, tipo layers: hipervisor del anfitrión, núcleo invitado, containerd, `dockerd` privado, contenedor del agente, con las cuatro puertas de entrada (montaje bind, red, inyección de credenciales, MCP) dibujadas como puertas (04:T02 [07:30]). Estática.
- Listados:
  - `uname -a`, `/etc/os-release`, `docker info --format '{{.ServerVersion}}'`, `getconf PAGESIZE`, `mount | grep virtiofs` desde dentro (capture/out/04-guest.txt).
- Preguntas abiertas: K04 (versión del núcleo, sistema operativo, versiones de containerd y del motor dentro).

### 3.2 --clone y /run/sandbox/source

- Tesis: El modo bind da al agente tus archivos, `:ro` y los modos sin montaje le dan menos, y `--clone` le da un clon privado cuyos commits vuelven por un remoto git.
- Hechos:
  1. Bind en la misma ruta; rutas adicionales; `:ro` en una ruta o en un solo archivo (cli:sbx `create claude`).
  2. Sin montaje: omitir PATH en `create` (01:F35).
  3. `--clone` monta el repositorio del anfitrión en solo lectura en `/run/sandbox/source` y ejecuta el agente sobre un clon privado; los commits llegan al anfitrión por el remoto `sandbox-<name>` que sirve git-daemon bajo `refs/sandboxes/<name>/*` (01:F36, cli:sbx `create --clone`).
  4. `--clone` debe fijarse al crear; en reconexión es inerte (cli:sbx `run --clone`).
  5. El espacio de trabajo compartido es un canal encubierto (ganchos de git, scripts de `package.json`), por eso existe el modo clonado (04:B16, 04:T02 [13:30]).
  6. `sbx kit add` conserva el árbol de trabajo de un clon mediante un volumen de espacio de trabajo con nombre (cli:sbx `kit add`).
  7. `sbx rm` limpia los árboles de trabajo de git (cli:sbx `rm`).
- Figuras:
  - fig-3-2, tipo flow: repositorio del anfitrión, `/run/sandbox/source` (solo lectura), clon privado en la VM, git-daemon, remoto `sandbox-clone-demo`, `refs/sandboxes/clone-demo/*`, `git fetch`. Estática.
- Listados:
  - dentro: `git remote -v` y el HEAD del clon (capture/out/08-clone-inside.txt).
  - anfitrión: `git remote -v`, `git ls-remote sandbox-clone-demo`, `git fetch` (capture/out/08-clone-host.txt).
- Preguntas abiertas: K08 (nombres exactos de las refs, si el remoto se añade a `.git/config` del anfitrión o se sirve de otra forma, cómo aparece en el anfitrión un commit hecho dentro).

### 3.3 sbx policy init, allow network, deny network y check network

- Tesis: Un preajuste global más reglas allow y deny en dos ámbitos deciden cada conexión, deny gana, y `check network` pregunta al mismo autorizador sin enviar nada.
- Hechos:
  1. `policy init allow-all|balanced|deny-all` es única vez antes del primer sandbox; `policy reset` empieza de nuevo; `daemon start --policy` hace lo mismo (cli:sbx `policy init`, probe:sbx-policy-ls).
  2. Gramática de reglas: dominio exacto, `*.example.com`, `**.example.com`, `api?.example.com`, `api[12].example.com`, IPv4, CIDR, `[2001:db8::1]:443`, `**` para todo; un `*` suelto se rechaza (cli:sbx `policy allow network`).
  3. Allow aplica a TCP por omisión, deny a TCP y UDP; `--protocol` selecciona (cli:sbx).
  4. Deny gana a allow; un nombre de host permitido no se vuelve a comprobar contra las reglas CIDR (cli:sbx `policy deny`).
  5. Ámbitos: global y `local` (`--sandbox`); `--deny-network` al crear solo puede acotar (cli:sbx `create`, C41).
  6. `policy ls` filas de resumen con `--source local|org|kit`, `--decision`, `--type`, `--created-via default|added|provisioned|approval`, `--wide` para RULE_ID, `--json` (cli:sbx `policy ls`).
  7. `policy inspect <policy-or-rule>`, `policy rm network --id|--resource [--sandbox]` (cli:sbx).
  8. `policy check network TARGET [--sandbox] [--protocol] [--verbose] [--json]` evalúa solo host y puerto, no método ni ruta (cli:sbx `policy check network`).
- Figuras:
  - fig-3-3, tipo decision: una petición a `example.com:443` recorre deny por sandbox, deny de organización, allow de kit, allow local, valor por omisión del preajuste, con los ids de regla capturados en las ramas. Estática.
- Listados:
  - `sbx policy ls --wide --json` tras `init balanced`, cortado a los grupos de servicios de IA y registros de paquetes (capture/out/03-policy-balanced.json).
  - `sbx policy check network example.com --verbose --json` antes y después de `allow` (capture/out/09-check-verbose.json).
  - `sbx policy inspect <rule-id> --json` (capture/out/09-inspect-rule.json).
- Preguntas abiertas: K03 (la lista equilibrada de v0.47.0), K09 (qué `created-via` recibe una regla añadida por CLI).

### 3.4 sbx policy log y el proxy

- Tesis: Toda salida sale por un proxy de reenvío del lado del anfitrión y un proxy transparente, el proxy firma TLS con su propia CA, y `policy log` muestra cada host permitido y bloqueado con la regla que coincidió.
- Hechos:
  1. TCP crudo y UDP están bloqueados por omisión; la salida UDP es experimental tras `feature.udp-egress`; DNS está sujeto a política desde v0.33.0; ICMP está bloqueado (01:F42, 01:F51, C27).
  2. El proxy hace interceptación TLS con una CA confiada dentro del sandbox; el bypass hace túneles sin inspección y no puede inyectar credenciales (01:F55).
  3. `policy log [SANDBOX] [--json] [--limit] [--type all|network]` muestra host, decisión, regla, tipo PROXY (`forward`, `forward-bypass`, `transparent`, `network`, `browser-open`), cuenta (01:F47, cli:sbx `policy log`).
  4. Los registros de sistema de archivos «not supported yet» (C28).
  5. Las reglas L7 sobre método y ruta vienen del kit `network-policy@2`; `check network` no las evalúa; un kit puede denegar `DELETE /repos/**` (04:B05, cli:sbx `policy check`).
  6. Un host permitido es un canal de exfiltración: un gist en github.com o el cuerpo de un issue pasan; Docker lo dice (04:HN01, 04:T05 [47:00], 04:B16).
  7. El primer prototipo usó una variable de entorno de proxy y el agente lo esquivaba con `no_proxy` (04:T01 [33:30]).
  8. Proxies corporativos de salida: `proxy`, `proxy.sandbox`, `proxy.daemon`, `no_proxy*`, SOCKS5 desde v0.35.0 (01:F56).
- Figuras:
  - fig-3-4, tipo sequence: `curl https://example.com` dentro, proxy transparente, autorizador de política, denegación, la fila de `policy log` con su regla, luego el `allow` y la segunda petición por el proxy de reenvío con la CA MITM. Animada.
  - fig-3-5, tipo comparison: izquierda, un `api.github.com` permitido que lleva datos en el cuerpo de un issue; derecha, una regla L7 de kit que deniega `DELETE /repos/**`; qué detiene cada uno. Estática.
- Listados:
  - el `curl` bloqueado dentro y `sbx policy log demo --json` (capture/out/09-blocked.txt, 09-policy-log.json).
  - las variables de proxy y la ruta de la CA dentro (capture/out/04-env.txt cortado a las líneas de proxy).
- Preguntas abiertas: K04 y K09 (dirección y variables del proxy dentro, campos exactos del JSON de registro, si un deny L7 de kit aparece en el registro con método y ruta), C26.

### 3.5 sbx secret set, sbx secret import y sbx secret set-custom

- Tesis: Un valor reservado nunca entra en la VM: el agente ve un centinela, el llavero del anfitrión guarda el valor y el proxy lo intercambia en las peticiones al host vinculado.
- Hechos:
  1. 13 servicios: anthropic, copilot, cursor, devin, droid, github, google, groq, mistral, nebius, openai, openrouter, xai (cli:sbx `secret set`, C21).
  2. Fuentes: `-t`, entrada estándar, `--ref op://…` o un ARN de AWS Secrets Manager, `--command CMD` (ruta absoluta, directorio temporal nuevo), `--oauth` (solo openai en local), `--refresh` por omisión 55m (cli:sbx `secret set`, C38).
  3. Ámbito: global por omisión, `--sandbox` para uno; `secret ls -g|--sandbox|--service|--json`; `secret rm --all|--placeholder|--registry` (cli:sbx).
  4. `secret import [SERVICE] [--all|--force|--dry-run]` lee variables de entorno del anfitrión con una vista previa de los últimos 4 caracteres; los servicios configurados con OAuth se omiten (cli:sbx `secret import`).
  5. Las credenciales de registro son solo del anfitrión salvo `--all-sandboxes` o `--sandbox`; `--registry-auth-endpoint` para un dominio entre hosts (cli:sbx `secret set`).
  6. `set-custom --host H --env VAR --value|--command|--ref [--placeholder sk-{rand}]`; `--header` y `--format "Bearer %s"` son solo de nube (cli:sbx `set-custom`, C34).
  7. Almacenamiento: llavero en macOS y Windows, almacén cifrado con modo 0700 en Linux; vinculaciones en `~/.config/sbx/credentials.yaml` (01:F59, 01:F66).
  8. Los valores de cliente MCP y los marcadores de cabecera viven bajo `mcp:<server>:client_secret` y `mcp:<server>:<placeholder>` (01:F67, cli:sbx `mcp add`).
- Figuras:
  - fig-3-6, tipo sequence: `sbx secret set-custom`, llavero, `DEMO_API_KEY=<placeholder>` en el entorno del agente, la petición al host vinculado, la reescritura de cabecera del proxy, el registro del receptor. Animada.
- Listados:
  - `env | grep DEMO_API_KEY` dentro y la cabecera Authorization registrada por el receptor (capture/out/10-env-sentinel.txt, 10-receiver.log).
  - `sbx secret ls --json` y `sbx secret import --dry-run` (capture/out/10-secret-ls.json, 10-import-dry-run.txt).
  - el centinela de GitHub `GHO_SBX_PROXY_MANAGED…` y un `gh api user` dentro (capture/out/10-github-sentinel.txt, necesita aprobación).
- Preguntas abiertas: K10 (¿el intercambio ocurre en HTTP en claro hacia un receptor del anfitrión, o solo en HTTPS; formato exacto del marcador; si `host.docker.internal` es un valor legal de `--host`), C34, C35.

### 3.6 sbx mcp add, sbx mcp load y --static-mcp

- Tesis: Los servidores MCP se registran en el anfitrión, se sirven al sandbox por un solo extremo de gateway, y quedan fijos al crear o se cargan en vivo con un aviso `tools/list_changed`.
- Hechos:
  1. `--url` acepta un extremo remoto, una URL de registro comunitario, una URL de manifiesto `server.json` o `server.yaml`, o una referencia de imagen `dhi.io/`; otras referencias de imagen se rechazan; `--local` ejecuta un servidor OCI del registro en el anfitrión con `docker run` (cli:sbx `mcp add`).
  2. `--command` corre en el anfitrión fuera del sandbox con los permisos completos del usuario; la ayuda lo advierte (cli:sbx `mcp add`).
  3. OAuth: descubrimiento RFC 9728 y 8414, `--oauth-authorization-server`, `--client-id`, DCR según RFC 7591, precedencia de ámbitos, RFC 8707 `--resource`, `--callback-port`, `sbx mcp auth [server|--all]`, `auth status`, `auth rm` (cli:sbx `mcp add`, `mcp auth`).
  4. `--header 'Name: ${placeholder}'` con el valor en el almacén de secretos; rechazado en el gateway alojado (cli:sbx `mcp add`).
  5. Conjunto estático al crear con `--static-mcp a,b`; carga dinámica con `sbx mcp load NAME --sandbox S`; el modo dinámico expone `mcp-find`, `mcp-add`, `mcp-config-set`, `mcp-exec`, `code-mode`, `<server>-authorize`; el modo estático quita las herramientas de descubrimiento (03:S24, 04:T23).
  6. La columna GATEWAY de `mcp ls` nombra dónde corre cada servidor y quién lo controla; `mcp.forceLocalGateway` y `SBX_MCP_URL=none` seleccionan el plano de datos local (cli:sbx `mcp ls`, 01:F105).
  7. El gateway de sbx es aparte del MCP Toolkit de Desktop; la política de red no aplica a servidores registrados en el anfitrión (03:S24, 04:T02 [09:30]).
  8. Los agentes admitidos leen la URL del gateway al arrancar: Claude Code, Codex, Devin, Gemini, Kiro, OpenCode; Docker Agent no está en esa lista (03:S24, C42).
  9. La gobernanza evalúa políticas Cedar en el gateway; `sbx mcp catalog` se eliminó en v0.45.0 (01:F117, 01:F105).
- Figuras:
  - fig-3-7, tipo flow: el almacén MCP del anfitrión, el extremo de gateway por sandbox, un servidor estático fijado en `create`, un servidor dinámico conectado por `load`, la notificación `tools/list_changed` al agente y la pata OAuth al servidor de autorización. Estática.
- Listados:
  - `sbx mcp add echo --command node --args capture/mcp-echo.mjs` y `sbx mcp ls --json` (capture/out/11-mcp-add.txt, 11-mcp-ls.json).
  - `sbx mcp inspect echo --json` (capture/out/11-mcp-inspect.json).
  - la respuesta de `tools/list` del gateway desde dentro antes y después de `sbx mcp load` (capture/out/11-gateway-tools.json).
- Preguntas abiertas: K11 (la URL del gateway dentro del sandbox y la variable que la lleva por agente; si un servidor stdio local alcanza un sandbox `shell`; el valor de la columna GATEWAY para esta cuenta), C40, C41, C42.

## Parte 4: Kits y sbxenv.yaml

Tesis: Un kit declara qué contiene un sandbox y a qué puede llegar, y un archivo de entorno declara un sandbox y sus valores reservados para que un plan se apruebe antes de que corra nada.

Acento: oliva.

### 4.1 # syntax=docker/sandbox-kit:3 y kit.yaml

- Tesis: Un kit v3 es una imagen OCI ordinaria cuya anotación de manifiesto lleva un descriptor YAML estricto que `sbx run` resuelve al crear.
- Hechos:
  1. El descriptor empieza por `# syntax=docker/sandbox-kit:3` y `schemaVersion: "3"`; `kind` es `workload`, `mixin` o `set` (01:F87, 04:B05).
  2. Se construye con `docker buildx build -f kit.yaml` y se publica como imagen OCI con la anotación `vnd.docker.sandbox.kit.descriptor`; `vnd.docker.sandbox.kit.built-by` nombra el frontend (01:F87, 01:F90).
  3. El frontend `docker/sandbox-kit:3` flota a la `v3.*` estable más alta; hitos 3.0.0-m.2 (2026-09-16) a m.8 (2026-10-02); la especificación es «experimental, final targeted Q4 2026» (01:F90, 01:S21).
  4. Los campos de nivel superior desconocidos y las claves de capacidad desconocidas se rechazan; una versión de capacidad cambia cuando cambia el esquema de su configuración; `schemaVersion` cambia solo por cambios de gramática (01:F89).
  5. `sbx run ./hello --kit ./gh .` es la propia línea de prueba de la especificación; un kit puede ser el agente posicional desde v0.42.0 (04:B05, 01:S25).
  6. `kit-tck validate|inspect` es la herramienta de conformidad; «Docker Sandboxes is the first conforming runtime» (01:F90, 04:B05).
  7. Los kits v3 de Docker son `docker/sbx-kit-*` (102 repositorios); los kits v2 contrib son `sbx/<kit>-kit`; `kit.allowedSources` vale `docker.io/` por omisión (01:F91, C40).
  8. El volumen por omisión del kit está en disputa (C12).
- Figuras:
  - fig-4-1, tipo structure: el `kit.yaml` del `hello-kit` de la captura junto al manifiesto OCI con su anotación `vnd.docker.sandbox.kit.descriptor` y su resumen, flechas del campo a la anotación. Estática.
- Listados:
  - `kits/hello-kit/kit.yaml` (capture/kits/hello-kit/kit.yaml).
  - el manifiesto con la anotación de `docker buildx imagetools inspect --raw` (capture/out/13-manifest.json).
- Preguntas abiertas: K13 (si `sbx run ./kits/hello-kit` acepta un descriptor v3 directamente desde un directorio, qué emite el frontend, si `kit-tck` corre en macOS).

### 4.2 Capacidades com.docker.sandbox/*

- Tesis: Un kit no se concede nada: cada capacidad que declara está versionada, el resolutor une las concesiones de una carga de trabajo y sus mixins, y cualquier ampliación al actualizar se detiene para aprobación.
- Hechos:
  1. Las 20 capacidades publicadas: agent-context@1, agent-interactive-sessions@1, agent-sessions@1, agent-skill@1, agent-skills@1, credential@1, git-identity@1, host-mount@1, kit-registry@1, lifecycle@1, long-running@1, network-policy@1, network-policy@2, port@1, privileged@1, resources@1, sbx@1, ssh-agent@1, usb-device@1, volume@1 (01:F88).
  2. `network-policy@2` añade reglas de método y ruta; el mixin gh permite github.com y api.github.com y deniega `DELETE /repos/**`; deny gana (04:B05).
  3. `credential@1` declara la inyección de cabecera `proxyManaged` (04:B05).
  4. Resolutor: exactamente una carga de trabajo, proveedores duplicados fallan, las reglas se unen, `kind: set` agrupa kits (04:B05).
  5. La puerta de actualización opera sobre el conjunto normalizado de concesiones; quitar un deny cuenta como ampliación (04:B05).
  6. `long-running@1` llegó con v0.47.0 (01:S25).
  7. Las capacidades se direccionan como `com.docker.sandbox/<name>@N` y el módulo Go es `github.com/docker/sandbox-kit-spec/v3` (01:F88, 01:F90).
- Figuras:
  - fig-4-2, tipo tree: la carga de trabajo `shell` más el mixin `gh` más el `hello-mixin` de la captura, resolviéndose en un conjunto de concesiones con las reglas de `network-policy@2` enum eradas y una rama de ampliación marcada «se detiene y pregunta». Estática.
- Listados:
  - `sbx kit inspect docker/sbx-kit-gh:<tag> --json` cortado a sus capacidades (capture/out/13-kit-inspect.json; la etiqueta se lee al capturar).
- Preguntas abiertas: K13 (la forma JSON de `kit inspect` para un kit v3; qué etiqueta de `docker/sbx-kit-*` es la actual).

### 4.3 sbx kit pack, sbx kit push --sign y sbx kit verify

- Tesis: Los comandos `sbx kit` empaquetan, firman, empujan, verifican y muestran la procedencia de artefactos v1 y v2, y `kit add` añade un mixin a un sandbox en ejecución.
- Hechos:
  1. `pack DIR [-o name.zip]` valida `spec.yaml` más `files/`; `validate REFERENCE [--kit-arg]` comprueba un directorio, un ZIP o una referencia git (cli:sbx `kit pack`, `kit validate`, C46).
  2. `push DIR REF [--sign] [--key PEM] [--tlog-upload=false]` elige la forma del artefacto según `schemaVersion` "1" (ZIP) o "2" (tar+gzip con la especificación en el blob de configuración); cada push adjunta procedencia SLSA (cli:sbx `kit push`, C13).
  3. `sign` es sin clave por omisión (Fulcio y Rekor) con un token OIDC de CI o un inicio de sesión del navegador, nunca de `SIGSTORE_ID_TOKEN`; `--key` para PEM; un directorio local recibe `kit.sig.bundle` junto a `spec.yaml` (cli:sbx `kit sign`).
  4. `verify --key PUB | --certificate-identity … --certificate-oidc-issuer …` y `--insecure-ignore-tlog` para firmas sin clave privadas; `provenance REF` imprime UNSIGNED o VERIFIED (cli:sbx `kit verify`, `kit provenance`).
  5. `kit.requireSignature`, `kit.trustedSigners`, `kit.ignoreTransparencyLog`, `kit.allowedSources`, `kit.allowLocalKits` deciden qué acepta un sandbox (probe:sbx-settings-list).
  6. `kit add SANDBOX REF [--kit-arg]` recrea el contenedor con el mixin añadido y conserva los volúmenes del kit; los sandboxes creados antes de la etiqueta que entiende la recreación se rechazan (cli:sbx `kit add`).
  7. Las compilaciones en forma de fuente corren en el sandbox `sbx-kit-builder`; `kit builder status|rm|history …` pasa a `docker buildx history` (cli:sbx `kit builder`).
  8. `pull REF` necesita un registro HTTPS (cli:sbx `kit pull`).
- Figuras:
  - fig-4-3, tipo flow: `spec.yaml` y `files/`, `validate`, `pack` (ZIP), `sign --key` (paquete), `push --sign` (manifiesto, remitente de firma, remitente de procedencia), `verify --key`, `provenance`. Estática.
- Listados:
  - `kits/hello-mixin/spec.yaml` (capture/kits/hello-mixin/spec.yaml).
  - `sbx kit validate … --json`, `sbx kit sign --key`, `sbx kit verify --key … --json` (capture/out/12-validate.json, 12-sign.txt, 12-verify.json).
  - `sbx run shell . --kit ./kits/hello-mixin` y `which jq` dentro (capture/out/12-run-kit.txt).
- Preguntas abiertas: K12 (formato de clave que acepta `--key`; si un registro HTTP local se rechaza en `push`; `kit add` en un sandbox nuevo de v0.47.0), C12.

### 4.4 sbxenv.yaml y sbx env plan

- Tesis: Un archivo de entorno declara el agente, los kits, el espacio de trabajo, los valores reservados, los puertos, los servidores MCP y los comandos del anfitrión, y `sbx env plan` imprime qué cambiaría antes de que `create` o `run` lo apliquen.
- Hechos:
  1. Claves: `agent`, `kits` (con `args`), `workspace`, `additionalWorkspaces`, `clone`, `env`, `secrets` (`command`, `ref`, `snapshot: true`), vinculaciones, `ports`, `mcp.servers`, `lifecycle.initialize|postCreate|preRemove`, `args`, `name`, `sandboxOptions.writableEnvFiles` (01:F99, cli:sbx `env`).
  2. Marcadores `${{ env.args.NAME }}`, `${{ env.projectDir }}`, `${{ env.fileDir }}`; nada más se expande (cli:sbx `env create`).
  3. Los símbolos del plan: `+` añadir, `~` cambiar, `-` destruir, `>` ejecutar, `!` olvidar; los valores literales reservados aparecen como un resumen `sha256:` (cli:sbx `env`).
  4. Los comandos del anfitrión se ejecutan con los privilegios del usuario desde el directorio del proyecto; `initialize` corre en cada create y run; el plan pregunta en cada invocación que declare uno; `--skip-host-commands`; `env.rememberHostCommands` (cli:sbx `env`).
  5. El estado aprobado se guarda por entorno bajo el directorio de estado, no junto al archivo; un `.sbxenv.yaml` de hogar se fusiona por debajo; el `.sbxenv.yaml` oculto del proyecto ya no se lee (cli:sbx `env create`).
  6. Varias rutas se fusionan en profundidad como `docker compose -f`; las listas como `ports` se concatenan (cli:sbx `env create`).
  7. `env rm` elimina valores reservados acotados al sandbox; `--prune-bindings` elimina también las vinculaciones de `credentials.yaml` (cli:sbx `env rm`).
  8. Con `--cloud` se rechazan los montajes del anfitrión, los puertos del anfitrión, las definiciones MCP y las fuentes dinámicas de valores reservados (cli:sbx `env`).
- Figuras:
  - fig-4-4, tipo flow: `sbxenv.yaml`, `sbx env plan`, el plan con sus símbolos de margen, aprobación, `create`, el registro de estado, un segundo `plan` que muestra solo lo que se movió. Estática.
- Listados:
  - `env/sbxenv.yaml` (capture/env/sbxenv.yaml).
  - el primer `sbx env plan` y el segundo tras una edición (capture/out/14-env-plan.txt, 14-env-plan-2.txt).
- Preguntas abiertas: K14 (dónde se escribe el registro de estado; el texto exacto del plan para `lifecycle` y `secrets` con `snapshot`).

### 4.5 sbx skills add y skills: true

- Tesis: Un almacén compartido de skills sirve a cada sandbox en solo lectura por omisión, y los mismos directorios `SKILL.md` son los que descubre `docker-agent` con `skills: true`.
- Hechos:
  1. `sbx skills add <repo> [-s name]`, `import` (desde `~/.agents/skills`, `~/.claude/skills`, `~/.config/opencode/skills`, `~/.copilot/skills`, `~/.cursor/skills`, `~/.factory/skills`), `ls`, `rm`, `update` (cli:sbx `skills`).
  2. El almacén es `.../sandboxes/agent-skills`; las entradas se enlazan en solo lectura en el directorio de skills del agente al arrancar el contenedor; `--skills off|readonly|readwrite`; `skills.defaultMode` (probe:sbx-skills-ls, cli:sbx `skills`).
  3. Las skills importadas llegan a Claude, Codex, Copilot, Cursor, Droid, OpenCode (cli:sbx `skills import`).
  4. `docker-agent` descubre `SKILL.md` en `~/.codex/skills/`, `~/.claude/skills/`, `~/.agents/skills/`, `.claude/skills/` del proyecto, `.github/skills/`, `.agents/skills/`; fuentes de GitHub desde v1.149.0; `context: fork` ejecuta una skill como subagente (02:F38).
  5. El auto-kit de `docker-agent run --sandbox` copia las skills en `kit/skills/<name>/` (03:S33).
  6. `docker/skills` es el catálogo propio de Docker; `sbx skills add docker/skills` (03:S38).
- Figuras: ninguna (una tabla de directorios).
- Listados:
  - `sbx skills add anthropics/skills --skill pdf` y `sbx skills ls --json` (capture/out/15-skills-add.txt, 15-skills-ls.json).
  - `ls -l ~/.claude/skills` dentro de un sandbox `--skills readonly` (capture/out/15-skills-inside.txt).
- Preguntas abiertas: K15 (la forma del enlace dentro; si los sandboxes `shell` reciben un directorio de skills).

## Parte 5: docker-agent run y el archivo de agente

Tesis: Un archivo de agente son `agents`, `models`, `toolsets` y las reglas entre ellos, y `docker-agent run` conduce el bucle, lo graba y lo reproduce.

Acento: ciruela.

### 5.1 docker-agent run, docker-agent new y docker-agent doctor

- Tesis: `run` toma un archivo, una referencia OCI, un alias o nada, `new` escribe un archivo a partir de una descripción, y `doctor` dice qué modelo elegiría `auto` y por qué.
- Hechos:
  1. Formas de referencia: `./agent.yaml|.hcl`, `myorg/agent:tag`, un alias, una URL HTTP, nada (`docker-agent.yaml|yml|hcl` del proyecto, si no el integrado `default`; `coder` es un segundo integrado) (02:ref forms, cli:da `run`).
  2. `--exec` sin interfaz, `-` lee la entrada estándar, varios mensajes son turnos, `--last` imprime solo la respuesta final, `--json` emite eventos NDJSON (cli:da `run`).
  3. `--record [path]` escribe un casete y una prueba e2e de TUI; `--fake path` lo reproduce; `--fake-stream [15]` simula streaming (cli:da `run`).
  4. `--model [agent=]provider/model`, `--models-gateway`, `--flavor`, `--prompt-file`, `--working-dir`, `-w/--worktree`, `--worktree-base`, `--worktree-pr`, opciones `--hook-*`, `--on-event type=cmd` (cli:da `run`).
  5. `setup` tiene cuatro rutas: una clave de proveedor integrado en `~/.config/cagent/.env`, descarga de DMR, un extremo personalizado compatible con OpenAI, el arnés de Claude Code; `DOCKER_AGENT_NO_SETUP=1` (cli:da `setup`, 02:S8).
  6. `doctor` informa credenciales por proveedor, alcanzabilidad de DMR, la elección de `auto`, variables de entorno requeridas, y sale con código distinto de cero ante un problema; en este anfitrión eligió `dmr/ai/qwen3:latest` y no encontró ningún modelo utilizable (probe:docker-agent-doctor).
  7. `models list` consulta primero `/v1/models` del gateway; `toolsets` imprime 27 tipos (cli:da, probe:docker-agent-toolsets).
  8. `new --model` nombra anthropic, openai, google, dmr o un proveedor personalizado; `--max-iterations` por omisión 20 para DMR (cli:da `new`, C66).
- Figuras:
  - fig-5-1, tipo flow: el archivo de agente, `run`, el bucle (modelo, herramientas, subagentes), el flujo de eventos, la salida de la TUI o de `--exec`, con el casete escrito por `--record` y leído por `--fake` dibujado como almacén lateral. Estática.
- Listados:
  - `docker-agent doctor` tras actualizar DMR (capture/out/16-doctor.txt).
  - `docker-agent run --exec --last agents/pirate.yaml "…"` y el mismo con `--json` cortado a tres eventos (capture/out/17-run-last.txt, 17-run-json.ndjson).
  - la reproducción `--fake` del casete (capture/out/17-fake-replay.txt).
- Preguntas abiertas: K16 y K17 (el formato y el nombre del archivo de casete; si `--fake` reproduce sin un proveedor alcanzable; qué escribe `new`), C75.

### 5.2 agents:, models: y providers:

- Tesis: `agents` es el único bloque obligatorio, una referencia de modelo es `provider/model` o un nombre de `models`, y `providers` define extremos reutilizables como DMR.
- Hechos:
  1. Archivo mínimo: `agents.root` con `model`, `description`, `instruction`; las claves de nivel superior desconocidas se rechazan; `version` es una cadena "0" a "16"; los archivos antiguos migran, la sintaxis nueva falla con una pista (02:F18, 02:F19).
  2. Claves de agente: `instruction` o `instruction_file`, `add_date`, `add_environment_info`, `add_prompt_files`, `max_iterations` (0 ilimitado; 20 a 50 recomendado para agentes de shell), `max_consecutive_tool_calls` 5, `redact_secrets` true, `welcome_message`, `structured_output`, `cache`, `harness` (02:agent keys table).
  3. Referencias de modelo: `provider/model` en línea, un nombre de `models`, `auto` (primer proveedor con credenciales, luego un modelo DMR descargado), una aleación `a,b`, `first_available: […]` (02:F29).
  4. Claves de modelo: `temperature`, `max_tokens`, `thinking_budget` (cadenas de esfuerzo o enteros de tokens), `task_budget`, `fallback`, `cost`, `capabilities`, `provider_opts`, `bypass_models_gateway` (02:model keys).
  5. Proveedor DMR: `dmr`, `model: ai/qwen3`, URL base `http://localhost:12434/engines/llama.cpp/v1`, dentro del contenedor `http://model-runner.docker.internal/engines/v1`, `provider_opts.context_size`, `keep_alive`, `speculative_*`, `_configure` y `_unload` (02:F31, 03:S32).
  6. Proveedores personalizados: `providers.<name>` con `provider` (por omisión openai), `api_type openai_chatcompletions|openai_responses`, `base_url`, `token_key`, `auth.type workload_identity_federation` (02:F32).
  7. los `flavors` son parches YAML aplicados por `--flavor`; `debug config FILE [flavor…]` imprime la forma canónica (02:F36, cli:da `debug config`).
  8. Los ids de proveedor son nombres canónicos de models.dev con alias heredados (C58).
- Figuras:
  - fig-5-2, tipo structure: los bloques de `agents/pirate.yaml` y `agents/team.yaml` de la captura con flechas de `agents.root.model` a `models.local` a `providers.dmr`, y la decisión de `auto` dibujada como una pequeña escalera. Estática.
- Listados:
  - `agents/pirate.yaml` (capture/agents/pirate.yaml).
  - `docker-agent debug config agents/pirate.yaml cheap` (capture/out/16-debug-config-flavor.yaml).
- Preguntas abiertas: K16 (qué añade `debug config`, como `version: "16"` y valores por omisión), C83.

### 5.3 toolsets: y mcps:

- Tesis: Un toolset es un `type` de una lista fija de 27, las claves compartidas filtran y difieren sus herramientas, y el tipo `mcp` alcanza un servidor por referencia de Docker, por comando o por URL.
- Hechos:
  1. Los 27 tipos de `docker-agent toolsets` (probe:docker-agent-toolsets); `transfer_task` y `handoff` no son tipos (C56).
  2. Claves compartidas: `instruction`, `tools` (lista de permitidos), `defer` (expone `search_tool` y `add_tool`), `readonly`, `model`, `env`, `post_edit`, `timeout`, `allowed_domains`, `blocked_domains`, `allow_private_ips`, `lifecycle` (perfil, `startup_timeout`, política de reinicio, backoff) (02:toolset keys).
  3. Formas de `mcp`: `ref: docker:<name>` por el gateway de MCP, `command`/`args`/`env` stdio con instalación automática de aqua en `~/.cagent/tools/bin`, `remote.url` con `transport_type streamable|sse`, cabeceras, DCR de OAuth y una llamada de vuelta en 127.0.0.1 (02:F20, 02:toolsets table).
  4. `mcps:` en el nivel superior guarda definiciones reutilizables referenciadas por `{type: mcp, ref: <name>}` (02:top-level table).
  5. `mcp_catalog` usa un subconjunto http streamable incrustado del catálogo MCP de Docker sin el gateway (03:S34).
  6. `debug toolsets FILE --json` enumera herramientas y esquemas; `debug tool FILE TOOL '{json}'` llama a una herramienta sin turno de modelo y con efectos secundarios reales (cli:da `debug tool`).
  7. `filesystem` respeta `.agentsignore`; `shell` ejecuta una sesión nueva por llamada con `timeout` 30 y necesita aprobación salvo que se permita (02:toolsets table).
  8. v1.148.0 acota los resultados completos de herramienta a 50 KiB; `max_tool_result_tokens` recorta por el medio (02:F34).
- Figuras:
  - fig-5-3, tipo flow: un agente con tres toolsets `mcp`, `ref: docker:duckduckgo` por `docker mcp gateway run`, `command: node capture/mcp-echo.mjs` como proceso hijo, `remote.url` a un extremo streamable, cada uno con los nombres de herramienta que llegan. Estática.
- Listados:
  - `docker-agent toolsets --format json` cortado a cinco filas (capture/out/16-toolsets.json).
  - `docker-agent debug tool agents/files.yaml read_file '{"path":"README.md"}' --json` (capture/out/16-debug-tool.json).
- Preguntas abiertas: K16 y K29 (si `ref: docker:` funciona sin el Toolkit de Desktop), C73.

### 5.4 sub_agents, handoffs y background_agents

- Tesis: La delegación ejecuta un hijo en una subs sesión limpia y devuelve un resultado, un handoff mueve toda la sesión a otro agente, y los agentes en segundo plano se reparten en paralelo.
- Hechos:
  1. `sub_agents: [names or refs]` inyecta `transfer_task(agent, task, expected_output)`; el hijo corre en una subs sesión con una tarea limpia; el padre bloquea; siempre auto-aprobado; profundidad limitada a 10; ciclos rechazados (02:F22).
  2. `handoffs: [names]` inyecta `handoff(agent)`; el siguiente agente ve todo el historial; el anterior sale del bucle; `force_handoff` enruta de forma determinista tras una respuesta final (02:F22).
  3. `background_agents` da `run_background_agent`, `list_…`, `view_…`, `stop_…`, `wait_background_agents` (timeout 300, máximo 3600); los destinos deben estar en `sub_agents` (02:toolsets table).
  4. Enrutado por ganchos desde v1.147.0: `routing.allowed_agents`, `routing.default_agent`, ganchos `before_agent_run` y `after_agent_complete`, elementos `routing_decision`, eventos `agent_route` (02:F23).
  5. Las referencias externas sirven como subagentes (`name:ref`, fijadas con `@sha256:`) (02:F42).
  6. El toolset `plan` es una libreta compartida bajo `~/.cagent/plans/`; `docker-agent plans` la edita desde el anfitrión con `--expected-version` y código de salida 3 (02:toolsets table, cli:da `plans`).
  7. Errores conocidos: salida de handoff descartada (#4242), carrera de `transfer_task` (#4156) (04:GH-AGENT).
- Figuras:
  - fig-5-4, tipo sequence: `root` llama a `transfer_task` a `writer` (subs sesión, resultado devuelto), luego `handoff` a `reviewer` (misma sesión, root sale), con los ids reales de llamada de la captura. Animada.
- Listados:
  - `agents/team.yaml` (capture/agents/team.yaml).
  - la llamada `transfer_task` y su resultado, y la llamada `handoff`, de `--json` (capture/out/18-transfer-task.json, 18-handoff.json).
- Preguntas abiertas: K18 (si `ai/qwen3` emite las llamadas a herramientas; si no, el respaldo de 07).

### 5.5 permissions:, --safety y hooks:

- Tesis: Cuatro modos de seguridad, tres listas de patrones y un orden fijo de ganchos deciden si una llamada a herramienta se ejecuta, y la documentación dice que esto no es una frontera de seguridad.
- Hechos:
  1. Modos: `strict`, `balanced`, `restricted`, `autonomous`; `--yolo` equivale a `autonomous`; precedencia `--safety` > `--yolo` > alias > `settings.safety` > `agents.<n>.safety` > `runtime.safety` > valor por omisión histórico; las sesiones reanudadas conservan su modo (02:F24, cli:da).
  2. Patrones: `allow`, `ask`, `deny` con comodines y coincidencia de argumentos como `shell:cmd=ls*` y `write_file:path=/etc/*`; deny > allow > ask > modo; se fusionan el nivel de agente y `settings.permissions` (02:F25).
  3. Orden: `tool_input_transform`, `tool_guard`, `preempt_yolo` `pre_tool_use`, deny, allow, ask, modo de seguridad, `pre_tool_use`, confirmación del usuario (02:F26).
  4. 33 eventos de gancho; tipos `command` (JSON en la entrada y la salida estándar, la salida 2 bloquea), `builtin`, `model`, `evaluator`; opciones `timeout` 60, `on_error`, `strict_output`; orden de fusión YAML del agente, `settings.hooks`, `hooks.d/*.yaml`, opciones `--hook-*` (02:F27).
  5. `redact_secrets: true` es el valor por omisión e instala el integrado en tres fases con el conjunto de reglas portcullis (02:F28).
  6. Problema #4476: las reglas de permiso `shell:cmd=ls*` aprueban comandos encadenados; los permisos se aplican en el cliente; `--sandbox` es la frontera (02:F25).
  7. `serve mcp --http`, `serve a2a` y `serve chat` usan `restricted` por omisión (cli:da).
- Figuras:
  - fig-5-5, tipo decision: una llamada de `shell` recorre las nueve etapas con el patrón de deny de la captura deteniéndola, y una segunda llamada que llega a la puerta del modo `restricted`. Estática.
- Listados:
  - `agents/guarded.yaml` con `permissions` y un gancho `command` (capture/agents/guarded.yaml).
  - el JSON de entrada estándar del gancho y la llamada denegada en el NDJSON (capture/out/19-hook-stdin.json, 19-deny.ndjson).
- Preguntas abiertas: K19 (el JSON exacto de `permission_decision` que debe devolver el gancho; qué imprime `restricted` cuando deniega).

### 5.6 session.db, sessions diff y docker-agent eval

- Tesis: Cada ejecución son filas en un archivo SQLite, `sessions diff` encuentra la primera llamada a herramienta en que dos ejecuciones difieren, y `eval` reproduce sesiones guardadas en contenedores y las puntúa.
- Hechos:
  1. `session.db` bajo `~/.cagent` (`DOCKER_AGENT_DATA_DIR`, `--data-dir`, `-s`); `--session -1` reanuda la más reciente; `--session-read-only`; títulos de `title_model`; costes de models.dev con sobrescrituras `cost:` (02:F48).
  2. Compactación al 90 % (`compaction_threshold`, `compaction_model`), `max_tool_result_tokens`, `num_history_items`; `budget.max_cost|max_tokens|max_time` comprobado en los límites de turno (02:F34, 02:F35).
  3. `sessions diff A B [--json] [--fail-on-divergence]` compara secuencias de llamadas a herramientas, no prosa, y se detiene en la primera divergencia (cli:da `sessions diff`).
  4. `eval FILE [./evals]` ejecuta archivos de sesión JSON en contenedores con `docker/docker-agent:<cli version>` inyectado; métricas Tool Calls F1, Relevance (juez), Size, Assertions; `/eval` en la TUI guarda una sesión como eval (02:F46).
  5. `-c` por omisión 10, `--judge-model` por omisión `openai/gpt-5.6-terra`, `--judge-type llm|evaluator`, `--repeat`, `--baseline` con `--regression-tolerance`, `--output <eval-dir>/results` (cli:da `eval`, C65).
  6. `-w/--worktree` corre en `<data-dir>/worktrees/<name>` en la rama `worktree-<name>` (02:F51).
  7. Los presupuestos no se reenvían en los agentes servidos (C76).
- Figuras:
  - fig-5-6, tipo timeline: dos sesiones en un eje de llamadas a herramientas con la primera llamada divergente marcada, y las puntuaciones de eval para el mismo agente debajo. Estática.
- Listados:
  - `docker-agent sessions diff -1 -2 --json` (capture/out/20-sessions-diff.json).
  - `evals/greet.json` y el resumen de la ejecución de `eval` (capture/evals/greet.json, capture/out/21-eval.txt).
- Preguntas abiertas: K20 y K21 (si `eval` corre con `--judge-model dmr/ai/qwen3`; la forma del JSON de resultados; el esquema del archivo de eval).

## Parte 6: docker-agent serve y share

Tesis: Un archivo de agente responde por REST y SSE, un extremo compatible con OpenAI, MCP, ACP y A2A, viaja como artefacto OCI firmado y corre sobre un modelo local.

Acento: índigo.

### 6.1 serve api y serve chat

- Tesis: `serve api` es el plano de control completo con sesiones y SSE en el puerto 8080, y `serve chat` es el subconjunto compatible con OpenAI en el puerto 8083.
- Hechos:
  1. `serve api <file|dir|ref>` en 127.0.0.1:8080; `--auth-token`; `--max-request-size` 1 MiB; `-s` por omisión `session.db` en el directorio actual; `--session-workingdir-root`; `--pull-interval`; `--fake` y `--record` (cli:da `serve api`, C63).
  2. Extremos: `GET /api/agents`, `POST /api/sessions`, `GET /api/sessions/:id/events` con `Last-Event-ID` y `?since=`, `POST /api/sessions/:id/agent/:agent` (ejecución SSE), `/steer`, `/followup` con Idempotency-Key, `/elicitation`, `/fork`, `GET /api/ping`, `POST /api/mcp-oauth/callback` (02:F41).
  3. Tipos de evento: `stream_started`, `agent_choice`, `tool_call`, `tool_call_confirmation`, `tool_call_response`, `plan_changed`, `stream_stopped`, `error` (02:F41).
  4. `serve chat` en 127.0.0.1:8083: `/v1/chat/completions` y `/v1/models`; el id de modelo es el nombre del agente; `--api-key`, `--api-key-env`, `--insecure-no-auth`, `--conversations-max` indexado por `X-Conversation-Id`, `--conversation-ttl` 30m, `--request-timeout` 5m, `--max-idle-runtimes` 4, `--safety` por omisión restricted (cli:da `serve chat`).
  5. El enlace fuera de loopback requiere un token salvo `--insecure-no-auth` (02:F40).
  6. Una ejecución interactiva puede exponer el mismo plano de control con `--listen` oculto; registro de descubrimiento `<data-dir>/runs/<pid>.json` (02:F41).
- Figuras:
  - fig-6-1, tipo sequence: cliente, `serve api`, `POST /api/sessions`, `POST …/agent/pirate`, los marcos SSE de `stream_started` a `stream_stopped`, con un prefijo real de id de sesión. Animada.
- Listados:
  - la secuencia de `curl` y los marcos SSE (capture/out/22-api-session.json, 22-api-events.sse).
  - `GET /v1/models` y un `POST /v1/chat/completions` (capture/out/23-chat-models.json, 23-chat-completion.json).
- Preguntas abiertas: K22 y K23 (forma del marco SSE; si `--fake` funciona bajo `serve api` para la captura).

### 6.2 serve mcp y serve acp

- Tesis: `serve mcp` convierte un agente en una herramienta MCP por stdio o HTTP streamable, y `serve acp` habla JSON-RPC con un editor por stdio.
- Hechos:
  1. `serve mcp FILE` por stdio por omisión; `--http` en 127.0.0.1:8081 (HTTP streamable sin estado según la revisión 2026-07-28 de la especificación MCP); `-a` un agente, si no todos; `--tool-name` renombra; `--attach [pid|address|session]` expone una TUI en ejecución; `--mcp-keepalive` solo stdio; `--safety` y `--auth-token` solo con `--http` (cli:da `serve mcp`, 02:F40).
  2. Añadirlo a un cliente con `claude mcp add … -- docker agent serve mcp …` (02:capture 13).
  3. `serve acp FILE` por stdio: `initialize`, `session/new`, `session/prompt`, `session/load`; entrada `agent_servers` de Zed `["agent","serve","acp","./agent.yaml"]` (02:F40, 02:S22).
  4. El puente de elicitación ACP y el borrado de sesiones llegaron en los últimos 90 días (02:gap 16).
  5. Problema #4420: la petición de permiso de ACP muestra solo «Shell» (04:GH-AGENT).
  6. Los presupuestos no se reenvían (C76).
- Figuras:
  - fig-6-2, tipo flow: el archivo de agente servido de dos formas, líneas stdio a un editor (ACP) y POST HTTP al puerto 8081 (MCP), con los nombres de método en cada ruta. Estática.
- Listados:
  - MCP stdio: las líneas `initialize`, `tools/list`, `tools/call` (capture/out/24-mcp-stdio.jsonl).
  - ACP: `initialize` y `session/new` (capture/out/25-acp.jsonl).
- Preguntas abiertas: K24 y K25 (los campos del resultado de `initialize` de MCP; las formas de respuesta de ACP).

### 6.3 serve a2a

- Tesis: `serve a2a` publica una tarjeta de agente en el puerto 8082 y responde a `SendMessage`, y las limitaciones que enumera la documentación se ven en la tarea que devuelve.
- Hechos:
  1. `serve a2a FILE` en 127.0.0.1:8082; `-a` por omisión el primer agente del equipo; `--auth-token`, `--cors-origin`, `--insecure-no-auth`, `--safety` por omisión restricted, `-s` base de datos de sesiones (cli:da `serve a2a`, C64).
  2. La ruta de la tarjeta y la versión del protocolo se capturan, no se suponen (C71).
  3. Limitaciones: las llamadas a herramientas no son eventos A2A, sin artefactos, sin memoria, los multiagente «needs further work» (02:S6, C70).
  4. El toolset `a2a` es el lado cliente: una herramienta por skill remota, `url`, prefijo `name`, `headers`, `allow_private_ips` (02:toolsets table).
  5. A2A 101 (`manuals/a2a-101`) define los campos de la tarjeta, `SendMessage` y los estados de tarea que reutiliza esta sección; la captura compara la tarjeta servida contra R.2 de ese manual (a2a-101 manual.json).
  6. La posición de Docker en 2025: «we don't currently have a solution» para A2A (04:T18 [25:00]); `serve a2a` existe desde la reestructuración de v1.23.4 (02:S14).
- Figuras:
  - fig-6-3, tipo sequence: el cliente lee la tarjeta, `SendMessage`, la llamada al modelo del agente por DMR, la respuesta `Task` o `Message`, `GetTask`, dibujado con los estilos de flecha que usa A2A 101. Animada.
- Listados:
  - la tarjeta del agente (capture/out/26-agent-card.json).
  - una petición y respuesta de `SendMessage` (capture/out/26-send-message.http).
- Preguntas abiertas: K26 (ruta de la tarjeta, `protocolVersion`, si la respuesta es `Message` o `Task`, si `GetTask` funciona, los nombres de método JSON-RPC).

### 6.4 share push --key y share pull --key

- Tesis: Un archivo de agente viaja como artefacto OCI cuyas anotaciones de manifiesto llevan la versión, las etiquetas y una atestación DSSE, y `--key` permite a quien lo extrae verificarlo o descifrarlo.
- Hechos:
  1. `share push FILE REF [--key] [--encrypt]`; el YAML siempre se empuja en claro; la clave es PEM u OpenSSH (Ed25519, ECDSA, RSA) o una contraseña de 16 bytes o más; `--encrypt` incrusta una copia cifrada; Ed25519 no puede cifrar (cli:da `share push`).
  2. `share pull REF [--force] [--key]` verifica la firma o el MAC y falla en un artefacto sin proteger cuando se da una clave; `DOCKER_AGENT_ENCRYPT_KEY` sustituye (cli:da `share pull`).
  3. Anotaciones: `io.docker.agent.version`, `io.docker.cagent.version` (heredada), `io.docker.agent.tags`, `io.docker.agent.attestation` (DSSE sobre in-toto Statement v1), `in-toto.io/predicate-type` con predicateType `https://docker.com/docker-agent/share/publication/v1` (02:F42).
  4. `docker-agent run myorg/agent@sha256:…` ejecuta desde un registro; `sub_agents` pueden ser referencias; las configuraciones de OCI o HTTP están acotadas a 32 MiB (02:F42).
  5. `agentcatalog/*` es el espacio de nombres de Hub de Docker con `content_types: ["agent"]`; `docker run` sobre un artefacto así falla (02:F43, 04:T09 [12:30]).
  6. `instruction_file` se incrusta al empujar (02:agent keys).
- Figuras:
  - fig-6-4, tipo structure: el manifiesto empujado con su configuración, una capa y el bloque de anotaciones, el sobre DSSE abierto un nivel y la comprobación de `share pull --key`. Estática.
- Listados:
  - `share push agents/pirate.yaml localhost:5000/pirate:1 --key file://capture/keys/ed25519` y el manifiesto de `imagetools inspect --raw` (capture/out/27-share-push.txt, 27-manifest.json).
  - `share pull --key` y `run localhost:5000/pirate:1` (capture/out/27-share-pull.txt, 27-run-ref.txt).
- Preguntas abiertas: K27 (¿`share push` acepta un registro local en HTTP en claro; los tipos de medio exactos).

### 6.5 dmr/ai/qwen3, los models: de Compose y el servicio docker/mcp-gateway

- Tesis: Un modelo local es un proveedor en el puerto 12434, un archivo de Compose une ese modelo y un gateway de MCP a un servicio, y tres gateways con un mismo nombre se mantienen distintos.
- Hechos:
  1. URL base de DMR: anfitrión `http://localhost:12434`, contenedores de Desktop `http://model-runner.docker.internal`, contenedores de Engine `http://172.17.0.1:12434`; rutas de OpenAI bajo `/engines/v1/`, de Anthropic bajo `/anthropic/v1/messages` o `/v1/messages`, de Ollama bajo `/api/`; sin clave (03:(b)4, 03:(b)5, C79).
  2. DMR está desactivado por omisión desde Desktop 4.71.0; `docker desktop enable model-runner --tcp 12434`; los modelos son artefactos OCI del espacio de nombres `ai/`; descarga por inactividad tras unos 5 minutos (03:(b)2, 03:(b)9, 03:(b)10).
  3. `docker model status --json`, `pull`, `ls`, `requests --model M -f`, `unload`; `docker model configure` está en disputa (03:S50, C77).
  4. `models: { llm: { model: ai/qwen3, context_size, runtime_flags } }` de Compose y `services.x.models: [llm]` inyectan `LLM_URL` y `LLM_MODEL`; sintaxis larga `endpoint_var` y `model_var`; la URL inyectada es `http://model-runner.docker.internal/engines/v1/` en Desktop (03:(c)1 a (c)3).
  5. El servicio de gateway: `image: docker/mcp-gateway`, `use_api_socket: true`, `command: [--transport=streaming, --servers=duckduckgo]`, los consumidores leen `http://mcp-gateway:8811` (03:(c)6, 03:(a)7).
  6. Tres gateways: el del lado del anfitrión de sbx (`sbx mcp`), el del Toolkit (`docker mcp gateway run`, 16 clientes, 1 CPU y 2 GB por contenedor de servidor), el alojado y gobernado («invite-only») (C88, C91).
  7. `docker-agent` alcanza un servidor del catálogo con `ref: docker:<name>` por el gateway del Toolkit; la plantilla de sandbox de Docker Agent trae `docker-mcp` de `docker/mcp-gateway:v2` (03:S34, 03:S55).
  8. Compose no puede iniciar sandboxes; Compose dentro de un sandbox corre sobre el motor privado (C96, 03:(c)10).
- Figuras:
  - fig-6-5, tipo structure: el mapa de direcciones de DMR con las cinco URL base y los tres subcaminos del motor, cada uno etiquetado con quién lo llama. Estática.
  - fig-6-6, tipo flow: el `compose.yaml` de la captura: servicio `agent`, servicio `mcp-gateway` con el socket de API, DMR detrás de `model-runner.docker.internal`, las variables inyectadas nombradas. Estática.
- Listados:
  - `docker model status --json` y `curl localhost:12434/engines/v1/models` (capture/out/28-model-status.json, 28-models.json).
  - `compose/compose.yaml` y `docker compose config` cortado a las variables inyectadas (capture/compose/compose.yaml, capture/out/29-compose-config.yaml).
  - `docker mcp gateway run --transport streaming --servers duckduckgo` y `docker mcp tools ls` (capture/out/29-gateway-tools.txt).
- Preguntas abiertas: K28 y K29 (la versión de DMR tras actualizar Desktop; `configure`; la versión de mcp-gateway; la etiqueta `:v2`), C77, C89, C92.

## Parte 7: Operarlo

Tesis: El mismo sandbox pasa a la nube en un segundo, una organización lo acota con políticas y lee su registro de auditoría, los comandos antiguos se corresponden con los nuevos, y las afirmaciones se pueden comprobar.

Acento: verde azulado.

### 7.1 sbx --cloud run, sbx move y sbx ttl

- Tesis: Un sandbox de nube es la misma microVM sobre el cómputo de Docker, facturada por segundo en cinco formas, con un techo de TTL de 24 horas y créditos y políticas aparte.
- Hechos:
  1. `sbx --cloud` despacha a la API de Cloud Sandboxes; la nube oculta `daemon`, `prune`, `settings`, `skills`; `attach`, `ttl` y `volume` son solo de nube; `rm --all` está deshabilitado (cli:sbx-cloud, C47).
  2. Formas: micro 1 vCPU/2048 MiB, small 2/4096 (por omisión), medium 4/8192, large 8/16384, xl 16/32768; precios $0.07, $0.14, $0.28, $0.56, $1.12 por hora, medidos por segundo, en pausa no cuesta nada; crédito promocional de $250 (cli:sbx `template load`, 03:S70, C101).
  3. TTL por omisión 1h, techo duro de 24h desde la creación, `sbx ttl +2h NAME`, `--on-timeout stop|restart|delete`; v0.47.0 añadió el estado detenido (cli:sbx `ttl`, `create`, 01:F109).
  4. Sin espacio de trabajo del anfitrión; `--image-ref` para crear en línea; las plantillas deben existir ya en el registro de nube; `attach` con `Ctrl-\` para desconectar; `ssh <sbx_id>@sbx_cloud`; URL HTTPS públicas para puertos TCP; los volúmenes son instantánea al salir, gana el último que escribe (cli:sbx `attach`, `volume`, 01:F110).
  5. `sbx move NAME --to cloud|local`: captura el sistema de archivos como imagen; las credenciales, los montajes del anfitrión, las reglas locales y los procesos en ejecución no viajan; las reglas de kit sí; mover a local prepara hasta 32 GiB; nombre por omisión `moved-<source>` (cli:sbx `move`).
  6. `sbx --cloud policy init` fija un valor por omisión de cuenta o de sandbox y se puede volver a ejecutar; las políticas del anfitrión no aplican (cli:sbx `policy init`).
  7. Necesita sbx 0.45.1+, un plan de pago por uso en una cuenta Personal o Pro; la consola es agentic-platform.docker.com; cuotas 10 concurrentes, 50 guardados, 100 volúmenes, 100 créditos (C36, C103, 03:(g)5).
  8. Offload es otro producto (un demonio remoto para Desktop) y no es una ruta de sandbox (C98, C99).
- Figuras:
  - fig-7-1, tipo flow: `sbx move --to cloud` con lo que viaja (imagen del sistema de archivos, reglas de kit, puertos TCP como URL) y lo que se queda (credenciales, montajes del anfitrión, reglas locales, procesos), y el reloj de TTL en el destino. Estática.
- Listados:
  - `sbx --cloud run -d shell --name cloud-demo --ttl 15m --on-timeout delete`, `sbx --cloud ls --json`, `sbx ttl cloud-demo --json` (capture/out/33-cloud-run.txt, 33-cloud-ls.json, 33-ttl.json; necesita aprobación, cuesta dinero).
  - la salida de `sbx move demo --to cloud` (capture/out/33-move.txt; necesita aprobación).
- Preguntas abiertas: K33 (todo; requiere aprobación), C104.

### 7.2 sbx policy ls --source org, --profile y el JSONL de auditoría

- Tesis: Una organización escribe políticas en Docker Home, el demonio las recoge cada cinco minutos, las reglas locales solo pueden acotar, y cada decisión cae en un archivo JSONL rotativo.
- Hechos:
  1. Políticas de organización: escritas en Docker Home bajo una suscripción de AI Governance aparte, sincronizadas cada 5 minutos, límites 100 políticas, 250 reglas, 400 KB; «a local deny can only narrow, never widen» (01:F114, cli:sbx `create --deny-network`).
  2. `sbx policy ls --source org`, `--include-inactive`, `--profile`; `sbx policy profile ls` enumera perfiles de la gobernanza remota; `create --profile` asigna uno (cli:sbx `policy ls`, `policy profile`, `create`).
  3. Cuatro superficies de control: red, sistema de archivos, credenciales, herramientas MCP; las políticas MCP son Cedar con recursos `MCP::Primordial` y `MCP::Tool` y `@requireApproval` (04:B15, 03:S27).
  4. Auditoría: `audit-<utc>-<uuid>-<seq>.jsonl` bajo `~/Library/Logs/com.docker.sandboxes/sandboxes/auditkit/` (macOS), rotación cada 5 minutos, 1000 eventos o 50 MiB; retención de 90 días en Docker Home; exportación CSV; guías de SIEM (01:F115).
  5. Cumplimiento de inicio de sesión: preferencias gestionadas de `com.docker.sbx`, `HKLM\SOFTWARE\Policies\Docker\SBX`, `/etc/docker-sbx/config.json` con `allowedOrgs` (01:F116).
  6. Los eventos de auditoría nombran el cliente (sbx) y el nombre de host; las ejecuciones de gh-aw los producen (04:B14).
  7. El uso local es gratis; la gobernanza es de pago; esta captura no tiene organización, así que `--source org` está vacío (03:(g)4).
- Figuras:
  - fig-7-2, tipo flow: política de Docker Home, recogida cada 5 minutos, `sandboxd`, la fusión con las reglas locales (solo acotar), la decisión del proxy, el archivo JSONL, rotación, subida, SIEM. Estática.
- Listados:
  - `ls` del directorio de auditkit y las primeras líneas de un archivo (capture/out/32-auditkit-ls.txt, 32-audit-head.jsonl).
  - `sbx policy ls --source org` y `sbx policy profile ls` sin organización (capture/out/32-policy-org.txt, 32-policy-profile.txt).
- Preguntas abiertas: K32 (si existen archivos de auditoría locales sin suscripción; sus campos), C37.

### 7.3 De docker sandbox y cagent a sbx y docker agent

- Tesis: Dos cambios de nombre y una reestructuración de la CLI cambiaron cada comando del material de 2025 y principios de 2026, y esta sección asigna a cada línea antigua su reemplazo.
- Hechos:
  1. Cronología: sandboxes de contenedor en Desktop 4.50.0 (2025-11-06), microVM en 4.58.0 (2026-01-26), v0.21.0 independiente (2026-03-31), 4.80.0 elimina el complemento (2026-06-29); `cagent` v0.5.0 (2025-09-01), reestructuración v1.23.4 (2026-02-19), cambio de nombre v1.30.0 (2026-03-09), 4.81.0 elimina cagent (2026-07-06) (01:timeline, 02:timeline).
  2. El árbol de comandos del complemento v0.12.0 frente a sbx v0.47.0: `create cagent` a `create docker-agent` (alias conservado), `network proxy` a `policy allow|deny network`, `network log` a `policy log`, `save` a `template save`, `--pull-template` a `--pull`, `ls` «List VMs» a `ls` (cli:sandbox, cli:sbx, C108, C109).
  3. El complemento `docker agent` v1.32.4 frente a `docker-agent` v1.149.0: añadidos `setup`, `doctor`, `models`, `toolsets`, `board`, `plans`, `sessions`, `debug`, `sandbox`, `getting-started`, `serve chat`; añadidos `--safety`, `--last`, `--flavor`, `--worktree*`, `--sbx`, `--kit*`, `--cloud`, `share --key` (cli:agent, cli:da, 02:conflict 1).
  4. El mapa de cagent a docker-agent: comandos, variables de entorno, URL de documentación, nombres de instalación, imágenes de Hub `docker/cagent` a `docker/docker-agent`, anotación `io.docker.cagent.version` conservada (02:F12, 02:F44).
  5. La lista de consejo obsoleto S1 a S30 (05-conflicts-register.md).
  6. Directorios de estado: heredados `~/.docker/sandboxes/`, `~/.sandboxd/`; nada migra (C17).
  7. Las rutas `~/.cagent`, `~/.config/cagent`, `~/Library/Caches/cagent` conservan el nombre antiguo (C54).
- Figuras:
  - fig-7-3, tipo timeline: dos pistas, sandboxes y agent, de 2025-09 a 2026-10 con las versiones y las tres eliminaciones de Desktop marcadas. Estática.
- Listados:
  - `docker sandbox version` en Desktop 4.94.0 y `docker agent version` junto a `docker-agent version` (capture/out/34-docker-sandbox.txt, 34-plugin-version.txt).
  - `sbx create cagent --help` mostrando el alias (capture/out/34-cagent-alias.txt).
- Preguntas abiertas: K34, C107.

### 7.4 kit-tck, sbx diagnose y las afirmaciones que comprobó este manual

- Tesis: Cinco afirmaciones de las propias páginas de Docker se pueden comprobar en un portátil, y esta sección dice cuáles confirmaron las capturas, cuáles discute la comunidad y cuáles quedan sin verificar.
- Hechos:
  1. Comprobado por captura: el centinela en el entorno y el intercambio en el proxy (K10), una petición bloqueada en el registro (K09), el motor privado (K04), commits de `--clone` por un remoto (K08), una firma de kit que verifica (K12), un modelo local sin clave (K17, K28).
  2. `kit-tck validate|inspect` es la suite de conformidad de la especificación con mitades de artefacto y de entorno de ejecución (01:F90).
  3. `sbx diagnose` es la única autocomprobación; `--output github-issue` prepara un informe (cli:sbx `diagnose`).
  4. Hallazgos de la comunidad con fechas: inicio de sesión obligatorio (HN01 2026-08-10, #321), VMM de código cerrado, bloqueo de `sbx ls` en macOS (#163), fallos de arranque en Windows (#350), agente Pi (#34), exfiltración por host permitido (HN01, T05), proxy MITM (#12), sorpresa del reenvío del agente SSH (#121), rendimiento (W01, #31) (04:community findings).
  5. Afirmaciones sin verificar que el manual no imprime como hecho: libkrun, una API HTTP de microVM, entorno de ejecución de Kubernetes, Warp Oz, cifras de tiempo de arranque (C4, C29, C105, C106).
  6. No existe en el corpus ninguna auditoría de terceros de la frontera de la microVM (04:T24).
  7. `docker-agent sessions diff --fail-on-divergence` es la comprobación de regresión que usa el kit de captura para las ejecuciones del agente (cli:da).
- Figuras:
  - fig-7-4, tipo comparison: izquierda, las afirmaciones con el archivo de captura que confirmó cada una; derecha, las que el manual deja sin verificar con su fuente. Estática.
- Listados:
  - `kit-tck validate ./kits/hello-kit` (capture/out/13-kit-tck.txt).
  - la tabla de cronometraje de tres creaciones (capture/out/35-timing.txt).
- Preguntas abiertas: K13 (disponibilidad de kit-tck en macOS), K35.

## Referencia

Acento: gris. Tesis: Tablas de consulta para cada nombre del manual.

### R.1 Comandos de sbx

Todos los comandos del árbol de ayuda de v0.47.0 (97 entradas): comando, propósito, opciones con valores por omisión, local o nube o ambos, marca de experimental. Fuente: cli:sbx, cli:sbx-cloud, probe:sbx-kit-ls. Incluye la nota de comandos ocultos (C16).

### R.2 Comandos de docker-agent

Todos los comandos del árbol de ayuda de v1.149.0 (47 entradas incluidas `getting-started`): comando, propósito, opciones con valores por omisión, cuáles necesitan Docker, cuáles necesitan un modelo. Fuente: cli:da, archivos de sonda.

### R.3 Claves de ajustes de sbx, variables de entorno y rutas

Las claves de `sbx settings list --json` con tipo, valor por omisión, RESTART, descripción (captura K02); las variables `DOCKER_SANDBOXES_*`, `SBX_*`, `SANDBOXES_STORAGE_ROOT` (01:4c, 01:4d); las variables `DOCKER_AGENT_*` con alias heredados (02:env vars); rutas de archivo en macOS, Windows y Linux para ambos productos (01:4e, 02:files table). Marca las claves documentadas que la CLI no enumeró (C19).

### R.4 Claves del archivo de agente

Claves de nivel superior (16), claves de `agents.<name>`, claves de `models.<name>`, claves de `providers.<name>`, claves compartidas de toolset, claves de definición de gancho, `permissions`, `budget`, `flavors`, `evaluators`, `runtime` (02:reference extraction, 02:S13). Una fila por clave con tipo, valor por omisión y la sección que la usa.

### R.5 Toolsets

Los 27 tipos de `docker-agent toolsets` con las herramientas que expone cada uno y sus opciones destacadas; una fila aparte para los implícitos `transfer_task` y `handoff` (02:toolsets table, probe:docker-agent-toolsets, C56).

### R.6 Proveedores y modelos

Los 31 ids de proveedor con sus variables de credencial, ids canónicos y heredados, esquemas de `auth` y `provider_opts` de DMR; las formas de presupuesto de pensamiento por proveedor; el intercambio de token de `--models-gateway` (02:F30, 02:F33, probe:docker-agent-doctor).

### R.7 Fuentes y registro de conflictos

La fijación, los archivos incluidos, las fuentes jerarquizadas y el registro de `05-conflicts-register.md` condensado a una fila por conflicto con la sección que lo discute y el estado tras las capturas. Incluye la tabla de consejo obsoleto S1 a S30 en forma breve.

### R.8 Glosario e índice de figuras

Una fila por término con su significado en este manual y la sección que lo define (sandbox, template, kit, mixin, workload, capability, workspace, clone mode, sentinel, policy scope, preset, proxy type, gateway, static set, agent file, toolset, sub-agent, handoff, safety mode, session, cassette, eval, flavor, alloy, shape, TTL, profile), seguido del bloque `figure-index`.

## Índice de figuras (33 figuras numeradas, más la figura 0.1 y la lámina)

| id | sección | tipo | una línea | animada |
|---|---|---|---|---|
| fig-0-1 | front | sequence | la gramática de flechas del intercambio de centinela: llamada, respuesta, escritura durable, cambio de estado, llamada al modelo, efecto, flujo, fallo | sí |
| plate | cover | sequence | `docker-agent run --sandbox` del hash del kit hasta la sesión guardada, por carriles | no |
| fig-1-1 | 1.1 | layers | anfitrión, hipervisor, núcleo invitado, containerd, dockerd privado, contenedor del agente, proceso docker-agent | no |
| fig-1-2 | 1.1 | comparison | las dos rutas de lanzamiento con sus nombres de imagen y opciones por omisión | no |
| fig-1-3 | 1.2 | sequence | una ejecución `--sandbox --exec`, del operador a session.db | sí |
| fig-2-1 | 2.1 | state | ausente, creado, en ejecución, detenido, eliminado, con los verbos | no |
| fig-2-2 | 2.3 | flow | template save, almacén de imágenes, tar, load, `--pull never -t` | no |
| fig-2-3 | 2.4 | tree | el directorio de estado de macOS, socket, registro, enlace simbólico, directorios heredados en gris | no |
| fig-3-1 | 3.1 | layers | la frontera de la microVM con cuatro puertas: montaje, red, credencial, MCP | no |
| fig-3-2 | 3.2 | flow | `--clone`: `/run/sandbox/source`, clon privado, git-daemon, remoto `sandbox-<name>` | no |
| fig-3-3 | 3.3 | decision | la escalera de política para `example.com:443` con los ids de regla capturados | no |
| fig-3-4 | 3.4 | sequence | una petición bloqueada, su fila de registro, el allow, la segunda petición por el proxy MITM | sí |
| fig-3-5 | 3.4 | comparison | un host permitido que lleva datos frente a un deny L7 de kit sobre `DELETE /repos/**` | no |
| fig-3-6 | 3.5 | sequence | el centinela en el entorno, el intercambio del proxy, el registro del receptor | sí |
| fig-3-7 | 3.6 | flow | el almacén MCP del anfitrión, el gateway por sandbox, servidores estáticos frente a cargados, `tools/list_changed`, OAuth | no |
| fig-4-1 | 4.1 | structure | `kit.yaml` junto a la anotación de su manifiesto OCI | no |
| fig-4-2 | 4.2 | tree | carga de trabajo más mixins resolviéndose en un conjunto de concesiones, la ampliación se detiene | no |
| fig-4-3 | 4.3 | flow | validate, pack, sign, push, verify, provenance con remitentes | no |
| fig-4-4 | 4.4 | flow | `sbxenv.yaml`, plan, aprobación, create, estado, segundo plan | no |
| fig-5-1 | 5.1 | flow | el bucle de run con el almacén de casetes para grabar y reproducir | no |
| fig-5-2 | 5.2 | structure | bloques `agents`, `models` y `providers` de los archivos de captura con la escalera de `auto` | no |
| fig-5-3 | 5.3 | flow | tres formas de toolset `mcp`: referencia de Docker, comando, remoto | no |
| fig-5-4 | 5.4 | sequence | `transfer_task` a una subs sesión, luego `handoff` en la misma sesión | sí |
| fig-5-5 | 5.5 | decision | una llamada de shell por las nueve etapas de aprobación | no |
| fig-5-6 | 5.6 | timeline | dos sesiones, la primera llamada divergente, las puntuaciones de eval | no |
| fig-6-1 | 6.1 | sequence | `serve api`: crear sesión, ejecutar agente, marcos SSE | sí |
| fig-6-2 | 6.2 | flow | un archivo servido como MCP por HTTP y como ACP por stdio | no |
| fig-6-3 | 6.3 | sequence | `serve a2a`: tarjeta, `SendMessage`, llamada al modelo, respuesta, `GetTask` | sí |
| fig-6-4 | 6.4 | structure | el manifiesto del artefacto de agente con sus anotaciones y el sobre DSSE | no |
| fig-6-5 | 6.5 | structure | el mapa de direcciones de DMR | no |
| fig-6-6 | 6.5 | flow | la pila de Compose de la captura: agent, mcp-gateway, DMR, variables inyectadas | no |
| fig-7-1 | 7.1 | flow | `sbx move --to cloud`: qué viaja, qué se queda, el TTL | no |
| fig-7-2 | 7.2 | flow | recogida de política de organización, fusión que solo acota, decisión, JSONL de auditoría, rotación, SIEM | no |
| fig-7-3 | 7.3 | timeline | dos pistas de producto de 2025-09 a 2026-10 con las tres eliminaciones de Desktop | no |
| fig-7-4 | 7.4 | comparison | afirmaciones confirmadas por captura frente a afirmaciones sin verificar | no |

Siete se animan en la web con un control Replay (figura 0.1, fig-1-3, fig-3-4, fig-3-6, fig-5-4, fig-6-1, fig-6-3); la impresión y el movimiento reducido muestran el fotograma final. La lámina es estática.

## Índice de listados (47 listados)

| n | sección | título | archivo fuente |
|---|---|---|---|
| 1 | 1.1 | grupos de comandos de `sbx --help` | capture/out/01-help-sbx.txt |
| 2 | 1.1 | grupos de comandos de `docker-agent --help` | capture/out/01-help-docker-agent.txt |
| 3 | 1.2 | el resumen de lanzamiento y la lista blanca de `--sandbox` | capture/out/30-sandbox-launch.txt |
| 4 | 1.2 | el 403 y `sandbox allow` | capture/out/30-blocked-403.txt, 30-sandbox-allow.txt |
| 5 | 1.2 | tres eventos de la ejecución en sandbox | capture/out/30-run.ndjson |
| 6 | 2.1 | `sbx create` y `sbx ls --json` | capture/out/04-create.txt, 04-ls.json |
| 7 | 2.1 | `sbx prune --dry-run --json` | capture/out/04-prune-dry-run.json |
| 8 | 2.2 | `sbx ports --publish` y el curl del anfitrión | capture/out/05-ports.json, 05-ports-curl.txt |
| 9 | 2.2 | `sbx cp` hacia dentro y hacia fuera | capture/out/06-cp.txt |
| 10 | 2.3 | `template save` con `-o` y `template ls --json` | capture/out/07-template-save.txt, 07-template-ls.json |
| 11 | 2.3 | una ejecución desde la plantilla guardada | capture/out/07-template-run.txt |
| 12 | 2.4 | bloque Platform de `sbx diagnose` | capture/out/02-diagnose.json |
| 13 | 2.4 | `sbx daemon status --json` | capture/out/02-daemon-status.json |
| 14 | 2.5 | cinco registros de ajustes | capture/out/02-settings.json |
| 15 | 2.5 | un ajuste con su origen | capture/out/02-settings-experimental.json |
| 16 | 3.1 | el invitado: núcleo, sistema operativo, motor, tamaño de página, montajes | capture/out/04-guest.txt |
| 17 | 3.2 | el clon dentro: remotos y HEAD | capture/out/08-clone-inside.txt |
| 18 | 3.2 | el lado del anfitrión: remoto, ls-remote, fetch | capture/out/08-clone-host.txt |
| 19 | 3.3 | la lista blanca equilibrada como reglas | capture/out/03-policy-balanced.json |
| 20 | 3.3 | `policy check network --verbose --json` antes y después | capture/out/09-check-verbose.json |
| 21 | 3.3 | `policy inspect <rule-id> --json` | capture/out/09-inspect-rule.json |
| 22 | 3.4 | el curl bloqueado y `policy log --json` | capture/out/09-blocked.txt, 09-policy-log.json |
| 23 | 3.4 | variables de proxy y ruta de la CA dentro | capture/out/04-env.txt |
| 24 | 3.5 | el centinela dentro y la cabecera del receptor | capture/out/10-env-sentinel.txt, 10-receiver.log |
| 25 | 3.5 | `secret ls --json` y `secret import --dry-run` | capture/out/10-secret-ls.json, 10-import-dry-run.txt |
| 26 | 3.5 | el centinela de GitHub y `gh api user` dentro (aprobación) | capture/out/10-github-sentinel.txt |
| 27 | 3.6 | `sbx mcp add` y `sbx mcp ls --json` | capture/out/11-mcp-add.txt, 11-mcp-ls.json |
| 28 | 3.6 | `sbx mcp inspect --json` | capture/out/11-mcp-inspect.json |
| 29 | 3.6 | `tools/list` desde dentro antes y después de `load` | capture/out/11-gateway-tools.json |
| 30 | 4.1 | `kit.yaml` de hello-kit | capture/kits/hello-kit/kit.yaml |
| 31 | 4.1 | el manifiesto con `vnd.docker.sandbox.kit.descriptor` | capture/out/13-manifest.json |
| 32 | 4.2 | `kit inspect` de un kit v3 de Docker, solo capacidades | capture/out/13-kit-inspect.json |
| 33 | 4.3 | `spec.yaml` de hello-mixin | capture/kits/hello-mixin/spec.yaml |
| 34 | 4.3 | validate, sign, verify | capture/out/12-validate.json, 12-sign.txt, 12-verify.json |
| 35 | 4.3 | una ejecución con `--kit` y `which jq` | capture/out/12-run-kit.txt |
| 36 | 4.4 | `sbxenv.yaml` | capture/env/sbxenv.yaml |
| 37 | 4.4 | dos planes, antes y después de una edición | capture/out/14-env-plan.txt, 14-env-plan-2.txt |
| 38 | 4.5 | `skills add` y `skills ls --json` | capture/out/15-skills-add.txt, 15-skills-ls.json |
| 39 | 5.1 | `docker-agent doctor` | capture/out/16-doctor.txt |
| 40 | 5.1 | `run --exec --last` y tres eventos `--json` | capture/out/17-run-last.txt, 17-run-json.ndjson |
| 41 | 5.2 | `agents/pirate.yaml` y su forma canónica con un flavor | capture/agents/pirate.yaml, capture/out/16-debug-config-flavor.yaml |
| 42 | 5.3 | `toolsets --format json` y `debug tool read_file` | capture/out/16-toolsets.json, 16-debug-tool.json |
| 43 | 5.4 | `team.yaml` y las llamadas `transfer_task` y `handoff` | capture/agents/team.yaml, capture/out/18-transfer-task.json, 18-handoff.json |
| 44 | 5.5 | `guarded.yaml`, la entrada estándar del gancho, la llamada denegada | capture/agents/guarded.yaml, capture/out/19-hook-stdin.json, 19-deny.ndjson |
| 45 | 5.6 | `sessions diff --json` y el resumen de eval | capture/out/20-sessions-diff.json, 21-eval.txt |
| 46 | 6.1 | la sesión de la API y los marcos SSE; `/v1/models` y una completion | capture/out/22-api-session.json, 22-api-events.sse, 23-chat-*.json |
| 47 | 6.2 a 7.4 | líneas stdio de MCP, líneas de ACP, la tarjeta A2A y `SendMessage`, manifiesto y extracción de `share push`, estado y modelos de DMR, `compose.yaml` y `config`, herramientas del gateway, ejecución y traslado en nube (aprobación), listado de auditkit, `docker sandbox version`, alias `cagent`, `kit-tck`, cronometraje | capture/out/24-*, 25-*, 26-*, 27-*, 28-*, 29-*, 33-*, 32-*, 34-*, 13-kit-tck.txt, 35-timing.txt |

La fila 47 representa 15 listados numerados de 47 a 61 en las secciones 6.2, 6.3, 6.4, 6.5, 7.1, 7.2, 7.3 y 7.4 tal como se enumeran en cada sección arriba; el recuento de listados del manual es 61 como máximo y 47 como mínimo, según qué capturas sujetas a aprobación se ejecuten.

## Presupuesto de páginas

33 secciones de cuerpo a 450-650 palabras con una a tres figuras y uno a tres listados cada una suman unas 90 páginas; el front matter son 4 páginas; las 8 secciones de referencia son unas 14 páginas; total unas 108 páginas. Si el recuento debe bajar a 32 o menos, pliega primero 4.5 en 4.4 (una sección, sin figura), luego 6.2 en 6.1 (una sección, una figura).
