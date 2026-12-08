# Cómo leer este manual

> Cada salida de comando en este manual viene de un run grabado de sbx y docker-agent en una Mac, y cada regla remite a una fuente jerarquizada.

Este manual explica Docker Sandboxes, el CLI `sbx` en v0.47.0, y Docker Agent, el CLI `docker-agent` en v1.149.0. Sigue una tarea de principio a fin: ejecutar un agente en el que no confías sobre archivos en los que sí.

## Para quién es este manual

Ejecutas agentes de código como Claude Code o Codex en repositorios reales, y conoces Docker, git, y YAML. No has usado Docker Sandboxes ni Docker Agent.

Al terminar la última parte, podrás:

- Ejecutar un agente de código dentro de un sandbox, darle solo los archivos que necesita, y recuperar sus commits sin darle tus credenciales.
- Leer una línea de `sbx policy log` y decir qué regla permitió o bloqueó la conexión, y qué cambiar.
- Escribir un agent file que ejecute un equipo de agentes sobre herramientas locales y un modelo local, grabarlo, y reproducirlo desde el cassette.
- Servir el mismo agent file por la API HTTP, MCP, ACP, y A2A, y compartirlo como un artifact OCI firmado.
- Mapear cualquier comando del plugin de Docker Sandboxes de 2025 o del material de cagent a su forma actual.

[La lección de sandbox](phases/13-tools-and-protocols/26-skill-permissions-sandboxes-and-trust) explica cuándo una tarea necesita un proceso, un container, o una frontera de microVM. Este manual empieza donde esa lección termina, con dos productos que construyen la frontera de microVM.

## Cómo se hizo

El manual fija `sbx` v0.47.0 en el commit `0411f50e`, publicado el 2026-10-05, y `docker-agent` v1.149.0 en el commit de tag `bf4169c`, publicado el 2026-10-07. Los hechos se verificaron el 2026-10-08. `sbx` es un binario propietario sin fuente público, así que su texto de ayuda tiene el primer rango.

Los hechos provienen de siete fuentes, jerarquizadas por autoridad. Cuando dos discrepan, gana la de mayor rango y el texto lo dice.

| Rango | Fuente | Lo que el manual toma de ella | Clave de fuente |
|---|---|---|---|
| 1 | el texto de ayuda de `sbx` 0.47.0 y `docker-agent` 1.149.0, tal como lo imprimen los binarios | cada comando, flag, default, y ruta | `help-sbx` o `help-agent` y un comando |
| 2 | `agent-schema.json` en v1.149.0 | cada clave, tipo, y default del agent file | `schema` y una definición |
| 3 | la Sandbox Kit Spec v3 en el tag v3.0.0-m.8 | el descriptor del kit y cada capacidad | `kitspec` o `kitcap` y una sección o una capacidad |
| 4 | la documentación de Docker, tomada el 2026-10-08 | reglas y límites que el texto de ayuda no dice | `docs-sbx`, `docs-agent`, `docs-dmr`, `docs-mcp`, o `docs-desktop` y una página |
| 5 | las release notes de `sbx` y el changelog de `docker-agent` | cuándo un comportamiento apareció, cambió, o desapareció | `rel-sbx` o `rel-agent` y una versión |
| 6 | posts del blog de Docker y charlas | historia y posicionamiento, nunca una regla | `blog` o `talk` y una fecha |
| 7 | el kit de captura en `capture/` | cada salida de comando, archivo, y registro mostrado | el nombre del archivo de captura |

Las fuentes 1 a 5 están [incluidas sin cambios en el repositorio](manuals/docker-sandboxes-101/research/sources), así que cada regla se puede comprobar contra su fuente. El manual dice cada regla con sus propias palabras. Los posts del blog y las charlas no están incluidos.

