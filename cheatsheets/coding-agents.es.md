---
id: coding-agents
title: Coding Agents: Landscape and Capstones
code: CL
subtitle: Elige una estructura, fija presupuestos y controles y ejecuta el proyecto final y tres proyectos de programación.
hue: 25
sources: phases/15-autonomous-systems/09-coding-agent-landscape, phases/19-capstone-projects/01-terminal-native-coding-agent, phases/19-capstone-projects/09-code-migration-agent, phases/19-capstone-projects/16-github-issue-to-pr-agent, phases/19-capstone-projects/29-end-to-end-coding-task-demo, projects/tiny-coding-agent, projects/rust-agent-shell, projects/pr-review-reporter
source_hash: 409e63299e9dca9c
---

## Ejecuta las lecciones
type: task-table
span: 2
from: phases/15-autonomous-systems/09-coding-agent-landscape/docs/en.md, phases/19-capstone-projects/01-terminal-native-coding-agent/code, phases/19-capstone-projects/09-code-migration-agent/code/main.py, phases/19-capstone-projects/16-github-issue-to-pr-agent/code/main.py, phases/19-capstone-projects/29-end-to-end-coding-task-demo/docs/en.md

| Tarea | Código |
|---|---|
| Compara andamiajes | `code/main.py` |
| Plan-act-observe | `python main.py` |
| Arnés TS y evaluación | `npm start` |
| Simula 50 migraciones | `python main.py` |
| Issues en 3 repos | `python main.py` |
| Arregla fizz (29) | `python3 code/main.py` |
| Prueba la demo | `python3 -m pytest code/tests/ -v` |

## Comandos de los proyectos
type: command-table
span: 2
col: 3
from: projects/tiny-coding-agent/README.md, projects/rust-agent-shell/README.md, projects/pr-review-reporter/README.md

| Comando | Qué hace |
|---|---|
| `project_test.py <project> --init learning-artifacts/<project>` | Crea un espacio de trabajo del aprendiz |
| `project_test.py <project> --stage 1 --path <workspace>` | Califica una etapa |
| `project_test.py <project> --all --solution --strict` | Verifica la referencia |
| `cli.py <workspace> <proposals> --copy-to <dir> --out <trace>` | Repara una copia desechable |
| `client.py <workspace> <requests> --limit 8 --out <file>` | Shell Rust vía el adaptador |
| `node cli.ts --diff samples/change.diff --sarif review.sarif` | Escribe JSON, HTML y SARIF |
| `--repo /path --base REF --head REF` | Diff Git de solo lectura |
| `--candidates recorded-findings.json` | Valida hallazgos de otro revisor |

## Solución de problemas
type: troubleshooting
col: 3
from: phases/15-autonomous-systems/09-coding-agent-landscape/docs/en.md, phases/19-capstone-projects/01-terminal-native-coding-agent/docs/en.md, phases/19-capstone-projects/01-terminal-native-coding-agent/code/main.py, phases/19-capstone-projects/09-code-migration-agent/docs/en.md, phases/19-capstone-projects/16-github-issue-to-pr-agent/docs/en.md, phases/19-capstone-projects/16-github-issue-to-pr-agent/code/main.py, projects/tiny-coding-agent/solution/main.py, projects/rust-agent-shell/solution/main.rs

| Síntoma | Causa | Arreglo |
|---|---|---|
| El bucle truena con 8MB de ripgrep | Salida de herramienta sin truncar | Topa cada llamada en 4k tokens |
| `rm -rf` llega al sandbox | Sin guardia `PreToolUse` | `destructive_guard` fija `blocked` |
| Puntaje alto de Verified, resultados débiles | Cola fácil, 161 de 500 | Prueba un subconjunto tipo Pro |
| `budget_exhausted` | Se usaron 30 min, $8 o 20 turnos | Adjunta el repo y el diff |
| `coverage_regression` | La cobertura cayó más de 2% | Archiva bajo la clase, sin PR |
| `policy_denied` | `can("force_push")` da False | Protección de rama, la app no está |
| `patch must match exactly once` | Texto viejo ausente o repetido | Usa una cadena vieja única |
| `path escapes root` | La ruta sale de la raíz | Usa una ruta relativa a la raíz |

