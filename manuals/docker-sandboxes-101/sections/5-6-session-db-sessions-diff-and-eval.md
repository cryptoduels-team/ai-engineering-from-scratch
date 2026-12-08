# session.db, sessions diff y eval

> Cada run son filas en un solo archivo SQLite, un cassette reproduce sus llamadas al modelo, `sessions diff` encuentra la primera llamada a herramienta diferente, y `eval` puntúa sesiones guardadas en contenedores.

Cambiaste una línea de la instrucción de un agente, y quieres saber si sigue haciendo el mismo trabajo. Un modelo en vivo redacta cada respuesta de manera distinta, así que necesitas registros que puedas reproducir y comparar.

Al terminar esta sección puedes reproducir un run desde un cassette, comparar dos runs por llamadas a herramientas y puntuar un agente con `eval`.

## session.db

**Sesión:** el registro de una conversación, con cada mensaje, llamada a herramienta, run de sub-agente y costo {{docs-agent Sessions}}. Vive en `session.db` bajo el directorio de datos, `~/.cagent` salvo que `--data-dir` o `-s` apunten a otro lado {{help-agent docker-agent run}}. `--session -1` retoma la sesión más nueva por tiempo de creación {{docs-agent Sessions}}.

```listing
title: el almacén de sesiones después de los runs de esta parte
source: capture/out/21-session-db.txt
lang: text
note: Cortado a la lista de tablas, las columnas de sessions y los cinco títulos más nuevos.
---
$ sqlite3 work/data/session.db .tables  (python sqlite3)
generated_media_blobs generated_media_manifest migrations session_items sessions sqlite_sequence
…
$ sqlite3 work/data/session.db 'pragma table_info(sessions)'  (12 rows)
id created_at tools_approved input_tokens output_tokens title cost send_user_message max_iterations working_dir starred permissions agent_model_overrides custom_models_used thinking parent_id instruction_context safety_policy attributes origin

$ sqlite3 work/data/session.db 'select id, title from sessions order by created_at desc limit 5'
<uuid> | Running agent
…
```

La tabla tenía 12 sesiones: diez runs, y las dos sub-sesiones `Transferred task` de los runs del equipo, que llevan un id de padre (`19-transcript.txt`). Cada sesión guarda su `safety_policy`, y `session_items` guarda los mensajes. Las cinco más nuevas, todas runs `--exec`, se titulan `Running agent`, no un título armado a partir del primer mensaje como describen las docs {{docs-agent Sessions}}.

## Cassettes: --record y --fake

**Cassette:** un archivo YAML de los intercambios HTTP entre `docker-agent` y el modelo. `--record` lo escribe, y `--fake` lo reproduce sin ningún modelo {{help-agent docker-agent run}}. `18-cassette-head.txt` muestra el formato: `version: 2`, y luego `interactions`, cada una con una petición a `localhost:12434` y la respuesta en stream.

```listing
title: las flags con las que el kit graba y reproduce
source: capture/run.py
lang: python
note: Un método de la clase Kit y una función del módulo, cortadas entre sí. DMR_URL es http://localhost:12434.
---
    def start_recording(self, name):
        if not self.record_cassettes and os.path.exists(cassette_path(name)):
            return None
        self.recorded.append(name)
        return ["--models-gateway", f"{DMR_URL}/engines", f"--record={CASSETTE_WORK}/{name}"]
…
def replay(name):
    return ["--fake", f"{CASSETTE_WORK}/{name}"]
```

La grabación encontró cuatro reglas que la ayuda no declara ([notas del kit](manuals/docker-sandboxes-101/capture/README.md)). `--record` toma su valor solo como `--record=PATH`, y una palabra separada se lee como la referencia del agente. La ruta es relativa a `--working-dir`, y se le agrega `.yaml`. Con el provider `dmr`, el proxy de grabación responde 400 salvo que el run traiga además `--models-gateway http://localhost:12434/engines`.

La reproducción hace match de cada petición por su body. Cuando un turno emite dos llamadas a herramienta, el runtime las ejecuta en paralelo y agrega los resultados en orden de finalización. El body de la petición siguiente entonces difiere, y la reproducción responde 500, "requested interaction not found". Por eso el kit envía una llamada a herramienta por mensaje.

## sessions diff

La comparación mira la secuencia de llamadas a herramienta, no la prosa del asistente {{help-agent docker-agent sessions diff}}, y el reporte se detiene en la primera divergencia.

```listing
title: la forma del ejemplo de la ayuda, la forma que funciona y una divergencia
source: capture/out/21-sessions-diff.txt
lang: text
note: No se corta nada.
---
$ docker-agent sessions diff -1 -2
Error: unknown shorthand flag: '1' in -1
[exit 1]

$ docker-agent sessions diff -- -1 -2
Comparing -1 (5 turns) against -2 (5 turns)

✅ Identical behaviour across all 5 turns.
[exit 0]

$ docker-agent sessions diff --fail-on-divergence -- -1 -3
Comparing -1 (5 turns) against -3 (6 turns)

❌ First divergence at turn 0 (after 0 matching turn(s)).
   -1 called:
     list_directory({"path": "."})
   -3 called:
     shell({"cmd": "echo m101-ok"})

Everything after this point is downstream of the divergence and is not compared.
Error: sessions diverged
[exit 1]
```

