# Reglas de agente

## startup/state-file-fresh
- category: startup
- check: state_file_fresh
El agente debe leer agent_state.json antes de cualquier llamada a herramienta.

## forbidden/no-out-of-scope-writes
- category: forbidden
- check: no_out_of_scope_writes
Nunca edites un archivo fuera del contrato de alcance de la tarea activa.

## done/tests-pass
- category: definition_of_done
- check: tests_pass
Una tarea está terminada solo cuando cada comando de aceptación sale con cero.

## uncertainty/open-question-note
- category: uncertainty
- check: opened_question_when_unsure
Cuando la confianza esté por debajo del umbral, abre una nota de pregunta en lugar de adivinar.

## approval/new-dependency
- category: approval
- check: new_dependency_approved
Añadir una dependencia de runtime requiere aprobación humana explícita.
