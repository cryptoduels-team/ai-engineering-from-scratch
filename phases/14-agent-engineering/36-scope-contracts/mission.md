# Misión - Contratos de alcance y límites de tarea

## Objetivo
Escribe un `scope_contract.json` por tarea y un verificador que entienda de globs, compare el diff del agente contra el contrato y señale cualquier escritura prohibida o fuera de alcance.

## Entradas
- Una descripción de tarea con globs permitidos, globs prohibidos, comandos de aceptación, párrafo de reversión y aprobaciones requeridas
- Dos ejecuciones de demostración: una que se mantiene en alcance y otra que se sale

## Entregables
- Un validador del esquema de `scope_contract.json` (subconjunto de JSON Schema, arreglos de globs)
- Un analizador de diffs que produce un `RunSummary` a partir de los archivos tocados y los comandos ejecutados
- `scope_check(contract, run) -> (violations, in_scope, off_scope)`
- `scope_report.json` guardado junto al script

## Criterios de aceptación
- `python3 code/main.py` termina con código cero
- La ejecución dentro de alcance informa cero infracciones
- La ejecución desbordada informa los archivos exactos fuera de alcance y el motivo de cada uno

## Fuera de alcance
- Presupuestos de tiempo y listas de permitidos de salida de red. La lección entrega globs de archivos; los ejercicios de la lección lo amplían.
- Conectar con una interrupción del entorno de ejecución. La lección termina en el informe.

## Referencias
- `docs/en.md` - lección completa
- `code/main.py` - implementación de referencia
- `outputs/skill-scope-contract.md` - skill extraída
