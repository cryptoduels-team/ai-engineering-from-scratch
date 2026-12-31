---
id: autonomous-agents
title: Autonomous Agents and Permissions
code: AA
subtitle: Ejecuta agentes autónomos con presupuestos, permisos, parada de emergencia, estado persistente y reversión.
hue: 330
sources: phases/15-autonomous-systems/01-long-horizon-agents, phases/15-autonomous-systems/08-bounded-self-improvement, phases/15-autonomous-systems/10-claude-code-permission-modes, phases/15-autonomous-systems/12-durable-execution, phases/15-autonomous-systems/13-cost-governors, phases/15-autonomous-systems/14-kill-switches-canaries, phases/15-autonomous-systems/15-propose-then-commit, phases/15-autonomous-systems/16-checkpoints-rollback
source_hash: 103b764609d13d4e
---

## Tareas del operador
type: task-table
from: phases/15-autonomous-systems/10-claude-code-permission-modes/docs/en.md, phases/15-autonomous-systems/13-cost-governors/docs/en.md, phases/15-autonomous-systems/14-kill-switches-canaries/docs/en.md, phases/15-autonomous-systems/14-kill-switches-canaries/code/main.py, phases/15-autonomous-systems/12-durable-execution/code/main.py, phases/15-autonomous-systems/15-propose-then-commit/code/main.py

| Tarea | Código |
|---|---|
| Revisar un plan primero | modo de permisos `plan` |
| Auto-aprobar solo ediciones de archivos | modo de permisos `acceptEdits` |
| Topar gasto y turnos del bucle | `max_budget_usd`, `max_turns` |
| Limitar el set de herramientas | `allowed_tools` / `disallowed_tools` |
| Matar el contenedor del agente | `kubectl delete pod` |
| Disparar ante llamadas repetidas | `CircuitBreaker(threshold=5)` |
| Reproducido tras un crash | `workflow(EventLog(<path>), <query>)` |
| Hacer reintentable una aprobación | `k = p.key()` |

## Capas de control
type: architecture
from: phases/15-autonomous-systems/10-claude-code-permission-modes/docs/en.md, phases/15-autonomous-systems/13-cost-governors/docs/en.md, phases/15-autonomous-systems/14-kill-switches-canaries/docs/en.md, phases/15-autonomous-systems/15-propose-then-commit/docs/en.md, phases/15-autonomous-systems/12-durable-execution/docs/en.md

```arch
node | loop | 1,1 | Bucle del agente | turnos, llamadas a herramientas
node | perm | 2,1 | Modo de permisos | de plan a bypassPermissions
node | gov | 3,1 | Gobernador de costo | pila de topes
node | kill | 4,1 | Interruptor de parada | el agente no puede escribirlo
node | breaker | 1,2 | Cortacircuitos | cerrado, abierto, entreabierto
node | canary | 2,2 | Token canario | el acceso es la alarma
node | prop | 3,2 | Almacén de propuestas | proponer, confirmar, verificar
node | log | 4,2 | Registro de eventos | indexado por thread_id
edge | loop | perm | acción
edge | perm | gov | gasto
edge | gov | kill | infracción
edge | loop | breaker | llamadas
edge | loop | canary | lecturas
edge | perm | prop | aprobar
edge | prop | log | persistir
```

## Propón, commitea, verifica
type: flow
from: phases/15-autonomous-systems/15-propose-then-commit/docs/en.md, phases/15-autonomous-systems/15-propose-then-commit/code/main.py, phases/15-autonomous-systems/16-checkpoints-rollback/docs/en.md, phases/15-autonomous-systems/16-checkpoints-rollback/code/main.py

1. **Proponer**: guarda intent, linaje, blast radius, rollback. Estado `waiting`.
2. **Mostrar**: una persona revisa la metadata, no al agente.
3. **Aprobar**: `checklist_approve` necesita los tres checks. Estado `approved`.
4. **Precondición**: el estado sigue coincidiendo con la aprobación. Si no, `aborted-precondition`.
5. **Confirmar**: persiste el intent primero, y luego corre el efecto secundario.
6. **Verificar**: re-lee el target. Un fallo corre el rollback.
7. **Reintentar**: un estado terminal devuelve el resultado guardado. Sin segunda corrida.

