---
id: agent-workbench-ops
title: Repo Memory, Init Scripts and Handoffs
code: RM
subtitle: Frame the task, keep state in schema-checked files, probe before start, and end each session with a handoff packet.
hue: 30
sources: phases/14-agent-engineering/34-repo-memory-and-state, phases/14-agent-engineering/35-initialization-scripts, phases/14-agent-engineering/40-multi-session-handoff, phases/14-agent-engineering/41-workbench-for-real-repos, phases/14-agent-engineering/43-frame-the-task-before-code
source_hash: 02eda89dcde22cea
---

## Una sesión de workbench
type: flow
from: phases/14-agent-engineering/41-workbench-for-real-repos/docs/en.md, phases/14-agent-engineering/43-frame-the-task-before-code/docs/en.md, phases/14-agent-engineering/35-initialization-scripts/docs/en.md, phases/14-agent-engineering/40-multi-session-handoff/docs/en.md

1. **Frame**: escribe goal, facts, paths, acceptance y unknowns antes de cualquier edición.
2. **Init script**: sondea el workbench. Ante un fallo, detente y expónlo al humano.
3. **Read**: carga el contrato de scope y `agent_state.json`.
4. **Edit**: cambia solo archivos permitidos.
5. **Prove**: corre el comando de aceptación a través del feedback runner.
6. **Judge**: corre el gate de verificación, y luego el reviewer.
7. **Clean up**: `clean_state.json` debe tener una lista vacía.
8. **Hand off**: genera `handoff.md` y `handoff.json`.

## Comandos
type: command-table
span: 2
from: phases/14-agent-engineering/34-repo-memory-and-state/docs/en.md, phases/14-agent-engineering/35-initialization-scripts/code/main.py, phases/14-agent-engineering/40-multi-session-handoff/docs/en.md, phases/14-agent-engineering/41-workbench-for-real-repos/docs/en.md, phases/14-agent-engineering/43-frame-the-task-before-code/docs/en.md, phases/14-agent-engineering/43-frame-the-task-before-code/code/main.py

| Comando | Qué hace |
|---|---|
| `python3 code/main.py` | Corre la demo de la lección. Cada una escribe sus archivos junto al script |
| `python3 code/main.py` en la lección 34 | Escribe `workdir/agent_state.json` y `workdir/task_board.json` |
| `python3 code/main.py --no-cache` | Lección 35: ignora `prereqs.lock` y corre cada probe |
| `python3 code/main.py --write-lkg` | Lección 35: fija el HEAD actual como last-known-good |
| `git diff --name-only <baseline> HEAD` | El comando detrás del probe `lkg_diff` |
| `python3 code/main.py` en la lección 40 | Escribe `handoff.md` y `handoff.json` |
| `python3 -m unittest discover code/tests -v` | Lección 43: testea el validador del task frame |
| `python3 -m unittest tests.test_accounts` | Comando de aceptación del frame de ejemplo |

## Estado schema-first
type: annotated-code
lang: python
from: phases/14-agent-engineering/34-repo-memory-and-state/code/main.py

```python
"required": ["schema_version", "active_task_id", "touched_files", "next_action"]
"active_task_id": {"type": ["string", "null"], "pattern": r"^(T-\d{3,}|)$"}
"status": {"enum": ["todo", "in_progress", "done", "blocked"]}
mgr = StateManager(state_path, STATE_SCHEMA)
state = mgr.load()                          # read, then validate
mgr.commit(state)                           # validate, then atomic_write
fd, tmp_name = tempfile.mkstemp(prefix=path.name + ".", dir=path.parent)
os.fsync(fh.fileno())                       # flush to disk first
os.replace(tmp_name, path)                  # atomic rename
```

## Probes de init
type: concepts
from: phases/14-agent-engineering/35-initialization-scripts/code/main.py, phases/14-agent-engineering/35-initialization-scripts/docs/en.md

- **`probe_runtime`**: falla por debajo de `REQUIRED_PYTHON`.
- **`probe_dependencies`**: `importlib.util.find_spec` para cada dep.
- **`probe_test_command`**: `shutil.which` sobre el comando de test.
- **`probe_env`**: falla si falta una variable de entorno.
- **`probe_state_freshness`**: avisa cuando el estado es viejo o no existe.
- **`probe_lkg_diff`**: falla por encima del budget de diff de archivos.
- **Probe**: devuelve `(name, status, detail)`.
- **Report**: `init_report.json`. Exit 1 ante cualquier fail.

## Valores por defecto y números
type: defaults
from: phases/14-agent-engineering/35-initialization-scripts/code/main.py, phases/14-agent-engineering/34-repo-memory-and-state/code/main.py, phases/14-agent-engineering/40-multi-session-handoff/code/main.py

| Ajuste | Valor por defecto | Nota |
|---|---|---|
| `REQUIRED_PYTHON` | (3, 10) | Piso del probe de runtime |
| `STATE_FRESHNESS_SECONDS` | 24 * 60 * 60 | Estado más viejo da un warn |
| `LOCK_TTL_SECONDS` | 24 * 60 * 60 | Un lock fresco salta los probes |
| `PROBE_BUDGET_SECONDS` | 3.0 | Un pase más lento se vuelve warn |
| `LKG_FILE_DIFF_BUDGET` | 50 | Más archivos cambiados es un fail |
| `schema_version` | 1 | Único valor enum permitido |
| `TAIL_K` | 5 | Registros de feedback que se conservan en el handoff |
| Riesgo total del review | 7 | Por debajo, el handoff agrega un warn |

## Siete campos del handoff
type: concepts
from: phases/14-agent-engineering/40-multi-session-handoff/docs/en.md, phases/14-agent-engineering/40-multi-session-handoff/code/main.py

