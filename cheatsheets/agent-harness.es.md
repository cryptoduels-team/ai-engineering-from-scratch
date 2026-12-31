---
id: agent-harness
title: Agent Harness Engineering
code: AH
subtitle: Bucle del agente, puntos de extensión, presupuestos, herramientas, controles, aislamiento, trazas y archivos.
hue: 248
sources: phases/14-agent-engineering/01-the-agent-loop, phases/14-agent-engineering/31-agent-workbench-why-models-fail, phases/14-agent-engineering/32-minimal-agent-workbench, phases/14-agent-engineering/33-instructions-as-executable-constraints, phases/14-agent-engineering/36-scope-contracts, phases/14-agent-engineering/37-runtime-feedback-loops, phases/14-agent-engineering/38-verification-gates, phases/14-agent-engineering/40-multi-session-handoff, phases/14-agent-engineering/42-agent-workbench-capstone, phases/15-autonomous-systems/10-claude-code-permission-modes, phases/19-capstone-projects/20-agent-harness-loop-contract, phases/19-capstone-projects/21-tool-registry-schema-validation, phases/19-capstone-projects/23-function-call-dispatcher, phases/19-capstone-projects/25-verification-gates-observation-budget, phases/19-capstone-projects/26-sandbox-runner-denylist, phases/19-capstone-projects/27-eval-harness-fixture-tasks, phases/19-capstone-projects/28-observability-otel-traces, phases/19-capstone-projects/29-end-to-end-coding-task-demo, manuals/langchain-101
source_hash: 47bbeb6e730c72a6
---

## Arquitectura del entorno de ejecución
type: architecture
from: phases/19-capstone-projects/20-agent-harness-loop-contract/docs/en.md, phases/19-capstone-projects/20-agent-harness-loop-contract/code/main.py, phases/19-capstone-projects/23-function-call-dispatcher/docs/en.md, phases/19-capstone-projects/25-verification-gates-observation-budget/docs/en.md, phases/19-capstone-projects/26-sandbox-runner-denylist/docs/en.md, phases/19-capstone-projects/28-observability-otel-traces/docs/en.md

```arch
node | caller | 1,1 | Llamador | run, resume | client
node | loop | 2,1 | HarnessLoop | 6 estados | process
node | hooks | 3,1 | HookRegistry | 10 temas | queue
node | budget | 4,1 | Budget | turnos, tool_calls | store
node | policy | 1,2 | Planificador | planifica pasos | model
node | gates | 2,2 | GateChain | gana la primera negativa | process
node | tools | 3,2 | Dispatcher + Sandbox | registro, reintento, cárcel | process
node | trace | 4,2 | Eventos + spans | traces.jsonl | store
edge | caller | loop | run
edge | loop | hooks | disparar
edge | hooks | budget |
edge | loop | policy | plan
edge | loop | gates | llamada a herramienta
edge | gates | tools | ALLOW
edge | tools | trace | span
```

## Un paso del bucle
type: flow
from: phases/19-capstone-projects/20-agent-harness-loop-contract/code/main.py, phases/19-capstone-projects/20-agent-harness-loop-contract/docs/en.md

1. **IDLE**: `run(goal)` emite `session.start`. Es el único punto de entrada válido.
2. **PLANNING**: el planificador propone los pasos. El bucle emite `plan.draft` y `plan.commit`.
3. **Presupuesto**: cada paso llama a `_check_budget()`. Si alcanza un límite, vuelve a IDLE.
4. **EXECUTING**: el bucle emite `before_step`. Si no se necesita una herramienta, pasa a REFLECTING.
5. **Herramienta**: el bucle emite `tool.call` y devuelve un `PullRequest` al programa que lo invocó.
6. **AWAITING_TOOL**: ese programa ejecuta la herramienta y llama a `resume(payload)`.
7. **REFLECTING**: avanza al paso siguiente o termina en DONE con `goal_met`.

## Bucle principal: HarnessLoop._step
type: annotated-code
lang: python
from: phases/19-capstone-projects/20-agent-harness-loop-contract/code/main.py

```python
def _step(self) -> PullRequest | SessionResult:
    budget_hit = self._check_budget()        # en cada paso
    if budget_hit is not None:
        return budget_hit                    # pausa y vuelve a IDLE
    if self.state == State.REFLECTING:
        self._cursor += 1                    # también turns += 1
        if self._cursor >= len(self._plan):
            return self._complete("goal_met")
    step = self._plan[self._cursor]
    if step.requires_tool:
        self.hooks.fire("before_tool_call", {"step": step})
        self.budget.tool_calls += 1          # cuenta antes de ceder el control
        self._transition(State.AWAITING_TOOL)
        return PullRequest(reason="tool_call", ...)  # punto de pausa
```

## Controla el bucle
type: task-table
from: phases/19-capstone-projects/20-agent-harness-loop-contract/code/main.py