## Actividad durable
type: annotated-code
lang: python
from: phases/15-autonomous-systems/12-durable-execution/code/main.py

```python
def activity(name: str):
    def deco(fn):
        @functools.wraps(fn)
        def wrapper(log: EventLog, *args):
            hit = log.lookup(name, args)  # ¿se registró el evento done?
            if hit:
                return hit["result"]  # recupera sin volver a ejecutar
            log.append({"name": name, "args": list(args), "status": "started"})
            result = fn(*args)  # efecto real
            log.append({"name": name, "args": list(args),
                        "status": "done", "result": result})  # registra la salida
            return result
        return wrapper
    return deco
```

## Regulador y disyuntor
type: annotated-code
lang: python
from: phases/15-autonomous-systems/13-cost-governors/code/main.py, phases/15-autonomous-systems/14-kill-switches-canaries/code/main.py

```python
gov = Governor(max_turns=200, max_budget_usd=50.0)  # límites de sesión
if gov.enable_iter_cap and turn >= gov.max_turns:
    run.stopped_by = "max_turns"  # límite de iteraciones
if gov.enable_session_cap and run.dollars >= gov.max_budget_usd:
    run.stopped_by = "max_budget_usd"  # tope en dólares
if gov.enable_velocity and velocity_exceeded(run, gov, now_min):
    run.stopped_by = "velocity_limit"  # tasa de gasto en ventana móvil
if kill_switch["enabled"]:
    break  # botón externo de parada
allowed = breaker.record(f"{a.kind}:{a.payload}")
if not allowed:
    break  # se abrió tras 5 llamadas idénticas
```

## Modos de permisos
type: concepts
from: phases/15-autonomous-systems/10-claude-code-permission-modes/docs/en.md

- **`plan`**: el usuario aprueba el plan. Cada acción se revisa primero.
- **`default`**: "Manual". Pide confirmación para acciones de shell, destructivas y de red.
- **`acceptEdits`**: las escrituras de archivos se auto-aprueban. Shell y red siguen pidiendo.
- **`auto`**: un modelo clasificador revisa cada acción. Bloquea la escalación.
- **`dontAsk`**: nunca pregunta. Las acciones no aprobadas se niegan.
- **`bypassPermissions`**: aprueba todo. Solo contenedores desechables.

## Valores por defecto en los simuladores
type: defaults
from: phases/15-autonomous-systems/13-cost-governors/code/main.py, phases/15-autonomous-systems/14-kill-switches-canaries/code/main.py, phases/15-autonomous-systems/14-kill-switches-canaries/docs/en.md

| Ajuste | Valor por defecto | Nota |
|---|---|---|
| `max_tokens_per_request` | 10_000 | Tope de finalización por llamada |
| `max_turns` | 200 | Iteraciones del bucle por sesión |
| `max_budget_usd` | 50.0 | Dólares de sesión, aborta al romperlo |
| `velocity_usd_per_min` | 0.03 | Corte por tasa de gasto móvil |
| `velocity_window_min` | 10.0 | Ventana para la tasa |
| `monthly_cap_usd` | 500.0 | Atrapa las fugas lentas demasiado tarde |
| `threshold` | 5 | Llamadas idénticas que abren el breaker |
| Sondas entreabiertas | por defecto 1 | De 1 a 3 tras el enfriamiento |

## Qué tope atrapa qué
type: concepts
from: phases/15-autonomous-systems/13-cost-governors/docs/en.md, phases/15-autonomous-systems/14-kill-switches-canaries/docs/en.md

- **Bucle desbocado**: lo atrapa el límite de velocidad.
- **Fuga lenta**: ~2x del trabajo esperado. La atrapa el tope diario.
- **Mal release**: la versión nueva usa 5x tokens. Lo atrapa el tope semanal o mensual.
- **Pico legítimo**: lo atrapa el tope por hora o día con un registro claro.
- **Drift adversarial lento**: gana a los detectores estadísticos. Los límites duros lo atrapan.
- **Acciones seguras compuestas**: ningún detector las atrapa.

