# Misión - Compuertas de verificación

## Objetivo
Implementa `verify(task_id, artifacts)` como función pura y determinista sobre el informe de alcance, el informe de reglas, el registro de retroalimentación y el diff, que emite un `verification_report.json` por cada cierre de tarea.

## Entradas
- Cargadores stub para `scope_report.json`, `rule_report.json`, `feedback_record.jsonl` y el diff
- La tabla de comprobaciones: la aceptación se ejecutó, la aceptación terminó con código cero, el alcance está limpio, no hay salidas `null`, todas las reglas de severidad bloqueante pasan

## Entregables
- Un `verify(task_id, artifacts) -> VerdictReport` puro
- Una impresora que muestra el resultado por comprobación y el veredicto final
- Tres escenarios de demostración escritos en disco: acierto limpio, desbordamiento de alcance, aceptación ausente

## Criterios de aceptación
- `python3 code/main.py` termina con código cero
- El escenario de acierto limpio informa `passed: true`; los otros dos informan `passed: false`
- Cada escenario escribe un `verification_report.json` separado en `outputs/verification/`

## Fuera de alcance
- Lógica de LLM como juez. La compuerta sigue siendo determinista; el juicio cualitativo le corresponde al revisor de la lección 39.
- Registros de anulación firmados. Los ejercicios de la lección amplían la compuerta en esa dirección.

## Referencias
- `docs/en.md` - lección completa
- `code/main.py` - implementación de referencia
- `outputs/skill-verification-gate.md` - skill extraída
