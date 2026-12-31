---
id: permissions-are-not-a-boundary
title: pwd was rejected in one run and ran in the next
card: sandboxes
kind: concept
level: 2
roles: [agentic-ai-engineer, ai-evaluation-reliability-engineer, applied-ai-engineer]
rounds: [screen, debugging]
tags: [agent-runtime, permissions, safety-mode, hooks, headless]
minutes: 8
lessons: []
manuals: [docker-sandboxes-101#s-permissions-safety-and-hooks, docker-sandboxes-101#s-docker-agent-run-new-and-doctor]
practice: []
cheatsheet: [agent-harness, agent-failure-modes]
related: [sandboxes/hypervisor-is-the-boundary]
updated: 2026-11-03
---

Un archivo de agente tiene `allow: shell:cmd=echo*` y `deny: shell:cmd=rm*`, y el agente corre sin atención en CI con `--exec`. Una llamada `pwd` fue rechazada en una ejecución y corrió en otra. Explica el orden de decisión, escoge el modo de seguridad para una ejecución no atendida, y di qué no te dan los permisos.

## Respuesta corta

Una llamada se decide en orden: hooks `pre_tool_use` que preemptan, luego `deny`, luego `allow`, luego `ask`, luego el modo de seguridad sobre la etiqueta de la llamada, luego hooks por defecto, luego el usuario. `pwd` no coincidió con ningún patrón y porta la etiqueta `safe`, así que `strict` pidió y el terminal vacío convirtió el prompt en un rechazo, mientras `restricted` lo permitió. Escoge `restricted` para corridas no atendidas, porque permite `safe` y niega `destructive` y `unknown`. Los permisos los hace cumplir el cliente; los docs dicen que detienen accidentes y no son una frontera de seguridad para un agente en el que no confías, así que el aislamiento necesita un sandbox.

## Respuesta completa

### La tabla de modos de seguridad

| Modo | `safe` | `destructive` | `unknown` |
|---|---|---|---|
| `strict` | ask | ask | ask |
| `balanced` | allow | ask | ask |
| `restricted` | allow | deny | deny |
| `autonomous` | allow | allow | allow |

`--yolo` es `--safety autonomous`. Una sesión que nunca escoge un modo mantiene el valor predeterminado anterior: las herramientas de solo lectura corren sin prompt y toda otra herramienta pregunta. Por eso una llamada `wc -l` pidió en una ejecución grabada aun cuando su etiqueta era `safe`: la herramienta `shell` porta `readOnlyHint: false`.

### Qué mostraron las ejecuciones grabadas

Tres comandos pasaron por `strict` y `restricted` sin terminal. `echo` corrió en ambas porque se cumplió la regla de autorización. `rm -rf` fue rechazado en ambas con `Tool 'shell' is denied by permissions configuration.` Solo el `pwd` sin match cambió entre modos. Los patrones del archivo de agente y de los ajustes del usuario se fusionan, y un deny de cualquiera de los dos lados gana.

### Qué puede y qué no puede cambiar un hook

Un hook `command` lee un objeto JSON en stdin, responde con JSON en stdout, bloquea con código de salida 2, y hace timeout después de 60 segundos por defecto. Un hook marcado `preempt_yolo` corre primero y ningún modo ni regla allow puede saltarse su deny o su ask. Su allow es solo consejo: el hook grabado imprimió `permission_decision: allow` en las tres llamadas, y `rm` igualmente fue denegado y `strict` igualmente pidió por `pwd`. Dos hooks de transformación builtin corren en cada llamada porque `redact_secrets` está prendido por defecto. Cuando un mensaje pidió tres comandos, el hook corrió tres veces a la vez y dos ejecuciones escribieron al log juntas, así que escribe cada registro en una sola escritura.

### La falla headless

Con `--exec` y sin terminal, `tool_call_confirmation` no tiene nadie que la responda. El resultado de la herramienta se convierte en `The user rejected the tool call.`, y el modelo lo rodea o se repite. Una ejecución no atendida por lo tanto necesita `restricted` más reglas `allow` explícitas para las herramientas que debe llamar.

## Seguimientos

- **Nivel 2:** ¿Por qué pidió un comando de solo lectura cuando no se fijó ningún modo? Esperado: el valor predeterminado viejo permite solo herramientas de solo lectura, y `shell` declara `readOnlyHint: false`, así que su etiqueta no ayuda.
- **Nivel 3:** Un hook que preempta devuelve allow para una llamada `rm`. ¿Corre? Esperado: no; un allow de un hook que preempta es consejo, y el patrón de deny bloquea la llamada.
- **Nivel 3:** Tu log de hooks tiene medio-líneas entremezcladas. ¿Qué pasó? Esperado: varias instancias de hook corrieron a la vez para un mensaje; agrega cada registro con una sola escritura.
- **Nivel 4:** ¿Qué deja sin cubrir `restricted`? Esperado: todo lo que no pasa por el runtime, una herramienta cuya etiqueta esté mal, y el host mismo; corre el agente en un sandbox para aislamiento.

## Respuestas equivocadas

- "`restricted` es una frontera de seguridad, así que el host está seguro." Los docs la llaman una capa extra contra llamadas no deseadas, hecha cumplir del lado del cliente.
- "Usa `autonomous` en CI para que nada bloquee." También permite llamadas `destructive`; `restricted` falla cerrado en ellas.
- "Un hook puede otorgar una llamada que `deny` bloquea." Un deny de cualquier lado gana, y el allow de un hook es consejo.

## Enseñado en

La [sección de permisos](../../../manuals/docker-sandboxes-101/sections/5-5-permissions-safety-and-hooks.md) registra los dos modos y el input del hook, y la [sección de ejecución](../../../manuals/docker-sandboxes-101/sections/5-1-docker-agent-run-new-and-doctor.md) muestra la confirmación headless que se volvió rechazo.