## Presupuestos en el código
type: defaults
col: 1
from: phases/19-capstone-projects/01-terminal-native-coding-agent/code/main.py, phases/19-capstone-projects/09-code-migration-agent/code/main.py, phases/19-capstone-projects/29-end-to-end-coding-task-demo/code/main.py

| Ajuste | Valor por defecto | Nota |
|---|---|---|
| `max_turns` | 50 | `Budget` capstone 01 |
| `max_tokens` | 200_000 | Techo de contexto |
| `max_dollars` | 5.00 | Capstone 01, tarea |
| `TRUNCATE_BYTES` | 4096 | Tope de salida |
| `BUDGET_TURNS` | 20 | `BUDGET_USD` 8.0 |
| `step_budget` | 12 | `AgentRun` L29 |

## Los tres proyectos
type: comparison
span: 2
col: 1
from: projects/tiny-coding-agent, projects/rust-agent-shell, projects/pr-review-reporter

| Factor | tiny-coding-agent | rust-agent-shell | pr-review-reporter |
|---|---|---|---|
| Construye | Reparación con parches exactos | Acciones Rust stdin/stdout | Revisión de parche anclado |
| Lenguaje | Python 3.10+ | Rust y adaptador Python | TypeScript, Node 22.18+, Python |
| Entrada | Espacio de trabajo y `proposals.json` | Espacio de trabajo y `requests.jsonl` | Diff unificado, `--repo` |
| Salida | `repair-trace.json` | JSONL por id de solicitud | `review.json`, `review.html`, SARIF |
| Presupuesto | `--max-steps` por defecto 6 | `--limit` por defecto 50 | Diff de hasta 1 MB |
| Seguridad | Contención de rutas, una prueba | Sin shell del sistema, 16 KiB | Escapado HTML, cita exacta |
| Estados finales | `completed`, `failed`, `budget_exhausted` | `ok`, `error`, `rejected` | Hallazgo aceptado o rechazado |

## Llamadas a herramientas: JSON frente a CodeAct
type: comparison
from: phases/15-autonomous-systems/09-coding-agent-landscape/docs/en.md, phases/15-autonomous-systems/09-coding-agent-landscape/code/main.py

| Factor | Llamadas de herramienta JSON | CodeAct |
|---|---|---|
| Una acción | Un payload JSON | Un programa Python |
| Auditoría | Fácil, un turno | Más difícil, amplio |
| Composición | Limitada | Encadena herramientas |
| Seguridad | Validador por llamada | Sandbox reforzado |
| Alcance de juguete | 1 archivo | Todos los archivos |
| Domina en | Servicios gestionados | Plataformas abiertas |

## Arnés del agente de terminal (01)
type: architecture
from: phases/19-capstone-projects/01-terminal-native-coding-agent/docs/en.md

```arch
node | cli | 1,1 | CLI del usuario | agent run | client
node | harness | 2,1 | Arnés | Bun + Ink TUI | process
node | loop | 3,1 | Planificar, actuar, observar | estado del plan TodoWrite | process
node | model | 4,1 | Modelo | vía OpenRouter | model
node | tools | 3,2 | Despachador de herramientas | MCP StreamableHTTP | process
node | box | 2,2 | Sandbox | E2B o Daytona, worktree | process
node | hooks | 1,2 | Hooks | 8 eventos del ciclo de vida | queue
node | otel | 1,3 | OpenTelemetry | Langfuse: spans, tokens, $ | store
node | pr | 2,3 | PR | vía app de GitHub | client
edge | cli | harness |
edge | harness | loop |
edge | loop | model | calls
edge | loop | tools | llamadas a herramientas
edge | tools | box | run
edge | box | hooks |
edge | hooks | otel |
edge | otel | pr |
```

## Cuándo usar X
type: concepts
from: phases/15-autonomous-systems/09-coding-agent-landscape/docs/en.md, phases/19-capstone-projects/01-terminal-native-coding-agent/docs/en.md, phases/19-capstone-projects/16-github-issue-to-pr-agent/docs/en.md, phases/19-capstone-projects/09-code-migration-agent/docs/en.md

