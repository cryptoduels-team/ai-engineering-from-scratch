# docker-agent run --sandbox, una ejecución de punta a punta

> Un `docker-agent run --sandbox` grabado muestra el kit, la sandbox y la lista de permitidos, y un `sbx exec` en la VM muestra la llamada al modelo por el proxy.

Tienes un agent file con los toolsets `filesystem` y `shell`, y su modelo es `ai/qwen3:4b` en Docker Model Runner en tu Mac. En el host, `shell` corre con tus permisos. `--sandbox` mueve las herramientas a una microVM y deja el modelo en el host.

Esta sección recorre [la ejecución registrada](manuals/docker-sandboxes-101/capture/out) y [la figura](#fig-1-3) ilustra sus pasos. Al terminar esta sección puedes interpretar el resumen de inicio del entorno aislado y explicar los dos fallos observados.

```figure
id: fig-1-3
kind: sequence
title: un docker-agent run --sandbox, paso a paso
claim: docker-agent prepara un kit, hace que sbx create cree la VM y abre dos hosts en el proxy, y la llamada al modelo sale luego por ese proxy.
caption: Lee de arriba a abajo, una fila numerada por paso, y la fila 8 es el fallo que termina el run. Las filas 1 a 8 vienen de las capturas de allow, run y kit-cache. Las filas 9 a 15 vienen del run desde dentro y las capturas de la eliminación. El nombre del chunk en la fila 12 es el formato de stream del cassette.
```

## El agent file

El agent file difiere de la versión del host solo en su provider. El `127.0.0.1` de tu host no es alcanzable desde dentro de la sandbox {{docs-sbx Accessing host services from a sandbox}}, así que el provider apunta a `host.docker.internal`:

```listing
title: el bloque provider del agent file con sandbox
source: capture/fixtures/agents/files-sandbox.yaml
lang: yaml
note: Cortado a la versión, el provider y el modelo. El agente, su instrucción y sus dos toolsets se cortan.
---
version: "16"

providers:
  host-runner:
    provider: dmr
    base_url: http://host.docker.internal:12434/engines/llama.cpp/v1

models:
  local:
    provider: host-runner
    model: ai/qwen3:4b
    temperature: 0
…
```

## Paso 1: permitir el host del modelo

**Lista persistente de hosts permitidos:** `docker-agent sandbox allow` guarda los hosts autorizados. En cada ejecución posterior con `--sandbox`, docker-agent los añade a las reglas del proxy {{help-agent docker-agent sandbox allow}}. La ayuda propone esta solución para el error 403 `Blocked by network policy`. El proxy traduce `host.docker.internal` a `localhost`. Por eso la captura permite `localhost:12434` antes de la ejecución:

```listing
title: un host agregado a la lista de permitidos persistente
source: capture/out/27-sandbox-allow.txt
lang: text
note: El banner de bienvenida y el aviso de telemetría del primer run se cortan, y también el segundo comando.
---
$ docker-agent sandbox allow localhost:12434  (--config-dir, --data-dir, --cache-dir under fixtures/repo-sandbox/.m101, inside the workspace)
…
Added 1 host(s) to the persistent sandbox allowlist:
  + localhost:12434
[exit 0]
…
```

## Paso 2: mantener los directorios de estado en el workspace

El kit de captura deja docker-agent fuera de `~/.cagent` con `--data-dir`, `--cache-dir` y `--config-dir`. Con `--sandbox`, se rechaza un directorio de datos fuera del workspace, y la ayuda da solo el default, `~/.cagent` {{help-agent docker-agent run}}. El kit de captura por eso pone los tres bajo `.m101/` en el workspace:

```listing
title: un directorio de datos fuera del workspace
source: capture/out/27-data-dir-outside.txt
lang: text
note: La línea de comando se corta.
---
…
Error: --data-dir must be inside the sandbox's writable workspace $CAPTURE/fixtures/repo-sandbox
[exit 1]
```

## Paso 3: el resumen de lanzamiento

```listing
title: el resumen de lanzamiento de docker-agent run --sandbox
source: capture/out/27-sandbox-run.txt
lang: text
note: La línea de comando y el progreso del pull de la imagen se cortan. El resto de la salida sigue en el paso 5.
---
…
Models gateway: none configured
Models catalog: allowlisting models.dev in the sandbox proxy
User sandbox allowlist: allowlisting 1 host(s) from `docker agent sandbox allow`:
  - localhost:12434

sandbox    docker-agent-<hash>
agent      docker-agent
workspace  $CAPTURE/fixtures/repo-sandbox (rw)
           $CAPTURE/fixtures/agents (ro)
           $CAPTURE/fixtures/repo-sandbox/.m101/cache/sandbox-kits/<hash> (ro)
           $CAPTURE/fixtures/repo-sandbox/.m101/cfg (ro)
image      docker/docker-agent-sbx-templates:latest
cpu        10
memory     32 GiB
…
✓ Created sandbox docker-agent-<hash>
```

La ejecución no fijó `--models-gateway`. Permite `models.dev`, porque sin ese host la primera consulta al catálogo falla con `403 Blocked by network policy` {{docs-agent Auto-Kit}}. La línea siguiente repite el host del paso 1.

**Auto-kit:** un directorio que docker-agent prepara en el host y monta en solo lectura dentro de la VM en la misma ruta {{docs-agent Auto-Kit}}. Aquí es `.m101/cache/sandbox-kits/<hash>`, y su `manifest.json` solo guarda `agent_ref` y `built_at` ([la captura](manuals/docker-sandboxes-101/capture/out/27-kit-cache.txt)). El workspace es de lectura-escritura, y el directorio del agent file, el kit y el directorio de config son de solo lectura.

## Paso 4: una sandbox normal

Durante la ejecución, `sbx ls` muestra `docker-agent-<hash>` con el agente `docker-agent` y el estado `running`. Figuran los mismos cuatro espacios de trabajo, tres de ellos con `:ro` ([captura](manuals/docker-sandboxes-101/capture/out/27-sbx-ls.txt)). Es un entorno aislado normal. Puedes usar `sbx` para consultarlo y eliminarlo como cualquier otro.

## Paso 5: el almacén de sesiones falla

Dentro de la VM, la ejecución se detuvo antes de cualquier llamada al modelo:

```listing
title: el final del run con sandbox
source: capture/out/27-sandbox-run.txt
lang: text
note: Los dos avisos de auto-actualización antes del error se cortan.
---
…
Error: creating session store: migration failed even after database reset: failed to create migrations table: attempt to write a readonly database (1032)
Error: 
[exit 1]
```

El directorio de datos está en el mount `virtiofs` del workspace, que `mount` lista como `rw`. Una escritura de Python `sqlite3` en el mismo mount falla igual ([la captura](manuals/docker-sandboxes-101/capture/out/27-sqlite-probe.txt)). En este host, SQLite no puede escribir a través de ese mount. La ejecución no imprimió ningún safety mode, así que [el conflicto C62](#s-ref-sources-and-the-conflicts-register) queda abierto. Docker Agent sale, pero no detiene ni elimina la VM de la sandbox {{docs-agent Sandbox Mode}}, y la VM quedó `running`.

## Paso 6: la llamada al modelo desde dentro

```listing
title: el binario del agente y la config del proxy dentro de la VM
source: capture/out/27-inside.txt
lang: text
note: Cortado a la versión, cuatro líneas de entorno y la lista de permitidos dentro de la VM. Las otras variables y los avisos de auto-actualización se cortan.
---
docker-agent version main
Commit: 154b78f2d517dae1397866dfb7586c4a302a3151
…
ANTHROPIC_API_KEY=proxy-managed
…
HTTP_PROXY=http://gateway.docker.internal:3128
…
NO_PROXY=localhost,127.0.0.1,::1,gateway.docker.internal
OPENAI_API_KEY=proxy-managed
…
Persistent sandbox allowlist is empty.
```

La plantilla ejecuta `docker-agent version main`, no v1.149.0, aunque las docs dicen que `:latest` se construye de la release `v*` más reciente {{docs-agent Sandbox Mode}}. Las llaves del provider leen `proxy-managed`. La lista de permitidos dentro de la VM está vacía, porque los hosts permitidos llegan como reglas del proxy desde el host.

La captura luego inicia a mano el mismo agent file dentro de la VM, con su estado en `/tmp/m101`. Esta ejecución muestra la ruta del modelo desde la VM, no un lanzamiento `--sandbox` funcional:

```listing
title: la llamada al modelo desde dentro de la VM
source: capture/out/27-inside-run.txt
lang: text
note: La línea de comando se corta después de las flags de estado, y los dos avisos de auto-actualización se cortan.
---
$ sbx exec docker-agent-<hash> sh -c 'docker-agent --config-dir /tmp/m101 --data-dir /tmp/m101 --cache-dir /tmp/m101 run --exec --last …
…
The working directory contains README.md with 1 line.
[exit 0]
```

La petición a `host.docker.internal:12434` sale por `HTTP_PROXY`, porque ese host no está en `NO_PROXY`. El proxy de la sandbox cambia `host.docker.internal` por `localhost` antes de reenviar la petición {{docs-sbx Accessing host services from a sandbox}}, y la regla del paso 1 la admite. La respuesta es correcta: el kit de captura copia el mismo README a cada workspace, y contiene la línea `hello` ([la captura](manuals/docker-sandboxes-101/capture/out/04-workspace.txt)).

## Paso 7: eliminar la sandbox

```listing
title: la eliminación
source: capture/out/27-sbx-rm.txt
lang: text
note: No se corta nada.
---
$ sbx rm --force docker-agent-<hash>
Deleting sandbox docker-agent-<hash>...
Sandbox 'docker-agent-<hash>' removed
[exit 0]
```

Una ejecución posterior desde el mismo workspace reutiliza la VM, y crea una nueva solo cuando el conjunto de mounts cambió {{docs-agent Sandbox Mode}}.

```takeaways
- Permite cada servicio del host con `docker-agent sandbox allow localhost:PORT` antes del primer run con sandbox.
- Espera que `--sandbox` rechace un `--data-dir` fuera del workspace, y comprueba primero que SQLite pueda escribir dentro.
- Lee el resumen de lanzamiento: cada modo de mount, la imagen y cada host permitido.
- Elimina la sandbox con `sbx rm` cuando ya no la necesites, porque docker-agent la deja corriendo.
```

Sources: help-agent docker-agent run, docker-agent sandbox allow (research/sources/help-docker-agent.md); docs-agent Sandbox Mode, Auto-Kit (research/sources/docs-docker-agent.md); docs-sbx Accessing host services from a sandbox (research/sources/docs-sandboxes.md); research/conflicts-register.md rows C61, C62; capture/README.md; capture/fixtures/agents/files-sandbox.yaml; capture/out/27-sandbox-allow.txt, 27-data-dir-outside.txt, 27-sandbox-run.txt, 27-kit-cache.txt, 27-sbx-ls.txt, 27-sqlite-probe.txt, 27-inside.txt, 27-inside-run.txt, 27-sbx-rm.txt, 04-workspace.txt; capture/cassettes/18-files.yaml.gz