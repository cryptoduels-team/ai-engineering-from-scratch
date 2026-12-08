# sbx y docker-agent

> Cada binario posee una cosa: sbx posee la microVM, su proxy y su almacén de secretos, y docker-agent posee el bucle entre un modelo, herramientas y subagentes.

Quieres que un agente de código trabaje en un repositorio, pero que no lea tus claves SSH ni llame a cualquier host que se le antoje. Docker te da dos programas de línea de comandos para ese trabajo, `sbx` y `docker-agent`. Un Mac con Docker Desktop también tiene un tercer nombre, `docker agent`, y esta sección traza la línea entre los tres.

Al terminar esta sección puedes nombrar al dueño de cada parte de un run con sandbox y elegir una ruta de lanzamiento. También puedes distinguir dos binarios de agente en una sola máquina.

## Lo que posee sbx

**Sandbox:** una microVM que `sbx` crea para un agente. Cada sandbox corre en una microVM pequeña con su propio kernel Linux {{docs-sbx Isolation layers}}, y tiene un Docker Engine privado. Dentro de `m101-demo`, la captura lee Linux 7.0.14 sobre Ubuntu 26.04.1 y Docker Engine 29.8.1 ([la captura](manuals/docker-sandboxes-101/capture/out/04-guest.txt)). El workspace aparece en la misma ruta absoluta, y los contenedores que inicia el agente nunca aparecen en `docker ps` de tu host {{docs-sbx Develop and test locally}}.

