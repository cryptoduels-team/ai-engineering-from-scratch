---
id: ship-a-workbench-pack
title: Package the workbench so one command installs it anywhere
card: agents
kind: take-home
level: 3
roles: [agentic-ai-engineer, ai-developer-relations-engineer, forward-deployed-ai-engineer]
rounds: [take-home, design-review]
tags: [workbench-pack, installer, versioning, schemas, idempotent]
minutes: 45
lessons: [phases/14-agent-engineering/42-agent-workbench-capstone]
manuals: []
practice: []
cheatsheet: [agent-workbench-ops, agent-harness]
related: [agents/seven-surfaces-one-symptom-each, agents/rules-the-workbench-can-check]
updated: 2026-11-03
---

Take-home. Tu equipo tiene las superficies del workbench como scripts sueltos, un documento compartido y algo de memoria. Empaquétalas en un directorio que un repositorio nuevo pueda instalar con un comando, y defiende lo que dejas fuera. Trae el layout, el installer, la regla de versionado y la regla de uninstall. Calificamos la segunda instalación tanto como la primera.

## Respuesta corta

Despacha un directorio versionado con cuatro partes: los docs que llevan las reglas y la rúbrica, los esquemas que son el contrato, los scripts que son el runtime, y un installer corto. El installer se niega a instalar sobre un pack existente sin un flag force, copia el pack, conecta CI si existe un directorio de workflows, e imprime los siguientes pasos. Correrlo dos veces da el mismo resultado. Las tareas del proyecto, las llamadas al SDK del vendor y la prosa de onboarding se quedan fuera, porque el pack es la receta y cada instalación es un servicio.

## Respuesta completa

### Layout

```text
agent-workbench-pack/
  AGENTS.md
  docs/        agent-rules.md  reliability-policy.md  handoff-protocol.md  reviewer-rubric.md
  schemas/     agent_state.schema.json  task_board.schema.json  scope_contract.schema.json
  scripts/     init_agent.py  run_with_feedback.py  verify_agent.py  generate_handoff.py
  bin/         install.sh
  README.md
  VERSION
```

### Adentro y afuera

Adentro: los esquemas, porque son el contrato; los cuatro scripts, porque son el runtime; los cuatro docs, porque son las reglas y la rúbrica.

Afuera: tareas específicas del proyecto, que pertenecen al tablero del repositorio destino; llamadas al SDK del vendor, porque el pack es agnóstico del framework; prosa de onboarding, porque el pack vive al lado del onboarding del equipo y no dentro de él.

### El installer

1. Negarse a instalar sobre un pack existente a menos que se pase `--force`.
2. Copiar el pack al repositorio destino.
3. Conectar CI si existe `.github/workflows/`.
4. Imprimir los siguientes pasos: llenar el tablero, ajustar los comandos de aceptación, correr el script de init.

El installer también escribe la versión del pack en el repositorio destino, y emite symlinks para que cada producto de coding agent lea el mismo archivo raíz. Hacer fork del pack para un producto es un modo de falla.

### Versionado

`VERSION` es el contrato. Un cambio de esquema o un cambio de script que necesite una migración sube el major. Un cambio solo de docs sube el patch. El state file del destino registra contra qué versión del pack fue inicializado, y un lint se niega a despachar cuando la versión registrada del destino no coincide con la del pack. Así es como los package managers sobreviven una década de cambios, y nada sobre los agents cambia la regla.

### Uninstall

El uninstaller remueve los esquemas, los scripts, los docs y el archivo raíz, y se niega a correr cuando los state files tienen cambios sin commitear. Nunca borra el state file, el tablero ni el directorio de salidas. El state le pertenece al usuario. El pack no lo es dueño.

### Lo que calificamos

- La segunda ejecución del installer no cambia nada.
- El lint falla cuando el pack se desvía de `VERSION`.
- El uninstaller se niega con state no trivial y deja los archivos del usuario en su lugar.
- La defensa escrita de cada corte, un párrafo cada uno.

## Preguntas de seguimiento

- **Nivel 3:** ¿Qué quinto documento opcional subirías al pack, y por qué? Esperado: una elección razonada con el corte defendido, por ejemplo un runbook de migración, con el argumento de que se necesita en cada bump mayor y no en un proyecto.
- **Nivel 3:** ¿Qué cuenta como state no trivial para el uninstaller? Esperado: cualquier cambio sin commitear en el state file, el tablero o las salidas, porque eso es el trabajo del usuario y no del pack.
- **Nivel 4:** ¿Cómo migras un workbench hecho a mano al pack con el mínimo downtime? Esperado: instala al lado de él, mapea cada archivo existente a un esquema, corre el gate sobre ambos durante una tarea, luego cambia el puntero del router y archiva los archivos viejos.
- **Nivel 4:** ¿Qué se rompe si dos repositorios fijan versiones major distintas del pack? Esperado: nada, siempre que cada uno registre su versión y el lint revise cada uno contra su propio pack, mientras que un job de CI compartido debe correr la versión correspondiente por repositorio.

## Respuestas equivocadas

- "Pon el backlog actual del equipo en el pack para que los repos nuevos arranquen con tareas reales." Las tareas pertenecen al repositorio destino, y un pack que las lleva está mal para todos los repositorios excepto uno.
- "Llama al SDK del vendor desde los scripts para ahorrar tiempo." El pack debe sobrevivir un cambio de framework, y una llamada al SDK ata cada instalación a un runtime.
- "Haz que el installer sobreescriba por default para que las actualizaciones sean fáciles." Una sobreescritura sin un flag destruye cambios locales, y el flag force es lo que hace de una actualización una decisión.

## Enseñado en

El [capstone del workbench](../../../phases/14-agent-engineering/42-agent-workbench-capstone/) ensambla el pack, el installer y la regla de versión.