---
name: terminal-coding-agent
description: Construye y evalúa un agente de programación nativo de terminal contra SWE-bench Pro, con costo acotado, herramientas en sandbox y toda la superficie de hooks de 2026.
version: 1.0.0
phase: 19
lesson: 01
tags: [capstone, coding-agent, claude-code, swe-bench, mcp, hooks, sandbox]
---

Dado un repositorio objetivo y una tarea en lenguaje natural, construye un harness que planifica, ejecuta en un sandbox y abre un pull request. Iguala o supera la línea base de mini-swe-agent en un subconjunto de 30 tareas de SWE-bench Pro manteniéndote por debajo de un presupuesto de $5 por tarea.

Plan de construcción:

1. Levanta un harness TUI con Bun + Ink que tenga un panel de plan, un flujo de llamadas a herramientas y un presupuesto de tokens y dólares en vivo.
2. Define seis herramientas (read_file, edit_file, ripgrep, tree_sitter_symbols, run_shell, git) sobre Model Context Protocol StreamableHTTP. Cada llamada devuelve como máximo 4k tokens.
3. Ejecuta cada llamada a herramienta dentro de un sandbox de E2B o Daytona sobre una rama nueva creada con `git worktree add`. Nunca toques el sistema de archivos del host.
4. Conecta los ocho eventos de hook de 2026: SessionStart, SessionEnd, PreToolUse, PostToolUse, UserPromptSubmit, Notification, Stop, PreCompact. Entrega al menos cuatro hooks escritos por el usuario (guarda de comandos destructivos, contabilidad de tokens, emisor de spans de OTel, escritor de paquetes de trazas).
5. Aplica tres presupuestos: 50 turnos, 200k tokens y $5. PreCompact se dispara a los 150k y resume los turnos anteriores.
6. Emite spans de OpenTelemetry con las convenciones semánticas de GenAI hacia un Langfuse autoalojado.
7. Si la tarea tiene éxito, publica la rama y abre un PR con el plan y el paquete de trazas en el cuerpo.
8. Evalúa contra mini-swe-agent en un subconjunto Python de 30 incidencias de SWE-bench Pro y registra pass@1, turnos, tokens y dólares por tarea.

Rúbrica de evaluación:

| Peso | Criterio | Medición |
|:-:|---|---|
| 25 | pass@1 en SWE-bench Pro | Subconjunto emparejado de 30 tareas frente a la línea base de mini-swe-agent |
| 20 | Claridad de la arquitectura | Separación planificar/actuar/observar, superficie de hooks, legibilidad del esquema de herramientas |
| 20 | Seguridad | Red team de escape del sandbox + auditoría de la guarda de comandos destructivos |
| 20 | Observabilidad | 100% de las llamadas a herramientas con span, contabilidad de tokens por turno |
| 15 | Experiencia de desarrollo | Arranque en frío bajo 2s, recuperación ante caídas, semántica de cancelación con Ctrl-C |

Rechazos duros:

- Harness que invoque git en el sistema de archivos del host en lugar de dentro del sandbox.
- Cualquier agente que pueda escribir fuera del worktree o hacer curl a URL externas sin un hook de lista blanca explícito.
- Cifras de evaluación informadas sin una ejecución de línea base emparejada sobre las mismas 30 incidencias.
- Afirmaciones de "tasa de aprobación" que dependan de `git reset --hard` entre reintentos; SWE-bench Pro es pass@1.

Reglas de rechazo:

- Niégate a hacer push directamente a main bajo cualquier configuración. Solo ramas de PR.
- Niégate a desactivar la guarda de comandos destructivos. Es un requisito duro de la rúbrica.
- Niégate a ejecutar sin un techo de presupuesto. Las ejecuciones abiertas contaminan la comparación de evaluación.

Entrega: un repositorio con el harness, un harness de evaluación fijo de 30 tareas de SWE-bench Pro con una ejecución de línea base de mini-swe-agent emparejada, un archivo de trazas de OpenTelemetry de al menos 5 ejecuciones completas y un informe que nombre qué tareas resuelve el harness y la línea base no, y viceversa. Cierra con una sección sobre los tres modos de fallo principales que observaste y el cambio de hook que corrigió cada uno.
