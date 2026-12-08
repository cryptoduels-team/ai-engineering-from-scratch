---
id: coding-agents
title: Coding Agents: Landscape and Capstones
code: CL
subtitle: Pick a scaffold, set the budgets and gates, run the capstone agents and the three coding-agent projects.
hue: 25
sources: phases/15-autonomous-systems/09-coding-agent-landscape, phases/19-capstone-projects/01-terminal-native-coding-agent, phases/19-capstone-projects/09-code-migration-agent, phases/19-capstone-projects/16-github-issue-to-pr-agent, phases/19-capstone-projects/29-end-to-end-coding-task-demo, projects/tiny-coding-agent, projects/rust-agent-shell, projects/pr-review-reporter
source_hash: 409e63299e9dca9c
---

## Llamadas de herramienta JSON vs CodeAct
type: comparison
from: phases/15-autonomous-systems/09-coding-agent-landscape/docs/en.md, phases/15-autonomous-systems/09-coding-agent-landscape/code/main.py

| Factor | Llamadas de herramienta JSON | CodeAct |
|---|---|---|
| Una acción es | Un payload JSON estructurado | Un programa Python entero |
| Auditoría | Fácil, una acción por turn | Más difícil, blast radius amplio |
| Composición | Limitada | Loops, encadena herramientas, atrapa errores |
| Seguridad | Validator en cada llamada | Necesita un sandbox reforzado |
| Blast radius de juguete | 1 archivo por acción | Todos los archivos fallidos a la vez |
| Domina en | Servicios managed | Plataformas open |

## Tres agentes capstone
type: comparison
span: 2
from: phases/19-capstone-projects/01-terminal-native-coding-agent/docs/en.md, phases/19-capstone-projects/16-github-issue-to-pr-agent/docs/en.md, phases/19-capstone-projects/09-code-migration-agent/docs/en.md

| Factor | Agente terminal (01) | Issue-to-PR (16) | Migración (09) |
|---|---|---|---|
| Trigger | `agent run <repo> "<task>"` | Label del issue `@agent fix this` | `migrate <repo> --target java17` |
| Sandbox | E2B o Daytona, git worktree | Daytona o E2B por tarea | Daytona por branch |
| Tope de turns | 50 turns | 30 turns de agente | 20 turns de agente |
| Tope de costo | $5 por tarea | $20 por PR, 5 PRs por repo por día | $8 por repo |
| Otro tope | 200k de contexto | 30 min de wall-clock | 30 min por repo |
| Gate antes del PR | Tests pasan | CI completo en sandbox, delta de coverage | Tests pasan, coverage no baja 2% |
| En fallo | El hook `Stop` escribe un trace bundle | CI en rojo: para, sin PR | Clase de fallo más repro |

## Cuándo usar X
type: concepts
from: phases/15-autonomous-systems/09-coding-agent-landscape/docs/en.md, phases/19-capstone-projects/01-terminal-native-coding-agent/docs/en.md, phases/19-capstone-projects/16-github-issue-to-pr-agent/docs/en.md, phases/19-capstone-projects/09-code-migration-agent/docs/en.md

- **Usa llamadas de herramienta JSON cuando**: cada acción necesite un validator explícito y auditoría fácil.
- **Usa CodeAct cuando**: una acción deba encadenar herramientas sobre muchos archivos. Refuerza el sandbox primero.
- **Usa un agente terminal cuando**: el trabajo sea CLI entra, pull request sale, con un plan en vivo.
- **Usa issue-to-PR cuando**: la UX sea un label de GitHub. Sin loop interactivo, sin terminal.
- **Usa un agente de migración cuando**: la suite de tests es la ground truth entre muchos repos.
- **Usa primero recetas deterministas**: atrapan el 70 al 80% de los arreglos de migración mecánica.

## Números para conocer
type: concepts
from: phases/15-autonomous-systems/09-coding-agent-landscape/docs/en.md, phases/19-capstone-projects/01-terminal-native-coding-agent/docs/en.md

