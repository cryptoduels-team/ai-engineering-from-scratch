---
id: agent-workbench-ops
title: Repo Memory, Init Scripts and Handoffs
code: RM
subtitle: Delimita la tarea, valida los archivos de estado, haz pruebas iniciales y prepara el traspaso de la sesión.
hue: 30
sources: phases/14-agent-engineering/34-repo-memory-and-state, phases/14-agent-engineering/35-initialization-scripts, phases/14-agent-engineering/40-multi-session-handoff, phases/14-agent-engineering/41-workbench-for-real-repos, phases/14-agent-engineering/43-frame-the-task-before-code
source_hash: 02eda89dcde22cea
---

## Sesión en el entorno de trabajo
type: flow
from: phases/14-agent-engineering/41-workbench-for-real-repos/docs/en.md, phases/14-agent-engineering/43-frame-the-task-before-code/docs/en.md, phases/14-agent-engineering/35-initialization-scripts/docs/en.md, phases/14-agent-engineering/40-multi-session-handoff/docs/en.md

1. **Encuadre**: escribe objetivo, hechos, rutas, criterios de aceptación e incógnitas antes de cualquier edición.
2. **Script de inicio**: sondea el entorno de trabajo. Ante un fallo, detente y expónlo al humano.
3. **Lectura**: carga el contrato de alcance y `agent_state.json`.
4. **Edición**: cambia solo los archivos permitidos.
5. **Demostración**: ejecuta el comando de aceptación mediante el ejecutor de retroalimentación.
6. **Juicio**: ejecuta la compuerta de verificación y luego el revisor.
7. **Limpieza**: `clean_state.json` debe tener una lista vacía.
8. **Traspaso**: genera `handoff.md` y `handoff.json`.

## Comandos
type: command-table
span: 2
from: phases/14-agent-engineering/34-repo-memory-and-state/docs/en.md, phases/14-agent-engineering/35-initialization-scripts/code/main.py, phases/14-agent-engineering/40-multi-session-handoff/docs/en.md, phases/14-agent-engineering/41-workbench-for-real-repos/docs/en.md, phases/14-agent-engineering/43-frame-the-task-before-code/docs/en.md, phases/14-agent-engineering/43-frame-the-task-before-code/code/main.py

| Comando | Qué hace |
|---|---|
| `python3 code/main.py` | Ejecuta la demo de la lección. Cada lección escribe sus archivos junto al script |
| `python3 code/main.py` en la lección 34 | Escribe `workdir/agent_state.json` y `workdir/task_board.json` |
| `python3 code/main.py --no-cache` | Lección 35: ignora `prereqs.lock` y ejecuta cada sonda |
| `python3 code/main.py --write-lkg` | Lección 35: fija el HEAD actual como último estado conocido bueno |
| `git diff --name-only <baseline> HEAD` | El comando detrás de la sonda `lkg_diff` |
| `python3 code/main.py` en la lección 40 | Escribe `handoff.md` y `handoff.json` |
| `python3 -m unittest discover code/tests -v` | Lección 43: prueba el validador del marco de tarea |
| `python3 -m unittest tests.test_accounts` | Comando de aceptación del marco de ejemplo |

## Define primero el esquema de estado
type: annotated-code
lang: python
from: phases/14-agent-engineering/34-repo-memory-and-state/code/main.py

```python
"required": ["schema_version", "active_task_id", "touched_files", "next_action"]
"active_task_id": {"type": ["string", "null"], "pattern": r"^(T-\d{3,}|)$"}
"status": {"enum": ["todo", "in_progress", "done", "blocked"]}
mgr = StateManager(state_path, STATE_SCHEMA)
state = mgr.load()                          # leer y luego validar
mgr.commit(state)                           # validar y luego escritura atómica
fd, tmp_name = tempfile.mkstemp(prefix=path.name + ".", dir=path.parent)
os.fsync(fh.fileno())                       # primero, volcar a disco
os.replace(tmp_name, path)                  # renombrado atómico
```

## Sondas de inicio
type: concepts
from: phases/14-agent-engineering/35-initialization-scripts/code/main.py, phases/14-agent-engineering/35-initialization-scripts/docs/en.md

- **`probe_runtime`**: falla por debajo de `REQUIRED_PYTHON`.
- **`probe_dependencies`**: `importlib.util.find_spec` para cada dependencia.
- **`probe_test_command`**: `shutil.which` sobre el comando de prueba.
- **`probe_env`**: falla si falta una variable de entorno.
- **`probe_state_freshness`**: avisa cuando el estado es viejo o no existe.
- **`probe_lkg_diff`**: falla por encima del presupuesto de diff de archivos.
- **Sonda**: devuelve `(name, status, detail)`.
- **Informe**: `init_report.json`. Código de salida 1 ante cualquier fallo.

## Valores por defecto y números
type: defaults
from: phases/14-agent-engineering/35-initialization-scripts/code/main.py, phases/14-agent-engineering/34-repo-memory-and-state/code/main.py, phases/14-agent-engineering/40-multi-session-handoff/code/main.py

