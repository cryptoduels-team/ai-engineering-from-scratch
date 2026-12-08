---
id: agent-harness
title: Agent Harness Engineering
code: AH
subtitle: The code around the model. Loop contract, hooks, budgets, tools, gates, sandbox, traces and workbench files.
hue: 248
sources: phases/14-agent-engineering/01-the-agent-loop, phases/14-agent-engineering/31-agent-workbench-why-models-fail, phases/14-agent-engineering/32-minimal-agent-workbench, phases/14-agent-engineering/33-instructions-as-executable-constraints, phases/14-agent-engineering/36-scope-contracts, phases/14-agent-engineering/37-runtime-feedback-loops, phases/14-agent-engineering/38-verification-gates, phases/14-agent-engineering/40-multi-session-handoff, phases/14-agent-engineering/42-agent-workbench-capstone, phases/15-autonomous-systems/10-claude-code-permission-modes, phases/19-capstone-projects/20-agent-harness-loop-contract, phases/19-capstone-projects/21-tool-registry-schema-validation, phases/19-capstone-projects/23-function-call-dispatcher, phases/19-capstone-projects/25-verification-gates-observation-budget, phases/19-capstone-projects/26-sandbox-runner-denylist, phases/19-capstone-projects/27-eval-harness-fixture-tasks, phases/19-capstone-projects/28-observability-otel-traces, phases/19-capstone-projects/29-end-to-end-coding-task-demo, manuals/langchain-101
source_hash: 47bbeb6e730c72a6
---

## Arquitectura del harness
type: architecture
from: phases/19-capstone-projects/20-agent-harness-loop-contract/docs/en.md, phases/19-capstone-projects/20-agent-harness-loop-contract/code/main.py, phases/19-capstone-projects/23-function-call-dispatcher/docs/en.md, phases/19-capstone-projects/25-verification-gates-observation-budget/docs/en.md, phases/19-capstone-projects/26-sandbox-runner-denylist/docs/en.md, phases/19-capstone-projects/28-observability-otel-traces/docs/en.md

```arch
node | caller | 1,1 | Caller | run, resume | client
node | loop | 2,1 | HarnessLoop | 6 states | process
node | hooks | 3,1 | HookRegistry | 10 topics | queue
node | budget | 4,1 | Budget | turns, tool_calls | store
node | policy | 1,2 | Planner | plan steps | model
node | gates | 2,2 | GateChain | first deny wins | process
node | tools | 3,2 | Dispatcher + Sandbox | registry, retry, jail | process
node | trace | 4,2 | Events + spans | traces.jsonl | store
edge | caller | loop | run
edge | loop | hooks | fire
edge | hooks | budget |
edge | loop | policy | plan
edge | loop | gates | tool call
edge | gates | tools | ALLOW
edge | tools | trace | span
```

## Un paso del loop
type: flow
from: phases/19-capstone-projects/20-agent-harness-loop-contract/code/main.py, phases/19-capstone-projects/20-agent-harness-loop-contract/docs/en.md

1. **IDLE**: `run(goal)` emite `session.start`. Esta es la única entrada legal.
2. **PLANNING**: El planner bosqueja los pasos. El loop emite `plan.draft` y `plan.commit`.
3. **Chequeo de budget**: Cada paso llama `_check_budget()`. Un tope pausa a IDLE.
4. **EXECUTING**: El loop dispara `before_step`. Un paso sin herramienta va a REFLECTING.
5. **Paso con herramienta**: El loop emite `tool.call` y devuelve un `PullRequest` al caller.
6. **AWAITING_TOOL**: El caller corre la herramienta y llama `resume(payload)`.
7. **REFLECTING**: Siguiente paso, o DONE con `goal_met` tras el último paso.

## Loop central: HarnessLoop._step
type: annotated-code
lang: python
from: phases/19-capstone-projects/20-agent-harness-loop-contract/code/main.py

```python
def _step(self) -> PullRequest | SessionResult:
    budget_hit = self._check_budget()        # on every step
    if budget_hit is not None:
        return budget_hit                    # pause, back to IDLE
    if self.state == State.REFLECTING:
        self._cursor += 1                    # turns += 1 also
        if self._cursor >= len(self._plan):
            return self._complete("goal_met")
    step = self._plan[self._cursor]
    if step.requires_tool:
        self.hooks.fire("before_tool_call", {"step": step})
        self.budget.tool_calls += 1          # count before yield
        self._transition(State.AWAITING_TOOL)
        return PullRequest(reason="tool_call", ...)  # pull point
```

## Conduce el loop
type: task-table
from: phases/19-capstone-projects/20-agent-harness-loop-contract/code/main.py

