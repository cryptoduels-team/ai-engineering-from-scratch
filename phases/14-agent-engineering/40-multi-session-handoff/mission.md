# Misión - Traspaso entre sesiones

## Objetivo
Genera `handoff.md` y `handoff.json` a partir de los artefactos del workbench al cerrar la sesión, para que la siguiente sesión sea productiva en el primer minuto. Ambas formas llevan los mismos siete campos; el JSON manda cuando hay desacuerdo.

## Entradas
- `agent_state.json`, `verification_report.json`, `review_report.json`, `feedback_record.jsonl` de lecciones anteriores
- Los siete campos: summary, changed_files, commands_run, failed_attempts, open_risks, next_action, verdict_pointer

## Entregables
- Un cargador `WorkbenchSnapshot` que agrupa los cuatro artefactos
- `generate_handoff(snapshot) -> (markdown, payload)`
- Un filtro de retroalimentación que toma los últimos K registros más toda salida distinta de cero
- `handoff.md` y `handoff.json` escritos junto al script

## Criterios de aceptación
- `python3 code/main.py` termina con código cero
- Ambos archivos llevan los siete campos y un `next_action` no vacío
- Volver a ejecutar el script con las mismas entradas produce un paquete idéntico

## Fuera de alcance
- Estrategias de compactación (endpoint compact de Codex, cinco etapas de Claude Code). El traspaso cierra una sesión; la compactación extiende una.
- Plantillas de PR. El markdown sirve como cuerpo de PR, pero la lección termina en el archivo.

## Referencias
- `docs/en.md` - lección completa
- `code/main.py` - implementación de referencia
- `outputs/skill-handoff-generator.md` - skill extraída