- **`summary`**: un párrafo de lo que se hizo.
- **`changed_files`**: el diff de un vistazo.
- **`commands_run`**: lo que de verdad se ejecutó.
- **`failed_attempts`**: qué se intentó y por qué falló.
- **`open_risks`**: qué puede morder en la próxima sesión, con severidad.
- **`next_action`**: el primer paso concreto. El campo que carga.
- **`verdict_pointer`**: `outputs/verification/<task_id>.json` y el review.
- **`feedback_tail`**: los últimos `TAIL_K` registros más todo exit distinto de cero.

## Solo prompt versus workbench
type: comparison
from: phases/14-agent-engineering/41-workbench-for-real-repos/code/main.py, phases/14-agent-engineering/41-workbench-for-real-repos/docs/en.md

| Resultado | Solo prompt | Con workbench |
|---|---|---|
| `tests_actually_run` | False | True |
| `acceptance_met` | False | True |
| `files_outside_scope` | 2 | 0 |
| `handoff_quality` | ausente | packet completo |
| `reviewer_total` | 3 | 9 |
| Pasos | Lee, edita, afirma hecho | 8 pasos, de init a handoff |

## Task frame
type: annotated-code
lang: python
from: phases/14-agent-engineering/43-frame-the-task-before-code/code/main.py, phases/14-agent-engineering/43-frame-the-task-before-code/docs/en.md

```python
frame = TaskFrame(
    goal="Prevent duplicate email addresses during signup",
    allowed_paths=["app/accounts.py", "tests/test_accounts.py"],
    forbidden_paths=["migrations/**", "deploy/**"],
    acceptance=["python3 -m unittest tests.test_accounts"],
    facts=[RepositoryFact("Duplicate errors use status 409",
                          "tests/test_accounts.py:44")],  # receipt
    unknowns=["Whether email comparison is case-insensitive"])
issues = validate(frame)          # empty list means READY
render(frame)                     # Markdown, Status: READY or BLOCKED
```

## Clasifica cada unknown
type: concepts
from: phases/14-agent-engineering/43-frame-the-task-before-code/docs/en.md

- **Descubrible**: el repositorio o el sistema en ejecución pueden responderla. Continúa.
- **Decidible**: el contrato de tarea le da autoridad al agente. Continúa.
- **Humana**: cambia el comportamiento del producto, costo, riesgo o compatibilidad pública. Pausa.
- **Diferida**: fuera de esta porción. Ponla en non-goals.

## Solución de problemas
type: troubleshooting
span: 2
from: phases/14-agent-engineering/34-repo-memory-and-state/docs/en.md, phases/14-agent-engineering/34-repo-memory-and-state/code/main.py, phases/14-agent-engineering/35-initialization-scripts/docs/en.md, phases/14-agent-engineering/35-initialization-scripts/code/main.py, phases/14-agent-engineering/40-multi-session-handoff/code/main.py, phases/14-agent-engineering/43-frame-the-task-before-code/code/main.py

| Síntoma | Causa | Arreglo |
|---|---|---|
| La próxima sesión rehace trabajo terminado | El estado vivía en el chat, no en el repo | Mantén el estado en JSON con schema check en el repo |
| La sesión reanuda con estado corrupto | `write_text()` con excepciones silenciadas | Usa `atomic_write`: `mkstemp`, `fsync`, `os.replace` |
| `does not match` en `T-bogus` | El id de tarea rompe el patrón | Usa ids como T-001 |
| `init failed; refuse to launch agent` | Un probe tiene status fail | Corrige el probe. No inicies el agente |
| `lkg_diff` fail, archivos cambiados sobre el budget | Más de 50 archivos desde el last-known-good | Un humano ratifica el baseline con `--write-lkg` |
| Un probe pasa a warn con `slow:` | Probe por encima del budget de 3 segundos | Muévelo fuera de init o cachea su resultado |
| `no next_action recorded; needs human` | El estado no tiene `next_action` | Fija `next_action` antes del handoff |
| Frame con `Status: BLOCKED` | `validate` encontró issues | Corrige cada línea bajo Blocking issues |

## Preguntas
type: qa
from: phases/14-agent-engineering/34-repo-memory-and-state/docs/en.md, phases/14-agent-engineering/35-initialization-scripts/docs/en.md, phases/14-agent-engineering/40-multi-session-handoff/docs/en.md, phases/14-agent-engineering/43-frame-the-task-before-code/docs/en.md

- **¿Qué entra en la repo memory?** Datos útiles dentro de tres meses en un re-run de CI.
- **¿Dos inits seguidos?** El segundo es un no-op salvo un timestamp fresco.
- **¿Handoff sin `next_action`?** Es un reporte de estado, no un handoff.
- **¿Difieren `handoff.md` y `handoff.json`?** Gana el JSON.
- **¿Cuándo dejar de leer el repo?** Cuando cada decisión tenga evidencia, esté delegada, o sea un unknown.
- **¿Cuándo cerrar?** Al 50-75% del budget de contexto, no al 95%.

## Consejos
type: tips
from: phases/14-agent-engineering/34-repo-memory-and-state/docs/en.md, phases/14-agent-engineering/40-multi-session-handoff/docs/en.md, phases/14-agent-engineering/43-frame-the-task-before-code/docs/en.md, phases/14-agent-engineering/35-initialization-scripts/docs/en.md

- Mantén los artifacts grandes fuera de `agent_state.json`. Guarda solo el path.
- Loguea cada ID de llamada de herramienta a `pending_calls.jsonl` antes de ejecutar.
- Apendea cada mutación a `state.events.jsonl`. Haz snapshot a `state.json`.
- Mantén un handoff activo por branch y topic.
- Dale un recibo a cada hecho: un path de archivo y línea.
- Init no tiene red ni llamadas al LLM.