- **SWE-bench Verified**: de 4% a 80.9% en menos de tres años. 500 tareas curadas por humanos.
- **Delta de scaffold**: Claude Sonnet 4.5 sacó 43.2% con SWE-agent v1 y 59.8% con Cline.
- **Cola fácil**: 161 de las 500 tareas de Verified necesitan solo un cambio de 1 o 2 líneas.
- **SWE-bench Pro**: cambios de 10+ líneas. Los sistemas frontier puntúan 23 a 59%.
- **Loop de verificador**: un delta de 10+ puntos en SWE-bench.
- **Live-SWE-agent**: 79.2% en SWE-bench Verified con Opus 4.5.

## Harness del agente terminal (01)
type: architecture
from: phases/19-capstone-projects/01-terminal-native-coding-agent/docs/en.md

```arch
node | cli | 1,1 | User CLI | agent run | client
node | harness | 2,1 | Harness | Bun + Ink TUI | process
node | loop | 3,1 | Plan, act, observe | TodoWrite plan state | process
node | model | 4,1 | Model | via OpenRouter | model
node | tools | 3,2 | Tool dispatcher | MCP StreamableHTTP | process
node | box | 2,2 | Sandbox | E2B or Daytona, worktree | process
node | hooks | 1,2 | Hooks | 8 lifecycle events | queue
node | otel | 1,3 | OpenTelemetry | Langfuse: spans, tokens, $ | store
node | pr | 2,3 | PR | via GitHub app | client
edge | cli | harness |
edge | harness | loop |
edge | loop | model | calls
edge | loop | tools | tool calls
edge | tools | box | run
edge | box | hooks |
edge | hooks | otel |
edge | otel | pr |
```

## Corre las lecciones
type: task-table
span: 2
from: phases/15-autonomous-systems/09-coding-agent-landscape/docs/en.md, phases/19-capstone-projects/01-terminal-native-coding-agent/code, phases/19-capstone-projects/09-code-migration-agent/code/main.py, phases/19-capstone-projects/16-github-issue-to-pr-agent/code/main.py, phases/19-capstone-projects/29-end-to-end-coding-task-demo/docs/en.md

| Tarea | Código |
|---|---|
| Compara los scaffolds de juguete (L09) | `code/main.py` |
| Loop de plan, act, observe (01) | `python main.py` |
| Demo del harness TS más eval offline | `npm start` |
| Simula 50 migraciones (09) | `python main.py` |
| Despacha 20 issues sobre 3 repos (16) | `python main.py` |
| Arregla el fixture de fizz (29) | `python3 code/main.py` |
| Testea la demo end-to-end | `python3 -m pytest code/tests/ -v` |

## Los tres proyectos
type: comparison
span: 2
col: 1
from: projects/tiny-coding-agent, projects/rust-agent-shell, projects/pr-review-reporter

| Factor | tiny-coding-agent | rust-agent-shell | pr-review-reporter |
|---|---|---|---|
| Construye | Loop de reparación acotado con patches exactos | Loop de acciones Rust stdin/stdout | Reporte de review de patch anclado |
| Lenguaje | Python 3.10+ | Rust más un adapter Python | TypeScript sobre Node 22.18+, Python |
| Input | Workspace más `proposals.json` | Workspace más `requests.jsonl` | Diff unificado, stdin o `--repo` |
| Output | `repair-trace.json` | Eventos JSONL por request id | `review.json`, `review.html`, SARIF |
| Budget | `--max-steps` default 6 | `--limit` default 50 | Diff de máximo un megabyte |
| Seguridad | Contención de path, un comando de test | Sin shell del OS, reads de 16 KiB | Escaping de HTML, gate de cita exacta |
| Estados finales | `completed`, `failed`, `budget_exhausted` | `ok`, `error`, `rejected` | Findings aceptados o rechazados |

## Comandos de los proyectos
type: command-table
span: 2
col: 3
from: projects/tiny-coding-agent/README.md, projects/rust-agent-shell/README.md, projects/pr-review-reporter/README.md

| Comando | Qué hace |
|---|---|
| `project_test.py <project> --init learning-artifacts/<project>` | Crea un workspace del aprendiz |
| `project_test.py <project> --stage 1 --path <workspace>` | Califica una etapa |
| `project_test.py <project> --all --solution --strict` | Verifica la referencia |
| `cli.py <workspace> <proposals> --copy-to <dir> --out <trace>` | Repara una copia desechable |
| `client.py <workspace> <requests> --limit 8 --out <file>` | Shell Rust a través del adapter |
| `node cli.ts --diff samples/change.diff --sarif review.sarif` | Escribe JSON, HTML y SARIF |
| `--repo /path --base REF --head REF` | Modo de diff Git read-only |
| `--candidates recorded-findings.json` | Valida los findings de otro reviewer |