| Tarea | Código |
|---|---|
| Iniciar una sesión | `out = loop.run("<goal>")` |
| Suscribirse a un hook | `loop.hooks.on("<topic>", <fn>)` |
| Bloquear una llamada de herramienta | `raise HookAbort("<reason>")` |
| Devolver un resultado de herramienta | `loop.resume({"result": <value>})` |
| Reanudar tras una pausa de budget | `loop.resume()` |
| Definir el budget | `Budget(max_turns=<n>, max_tool_calls=<n>)` |

## Herramientas, gates y traces
type: task-table
from: phases/19-capstone-projects/21-tool-registry-schema-validation/code/main.py, phases/19-capstone-projects/23-function-call-dispatcher/code/main.py, phases/19-capstone-projects/25-verification-gates-observation-budget/code/main.py, phases/19-capstone-projects/26-sandbox-runner-denylist/code/main.py, phases/19-capstone-projects/28-observability-otel-traces/code/main.py

| Tarea | Código |
|---|---|
| Registrar una herramienta | `registry.register(<name>, <schema>, <fn>)` |
| Reemplazar una herramienta | `registry.register(..., override=True)` |
| Despachar una llamada | `await disp.dispatch("<name>", <args>)` |
| Colapsar llamadas duplicadas | `disp.dispatch(..., idempotency_key="<key>")` |
| Pasar una llamada por un gate | `chain.evaluate(<call>, <ctx>)` |
| Correr en el sandbox | `sandbox.run([<exe>, "<arg>"])` |
| Hacer span de una llamada de herramienta | `builder.span("gen_ai.tool.execution")` |

## Cadena de gates, y luego sandbox
type: annotated-code
lang: python
from: phases/19-capstone-projects/25-verification-gates-observation-budget/code/main.py, phases/19-capstone-projects/26-sandbox-runner-denylist/code/main.py

```python
chain = GateChain(gates=(
    WhitelistGate(allowed=frozenset({"read_file"})),  # allow-set
    RegexGate.from_strings(patterns=(r"\bsudo\b",)),  # argv pattern
    RecencyGate(window=3),                  # stale observation
    BudgetGate(max_tokens=200),             # ledger total
))
outcome = chain.evaluate(call, ctx)         # stops at first deny
if not outcome.allow:
    refused += 1                            # see outcome.deny_reason
ledger.record(obs)                          # BudgetGate reads it
config = SandboxConfig(project_root=root)
result = Sandbox(config=config).run(["rm", "-rf", "."])
result.denied                               # True: rm on denylist
```

## Scripts del workbench
type: command-table
from: phases/14-agent-engineering/42-agent-workbench-capstone/outputs/agent-workbench-pack/bin/install.sh, phases/14-agent-engineering/42-agent-workbench-capstone/outputs/agent-workbench-pack/scripts/init_agent.py, phases/14-agent-engineering/42-agent-workbench-capstone/outputs/agent-workbench-pack/scripts/run_with_feedback.py, phases/14-agent-engineering/42-agent-workbench-capstone/outputs/agent-workbench-pack/scripts/verify_agent.py, phases/14-agent-engineering/42-agent-workbench-capstone/outputs/agent-workbench-pack/scripts/generate_handoff.py, phases/14-agent-engineering/42-agent-workbench-capstone/docs/en.md

| Comando | Qué hace |
|---|---|
| `bin/install.sh` | Copia el pack al repo. |
| `bin/install.sh --force` | Sobrescribe un `AGENTS.md` existente. |
| `python3 scripts/init_agent.py` | Sondea runtime, deps, env, edad del estado. |
| `python3 scripts/run_with_feedback.py <cmd>` | Loguea un registro a `feedback_record.jsonl`. |
| `python3 scripts/verify_agent.py <task_id>` | Veredicto del gate. Sale con 1 en un bloqueo. |
| `python3 scripts/generate_handoff.py <task_id>` | Escribe `handoff.json` y `handoff.md`. |

## Las siete superficies del workbench
type: concepts
from: phases/14-agent-engineering/31-agent-workbench-why-models-fail/docs/en.md

- **Instrucciones**: Reglas de arranque, acciones prohibidas, definición de hecho.
- **Estado**: Tarea actual, archivos tocados, bloqueos, siguiente acción.
- **Scope**: Archivos permitidos, archivos prohibidos, criterios de aceptación.
- **Feedback**: Output real de comandos capturado al loop.
- **Verificación**: Tests, lint, smoke run, chequeo de scope.
- **Review**: Un segundo pase con un rol distinto.
- **Handoff**: Qué cambió, por qué, qué queda.

## Valores por defecto
type: defaults
from: phases/19-capstone-projects/20-agent-harness-loop-contract/code/main.py, phases/19-capstone-projects/21-tool-registry-schema-validation/code/main.py, phases/19-capstone-projects/23-function-call-dispatcher/code/main.py, phases/19-capstone-projects/26-sandbox-runner-denylist/code/main.py, phases/19-capstone-projects/29-end-to-end-coding-task-demo/code/main.py