- **Usa llamadas de herramienta JSON cuando**: cada acción necesite un validador explícito y auditoría fácil.
- **Usa CodeAct cuando**: una acción encadene herramientas por muchos archivos. Refuerza el sandbox.
- **Usa un agente de terminal cuando**: el trabajo entra por CLI y sale un PR, con plan en vivo.
- **Usa issue-to-PR cuando**: la UX sea una etiqueta de GitHub. Sin bucle interactivo ni terminal.
- **Usa un agente de migración cuando**: la suite de pruebas es la verdad entre repos.
- **Usa primero recetas deterministas**: atrapan el 70-80% de arreglos mecánicos.

## Números para conocer
type: concepts
from: phases/15-autonomous-systems/09-coding-agent-landscape/docs/en.md, phases/19-capstone-projects/01-terminal-native-coding-agent/docs/en.md

- **SWE-bench Verified**: de 4% a 80.9% en menos de tres años. 500 tareas curadas por humanos.
- **Delta de andamiaje**: Claude Sonnet 4.5 sacó 43.2% con SWE-agent v1 y 59.8% con Cline.
- **Cola fácil**: 161 de las 500 tareas de Verified necesitan solo un cambio de 1 o 2 líneas.
- **SWE-bench Pro**: cambios de 10+ líneas. Los sistemas de frontera puntúan 23 a 59%.
- **Bucle de verificador**: un delta de 10+ puntos en SWE-bench.
- **Live-SWE-agent**: 79.2% en SWE-bench Verified con Opus 4.5.

## Tres agentes de capstone
type: comparison
span: 2
from: phases/19-capstone-projects/01-terminal-native-coding-agent/docs/en.md, phases/19-capstone-projects/16-github-issue-to-pr-agent/docs/en.md, phases/19-capstone-projects/09-code-migration-agent/docs/en.md

| Factor | Agente de terminal (01) | Issue-to-PR (16) | Migración (09) |
|---|---|---|---|
| Disparador | `agent run <repo> "<task>"` | Etiqueta `@agent fix this` | `migrate <repo> --target java17` |
| Sandbox | E2B o Daytona, git worktree | Daytona o E2B por tarea | Daytona por rama |
| Tope de turnos | 50 turnos | 30 turnos | 20 turnos |
| Tope de costo | $5 por tarea | $20 por PR, 5 al día | $8 por repo |
| Otro tope | 200k de contexto | 30 min de reloj | 30 min por repo |
| Compuerta antes del PR | Las pruebas pasan | CI completo, cobertura | Pruebas, la cobertura no baja 2% |
| En fallo | El hook `Stop` da un trace bundle | CI en rojo: para, sin PR | Clase de fallo más reproducción |

## Controles y entorno aislado (29)
type: annotated-code
col: 1
lang: python
from: phases/19-capstone-projects/29-end-to-end-coding-task-demo/code/main.py

```python
chain = GateChain(gates=(
    WhitelistGate(allowed=frozenset({"read_file", "write_file", "run_tests"})),  # conjunto permitido
    RegexGate.from_strings(items=(r"\brm\s+-rf\b", r"\bsudo\b", r"^/etc/")),  # patrones rechazados
    BudgetGate(max_tokens=budget),  # presupuesto de observación
))
outcome = self.chain.evaluate(call, ctx)  # se detiene en la primera denegación
sandbox = Sandbox(project_root=repo, timeout_seconds=10.0)  # lista negra más cárcel de rutas
```

## Preguntas y respuestas
type: qa
span: 2
col: 3
from: phases/15-autonomous-systems/09-coding-agent-landscape/docs/en.md, phases/15-autonomous-systems/09-coding-agent-landscape/code/main.py, phases/19-capstone-projects/16-github-issue-to-pr-agent/code/main.py

- **¿Qué agente de código es el mejor?** Pregunta equivocada. Mide la fiabilidad sobre tu propia distribución de tareas.
- **¿Por qué el CodeAct de juguete toma menos turnos?** Un fragmento reescribe todos los archivos fallidos a la vez.
- **¿Por qué nada de `assert` para una compuerta de seguridad?** `python -O` elimina los asserts.
