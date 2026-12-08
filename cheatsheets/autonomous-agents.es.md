---
id: autonomous-agents
title: Autonomous Agents and Permissions
code: AA
subtitle: Run an agent unattended with limits. Permission modes, budgets, kill switches, durable execution, approvals, rollback.
hue: 330
sources: phases/15-autonomous-systems/01-long-horizon-agents, phases/15-autonomous-systems/08-bounded-self-improvement, phases/15-autonomous-systems/10-claude-code-permission-modes, phases/15-autonomous-systems/12-durable-execution, phases/15-autonomous-systems/13-cost-governors, phases/15-autonomous-systems/14-kill-switches-canaries, phases/15-autonomous-systems/15-propose-then-commit, phases/15-autonomous-systems/16-checkpoints-rollback
source_hash: 103b764609d13d4e
---

## Tareas del operador
type: task-table
from: phases/15-autonomous-systems/10-claude-code-permission-modes/docs/en.md, phases/15-autonomous-systems/13-cost-governors/docs/en.md, phases/15-autonomous-systems/14-kill-switches-canaries/docs/en.md, phases/15-autonomous-systems/14-kill-switches-canaries/code/main.py, phases/15-autonomous-systems/12-durable-execution/code/main.py, phases/15-autonomous-systems/15-propose-then-commit/code/main.py

| Tarea | Código |
|---|---|
| Revisar un plan primero | permission mode `plan` |
| Auto-aprobar solo ediciones de archivos | permission mode `acceptEdits` |
| Topar gasto y turns del loop | `max_budget_usd`, `max_turns` |
| Limitar el set de herramientas | `allowed_tools` / `disallowed_tools` |
| Matar el contenedor del agente | `kubectl delete pod` |
| Disparar ante llamadas repetidas | `CircuitBreaker(threshold=5)` |
| Replayed tras un crash | `workflow(EventLog(<path>), <query>)` |
| Hacer retry-safe una aprobación | `k = p.key()` |

## Capas de control
type: architecture
from: phases/15-autonomous-systems/10-claude-code-permission-modes/docs/en.md, phases/15-autonomous-systems/13-cost-governors/docs/en.md, phases/15-autonomous-systems/14-kill-switches-canaries/docs/en.md, phases/15-autonomous-systems/15-propose-then-commit/docs/en.md, phases/15-autonomous-systems/12-durable-execution/docs/en.md

```arch
node | loop | 1,1 | Agent loop | turns, tool calls
node | perm | 2,1 | Permission mode | plan to bypassPermissions
node | gov | 3,1 | Cost governor | stack of caps
node | kill | 4,1 | Kill switch | agent cannot write it
node | breaker | 1,2 | Circuit breaker | closed, open, half-open
node | canary | 2,2 | Canary token | access is the alarm
node | prop | 3,2 | Proposal store | propose, commit, verify
node | log | 4,2 | Event log | keyed by thread_id
edge | loop | perm | action
edge | perm | gov | spend
edge | gov | kill | breach
edge | loop | breaker | calls
edge | loop | canary | reads
edge | perm | prop | approve
edge | prop | log | persist
```

## Propón, commitea, verifica
type: flow
from: phases/15-autonomous-systems/15-propose-then-commit/docs/en.md, phases/15-autonomous-systems/15-propose-then-commit/code/main.py, phases/15-autonomous-systems/16-checkpoints-rollback/docs/en.md, phases/15-autonomous-systems/16-checkpoints-rollback/code/main.py

1. **Propose**: guarda intent, linaje, blast radius, rollback. Estado `waiting`.
2. **Surface**: una persona revisa la metadata, no al agente.
3. **Approve**: `checklist_approve` necesita los tres checks. Estado `approved`.
4. **Precondition**: el estado sigue coincidiendo con la aprobación. Si no, `aborted-precondition`.
5. **Commit**: persiste el intent primero, y luego corre el side effect.
6. **Verify**: re-lee el target. Un fallo corre el rollback.
7. **Retry**: un estado terminal devuelve el resultado guardado. Sin segunda corrida.