| Ajuste | Valor por defecto | Nota |
|---|---|---|
| `max_turns` | 8 | Budget. Turns antes de una pausa |
| `max_tool_calls` | 16 | Budget. Llamadas de herramienta por sesión |
| `max_wall_seconds` | 30.0 | Budget. Segundos de wall clock |
| `timeout_ms` | 30_000 | Por herramienta. El override por llamada gana |
| `max_attempts` | 3 | Dispatcher. Solo timeout y fallos transitorios |
| `concurrency` | 8 | Semáforo de fan-out del dispatcher |
| `DEFAULT_MAX_OUTPUT_BYTES` | 64 * 1024 | Tope del sandbox por stream |
| `observation_budget` | 4000 | Tokens. Run end-to-end, lección 29 |

## Solución de problemas
type: troubleshooting
from: phases/19-capstone-projects/20-agent-harness-loop-contract/code/main.py, phases/19-capstone-projects/21-tool-registry-schema-validation/code/main.py, phases/19-capstone-projects/23-function-call-dispatcher/docs/en.md, phases/19-capstone-projects/26-sandbox-runner-denylist/code/main.py, phases/14-agent-engineering/42-agent-workbench-capstone/outputs/agent-workbench-pack/scripts/verify_agent.py

| Síntoma | Causa | Arreglo |
|---|---|---|
| `illegal transition` | Arista fuera del mapa legal | Cambia el estado solo en `_transition` |
| `requires a payload` | `resume()` en un pull point de herramienta | Pasa un resultado o un error |
| `budget_exceeded:turns` | Se alcanzó un límite de budget | Inspecciona, y luego `resume()` |
| `kind="schema"` nunca reintenta | Los errores de schema son deterministas | Corrige los argumentos |
| Un write corre dos veces | El retry compitió con una llamada en vuelo | Pasa `idempotency_key` |
| Bloqueo `feedback.null_exit` | No se capturó ningún exit code | Re-corre. No avances |

## Glosario
type: glossary
from: phases/14-agent-engineering/01-the-agent-loop/docs/en.md, phases/14-agent-engineering/01-the-agent-loop/outputs/skill-agent-loop.md, phases/19-capstone-projects/23-function-call-dispatcher/code/main.py, phases/19-capstone-projects/27-eval-harness-fixture-tasks/docs/en.md, phases/19-capstone-projects/28-observability-otel-traces/docs/en.md, phases/15-autonomous-systems/10-claude-code-permission-modes/code/main.py

- **ReAct**: Reason + Act. Thought, Action, Observation en un solo stream.
- **OTel**: OpenTelemetry. Las convenciones GenAI fijan las claves `gen_ai.*`.
- **JSON-RPC**: Códigos de error -32601, -32602, -32603.
- **pass@k**: `1 - (1 - p)^k` sobre k muestras.
- **HITL**: Human in the loop. Las acciones de baja confianza van aquí.

## Preguntas y respuestas
type: qa
from: phases/19-capstone-projects/20-agent-harness-loop-contract/docs/en.md, phases/19-capstone-projects/23-function-call-dispatcher/docs/en.md, phases/19-capstone-projects/25-verification-gates-observation-budget/docs/en.md, phases/19-capstone-projects/26-sandbox-runner-denylist/docs/en.md, phases/14-agent-engineering/38-verification-gates/docs/en.md

- **¿Por qué el budget es un yield?** El caller decide extender y reanudar, o cerrar.
- **¿Por qué no reintento en un timeout no idempotente?** El write posiblemente ya commiteó. Un retry lo duplicaría.
- **¿Por qué gates baratos primero?** Un deny detiene la cadena antes de los checks caros.
- **¿Por qué ningún LLM judge en el gate?** Los mismos artifacts deben dar el mismo veredicto.

## Consejos
type: tips
from: phases/19-capstone-projects/20-agent-harness-loop-contract/docs/en.md, phases/19-capstone-projects/23-function-call-dispatcher/docs/en.md, phases/14-agent-engineering/01-the-agent-loop/docs/en.md, phases/14-agent-engineering/33-instructions-as-executable-constraints/docs/en.md, phases/14-agent-engineering/36-scope-contracts/docs/en.md

- Cambia el estado en una sola función. Los invariantes viven entonces en un solo lugar.
- Deriva la key en el planner: `f"{step_id}:{tool_name}:{hash(args)}"`.
- Devuelve los errores de herramienta como strings de observación, no crashes.
- Los hooks mutan o abortan. Los eventos solo registran.
- Mantén `AGENTS.md` bajo 50 líneas. Carga docs de topics bajo demanda.
- Pon `forbidden_files` en cada contrato de scope.