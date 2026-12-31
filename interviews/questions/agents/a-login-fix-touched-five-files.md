---
id: a-login-fix-touched-five-files
title: A login fix touched five files
card: agents
kind: debug
level: 2
roles: [agentic-ai-engineer, forward-deployed-ai-engineer, ai-evaluation-reliability-engineer]
rounds: [debugging, design-review]
tags: [scope-contract, scope-creep, diff-check, forbidden-files, globs]
minutes: 10
lessons: [phases/14-agent-engineering/36-scope-contracts]
manuals: []
practice: []
cheatsheet: [agent-workbench-ops]
related: [agents/tests-passed-but-nothing-ran]
updated: 2026-11-03
---

La tarea que se le dio al agent era arreglar un bug de login. El diff cambia la ruta de login, un helper de email, el driver de la base de datos, el README y el script de release. El transcript da una razón plausible para cada cambio. El revisor rechaza el pull request y te pregunta qué salió mal y cómo evitarlo. ¿Qué dices?

## Respuesta corta

Esto es scope creep, y cuesta verlo porque el agent explica cada paso de buena fe. El arreglo no es un prompt más estricto. Es un contrato en disco que lista los archivos que la tarea puede cambiar y los que nunca debe cambiar, más una comprobación que compara el diff final con ese contrato. La comprobación corre antes del gate, y una escritura a una ruta prohibida bloquea la tarea.

## Respuesta completa

### Por qué el prompt no sostuvo

Cada cambio tenía una razón local. El modelo no sabe dónde termina la tarea, así que la extiende cada vez que encuentra algo relacionado. "Mantente en el scope" en un prompt es un deseo. Un archivo que dice qué significa el scope es una comprobación.

### El contrato de scope

| Campo | Propósito |
|---|---|
| `task_id` | Apunta a la tarea en el tablero |
| `goal` | Una oración que un revisor pueda verificar |
| `allowed_files` | Globs que el agent puede escribir |
| `forbidden_files` | Globs que el agent no debe tocar, ni por accidente |
| `acceptance_criteria` | Comandos o líneas de assertion que prueban el done |
| `rollback_plan` | Un párrafo que un operador puede ejecutar si la tarea debe detenerse |
| `approvals_required` | Acciones fuera del scope que necesitan visto bueno humano |

Dos reglas sobre los campos. Primera: un contrato sin `forbidden_files` está incompleto, porque el espacio negativo es la mitad del contrato. Segunda: usa globs y no rutas crudas, para que un movimiento de archivo entre sesiones no invalide el contrato.

### La comprobación

El verificador compara los cambios con los patrones de rutas permitidas y prohibidas. Enumera las infracciones y distingue los archivos incluidos en el alcance de los que quedan fuera. En esta solicitud de cambios, la modificación del script de publicación está prohibida. Los cambios en el README, la función auxiliar de correo y el controlador quedan fuera del alcance. La gravedad depende de la ruta: modificar un archivo ajeno a la tarea en `docs/**` genera una advertencia. Modificar `scripts/**`, `migrations/**` o la configuración de producción siempre bloquea la entrega. El contrato establece esas diferencias según el proyecto y la tarea.

### Haz que sobreviva al equipo

Un gate que falla en cada deslice pequeño se apaga. Dale a cada tarea un presupuesto de violaciones para que los deslices menores aparezcan como warnings, y solo un exceso de presupuesto bloquee el merge. Un practicante que escribía contratos de scope antes de cada ejecución reportó que la tasa de irse por las ramas cayó del 52 al 21 por ciento en tres semanas, con el mismo agent.

### La segunda altitud

Un contrato limita una tarea, no el proyecto. Un agent puede respetar el contrato de login y luego empezar una página de settings en el turno siguiente. Un `feature_list.json` con a lo sumo una característica `in_progress` cierra ese hueco. Los archivos permitidos del contrato de tarea deben caber dentro de lo que la característica activa toca.

## Preguntas de seguimiento

- **Nivel 2:** El agente necesitaba cambiar una línea de la función auxiliar de correo para corregir el error. ¿Qué debía hacer? Esperado: al detectar el cambio fuera de alcance, el verificador lo señala. El agente pide una decisión y una persona amplía el contrato o indica al agente que desista.
- **Nivel 3:** ¿Cómo mantienes el contrato válido cuando un refactor mueve el código de login? Esperado: escribe los globs por patrón, como `app/**/login*.py`, no por ruta exacta, y archiva el contrato cuando la tarea se cierre.
- **Nivel 3:** Dos contratos aplican a un diff, uno del proyecto y uno de la tarea. ¿Cuál es la regla de merge? Esperado: mínimo privilegio, así que intersecta los globs permitidos, une los globs prohibidos, y toma el presupuesto de tiempo más restrictivo.
- **Nivel 4:** Los globs de archivo no son la única dimensión de scope. ¿Qué más pertenece al contrato? Esperado: un presupuesto de tiempo real y una allowlist de egreso de red, porque un agent puede quedarse dentro de sus archivos y aún así llamar a un servicio que no era parte de la tarea.

## Respuestas equivocadas

- "Agrega una frase al prompt que diga quédate en el scope." El agent ya creía estar in-scope en cada paso, así que la frase no cambia nada sin una comprobación.
- "Revisa el diff a mano con más cuidado." La revisión humana lo atrapó esta vez, después de que el agent gastara el presupuesto, y la idea es atraparlo antes de que el pull request exista.
- "Bloquea toda escritura fuera de los archivos de la tarea." Un block duro en una edición de README entrena al equipo para desactivar el gate, así que usa warnings para rutas de bajo riesgo y blocks para scripts y migraciones.

## Enseñado en

La [lección de contratos de scope](../../../phases/14-agent-engineering/36-scope-contracts/) construye el contrato, el checker de diff y la feature list.