## Solución de problemas
type: troubleshooting
from: phases/15-autonomous-systems/12-durable-execution/docs/en.md, phases/15-autonomous-systems/13-cost-governors/docs/en.md, phases/15-autonomous-systems/14-kill-switches-canaries/docs/en.md, phases/15-autonomous-systems/15-propose-then-commit/docs/en.md, phases/15-autonomous-systems/16-checkpoints-rollback/docs/en.md

| Síntoma | Causa | Arreglo |
|---|---|---|
| El crash re-ejecuta todas las llamadas de herramientas | Bucle `while True` ingenuo | Actividades más un registro de eventos |
| El replay diverge | Reloj de pared o azar dentro del flujo de trabajo | Regístralo como efecto secundario |
| Una acción aprobada corre dos veces | Falta clave de idempotencia | Una clave por propuesta |
| Sobregiro tras el resume | Solo chequeo de idempotencia | Agrega un chequeo de precondición |
| "Committed" pero sin efecto secundario | Estado guardado, acción perdida | Verifica re-leyendo, y luego haz rollback |
| Aprobaciones sin revisión real | Botón Approve simple | Checklist de challenge-and-response |
| La factura se triplicó tras una herramienta nueva | Sin tope por herramienta | Tope por herramienta, alerta de crecimiento diario |
| El agente apaga su canary | Detector al alcance del agente | Mantenlo donde el agente no pueda escribir |

## Glosario
type: glossary
from: phases/15-autonomous-systems/01-long-horizon-agents/docs/en.md, phases/15-autonomous-systems/12-durable-execution/docs/en.md, phases/15-autonomous-systems/13-cost-governors/docs/en.md, phases/15-autonomous-systems/15-propose-then-commit/docs/en.md, phases/15-autonomous-systems/16-checkpoints-rollback/docs/en.md

- **HITL**: Human-in-the-loop. Una persona aprueba antes de la acción.
- **Horizonte METR**: largo de tarea que un modelo completa al 50% de fiabilidad.
- **Denial of Wallet**: bucle de agente que gasta sin ningún tope que lo pare.
- **thread_id**: clave que acota el estado durable de una sesión.
- **Lease**: reclamo corto de que un worker corre un run. Expira en un crash.
- **Blast radius**: alcance del efecto si la acción sale mal.
- **SAGA**: transacción compensatoria que neutraliza la acción original.

## Preguntas y respuestas
type: qa
from: phases/15-autonomous-systems/01-long-horizon-agents/docs/en.md, phases/15-autonomous-systems/13-cost-governors/docs/en.md, phases/15-autonomous-systems/12-durable-execution/docs/en.md, phases/15-autonomous-systems/16-checkpoints-rollback/docs/en.md, phases/15-autonomous-systems/10-claude-code-permission-modes/docs/en.md

- **¿99% por paso, 70 pasos?** El agente igualmente falla la mitad de las veces.
- **¿Por qué una pila de topes?** Un solo tope mensual dispara cuando la cartera ya se vació.
- **¿Por qué persistir cada transición?** El replay aterriza en cualquier punto y la recuperación por lease es precisa.
- **¿Cuándo saltar la ejecución durable?** Corridas cortas sin entrada humana, o trabajo de solo lectura.
- **¿Qué se escapa en `auto`?** Inyección sutil y secuencias dañinas de acciones seguras.

## Consejos
type: tips
from: phases/15-autonomous-systems/13-cost-governors/docs/en.md, phases/15-autonomous-systems/14-kill-switches-canaries/docs/en.md, phases/15-autonomous-systems/15-propose-then-commit/docs/en.md, phases/15-autonomous-systems/16-checkpoints-rollback/docs/en.md, phases/15-autonomous-systems/12-durable-execution/docs/en.md

- Nunca corras `auto` sin `max_budget_usd`.
- Revisa el interruptor de parada en cada acción consecuencial.
- Re-activa un interruptor de parada solo por acción humana explícita.
- Dale a cada herramienta nueva su propio tope y alerta.
- HITL siempre para escrituras irreversibles. Nunca para lecturas.
- Ensaya cada rollback de principio a fin al menos una vez.