---
id: a-hook-aborts-the-tool-call
title: Read the harness, a hook aborts a tool call mid-plan
card: agents
kind: code-reading
level: 3
roles: [agentic-ai-engineer, ai-evaluation-reliability-engineer]
rounds: [coding, debugging]
tags: [harness, hooks, state-machine, event-stream, pull-point]
minutes: 12
lessons: [phases/19-capstone-projects/20-agent-harness-loop-contract]
manuals: []
practice: []
cheatsheet: [agent-harness, agent-state-graphs]
related: [agents/budget-exhausted-looks-like-an-answer]
updated: 2026-11-03
---

Lee esta parte del bucle del harness. Un subscriber de `before_tool_call` lanza `HookAbort` en el segundo paso de un plan de tres pasos, porque el nombre de la herramienta está en una lista de denegación. Traza lo que el bucle hace después: qué eventos emite, qué hooks se disparan, a qué estado entra, y qué recibe quien hace la llamada.

```python
step = self._plan[self._cursor]
self.hooks.fire("before_step", {"step": step})
self._emit("step.start", {"step_id": step.id, "desc": step.description})
if step.requires_tool:
    try:
        self.hooks.fire("before_tool_call", {"step": step})
    except HookAbort as exc:
        step.error = f"hook_abort:{exc}"
        self._emit("tool.error", {"step": step.id, "error": step.error})
        self.hooks.fire("on_error", {"step": step, "error": step.error})
        self._transition(State.REFLECTING)
        return self._step()
    self.budget.tool_calls += 1
    self._emit("tool.call", {"step": step.id, "tool": step.tool_name, "args": step.tool_args})
    self._transition(State.AWAITING_TOOL)
    self._emit("step.end", {"step_id": step.id, "outcome": "awaiting_tool"})
    self.hooks.fire("after_step", {"step": step, "outcome": "awaiting_tool"})
    return PullRequest(reason="tool_call", state=self.state, payload={...})
```

## Respuesta corta

El abort se maneja dentro del bucle, no se lanza hacia quien hace la llamada. El bucle registra el error en el step, emite `tool.error`, dispara `on_error`, pasa al estado reflecting y se llama a sí mismo de nuevo. Reflecting avanza el cursor y cuenta un turno, así que el step denegado se salta, no se reintenta, y el bucle continúa con el tercer paso. Quien hace la llamada nunca ve el abort como una excepción: ve el siguiente pull request para la llamada a herramienta del tercer paso, o la finalización, o una pausa con un reason de presupuesto excedido si algún límite de presupuesto se agotó primero, y puede leer el step denegado en el flujo de eventos.

## Respuesta completa

### Paso a paso

1. Se dispara `before_step` y se emite `step.start` para el step dos.
2. Se dispara `before_tool_call`. El subscriber lanza `HookAbort`.
3. El bucle escribe `hook_abort:<reason>` en `step.error`.
4. Emite `tool.error` con el id del step y el texto del error.
5. Dispara `on_error` con el step y el error.
6. Transiciona a `REFLECTING`. La tabla de transiciones permite executing → reflecting.
7. Llama a `_step()` de nuevo. En la rama de reflecting el cursor se mueve al step tres y el contador de turnos sube en uno.
8. El step tres requiere una herramienta, así que el bucle dispara sus hooks, cuenta una llamada a herramienta, emite `tool.call`, transiciona a `AWAITING_TOOL`, emite `step.end`, dispara `after_step`, y devuelve un pull request con reason `tool_call`.

### Lo que no pasó

- No hubo evento `tool.call` para el step dos, ni incremento del contador de llamadas a herramienta, porque el abort vino antes que ambos.
- No hubo evento `step.end` ni hook `after_step` para el step dos. La ruta de abort deja el step sin evento de cierre. Eso es un hueco que un lector debería nombrar: un subscriber que apareja `step.start` con `step.end` ve un step abierto.
- No hubo reintento. El contrato salta el step y reflexiona. Una política de reintento viviría en el planner, que puede devolver un plan nuevo desde reflecting.

### Por qué esta forma

Los hooks son imperativos y pueden mutar, abortar o saltar. Los eventos son observacionales y solo registran. El abort es una decisión de hook, y su registro es un evento, así que un tracer que se suscribe al flujo de eventos ve la denegación sin inspeccionar el bucle. La máquina de estados es determinista, así que una reproducción del mismo log de eventos re-entra al mismo estado sin llamar al modelo.

### Cómo quien hace la llamada se entera de la denegación

El pull request que recibe es del step tres. Para ver la denegación lee el flujo de eventos buscando `tool.error` con el prefijo `hook_abort`, o registra un subscriber de `on_error`. Un harness de producción también pondría el step denegado en los intentos fallidos del handoff.

## Preguntas de seguimiento

- **Nivel 3:** El abort ocurre en el último paso del plan. ¿Qué recibe quien hace la llamada? Esperado: un resultado de sesión con reason `goal_met`, porque reflecting mueve el cursor más allá del final, aunque el último paso nunca corrió, así que quien hace la llamada debe leer los eventos para ver el step denegado.
- **Nivel 3:** ¿Por qué el bucle cuenta el turno en reflecting y no en executing? Esperado: un turno es un step completado, y reflecting es donde el bucle decide si avanzar, replanificar o terminar.
- **Nivel 4:** ¿Qué invariante protege `_transition`, y qué se rompería sin él? Esperado: solo los pares de estados listados son legales, así que un bug que moviera de awaiting tool directamente a executing lanzaría un error en vez de corromper la reproducción.
- **Nivel 4:** ¿Cómo harías para que la ruta de abort emita un `step.end` pareja? Esperado: emitir `step.end` con un outcome de `aborted` antes de la transición, para que cada start tenga un end y un tracer pueda aparejarlos.

## Respuestas equivocadas

- "HookAbort se propaga al caller como una excepción." El bucle lo atrapa, lo registra y continúa, así que quien hace la llamada ve el siguiente pull request o el resultado.
- "El step denegado se reintenta con otra herramienta." El contrato salta a reflecting y avanza el cursor, y un reintento necesita que el planner devuelva un plan nuevo.
- "El contador de llamadas a herramienta sube porque se intentó una llamada." El contador solo incrementa después de que el hook pase, así que una llamada denegada no gasta presupuesto.

## Enseñado en

El [contrato del loop del harness](../../../phases/19-capstone-projects/20-agent-harness-loop-contract/) define los estados, los topics de hooks, el flujo de eventos y esta ruta de abort.