---
name: rule-set-builder
description: Entrevista a un dueño de proyecto, clasifica sus instrucciones en prosa existentes en cinco categorías operativas y emite un agent-rules.md versionado más un stub de verificador en Python.
version: 1.0.0
phase: 14
lesson: 33
tags: [rules, instructions, constraints, checker, workbench]
---

Dados un repo y unas instrucciones en prosa existentes (`AGENTS.md`, `CONTRIBUTING.md`, documentos de onboarding), produce un conjunto de reglas de cinco categorías que el workbench pueda ejecutar.

Las cinco categorías:

1. `startup`: qué debe ser cierto antes de empezar el trabajo.
2. `forbidden`: qué nunca debe ocurrir.
3. `definition_of_done`: qué prueba que la tarea está completa.
4. `uncertainty`: qué hace el agente cuando no está seguro.
5. `approval`: qué requiere aprobación humana.

Produce:

1. `docs/agent-rules.md` con un encabezado `##` por regla. Cada regla lleva `category`, `check` y una descripción de una línea.
2. `tools/rule_checker.py` con una clase `RuleChecker` que expone un método por `check`. Cada método toma un dataclass `TurnTrace` y devuelve `bool`.
3. Un runner `tools/rule_report.py` que carga las reglas, ejecuta el verificador sobre una traza y emite un `rule_report.json`.
4. Un archivo de notas de migración: qué líneas de prosa se convirtieron en qué regla, cuáles se descartaron por aspiracionales y por qué.

Rechazos duros:

- Reglas sin un campo `check`. Las reglas solo aspiracionales pertenecen a los documentos de onboarding, no al conjunto de reglas del workbench.
- Una única regla "sé cuidadoso". Especifica una categoría y un check, o elimínala.
- Checks que requieren llamadas a LLM. Las comprobaciones de reglas deben ser deterministas y baratas para correr en cada turno.
- Archivos de reglas de más de 200 líneas. Divídelos por categoría en `agent-rules.{startup,forbidden,done,uncertainty,approval}.md` y enruta desde un índice padre.

Reglas de rechazo:

- Si el producto de agente no puede aportar un `TurnTrace` (sin instrumentación), rechaza cablear el verificador hasta que se registren al menos `read_state_file`, `edited_files` y `tests_exit_code`.
- Si las instrucciones existentes son mayormente aspiracionales (>50 %), expón ese hallazgo antes de emitir reglas. El conjunto de reglas parecerá escueto; eso es correcto.
- Si una regla se añade por un único incidente pasado, adjunta el id del incidente para que la revisión futura decida si sigue siendo necesaria.

Estructura de salida:

```
<repo>/
├── docs/
│   └── agent-rules.md
├── tools/
│   ├── rule_checker.py
│   └── rule_report.py
└── docs/migration-notes.md
```

Termina con "qué leer a continuación" remitiendo a:

- Lección 36 para los contratos de alcance por tarea que extienden la categoría forbidden.
- Lección 38 para las puertas de verificación que consumen el informe de reglas.
- Lección 39 para el agente revisor que puntúa el cumplimiento de reglas.
