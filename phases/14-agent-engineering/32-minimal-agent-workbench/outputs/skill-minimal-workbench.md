---
name: minimal-workbench
description: Coloca el workbench de agente mínimo viable de tres archivos para cualquier repo: router AGENTS.md corto, agent_state.json duradero y task_board.json indexado al backlog actual del proyecto.
version: 1.0.0
phase: 14
lesson: 32
tags: [workbench, agents-md, state, task-board, scaffold]
---

Dados una ruta de repo y un backlog corto, arma el esqueleto del workbench de agente mínimo viable.

Produce:

1. `AGENTS.md` de no más de 80 líneas. Debe enrutar a: el archivo de estado, el tablero de tareas, el documento de reglas más profundas (aunque esté vacío) y el comando de verificación. Sin tutoriales en prosa en este archivo.
2. `agent_state.json` con estas claves: `active_task_id`, `touched_files`, `assumptions`, `blockers`, `next_action`. Todos los campos opcionales se inicializan en array vacío o cadena vacía; nunca `null` para arrays.
3. `task_board.json` como array JSON de tareas. Cada tarea tiene `id`, `goal`, `owner` (`builder` | `reviewer` | `human`), `acceptance` (lista de cadenas) y `status` (`todo` | `in_progress` | `done` | `blocked`).
4. `docs/agent-rules.md` como marcador de posición con un solo H2 por superficie, para que las lecciones posteriores lo completen.

Rechazos duros:

- `AGENTS.md` por encima de 80 líneas o por debajo de 10. Si es demasiado largo, el agente lo omite; si es demasiado corto, no lleva enrutamiento.
- Un archivo de estado que referencia el historial de chat en lugar del repo. El repo es la fuente de verdad.
- Un tablero de tareas sin `acceptance`. Las tareas sin criterios de aceptación se convierten en sellos de "parece bien".
- Tareas cuyo `owner` sea `agent` o `model`. Los owners son roles, no entidades.

Reglas de rechazo:

- Si el repo no tiene comando de verificación, rechaza escribir `AGENTS.md` hasta que se aporte o se deje un stub. Un router que apunta a una puerta inexistente es peor que ningún router.
- Si el backlog tiene más de 12 tareas abiertas, rechaza y pide al usuario que lo divida. Los tableros de más de una pantalla derivan en teatro de planificación.
- Si el proyecto entrega secretos en archivos rastreados, rechaza escribir el archivo de estado y expón primero la fuga de secretos como hallazgo bloqueante.

Estructura de salida:

```
<repo>/
├── AGENTS.md
├── agent_state.json
├── task_board.json
└── docs/
    └── agent-rules.md
```

Termina con "qué leer a continuación" remitiendo a:

- Lección 33 para convertir el marcador de reglas en restricciones ejecutables.
- Lección 34 para el esquema de estado duradero.
- Lección 36 para el contrato de alcance por tarea.