## Actividad durable
type: annotated-code
lang: python
from: phases/15-autonomous-systems/12-durable-execution/code/main.py

```python
def activity(name: str):
    def deco(fn):
        @functools.wraps(fn)
        def wrapper(log: EventLog, *args):
            hit = log.lookup(name, args)  # done event in log?
            if hit:
                return hit["result"]  # replay, no re-run
            log.append({"name": name, "args": list(args), "status": "started"})
            result = fn(*args)  # the real side effect
            log.append({"name": name, "args": list(args),
                        "status": "done", "result": result})  # log output
            return result
        return wrapper
    return deco
```

## Governor y breaker
type: annotated-code
lang: python
from: phases/15-autonomous-systems/13-cost-governors/code/main.py, phases/15-autonomous-systems/14-kill-switches-canaries/code/main.py

```python
gov = Governor(max_turns=200, max_budget_usd=50.0)  # session caps
if gov.enable_iter_cap and turn >= gov.max_turns:
    run.stopped_by = "max_turns"  # iteration cap
if gov.enable_session_cap and run.dollars >= gov.max_budget_usd:
    run.stopped_by = "max_budget_usd"  # dollar cap
if gov.enable_velocity and velocity_exceeded(run, gov, now_min):
    run.stopped_by = "velocity_limit"  # rolling spend rate
if kill_switch["enabled"]:
    break  # external off-button
allowed = breaker.record(f"{a.kind}:{a.payload}")
if not allowed:
    break  # 5 identical calls opened it
```

## Permission modes
type: concepts
from: phases/15-autonomous-systems/10-claude-code-permission-modes/docs/en.md

- **`plan`**: el usuario aprueba el plan. Cada acción se revisa primero.
- **`default`**: "Manual". Pide confirmación para acciones de shell, destructivas y de red.
- **`acceptEdits`**: los writes de archivos se auto-aprueban. Shell y red siguen pidiendo.
- **`auto`**: un modelo clasificador revisa cada acción. Bloquea la escalación.
- **`dontAsk`**: nunca pregunta. Las acciones no aprobadas se niegan.
- **`bypassPermissions`**: aprueba todo. Solo contenedores desechables.

## Valores por defecto en los simuladores
type: defaults
from: phases/15-autonomous-systems/13-cost-governors/code/main.py, phases/15-autonomous-systems/14-kill-switches-canaries/code/main.py, phases/15-autonomous-systems/14-kill-switches-canaries/docs/en.md

| Ajuste | Valor por defecto | Nota |
|---|---|---|
| `max_tokens_per_request` | 10_000 | Tope de completion por llamada |
| `max_turns` | 200 | Iteraciones del loop por sesión |
| `max_budget_usd` | 50.0 | Dólares de sesión, aborta al romperlo |
| `velocity_usd_per_min` | 0.03 | Corte por tasa de gasto rolling |
| `velocity_window_min` | 10.0 | Ventana para la tasa |
| `monthly_cap_usd` | 500.0 | Atrapa fugas lentas tarde |
| `threshold` | 5 | Llamadas idénticas que abren el breaker |
| Probes half-open | default 1 | De 1 a 3 tras el cool-down |

## Qué tope atrapa qué
type: concepts
from: phases/15-autonomous-systems/13-cost-governors/docs/en.md, phases/15-autonomous-systems/14-kill-switches-canaries/docs/en.md

- **Loop desbocado**: lo atrapa el límite de velocidad.
- **Fuga lenta**: ~2x del trabajo esperado. La atrapa el tope diario.
- **Mal release**: la versión nueva usa 5x tokens. Lo atrapa el tope semanal o mensual.
- **Pico legítimo**: lo atrapa el tope por hora o día con un log claro.
- **Drift adversarial lento**: gana a los detectores estadísticos. Los límites duros lo atrapan.
- **Acciones seguras compuestas**: ningún detector las atrapa.