| Tarea | Código |
|---|---|
| Iniciar una sesión | `out = loop.run("<goal>")` |
| Suscribirse a un hook | `loop.hooks.on("<topic>", <fn>)` |
| Bloquear una llamada de herramienta | `raise HookAbort("<reason>")` |
| Devolver un resultado de herramienta | `loop.resume({"result": <value>})` |
| Reanudar tras agotar el presupuesto | `loop.resume()` |
| Definir el presupuesto | `Budget(max_turns=<n>, max_tool_calls=<n>)` |

## Herramientas, controles y trazas
type: task-table
from: phases/19-capstone-projects/21-tool-registry-schema-validation/code/main.py, phases/19-capstone-projects/23-function-call-dispatcher/code/main.py, phases/19-capstone-projects/25-verification-gates-observation-budget/code/main.py, phases/19-capstone-projects/26-sandbox-runner-denylist/code/main.py, phases/19-capstone-projects/28-observability-otel-traces/code/main.py

| Tarea | Código |
|---|---|
| Registrar una herramienta | `registry.register(<name>, <schema>, <fn>)` |
| Reemplazar una herramienta | `registry.register(..., override=True)` |
| Despachar una llamada | `await disp.dispatch("<name>", <args>)` |
| Evitar llamadas duplicadas | `disp.dispatch(..., idempotency_key="<key>")` |
| Validar una llamada | `chain.evaluate(<call>, <ctx>)` |
| Ejecutar en un entorno aislado | `sandbox.run([<exe>, "<arg>"])` |
| Registrar un tramo de la llamada | `builder.span("gen_ai.tool.execution")` |

## Controles y ejecución aislada
type: annotated-code
lang: python
from: phases/19-capstone-projects/25-verification-gates-observation-budget/code/main.py, phases/19-capstone-projects/26-sandbox-runner-denylist/code/main.py

```python
chain = GateChain(gates=(
    WhitelistGate(allowed=frozenset({"read_file"})),  # operaciones permitidas
    RegexGate.from_strings(patterns=(r"\bsudo\b",)),  # patrón de argumentos
    RecencyGate(window=3),                  # observación desactualizada
    BudgetGate(max_tokens=200),             # total registrado
))
outcome = chain.evaluate(call, ctx)         # se detiene ante el primer rechazo
if not outcome.allow:
    refused += 1                            # véase outcome.deny_reason
ledger.record(obs)                          # lo consulta BudgetGate
config = SandboxConfig(project_root=root)
result = Sandbox(config=config).run(["rm", "-rf", "."])
result.denied                               # True: rm está bloqueado
```

## Scripts del entorno de trabajo
type: command-table
from: phases/14-agent-engineering/42-agent-workbench-capstone/outputs/agent-workbench-pack/bin/install.sh, phases/14-agent-engineering/42-agent-workbench-capstone/outputs/agent-workbench-pack/scripts/init_agent.py, phases/14-agent-engineering/42-agent-workbench-capstone/outputs/agent-workbench-pack/scripts/run_with_feedback.py, phases/14-agent-engineering/42-agent-workbench-capstone/outputs/agent-workbench-pack/scripts/verify_agent.py, phases/14-agent-engineering/42-agent-workbench-capstone/outputs/agent-workbench-pack/scripts/generate_handoff.py, phases/14-agent-engineering/42-agent-workbench-capstone/docs/en.md

| Comando | Qué hace |
|---|---|
| `bin/install.sh` | Copia el paquete al repositorio. |
| `bin/install.sh --force` | Sobrescribe un `AGENTS.md` existente. |
| `python3 scripts/init_agent.py` | Comprueba el entorno, las dependencias y la antigüedad del estado. |
| `python3 scripts/run_with_feedback.py <cmd>` | Añade una entrada a `feedback_record.jsonl`. |
| `python3 scripts/verify_agent.py <task_id>` | Devuelve 1 si la verificación bloquea el avance. |
| `python3 scripts/generate_handoff.py <task_id>` | Escribe `handoff.json` y `handoff.md`. |

## Las siete áreas del entorno de trabajo
type: concepts
from: phases/14-agent-engineering/31-agent-workbench-why-models-fail/docs/en.md

- **Instrucciones**: reglas iniciales, prohibiciones y criterios de finalización.
- **Estado**: tarea actual, archivos modificados, bloqueos y próximo paso.
- **Alcance**: archivos permitidos y prohibidos y criterios de aceptación.
- **Resultados**: salida real de los comandos que recibe el bucle.
- **Verificación**: pruebas, análisis estático, ejecución básica y control del alcance.
- **Revisión**: segunda lectura desde un rol distinto.
- **Traspaso**: qué cambió, por qué y qué falta.

## Valores por defecto
type: defaults
from: phases/19-capstone-projects/20-agent-harness-loop-contract/code/main.py, phases/19-capstone-projects/21-tool-registry-schema-validation/code/main.py, phases/19-capstone-projects/23-function-call-dispatcher/code/main.py, phases/19-capstone-projects/26-sandbox-runner-denylist/code/main.py, phases/19-capstone-projects/29-end-to-end-coding-task-demo/code/main.py

