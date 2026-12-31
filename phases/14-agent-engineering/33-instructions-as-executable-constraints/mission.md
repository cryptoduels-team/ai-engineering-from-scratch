# Misión - Instrucciones del agente como restricciones ejecutables

## Objetivo
Convierte instrucciones en prosa en reglas verificables por máquina en cinco categorías y emite un informe de reglas que un revisor pueda puntuar.

## Entradas
- `docs/agent-rules.md` con una regla por encabezado, cada una con slug, categoría, descripción y un campo `check`
- Una ejecución de demostración del agente que infringe dos reglas a propósito

## Entregables
- Un analizador que carga `agent-rules.md` en una dataclass
- Funciones al estilo de `rule_checker.py`, una por cada `check` referenciado
- `rule_report.json` con el resultado por regla y una severidad agregada

## Criterios de aceptación
- `python3 code/main.py` termina con código cero
- La salida imprime el conjunto de reglas analizado, la traza de la ejecución y el resultado por regla
- `rule_report.json` detecta las dos infracciones intencionales

## Fuera de alcance
- Conectar el verificador a la CI. La lección termina en un informe escrito.
- Guardarraíles de framework (OpenAI SDK, interrupciones de LangGraph). El conjunto de reglas es el contrato legible por humanos que esos implementan.

## Referencias
- `docs/en.md` - lección completa
- `code/main.py` - implementación de referencia
- `outputs/skill-rule-set-builder.md` - skill extraída