## Budgets en el código
type: defaults
col: 1
from: phases/19-capstone-projects/01-terminal-native-coding-agent/code/main.py, phases/19-capstone-projects/09-code-migration-agent/code/main.py, phases/19-capstone-projects/29-end-to-end-coding-task-demo/code/main.py

| Ajuste | Valor por defecto | Nota |
|---|---|---|
| `max_turns` | 50 | `Budget` del capstone 01 |
| `max_tokens` | 200_000 | Techo de contexto del capstone 01 |
| `max_dollars` | 5.00 | Capstone 01, por tarea |
| `TRUNCATE_BYTES` | 4096 | Tope de output de herramienta en 01 |
| `BUDGET_TURNS` | 20 | Migración, con `BUDGET_USD` 8.0 |
| `step_budget` | 12 | `AgentRun` de L29 |

## Cadena de gates y sandbox (29)
type: annotated-code
col: 1
lang: python
from: phases/19-capstone-projects/29-end-to-end-coding-task-demo/code/main.py

```python
chain = GateChain(gates=(
    WhitelistGate(allowed=frozenset({"read_file", "write_file", "run_tests"})),  # allow-set
    RegexGate.from_strings(items=(r"\brm\s+-rf\b", r"\bsudo\b", r"^/etc/")),  # refused patterns
    BudgetGate(max_tokens=budget),  # observation budget
))
outcome = self.chain.evaluate(call, ctx)  # stops at the first deny
sandbox = Sandbox(project_root=repo, timeout_seconds=10.0)  # denylist plus path jail
```

## Solución de problemas
type: troubleshooting
col: 3
from: phases/15-autonomous-systems/09-coding-agent-landscape/docs/en.md, phases/19-capstone-projects/01-terminal-native-coding-agent/docs/en.md, phases/19-capstone-projects/01-terminal-native-coding-agent/code/main.py, phases/19-capstone-projects/09-code-migration-agent/docs/en.md, phases/19-capstone-projects/16-github-issue-to-pr-agent/docs/en.md, phases/19-capstone-projects/16-github-issue-to-pr-agent/code/main.py, projects/tiny-coding-agent/solution/main.py, projects/rust-agent-shell/solution/main.rs

| Síntoma | Causa | Arreglo |
|---|---|---|
| El loop truena con 8MB de matches de ripgrep | Output de herramienta sin truncar | Topa cada llamada en 4k tokens |
| `rm -rf` llega al sandbox | Sin guardia `PreToolUse` | `destructive_guard` fija `blocked` |
| Score alto de Verified, resultados reales débiles | Cola fácil, 161 de 500 tareas | Pontúa un subconjunto tipo Pro de tu backlog |
| `budget_exhausted` | Se usaron 30 min, $8 o 20 turns | Adjunta el repo con el diff actual |
| `coverage_regression` | El coverage cayó más de 2% | Archiva bajo la clase, sin PR |
| `policy_denied` | `can("force_push")` devuelve False | Branch protection, la app no está en la lista de bypass |
| `patch must match exactly once` | El texto viejo falta o no es único | Usa una cadena vieja exacta y única |
| `path escapes root` | El path sale del root canónico | Pasa un path relativo dentro del root |

## Preguntas y respuestas
type: qa
span: 2
col: 3
from: phases/15-autonomous-systems/09-coding-agent-landscape/docs/en.md, phases/15-autonomous-systems/09-coding-agent-landscape/code/main.py, phases/19-capstone-projects/16-github-issue-to-pr-agent/code/main.py

- **¿Qué coding agent es el mejor?** Pregunta equivocada. Mide fiabilidad sobre tu propia distribución de tareas.
- **¿Por qué el CodeAct de juguete toma menos turns?** Un snippet reescribe todos los archivos fallidos a la vez.
- **¿Por qué nada de `assert` para un safety gate?** `python -O` elimina los asserts.