## Solución de problemas
type: troubleshooting
from: phases/15-autonomous-systems/12-durable-execution/docs/en.md, phases/15-autonomous-systems/13-cost-governors/docs/en.md, phases/15-autonomous-systems/14-kill-switches-canaries/docs/en.md, phases/15-autonomous-systems/15-propose-then-commit/docs/en.md, phases/15-autonomous-systems/16-checkpoints-rollback/docs/en.md

| Síntoma | Causa | Arreglo |
|---|---|---|
| El crash re-ejecuta todas las llamadas de herramientas | Loop `while True` ingenuo | Activities más un event log |
| El replay diverge | Wall clock o random dentro del workflow | Regístralo como side effect |
| Una acción aprobada corre dos veces | Falta idempotency key | Una key por proposal |
| Sobregiro tras el resume | Solo chequeo de idempotencia | Agrega un chequeo de precondition |
| "Committed" pero sin side effect | Estado guardado, acción perdida | Verifica re-leyendo, y luego haz rollback |
| Aprobaciones sin review real | Botón Approve simple | Checklist de challenge-and-response |
| La factura se triplicó tras una herramienta nueva | Sin tope por herramienta | Tope por herramienta, alerta de crecimiento diario |
| El agente apaga su canary | Detector al alcance del agente | Mantenlo donde el agente no pueda escribir |

## Glosario
type: glossary
from: phases/15-autonomous-systems/01-long-horizon-agents/docs/en.md, phases/15-autonomous-systems/12-durable-execution/docs/en.md, phases/15-autonomous-systems/13-cost-governors/docs/en.md, phases/15-autonomous-systems/15-propose-then-commit/docs/en.md, phases/15-autonomous-systems/16-checkpoints-rollback/docs/en.md

- **HITL**: Human-in-the-loop. Una persona aprueba antes de la acción.
- **Horizonte METR**: largo de tarea que un modelo completa al 50% de fiabilidad.
- **Denial of Wallet**: loop de agente que gasta sin ningún tope que lo pare.
- **thread_id**: clave que acota el estado durable de una sesión.
- **Lease**: reclamo corto de que un worker corre un run. Expira en un crash.
- **Blast radius**: alcance del efecto si la acción sale mal.
- **SAGA**: transacción compensatoria que neutraliza la acción original.

## Preguntas y respuestas
type: qa
from: phases/15-autonomous-systems/01-long-horizon-agents/docs/en.md, phases/15-autonomous-systems/13-cost-governors/docs/en.md, phases/15-autonomous-systems/12-durable-execution/docs/en.md, phases/15-autonomous-systems/16-checkpoints-rollback/docs/en.md, phases/15-autonomous-systems/10-claude-code-permission-modes/docs/en.md

- **¿99% por paso, 70 pasos?** El agente igualmente falla la mitad de las veces.
- **¿Por qué una pila de topes?** Un solo tope mensual dispara cuando el wallet ya se vació.
- **¿Por qué persistir cada transición?** El replay aterriza en cualquier punto y la recuperación por lease es precisa.
- **¿Cuándo saltar durable execution?** Runs cortos sin input humano, o trabajo read-only.
- **¿Qué se escapa en `auto`?** Inyección sutil y secuencias dañinas de acciones seguras.

## Consejos
type: tips
from: phases/15-autonomous-systems/13-cost-governors/docs/en.md, phases/15-autonomous-systems/14-kill-switches-canaries/docs/en.md, phases/15-autonomous-systems/15-propose-then-commit/docs/en.md, phases/15-autonomous-systems/16-checkpoints-rollback/docs/en.md, phases/15-autonomous-systems/12-durable-execution/docs/en.md

- Nunca corras `auto` sin `max_budget_usd`.
- Revisa el kill switch en cada acción consecuencial.
- Re-activa un kill switch solo por acción humana explícita.
- Dale a cada herramienta nueva su propio tope y alerta.
- HITL siempre para writes irreversibles. Nunca para reads.
- Ensaya cada rollback end to end al menos una vez.