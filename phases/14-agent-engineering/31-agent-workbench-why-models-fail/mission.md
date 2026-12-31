# Misión - Agent Workbench: por qué fallan los modelos capaces

## Objetivo
Ejecuta la misma tarea pequeña de repositorio dos veces, una solo con prompt y otra con las siete superficies del workbench conectadas, y emite un informe de modos de fallo que asocie cada superficie ausente con el síntoma que causó.

## Entradas
- Un agente stub y un manejador mínimo al estilo FastAPI que validar
- La lista de siete superficies (instrucciones, estado, alcance, retroalimentación, verificación, revisión, traspaso)

## Entregables
- `code/main.py` que ejecuta ambos pipelines seguidos
- `failure_modes.json` que resume la ejecución solo con prompt
- Veredicto de una línea para la ejecución con workbench

## Criterios de aceptación
- `python3 code/main.py` termina con código cero
- La salida muestra un registro lado a lado de las dos ejecuciones
- `failure_modes.json` enumera cada superficie ausente con el síntoma correspondiente

## Fuera de alcance
- Llamar a un modelo real. El stub es basado en reglas a propósito.
- Construir en profundidad cualquiera de las superficies. Para eso están las siguientes once lecciones.

## Referencias
- `docs/en.md` - lección completa
- `code/main.py` - implementación de referencia
- `outputs/skill-workbench-audit.md` - skill extraída
