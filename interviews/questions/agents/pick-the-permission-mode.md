---
id: pick-the-permission-mode
title: Pick the permission mode for the task in front of you
card: agents
kind: tradeoff
level: 2
roles: [agentic-ai-engineer, forward-deployed-ai-engineer, ai-developer-relations-engineer]
rounds: [screen, design-review]
tags: [permission-modes, autonomy, classifier, budgets, isolation]
minutes: 8
lessons: [phases/15-autonomous-systems/10-claude-code-permission-modes]
manuals: []
practice: []
cheatsheet: [autonomous-agents, coding-agents]
related: []
updated: 2026-11-03
---

Un coding agent ofrece seis permission modes, desde uno que pregunta antes de cada acción hasta uno que aprueba todo. Un colega corre cada tarea en el modo que aprueba todo, porque los prompts molestan. Da la regla que usas para elegir un modo, y di qué tareas van a cada uno.

## Respuesta corta

Elige el modo desde la tarea, no desde la molestia. Arranca una tarea desconocida o cercana a producción en plan mode, donde leer el plan cuesta menos que deshacer una ejecución mala. Usa el modo default para la mayoría de las sesiones interactivas, y el modo que auto-aprueba escrituras de archivo para un refactor conocido sobre muchos archivos. Reserva el modo auto dirigido por classifier para corridas sin supervisión dentro de un workspace cuyo alcance hayas medido, y reserva el modo aprueba-todo para un contenedor desechable.

## Respuesta completa

### La escalera

| Modo | Comportamiento | Le queda |
|---|---|---|
| `plan` | El agent propone un plan, y cada acción se revisa antes de correr | Una tarea desconocida, código cerca de producción, la primera ejecución en un repo |
| `default` | Las acciones corren, y el agent pregunta por cualquier cosa riesgosa como shell, operaciones destructivas o red | La mayoría de las sesiones interactivas |
| `acceptEdits` | Las escrituras de archivo se aprueban, y shell y red aún preguntan | Un refactor sobre muchos archivos |
| `auto` | Un modelo classifier separado revisa cada acción y bloquea la escalación más allá de la solicitud | Una ejecución larga sin supervisión en un workspace restringido |
| `dontAsk` | Nunca pregunta, y cualquier cosa no pre-aprobada por una regla se deniega | Sandboxes efímeros, jobs de CI |
| `bypassPermissions` | Aprueba todo | Solo un contenedor que estés dispuesto a tirar |

### Lo que agrega y lo que deja fuera el modo classifier

El modo auto mueve la aprobación fuera del camino del usuario. Un modelo separado juzga cada acción propuesta contra la tarea declarada y el estado de la sesión, y una acción bloqueada vuelve al usuario. Atrapa la prompt injection plana que mapea a una forma de acción conocida y riesgosa, loops de herramienta repetidos donde la acción N+1 se parece a la acción N cinco veces seguidas, y comandos de shell que no corresponden en una sesión de edición de archivos. Se pierde la injection sutil que cambia el comportamiento sin una acción marcada, y se pierde una trayectoria dañina hecha de acciones individualmente seguras, porque juzga la acción y no re-deriva la intención del usuario. La disponibilidad depende del plan, la organización, el modelo y el proveedor, y la documentación es explícita en que el classifier es una capa, no una solución.

### Los presupuestos viajan con el modo

Sea cual sea el modo, ajusta los controles de presupuesto: un límite de turnos, un tope en dólares que aborta la sesión, y límites de cantidad de acciones por herramienta. En el caso sin supervisión, agrega una allowlist, un workspace aislado sin credenciales y sin monturas de producción, y una auditoría de trayectoria después.

### La respuesta al colega

El modo aprueba-todo está documentado para un contenedor desechable. En una laptop con credenciales, una sesión de navegador y un terminal abierto, la superficie de ataque es todo a lo que el agent puede llegar. Los prompts son el control, y el arreglo para demasiados prompts es un modo un paso más arriba en la escalera, no el tope de ella.

## Preguntas de seguimiento

- **Nivel 2:** ¿Por qué el modo de refactor aún pregunta por comandos de shell? Esperado: una escritura de archivo es reversible desde el control de versiones, mientras que un comando de shell puede borrar, enviar o instalar, así que el modo aprueba solo la clase barata de deshacer.
- **Nivel 2:** ¿En qué se diferencia el modo nunca-pregunta del tope de la escalera? Esperado: el modo nunca-pregunta deniega cualquier cosa que una regla no haya pre-aprobado, mientras que el modo aprueba-todo la aprueba.
- **Nivel 3:** Una ejecución sin supervisión necesita un presupuesto de 24 horas. ¿Qué ajustas? Esperado: un límite de turnos, un tope en dólares, caps de acciones por herramienta y una allowlist, cada uno con una razón, dentro de un workspace sin credenciales y sin egreso que no hayas elegido.
- **Nivel 3:** El classifier aprobó cada acción y la ejecución aún exfiltró datos. ¿Cómo? Esperado: una secuencia de acciones permitidas, como escribir datos que son tuyos en un archivo y luego hacer push a un repositorio público, donde el problema es la composición y ninguna acción individual fue marcada.

## Respuestas equivocadas

- "Aprueba todo, porque el agent está en control de versiones de todos modos." El control de versiones cubre escrituras de archivo, y el riesgo está en shell, red y credenciales, que ningún commit revierte.
- "El modo classifier es seguro para cualquier cosa, porque un modelo revisa cada paso." El classifier juzga acciones, no trayectorias, y la documentación lo empareja con presupuestos, allowlists y aislamiento.
- "El modo plan es para principiantes." El modo plan es para la tarea donde una ejecución equivocada cuesta más que una lectura, y eso es una propiedad de la tarea, no del operador.

## Enseñado en

La [lección de permission modes](../../../phases/15-autonomous-systems/10-claude-code-permission-modes/) despliega los seis modos, el classifier y los controles de presupuesto.