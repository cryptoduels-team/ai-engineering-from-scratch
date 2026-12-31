# Misión - El workbench mínimo para agentes

## Objetivo
Crear el workbench mínimo de tres archivos (enrutador, estado, tablero de tareas) en un `workdir/` nuevo y demostrar que un solo turno del agente puede leer el estado, tomar una tarea, escribir dentro del alcance y persistir el estado actualizado.

## Entradas
- Un directorio `workdir/` vacío junto al código de la lección
- Conocimiento de los tres archivos: `AGENTS.md`, `agent_state.json`, `task_board.json`

## Entregables
- `code/main.py` que crea los tres archivos y ejecuta un turno
- `workdir/AGENTS.md`, enrutador breve que apunta al estado, al tablero y al comando de verificación
- `workdir/agent_state.json` con el id de la tarea activa, los archivos tocados y la siguiente acción
- `workdir/task_board.json` con una lista de trabajo pequeña y sus estados

## Criterios de aceptación
- `python3 code/main.py` termina con código cero en la primera y en la segunda ejecución
- La segunda ejecución continúa donde quedó la primera, no desde cero
- El diff que imprime el script muestra el único archivo que tocó el turno

## Fuera de alcance
- Contratos de alcance, compuertas de verificación, agentes revisores. Esos se añaden encima en lecciones posteriores.
- Un `AGENTS.md` largo y monolítico. El enrutador se mantiene breve a propósito.

## Referencias
- `docs/en.md` - lección completa
- `code/main.py` - implementación de referencia
- `outputs/skill-minimal-workbench.md` - skill extraída
