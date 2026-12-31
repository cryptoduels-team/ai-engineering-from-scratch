# Misión - Memoria del repositorio y estado duradero

## Objetivo
Escribe esquemas JSON para `agent_state.json` y `task_board.json`, construye un `StateManager` que carga, valida, modifica y escribe de forma atómica, y demuestra el ida y vuelta a lo largo de dos turnos.

## Entradas
- La forma de workbench de tres archivos de la lección 32
- Un validador solo con la biblioteca estándar que cubre required, type, enum, pattern e items

## Entregables
- `agent_state.schema.json` y `task_board.schema.json` junto al código
- `StateManager.load`, `StateManager.update`, `StateManager.commit` con escrituras mediante archivo temporal y renombrado
- Una ejecución de demostración que modifica el estado a lo largo de dos turnos y lo recarga limpio

## Criterios de aceptación
- `python3 code/main.py` termina con código cero
- Una escritura inválida (falta un campo obligatorio, enum incorrecto) se rechaza y no se persiste
- `workdir/agent_state.json` después de la ejecución valida contra el esquema

## Fuera de alcance
- SQLite u otros backends de almacenamiento externos. El archivo local es la lección.
- Checkpointers de LangGraph, bloques de memoria de Letta. La misma idea con otro almacenamiento; queda fuera de alcance aquí.

## Referencias
- `docs/en.md` - lección completa
- `code/main.py` - implementación de referencia
- `outputs/skill-state-schema.md` - skill extraída
