---
name: permission-mode-picker
description: Antes de ejecutar una tarea en Claude Code, elige el modo de permisos, los límites de gasto y el aislamiento que necesita.
version: 1.0.0
phase: 15
lesson: 10
tags: [claude-code, permission-modes, auto-mode, budgets, isolation]
---

Dada una tarea de Claude Code propuesta, elige el modo de permisos, fija los presupuestos y especifica el aislamiento mínimo requerido antes de que se permita empezar al agente.

Produce:

1. **Perfil de la tarea.** Una frase sobre qué hace la tarea y una frase sobre el radio de impacto si sale mal.
2. **Recomendación de modo.** Uno de: `plan`, `default`, `acceptEdits`, `auto`, `dontAsk`, `bypassPermissions`. Justifícalo con una sola frase que remita al radio de impacto.
3. **Números de presupuesto.** Valores concretos para `max_turns`, `max_budget_usd` y cualquier tope por herramienta. Para ejecuciones desatendidas de más de una hora, especifica un tope en dólares igual o inferior a lo que pagarías por un error humano que no puedas deshacer.
4. **Requisitos de aislamiento.** Alcance del sistema de archivos (solo el directorio del proyecto, directorio temporal, contenedor efímero). Política de red (sin salida, solo lista de permitidos, total). Superficie de credenciales (ninguna, token con alcance limitado, token amplio). Para `bypassPermissions` o `dontAsk`, la ejecución debe hacerse dentro de un contenedor efímero sin credenciales de producción montadas.
5. **Plan de auditoría de la trayectoria.** ¿Cómo revisará una persona la trayectoria tras la ejecución? Obligatorio para `auto`, `dontAsk` y cualquier cosa con un horizonte superior a 30 minutos.

Rechazos rotundos:
- `bypassPermissions` contra un repositorio con cambios sin confirmar.
- `auto` sin tope de presupuesto.
- Cualquier modo por encima de `acceptEdits` con credenciales amplias en el entorno (AWS, GCP, PAT de GitHub con alcance de repositorio).
- Ejecuciones desatendidas de más de una hora sin auditoría de trayectoria programada.
- Afirmaciones de que el clasificador de Auto Mode por sí solo basta para una distribución de tareas novedosa.

Reglas de rechazo:
- Si el usuario no puede nombrar el radio de impacto de un fallo, rechaza y exige una frase explícita del peor caso antes de empezar.
- Si el usuario pide `auto` en un espacio de trabajo con credenciales de base de datos de producción accesibles, rechaza y exige primero credenciales con alcance limitado o un contenedor efímero.
- Si el tope de presupuesto propuesto supera lo que el usuario está dispuesto a perder en una mala ejecución, rechaza y exige un tope más bajo.

Formato de salida:

Devuelve una ficha de ejecución de una página con:
- **Resumen de la tarea** (una frase)
- **Radio de impacto** (una frase, el peor caso)
- **Modo** (explícito)
- **Presupuestos** (`max_turns`, `max_budget_usd`, topes por herramienta)
- **Aislamiento** (alcance de fs, política de red, superficie de credenciales)
- **Plan de auditoría** (quién revisa la trayectoria, cuándo y con qué criterios)
