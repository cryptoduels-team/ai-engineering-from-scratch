# docker-agent run, new y doctor

> `docker-agent run` carga un agent file y maneja el bucle con o sin terminal, `doctor` dice qué modelo elegiría `auto`, y `new` necesita una terminal.

Un colega te manda un agent file y un comando para ejecutarlo. No tienes ninguna API key, solo Docker Desktop con Model Runner, y quieres pruebas de que el archivo corre antes de abrir una ventana de chat.

Al terminar esta sección puedes ejecutar un agent file sin terminal, leer su stream de eventos y preguntarle a `doctor` qué modelo elige `auto`.

## Lo que acepta run

**Referencia al agente:** el primer argumento de `docker-agent run`. Es un archivo `.yaml`, `.yml` o `.hcl`, una referencia a un registry, un alias, o nada {{help-agent docker-agent run}}. Si no das nada, `run` usa `docker-agent.yaml`, `docker-agent.yml` o `docker-agent.hcl` del directorio actual, o si no un agente default integrado {{docs-agent CLI Reference}}. `coder` es un segundo agente integrado, y `alias add` guarda un nombre para un archivo o una referencia junto con opciones de run como `--safety` {{help-agent docker-agent alias add}}.

Una referencia a un registry se comporta como un archivo. `24-run-ref.txt` ejecuta `localhost:15000/m101/agent:v1` e imprime la misma respuesta que el archivo local, como muestra [share push y share pull](#s-share-push-and-share-pull). Cada argumento posterior es un mensaje del usuario, y los mensajes corren como turnos en orden. Un `-` lee el mensaje de stdin {{help-agent docker-agent run}}.

## --exec, --json y --last

**Run headless:** `run --exec`, que escribe a stdout y no abre ninguna TUI. `--json` escribe un evento JSON por línea, y `--last` imprime solo la respuesta final {{help-agent docker-agent run}}. La captura ejecuta [el agente files](manuals/docker-sandboxes-101/capture/fixtures/agents/files.yaml) con los mismos dos mensajes en cada forma.

```listing
title: run --exec --last con dos mensajes
source: capture/out/18-run-last.txt
lang: text
note: No se corta nada. La flag --fake reproduce las respuestas de modelo grabadas, como explica la sección de sesiones.
---
$ docker-agent run --exec --working-dir fixtures/repo --last --fake work/cassettes/18-files fixtures/agents/files.yaml 'List the files in the working directory.' 'How many lines does README.md have? Count them with a shell command.'
README.md has 1 line.
[exit 0]
```

```listing
title: tres de los 67 eventos del mismo run con --json
source: capture/out/18-run-json.ndjson
lang: jsonl
note: Las líneas 5, 13 y 24 del archivo. El evento tool_call se corta después de la llamada, antes de su tool_definition.
---
{"message": "List the files in the working directory.", "session_id": "<uuid>", "session_position": 0, "timestamp": "<ts>", "type": "user_message"}
{"agent_name": "root", "timestamp": "<ts>", "tool_call": {"function": {"arguments": "{\"path\": \".\"}", "name": "list_directory"}, "id": "<call-id>", "type": "function"}, "tool_definition": …
{"agent_name": "root", "content": "The working directory contains 1 file: README.md (1 line).", "message_id": "<uuid>", "session_id": "<uuid>", "timestamp": "<ts>", "type": "agent_choice"}
```

Entre los otros tipos de evento del archivo están `team_info`, `toolset_info`, `tool_call_response`, `token_usage` y `stream_stopped`. El segundo turno muestra el límite de un run headless. El modelo pidió `shell` con `wc -l README.md`, y el runtime lanzó `tool_call_confirmation`. Sin terminal que la respondiera, el resultado de la herramienta fue "The user rejected the tool call." El modelo usó entonces `read_file` ([el transcript](manuals/docker-sandboxes-101/capture/out/18-transcript.txt)). [Permisos, --safety y hooks](#s-permissions-safety-and-hooks) explica por qué esa llamada pidió aprobación.

## El modelo en cada grabación

Las docs llaman `ai/qwen3` al modelo que Docker Agent usa por defecto {{docs-agent Set Up a Model}}. Sin Model Runner, `doctor` resuelve `auto` a la tag 8B `ai/qwen3:latest` (`16-doctor.txt`). En el Mac de la grabación, dos pulls de esa tag terminaron con un digest mismatch después del último blob de 5.03 GB (`25-model-pull-latest.txt`). Por eso todo agent file del kit nombra `ai/qwen3:4b`, la tag 4B del mismo repositorio. Es un modelo de razonamiento, así que emite unos cuantos miles de tokens de reasoning antes de cada respuesta. `--exec` los imprime, y el kit los corta a una línea como `[... 299 lines of model reasoning cut by run.py ...]` (`18-run-exec.txt`).

## doctor y models

`doctor` reporta las credenciales de los providers, si Docker Model Runner responde, la elección de `auto` y, con un archivo, las variables que ese archivo necesita. Sale con código distinto de cero ante un problema {{help-agent docker-agent doctor}}. El kit lo corrió una vez sin daemon de Docker y otra con Model Runner arriba.

```listing
title: doctor sin daemon de Docker
source: capture/out/16-doctor.txt
lang: text
note: Las 20 filas de providers, todas "not set", y el error completo del chequeo del runner se cortan.
---
$ docker-agent doctor
…
Docker Model Runner
  Status: unreachable: docker --config=$HOME/.docker --context=m101-no-daemon model status --json: …
…
Model auto-selection
  auto -> dmr/ai/qwen3:latest

Issues
  - no usable model: no provider credential was found and Docker Model Runner is unreachable; …
Error: 1 issue(s) found
[exit 1]
```

```listing
title: doctor con Model Runner arriba y un modelo en pull
source: capture/out/25-doctor.txt
lang: text
note: La línea de configuración del usuario y las 20 filas de providers se cortan.
---
$ docker-agent doctor
…
Docker Model Runner
  Status: reachable, 1 model(s) pulled:
    - docker.io/ai/qwen3:4b

Model auto-selection
  auto -> dmr/docker.io/ai/qwen3:4b

No issues found.
[exit 0]
```

Sin runner, `auto` sigue nombrando `dmr/ai/qwen3:latest`, y la línea de issues dice por qué nada puede correr. Con el runner arriba, `auto` toma el único modelo en pull, como dice la página de providers: la auto-selección prefiere un modelo instalado localmente {{docs-agent Docker Model Runner}}. `models list` imprimió una fila, `dmr ai/qwen3:latest`, incluso sin daemon (`16-models.txt`). `setup` es la solución interactiva. Sus cuatro rutas son una llave de provider en `~/.config/cagent/.env`, un pull de Model Runner, un endpoint compatible con OpenAI propio y el harness de Claude Code {{help-agent docker-agent setup}}.

## new

`new` hace preguntas y escribe un agent file, y un argumento de descripción salta "the initial prompt" {{help-agent docker-agent new}}. Su `--model` toma anthropic, openai, google, dmr o un provider propio, y `--max-iterations` usa 20 por defecto para DMR ([conflicto C66](#s-ref-sources-and-the-conflicts-register)). En la captura, `new` con descripción y sin terminal de control se detuvo en `/dev/tty` y no escribió ningún archivo (`17-new-agent.yaml`).

```listing
title: new con descripción y sin terminal
source: capture/out/17-new.txt
lang: text
note: El banner de bienvenida y el aviso de telemetría se cortan.
---
$ docker-agent new --model dmr/ai/qwen3:4b 'an agent that greets the user and names one fact about Docker sandboxes'  (in work/, without a controlling terminal)
…
Error: bubbletea: error opening TTY: bubbletea: could not open TTY: open /dev/tty: device not configured
[exit 1]
```

[La figura](#fig-5-1) pone las piezas de un run en una sola página.

```figure
id: fig-5-1
kind: flow
title: un docker-agent run, del archivo a sus salidas
claim: `run` carga el agent file, alterna llamadas al modelo y llamadas a herramientas en un bucle, y escribe la respuesta, los eventos, una sesión y, con `--record`, un cassette.
caption: Lee desde arriba a la izquierda. El ciruelo sólido es una llamada al modelo y el oliva discontinuo un efecto de herramienta. El índigo punteado es el stream de eventos, y el verde azulado sólido un registro almacenado. Con `--fake`, el cassette responde en lugar de Model Runner. De capture/fixtures/agents/files.yaml, capture/out/18-run-json.ndjson y capture/out/18-cassette-head.txt.
```

```takeaways
- Corre `docker-agent doctor` primero, y lee su línea `auto` y su código de salida.
- Usa `--exec --json` en scripts, y espera que cada llamada a herramienta que pida aprobación falle.
- Escribe los agent files a mano para CI, porque `docker-agent new` abre `/dev/tty`.
- Nombra una tag de modelo en el agent file en vez de confiar en `auto` en una máquina compartida.
```

Sources: help-agent docker-agent run, setup, doctor, new, alias add (research/sources/help-docker-agent.md); docs-agent CLI Reference, Set Up a Model, Docker Model Runner (research/sources/docs-docker-agent.md, pages features/cli, getting-started/set-up-a-model, providers/dmr); conflict C66 (research/conflicts-register.md); capture/README.md; capture/fixtures/agents/files.yaml; capture/out/16-doctor.txt, 16-models.txt, 17-new.txt, 17-new-agent.yaml, 18-run-exec.txt, 18-run-last.txt, 18-run-json.ndjson, 18-transcript.txt, 18-cassette-head.txt, 24-run-ref.txt, 25-doctor.txt, 25-model-pull-latest.txt