| Ajuste | Valor por defecto | Nota |
|---|---|---|
| `max_turns` | 8 | Turnos antes de una pausa |
| `max_tool_calls` | 16 | Llamadas a herramientas por sesión |
| `max_wall_seconds` | 30.0 | Tiempo real en segundos |
| `timeout_ms` | 30_000 | Prevalece el límite de cada llamada |
| `max_attempts` | 3 | Solo si se agota el tiempo o el fallo es transitorio |
| `concurrency` | 8 | Llamadas simultáneas permitidas |
| `DEFAULT_MAX_OUTPUT_BYTES` | 64 * 1024 | Límite por flujo de salida |
| `observation_budget` | 4000 | Tokens por ejecución completa, lección 29 |

## Solución de problemas
type: troubleshooting
from: phases/19-capstone-projects/20-agent-harness-loop-contract/code/main.py, phases/19-capstone-projects/21-tool-registry-schema-validation/code/main.py, phases/19-capstone-projects/23-function-call-dispatcher/docs/en.md, phases/19-capstone-projects/26-sandbox-runner-denylist/code/main.py, phases/14-agent-engineering/42-agent-workbench-capstone/outputs/agent-workbench-pack/scripts/verify_agent.py

| Síntoma | Causa | Arreglo |
|---|---|---|
| `illegal transition` | Arista fuera del mapa legal | Cambia el estado solo en `_transition` |
| `requires a payload` | `resume()` sin el resultado de la herramienta | Pasa un resultado o un error |
| `budget_exceeded:turns` | Se agotaron los turnos | Inspecciona, y luego `resume()` |
| `kind="schema"` nunca reintenta | Los errores de esquema son deterministas | Corrige los argumentos |
| Se escribe dos veces | Se reintentó con la llamada aún en curso | Usa `idempotency_key` |
| Bloqueo `feedback.null_exit` | Falta el código de salida | Repite la ejecución antes de avanzar |

## Glosario
type: glossary
from: phases/14-agent-engineering/01-the-agent-loop/docs/en.md, phases/14-agent-engineering/01-the-agent-loop/outputs/skill-agent-loop.md, phases/19-capstone-projects/23-function-call-dispatcher/code/main.py, phases/19-capstone-projects/27-eval-harness-fixture-tasks/docs/en.md, phases/19-capstone-projects/28-observability-otel-traces/docs/en.md, phases/15-autonomous-systems/10-claude-code-permission-modes/code/main.py

- **ReAct**: combina razonamiento y acción. Thought, Action y Observation forman un solo flujo.
- **OTel**: OpenTelemetry. Las convenciones GenAI fijan las claves `gen_ai.*`.
- **JSON-RPC**: Códigos de error -32601, -32602, -32603.
- **pass@k**: `1 - (1 - p)^k` sobre k muestras.
- **HITL**: intervención humana para revisar acciones de baja confianza.

## Preguntas y respuestas
type: qa
from: phases/19-capstone-projects/20-agent-harness-loop-contract/docs/en.md, phases/19-capstone-projects/23-function-call-dispatcher/docs/en.md, phases/19-capstone-projects/25-verification-gates-observation-budget/docs/en.md, phases/19-capstone-projects/26-sandbox-runner-denylist/docs/en.md, phases/14-agent-engineering/38-verification-gates/docs/en.md

- **¿Por qué ceder el control al agotar el presupuesto?** El programa que inició la tarea decide si ampliarlo y continuar o terminar.
- **¿Por qué no repetir una operación no idempotente al agotarse el tiempo?** La escritura pudo completarse. Repetirla duplicaría el efecto.
- **¿Por qué empezar por controles baratos?** Un rechazo evita las comprobaciones costosas.
- **¿Por qué verificar sin un LLM como juez?** Los mismos artefactos deben dar el mismo veredicto.

## Consejos
type: tips
from: phases/19-capstone-projects/20-agent-harness-loop-contract/docs/en.md, phases/19-capstone-projects/23-function-call-dispatcher/docs/en.md, phases/14-agent-engineering/01-the-agent-loop/docs/en.md, phases/14-agent-engineering/33-instructions-as-executable-constraints/docs/en.md, phases/14-agent-engineering/36-scope-contracts/docs/en.md

- Cambia el estado en una sola función para centralizar las invariantes.
- Calcula la clave en el planificador: `f"{step_id}:{tool_name}:{hash(args)}"`.
- Devuelve los errores de herramientas como observaciones de texto sin interrumpir el proceso.
- Los hooks mutan o abortan. Los eventos solo registran.
- Limita `AGENTS.md` a menos de 50 líneas. Carga la documentación temática cuando se necesite.
- Incluye `forbidden_files` en cada contrato de alcance.