Las fuentes discrepan en muchos lugares. Las mayores son las generaciones del kit ([conflicto C13](#s-ref-sources-and-the-conflicts-register)). También lo son los nombres de agente y la imagen de template de cada ruta de lanzamiento ([C9 y C61](#s-ref-sources-and-the-conflicts-register)). Otras son secrets del host que `sbx` nunca inyecta ([C7](#s-ref-sources-and-the-conflicts-register)) y los dos binarios de agente en una Mac ([C48](#s-ref-sources-and-the-conflicts-register)). [La referencia de fuentes](#s-ref-sources-and-the-conflicts-register) lista cada conflicto con la decisión que imprime este manual.

## El kit de captura

El kit de captura maneja los binarios reales de `sbx`, `docker-agent`, y `docker`, y escribe lo que imprimen en [su carpeta de salida](manuals/docker-sandboxes-101/capture/out). Enmascara los valores que cambian en cada run, usa solo la biblioteca estándar de Python, y tiene tres niveles grabados:

| Nivel | Qué necesita | Qué graba |
|---|---|---|
| A | `sbx`, `docker-agent`, y el cliente `docker` instalados, sin daemon, red, modelo, ni clave | versiones, ayuda raíz, `docker-agent doctor`, `toolsets`, `models list`, un dry run, y los comandos legacy de Desktop (archivos 00, 01, 16, 29) |
| B | `sbx` con sign-in, el daemon sandboxd, pulls de imágenes desde Docker Hub, y HTTPS a `example.com` y `mcp.deepwiki.com` | el ciclo de vida del sandbox, puertos, `cp`, templates, `--clone`, policy, secrets, MCP, kits, `env plan`, y skills (archivos 02 al 15) |
| M | Docker Desktop 4.94.0 con Docker Model Runner en el puerto TCP 12434 y `ai/qwen3:4b` pulled, más containers, Compose, buildx, y un registry local | runs de agente, teams, permisos, sesiones, eval, cinco servidores, `share`, Model Runner, Compose, `run --sandbox`, y el build del kit v3 (archivos 17 al 28, 98) |

El kit se grabó en una Mac con macOS 26.2 en Apple silicon. Ejecutó `sbx` v0.47.0, `docker-agent` v1.149.0, Docker Desktop 4.94.0, y Docker Model Runner con `ai/qwen3:4b`. El modelo default documentado, `ai/qwen3:latest`, falló dos veces al pull en esa Mac con un digest mismatch ([la captura](manuals/docker-sandboxes-101/capture/out/25-model-pull-latest.txt)). Por eso cada agent file nombra el tag 4B del mismo repositorio.

Este kit no puede correr offline en CI. `sbx` arranca microVMs reales desde imágenes en Docker Hub después de un sign-in de Docker, y los runs de agente necesitan un modelo. Cuando las herramientas faltan, `python3 capture/run.py --check` imprime `skipped` con el motivo y sale 0. El nivel C necesita Cloud Sandboxes, un token de GitHub, o un cambio en `~/.ssh/config`. No está grabado, y las secciones que lo necesitan citan la docs.

La mayoría de los runs del nivel M reproducen un cassette grabado con `--fake`, así una comprobación compara igual con igual. El eval, tres de los servidores, un run con un `base_url` explícito, y `run --sandbox` llaman al modelo en vivo con `temperature: 0`. [El README del kit](manuals/docker-sandboxes-101/capture/README.md) lista lo que el run grabado mostró y la docs no dijo.

## Convenciones

`docker-agent` nombra el binario de Homebrew, v1.149.0, en cada comando. `docker agent` nombra el plugin de Docker Desktop, v1.144.0 en la Mac de captura, y aparece solo donde un programa lo imprime.

`$CAPTURE` representa el directorio de captura y `$HOME` el directorio home. Los valores que cambian en cada run aparecen como tokens como `<uuid>`, `<hash>`, `<ts>`, y `<port>`. Las líneas de comando del nivel M omiten `--config-dir`, `--data-dir`, y `--cache-dir`, que apuntan a `capture/work/`.

Cada sección registra sus fuentes en el código fuente del manual, donde la auditoría verifica cada cita y cada número. Las secciones no las muestran. La referencia de fuentes las lista.

Un listing copia líneas de un archivo de captura sin cambios, y un `…` marca un recorte que explica la nota.

Las figuras se animan en la web, donde un botón Replay reproduce los pasos de nuevo. La versión impresa y el movimiento reducido muestran el frame final.

## Una primera ejecución

Necesitas `sbx` v0.47.0, un sign-in de Docker con `sbx login`, y una política de red global, que se fija una sola vez. La captura la fijó al preset balanced:

```listing
title: la política global, fijada una vez
source: capture/out/03-policy-init.txt
lang: text
note: No se recorta nada.
---
$ sbx policy init balanced
Global network policy initialized to "balanced".
[exit 0]
```

Luego crea un directorio scratch y abre un sandbox de shell sobre él:

```bash
mkdir -p ~/sbx-scratch
sbx run shell ~/sbx-scratch
```

`sbx run shell` te da un Bash login shell en un sandbox nuevo, nombrado `shell-sbx-scratch` según el default `<agent>-<workdir>` {{help-sbx sbx run}}. Adentro, `pwd` imprime la misma ruta que en tu host. Sal del shell, luego lista el sandbox y elimínalo:

```bash
sbx ls
sbx rm --force shell-sbx-scratch
```

La captura hizo su propio sandbox de shell con `sbx create`, que imprime este resumen:

```listing
title: el resumen de un sandbox de shell nuevo
source: capture/out/04-create.txt
lang: text
note: Las capas de imagen están enmascaradas como <layers>, y la pista final está recortada.
---
$ sbx create shell $CAPTURE/fixtures/repo --name m101-demo

sandbox    m101-demo
agent      shell
workspace  $CAPTURE/fixtures/repo (rw)
image      docker/sandbox-templates:shell-docker
cpu        10
memory     32 GiB

Pulling image
  <layers>
✓ Image ready
✓ Created sandbox m101-demo
…
```

Del lado del agente, enciende Docker Model Runner con TCP del host en el puerto 12434 y pull el modelo con `docker model pull ai/qwen3:4b`. Guarda este agent file como `dmr.yaml`:

```listing
title: un agente sobre un modelo local
source: capture/fixtures/agents/dmr.yaml
lang: yaml
note: No se recorta nada.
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

agents:
  root:
    model: qwen
    description: Answers with one word.
    instruction: Reply with exactly one word.
```

Ejecuta `docker-agent doctor` primero. Encuentra el runner y el modelo:

```listing
title: el doctor con Model Runner alcanzable
source: capture/out/25-doctor.txt
lang: text
note: Recortado a los bloques de Model Runner y selección de modelo.
---
…
Docker Model Runner
  Status: reachable, 1 model(s) pulled:
    - docker.io/ai/qwen3:4b

Model auto-selection
  auto -> dmr/docker.io/ai/qwen3:4b
…
```

Luego ejecuta el agente sin la interfaz de terminal:

```listing
title: una respuesta del modelo local
source: capture/out/25-run-dmr.txt
lang: text
note: No se recorta nada. La captura pasa el archivo por su ruta bajo fixtures/agents.
---
$ docker-agent run --exec --last fixtures/agents/dmr.yaml 'Say hello.'
Hello
[exit 0]
```

Abre ahora capture/out/27-sandbox-run.txt. Es el mismo tipo de run de agente dentro de un sandbox, y [la sección end-to-end](#s-docker-agent-run-sandbox-end-to-end) lo lee línea por línea.

## Cómo se ordenan las partes

La parte 1 pone ambos productos en una página. Las partes 2 a 4 toman `sbx` por partes: el sandbox y su daemon, las capas de aislamiento, y kits con environment files. Las partes 5 y 6 toman `docker-agent` por partes: el agent file y su run, luego el agente servido y compartido. La parte 7 cubre operación, y la referencia guarda las tablas de consulta:

```parts
```

## El color en las figuras

Cada tono mantiene un significado en todas las figuras:

```palette
```

[La figura](#fig-0-1) enseña los ocho estilos de flecha con intercambios de la captura.

```figure
id: fig-0-1
kind: sequence
title: cómo leer una figura de secuencia en este manual
claim: Cada estilo de flecha marca un tipo de intercambio, y cada etiqueta es un comando, regla, status, o evento real de la captura.
caption: Lee cada fila numerada desde la cola de la flecha hasta su cabeza, y la nota bajo cada etiqueta nombra el estilo. Las filas 1 a 7 provienen de las capturas blocked, allow, y allowed. Las filas 8 y 9 provienen del run por dentro y el cassette, y la fila 10 de la captura de auto-stop.
```

La llamada al modelo en la fila 8 pasa por el proxy, que [la figura](#fig-1-3) dibuja como un salto aparte.

Sources: help-sbx sbx run (research/sources/help-sbx.md); manual.json; research/sources/README.md; research/plan.md; research/conflicts-register.md rows C7, C9, C13, C48, C61; capture/README.md, capture/run.py; capture/fixtures/agents/dmr.yaml; capture/cassettes/18-files.yaml.gz; capture/out/README.md, 00-versions.txt, 03-policy-init.txt, 04-auto-stop.txt, 04-create.txt, 04-workspace.txt, 09-allow.txt, 09-allowed.txt, 09-blocked.txt, 25-doctor.txt, 25-model-ls.txt, 25-model-pull-latest.txt, 25-run-dmr.txt, 27-inside-run.txt, 27-sandbox-run.txt, 29-docker-agent-plugin.txt