**sandboxd:** el daemon del host detrás de cada comando `sbx` local, al que se llega en `$HOME/Library/Application Support/com.docker.sandboxes/sandboxes/sandboxd/sandboxd.sock` ([la captura](manuals/docker-sandboxes-101/capture/out/02-daemon-status.txt)). `sbx` corre sin Docker Desktop y sin Docker Engine {{docs-sbx Install Docker Sandboxes}}. Sí necesitas un inicio de sesión de Docker con `sbx login`, y `sbx diagnose` lo reporta como `Authentication — authenticated` ([la captura](manuals/docker-sandboxes-101/capture/out/02-diagnose.txt)). [El conflicto C15](#s-ref-sources-and-the-conflicts-register) registra por qué ambas afirmaciones se sostienen.

El daemon también ejecuta el proxy, y una de sus dos categorías de log es `proxy` {{help-sbx sbx daemon log-level set}}. Toda conexión TCP saliente de la sandbox pasa por un proxy en tu host {{docs-sbx Architecture}}. En macOS, `sbx secret set` guarda cada clave en el Keychain del sistema {{docs-sbx Where secrets are stored}}. El proxy agrega la clave a una petición después de que la petición sale de la VM, así que la VM solo ve el marcador `proxy-managed` ([la captura](manuals/docker-sandboxes-101/capture/out/04-env.txt)). [El proxy](#s-sbx-policy-log-and-the-proxy) y [los secretos](#s-sbx-secret-set-import-and-set-custom) desmenuzan cada uno, y [la figura](#fig-1-1) muestra quién posee qué.

```figure
id: fig-1-1
kind: layers
title: lo que posee sbx y lo que posee docker-agent
claim: sbx posee cada capa desde el daemon hasta el kernel del guest, y docker-agent posee su binario, sus archivos y el bucle dentro del guest.
caption: Lee cada columna desde la banda del host hacia abajo, a través de la línea discontinua del hypervisor. El kernel y el engine vienen de m101-demo en las capturas del guest y del entorno. La columna de docker-agent viene de las capturas del run con sandbox.
```

```listing
title: los grupos de comandos de sbx
source: capture/out/01-help-sbx.txt
lang: text
note: Cada grupo se corta a los comandos que nombra esta parte, y los otros grupos y las flags se cortan.
---
$ sbx --help
Docker Sandboxes creates isolated sandbox environments for AI agents, powered by Docker.
…
Sandbox Commands:
…
  create      Create a sandbox for an agent
  exec        Execute a command inside a sandbox
…
  run         Run an agent in a sandbox
…
Management Commands:
  daemon      Manage sandboxd daemon
  diagnose    Diagnose common issues with your sbx installation
  mcp         Manage MCP servers
  policy      Manage sandbox policies
…
  secret      Manage stored secrets
…
```

## Los agentes que ejecuta sbx

`sbx run` acepta once nombres de agente: claude, codex, copilot, cursor, devin, docker-agent, droid, gemini, kiro, opencode y shell {{help-sbx sbx run}}. `sbx create` tiene ocho de ellos como subcomandos y deja fuera copilot, droid y kiro. Esos tres se mudaron a kits públicos, y desde v0.43.0 puedes iniciarlos por nombre otra vez {{rel-sbx v0.43.0}}. `sbx create docker-agent` también responde al alias `cagent` {{help-sbx sbx create docker-agent}}. `shell` te da un Bash login shell en una sandbox, sin ningún binario de agente instalado {{docs-sbx Shell}}. [El conflicto C9](#s-ref-sources-and-the-conflicts-register) lista las listas de agentes más cortas de las publicaciones antiguas.

## Lo que posee docker-agent

**Agent file:** un archivo YAML que nombra los agentes, sus modelos, sus toolsets y las reglas entre ellos. Docker Agent es un framework de código abierto para equipos de agentes de IA especializados {{docs-agent Docker Agent}}. Su comando `run` maneja el bucle: una llamada al modelo, las llamadas a herramientas que el modelo pide y los subagentes a los que delega. [La lección del bucle del agente](phases/14-agent-engineering/01-the-agent-loop) explica ese bucle, y [la Parte 6](#p-6) sirve y comparte el mismo archivo.

El binario `docker-agent` no aísla nada por sí solo. En el host, su toolset `shell` ejecuta comandos "in the user's environment" ([la captura](manuals/docker-sandboxes-101/capture/out/16-toolsets.txt)).

```listing
title: los grupos de comandos de docker-agent
source: capture/out/01-help-docker-agent.txt
lang: text
note: Cortado al grupo central y a cuatro de los comandos avanzados. El grupo diagnose, los otros comandos y las flags se cortan.
---
$ docker-agent --help
Docker AI Agent Runner.
…
Core Commands:
  getting-started Learn docker agent with a hands-on interactive tour
  run             Run an agent
  setup           Interactively set up a model (built-in provider, local, custom endpoint, or Claude Code)
  share           Share agents
…
Advanced Commands:
…
  eval            Run evaluations for an agent
…
  sandbox         Manage docker-agent sandbox settings
  serve           Start an agent as a server
  sessions        Inspect recorded sessions
…
```

## Dos rutas de lanzamiento

`sbx run docker-agent ~/my-project` arranca desde sbx. La sandbox usa `docker/sandbox-templates:docker-agent` y ejecuta `docker-agent run --yolo` cuando no pasas argumentos {{docs-sbx Docker Agent}}. Solo la configuración a nivel de proyecto en el workspace le llega.

`docker-agent run --sandbox agent.yaml` arranca desde tu agent file. Aquí `docker-agent` maneja la CLI `sbx` que instalaste {{docs-agent Sandbox Mode}}, y `--template` toma su valor por defecto, `docker/docker-agent-sbx-templates:latest` {{help-agent docker-agent run}}. Dos rutas usan dos imágenes, como resuelve [el conflicto C61](#s-ref-sources-and-the-conflicts-register). El kit de captura registró solo la segunda ruta, y [la sección siguiente](#s-docker-agent-run-sandbox-end-to-end) la sigue.

```figure
id: fig-1-2
kind: comparison
title: dos formas de iniciar docker-agent en una sandbox
claim: Ambas rutas terminan con docker-agent en una microVM, pero sbx run arranca desde una imagen de plantilla y docker-agent run --sandbox arranca desde tu agent file.
caption: Lee a lo largo de cada fila. La ruta A viene de la página de docs Docker Agent bajo docs-sbx, porque ninguna captura la ejecuta. La ruta B viene de las capturas del run con sandbox.
```

## Dos binarios de agente en una máquina

Docker Desktop 4.94.0 incluye Docker Agent v1.144.0 {{docs-desktop 4.94.0}} como el plugin de CLI `docker agent`. Homebrew instala v1.149.0 como `docker-agent`, y las docs dicen que también funciona como binario independiente {{docs-agent Docker Agent}}.

```listing
title: dos binarios de agente en el Mac de la captura
source: capture/out/29-docker-agent-plugin.txt
lang: text
note: No se corta nada.
---
$ docker agent version
docker agent version v1.144.0
Commit: 3873760f47ecf22f72f65bd776c056a337d6f35c
[exit 0]

$ docker-agent version
docker-agent version v1.149.0
Commit: Homebrew
[exit 0]
```

Las pistas que imprime v1.149.0 todavía dicen `docker agent sandbox allow <host>` ([la captura](manuals/docker-sandboxes-101/capture/out/16-sandbox-list.txt)), y en este Mac ese comando ejecuta v1.144.0. Este manual escribe `docker-agent` en cada comando y fija v1.149.0, como resuelve [el conflicto C48](#s-ref-sources-and-the-conflicts-register). Un tercer build corre dentro de la plantilla de la sandbox, como muestra [la sección siguiente](#s-docker-agent-run-sandbox-end-to-end).

La misma lista de plugins guarda `sandbox v0.13.0`, y `docker sandbox` imprime solo su aviso de eliminación ([la captura](manuals/docker-sandboxes-101/capture/out/29-docker-sandbox.txt)). [La sección de migración](#s-from-docker-sandbox-and-cagent-to-sbx-and-docker-agent) mapea sus comandos. La lista también guarda `ai v1.31.0`, el plugin detrás de `docker ai`, al que las docs llaman Gordon, el asistente de IA integrado en Docker {{docs-agent Docker Agent}}. Gordon queda fuera de este manual.

```takeaways
- Instala `sbx`, inicia sesión con `sbx login` y ejecuta sandboxes sin Docker Desktop.
- Escribe `docker-agent`, y comprueba `docker agent version` antes de seguir una pista que nombre `docker agent`.
- Empieza con `sbx run docker-agent` para un run de plantilla, o `docker-agent run --sandbox` para tu propio agent file.
```

Sources: help-sbx sbx run, sbx create, sbx create docker-agent, sbx daemon log-level set (research/sources/help-sbx.md); help-agent docker-agent run (research/sources/help-docker-agent.md); docs-sbx Isolation layers, Develop and test locally, Install Docker Sandboxes, Architecture, Where secrets are stored, Shell, Docker Agent (research/sources/docs-sandboxes.md); docs-agent Docker Agent, Sandbox Mode (research/sources/docs-docker-agent.md); docs-desktop 4.94.0 (research/sources/docs-desktop-release-notes.md); rel-sbx v0.43.0 (research/sources/sbx-releases.md); research/conflicts-register.md rows C9, C15, C48, C61, C72; capture/out/01-help-sbx.txt, 01-help-docker-agent.txt, 02-daemon-status.txt, 02-diagnose.txt, 04-env.txt, 04-guest.txt, 16-sandbox-list.txt, 16-toolsets.txt, 27-sandbox-run.txt, 27-inside.txt, 29-docker-agent-plugin.txt, 29-docker-plugins.txt, 29-docker-sandbox.txt