El propio ejemplo de la ayuda, `sessions diff -1 -2`, falla, porque el parser lee `-1` como una flag. Pon `--` antes de las referencias. `-1` y `-2` son dos reproducciones de `files.yaml` (`21-two-runs.txt`), con cinco turnos cada una, una por cada respuesta del modelo en `18-transcript.txt`. `-3` es el run con restricted de `guarded.yaml`, que llamó a `shell` primero. `--json` imprimió `{"turns_a": 5, "turns_b": 5, "turns_matched": 5}` para el par idéntico (`21-sessions-diff.json`).

## eval

**Sesión de eval:** una sesión JSON con un mensaje del usuario, las llamadas a herramienta esperadas y un bloque `evals` {{docs-agent Evaluation}}. El bloque guarda declaraciones de `relevance`, un `size` y un `working_dir`. `eval` reproduce cada una en un contenedor y puntúa el F1 de llamadas a herramienta, la relevancia con un modelo juez y el tamaño.

La captura necesitó tres intentos con `--judge-model dmr/ai/qwen3:4b`. En plano, ambas evals fallaron con `exec: "docker": executable file not found in $PATH`, porque la imagen `docker/docker-agent:1.149.0` no tiene la CLI `docker` para encontrar Model Runner (`22-eval.txt`). Con `--models-gateway http://model-runner.docker.internal/engines`, el chequeo del juez falló primero con HTTP 403. Las docs explican por qué: el juez LLM corre en el host, no en el contenedor de eval {{docs-agent Evaluation}}, y el host no alcanza ese nombre (`22-eval-gateway.txt`). Con `-e DOCKER_AGENT_MODELS_GATEWAY=…`, solo cambiaron los contenedores, y ambas evals corrieron.

```listing
title: el run de eval que sí funcionó
source: capture/out/22-eval-container-env.txt
lang: text
note: Las líneas de carga y las rutas de salida se cortan.
---
$ docker-agent eval fixtures/agents/files.yaml fixtures/evals --judge-model dmr/ai/qwen3:4b -c 1 -e DOCKER_AGENT_MODELS_GATEWAY=http://model-runner.docker.internal/engines --output work/eval-results-container-env
…
✓ Count the lines of README.md ($0.000000)
  ✓ size S
  ✓ tool calls
  ✓ relevance 1/1
✗ List the files in the working directory ($0.000000)
  ✓ size S
  ✓ relevance 1/1
  ✗ tool calls score 0.67
…
✅          Sizes: 2/2 passed (100.0%)
✅     Tool Calls: 83.3% avg F1 (2 evals)
✅      Relevance: 2/2 passed (100.0%)
…
```

La segunda eval esperaba una llamada `list_directory`, y el modelo agregó una llamada `shell` después, así que el F1 cayó a 0.67 (`22-eval-run-container-env.json`). Ambas sesiones de eval corrieron con `"safety_policy": "autonomous"`. Los defaults de la ayuda son `-c 10` y el juez `openai/gpt-5.6-terra`, y la tabla de las docs dice el número de CPUs y `anthropic/claude-opus-5`. Este manual sigue a la ayuda ([conflicto C65](#s-ref-sources-and-the-conflicts-register)). El directorio de salida guardó `<run>.db`, `<run>.json` y `<run>.log`, sin el archivo `-sessions.json` que listan las docs (`22-eval-results-ls-container-env.txt`).

```figure
id: fig-5-6
kind: timeline
title: dos runs en un eje de turnos y dos puntajes de eval
claim: Las dos reproducciones de `files.yaml` coinciden en los cinco turnos, el run con guarded difiere en el turno 0, y `eval` puntúa al mismo agente por llamada a herramienta.
caption: Lee las pistas de arriba de izquierda a derecha a lo largo del eje de turnos, una celda por respuesta del modelo. La celda rosa es la primera divergencia, y las celdas discontinuas no se comparan. Las filas de abajo son los puntajes de eval. De capture/out/18-transcript.txt, 20-restricted.txt, 21-sessions-diff.txt y 22-eval-container-env.txt.
```

```takeaways
- Pon `--` antes de referencias de sesión relativas, como en `sessions diff -- -1 -2`.
- Graba con `--record=PATH` y `--models-gateway`, y pide una llamada a herramienta por mensaje.
- Falla un job de CI con `sessions diff --fail-on-divergence`, que compara llamadas a herramienta e ignora la prosa.
- Pasa el gateway de modelos a los contenedores de eval con `-e`, porque el juez se queda en el host.
```

Sources: docs-agent Sessions, Evaluation (research/sources/docs-docker-agent.md, pages features/sessions, features/evaluation); help-agent docker-agent run, sessions diff, eval (research/sources/help-docker-agent.md); conflict C65 (research/conflicts-register.md); capture/README.md; capture/run.py; capture/fixtures/agents/files.yaml, guarded.yaml; capture/fixtures/evals/count-lines.json, list-files.json; capture/out/18-cassette-head.txt, 18-transcript.txt, 19-transcript.txt, 20-restricted.txt, 21-session-db.txt, 21-sessions-diff.txt, 21-sessions-diff.json, 21-two-runs.txt, 22-eval.txt, 22-eval-gateway.txt, 22-eval-container-env.txt, 22-eval-run.json, 22-eval-run-container-env.json, 22-eval-results-ls-container-env.txt