| Ajuste | Valor por defecto | Nota |
|---|---|---|
| `REQUIRED_PYTHON` | (3, 10) | Piso de la sonda de ejecución |
| `STATE_FRESHNESS_SECONDS` | 24 * 60 * 60 | Estado más viejo da un aviso |
| `LOCK_TTL_SECONDS` | 24 * 60 * 60 | Un bloqueo fresco salta las sondas |
| `PROBE_BUDGET_SECONDS` | 3.0 | Una pasada más lenta se vuelve aviso |
| `LKG_FILE_DIFF_BUDGET` | 50 | Más archivos cambiados es un fallo |
| `schema_version` | 1 | Único valor enum permitido |
| `TAIL_K` | 5 | Registros de retroalimentación que se conservan en el traspaso |
| Riesgo total de la revisión | 7 | Por debajo, el traspaso agrega un aviso |

## Siete campos del traspaso
type: concepts
from: phases/14-agent-engineering/40-multi-session-handoff/docs/en.md, phases/14-agent-engineering/40-multi-session-handoff/code/main.py

- **`summary`**: un párrafo de lo que se hizo.
- **`changed_files`**: el diff de un vistazo.
- **`commands_run`**: lo que de verdad se ejecutó.
- **`failed_attempts`**: qué se intentó y por qué falló.
- **`open_risks`**: qué puede morder en la próxima sesión, con severidad.
- **`next_action`**: el primer paso concreto. El campo que sostiene la carga.
- **`verdict_pointer`**: `outputs/verification/<task_id>.json` y la revisión.
- **`feedback_tail`**: los últimos `TAIL_K` registros más toda salida distinta de cero.

## Solo prompt frente a entorno de trabajo
type: comparison
from: phases/14-agent-engineering/41-workbench-for-real-repos/code/main.py, phases/14-agent-engineering/41-workbench-for-real-repos/docs/en.md

| Resultado | Solo prompt | Con entorno de trabajo |
|---|---|---|
| `tests_actually_run` | False | True |
| `acceptance_met` | False | True |
| `files_outside_scope` | 2 | 0 |
| `handoff_quality` | ausente | paquete completo |
| `reviewer_total` | 3 | 9 |
| Pasos | Lee, edita, afirma hecho | 8 pasos, del inicio al traspaso |

## Marco de tarea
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
                          "tests/test_accounts.py:44")],  # recibo
    unknowns=["Whether email comparison is case-insensitive"])
issues = validate(frame)          # lista vacía significa READY
render(frame)                     # Markdown, Status: READY o BLOCKED
```

## Clasifica cada incógnita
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
| La próxima sesión rehace trabajo terminado | El estado vivía en el chat, no en el repositorio | Mantén el estado en JSON validado contra el esquema en el repositorio |
| La sesión se reanuda con estado corrupto | `write_text()` con excepciones silenciadas | Usa `atomic_write`: `mkstemp`, `fsync`, `os.replace` |
| `does not match` en `T-bogus` | El id de tarea rompe el patrón | Usa ids como T-001 |
| `init failed; refuse to launch agent` | Una sonda tiene estado fallido | Corrige la sonda. No inicies el agente |
| `lkg_diff` falla, archivos cambiados sobre el presupuesto | Más de 50 archivos desde el último estado conocido bueno | Un humano ratifica la línea base con `--write-lkg` |
| Una sonda pasa a aviso con `slow:` | Sonda por encima del presupuesto de 3 segundos | Muévela fuera del inicio o guarda su resultado en caché |
| `no next_action recorded; needs human` | El estado no tiene `next_action` | Fija `next_action` antes del traspaso |
| Marco con `Status: BLOCKED` | `validate` encontró problemas | Corrige cada línea bajo Blocking issues |

## Preguntas
type: qa
from: phases/14-agent-engineering/34-repo-memory-and-state/docs/en.md, phases/14-agent-engineering/35-initialization-scripts/docs/en.md, phases/14-agent-engineering/40-multi-session-handoff/docs/en.md, phases/14-agent-engineering/43-frame-the-task-before-code/docs/en.md

- **¿Qué entra en la memoria del repositorio?** Datos útiles dentro de tres meses en una nueva ejecución de CI.
- **¿Dos inicios seguidos?** El segundo es un no-op salvo una marca de tiempo nueva.
- **¿Traspaso sin `next_action`?** Es un informe de estado, no un traspaso.
- **¿Difieren `handoff.md` y `handoff.json`?** Gana el JSON.
- **¿Cuándo dejar de leer el repositorio?** Cuando cada decisión tenga evidencia, esté delegada, o sea una incógnita.
- **¿Cuándo cerrar?** Al 50-75% del presupuesto de contexto, no al 95%.

## Consejos
type: tips
from: phases/14-agent-engineering/34-repo-memory-and-state/docs/en.md, phases/14-agent-engineering/40-multi-session-handoff/docs/en.md, phases/14-agent-engineering/43-frame-the-task-before-code/docs/en.md, phases/14-agent-engineering/35-initialization-scripts/docs/en.md

- Mantén los artefactos grandes fuera de `agent_state.json`. Guarda solo la ruta.
- Registra cada ID de llamada de herramienta en `pending_calls.jsonl` antes de ejecutar.
- Añade cada mutación a `state.events.jsonl`. Toma una instantánea en `state.json`.
- Mantén un traspaso activo por rama y tema.
- Dale un recibo a cada hecho: una ruta de archivo y una línea.
- El inicio no tiene red ni llamadas al LLM.