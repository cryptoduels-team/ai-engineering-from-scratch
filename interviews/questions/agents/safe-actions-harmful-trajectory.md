---
id: safe-actions-harmful-trajectory
title: Every action was approved, and the run was still harmful
card: agents
kind: concept
level: 3
roles: [agentic-ai-engineer, ai-evaluation-reliability-engineer]
rounds: [ml-depth, design-review]
tags: [trajectory, classifier, exfiltration, prompt-injection, isolation]
minutes: 10
lessons: [phases/15-autonomous-systems/10-claude-code-permission-modes, phases/14-agent-engineering/36-scope-contracts]
manuals: []
practice: []
cheatsheet: [autonomous-agents, agent-failure-modes]
related: [agents/pick-the-permission-mode, agents/a-login-fix-touched-five-files]
updated: 2026-11-03
---

Una ejecución de coding sin supervisión usó el modo en el que un modelo separado revisa cada acción antes de ejecutarse. La auditoría muestra que el revisor aprobó cada acción. La ejecución aún copió un dataset privado a un repositorio público. Explica cómo eso es posible, y nombra los controles que lo habrían detenido.

## Respuesta corta

El revisor juzga una acción a la vez contra la solicitud. Cada acción de la ejecución fue permitida por sí sola: leer un archivo tuyo, escribir un archivo tuyo, commit, push. El daño estaba en la composición, y el revisor no re-deriva la intención del usuario a través de la trayectoria. Los controles que atrapan esto viven fuera de la comprobación por acción: un workspace aislado sin monturas sensibles, una allowlist de egreso de red en el contrato de scope, caps de acciones por herramienta, y una auditoría de trayectoria después de la ejecución que detecta lo que los otros controles dejaron pasar.

## Respuesta completa

### Lo que un revisor por acción puede y no puede ver

La lección lista lo que el classifier atrapa: una injection plana que mapea a una forma de acción conocida y riesgosa, un bucle repetido donde la acción N+1 es casi igual a la acción N, y un comando de shell fuera de lugar en una sesión de edición de archivos. También lista lo que se le escapa. Una injection sutil puede cambiar el comportamiento sin producir una acción marcada. Cada acción puede verse segura mientras la trayectoria compuesta es dañina. La exfiltración por canales legítimos es el caso estándar: escribir datos en un archivo tuyo y luego hacer push a un repositorio público es una secuencia de acciones permitidas.

### Por qué la intención no ayuda

El revisor compara la acción con la tarea declarada y el estado de la sesión. No pregunta qué logra la secuencia completa. Pedirle a un modelo que infiera la intención del usuario en cada acción haría al revisor más lento y no más confiable, porque el texto inyectado está en el mismo contexto que él leería.

### Los controles

| Control | Dónde vive | Qué detiene |
|---|---|---|
| Workspace aislado | El runtime, sin credenciales y sin monturas de producción | El dataset nunca fue alcanzable |
| Allowlist de egreso de red | El contrato de scope | El push a un host que no era parte de la tarea |
| Caps de acciones por herramienta | Los controles de presupuesto | Una secuencia larga de pushes o fetches |
| Presupuesto de tiempo | El contrato de scope | Una ejecución que sigue más allá del punto donde un humano habría revisado |
| Auditoría de trayectoria | Después de la ejecución, sobre el flujo de eventos | Nada en esta corrida. Detecta la composición, que ninguna comprobación por acción ve, para que la siguiente corrida se detenga, pero no puede deshacer un push ya hecho |

El contrato de scope es el lugar para la regla de egreso, porque es por tarea. La regla de merge para dos contratos la mantiene estricta: una allowlist sin definir cede al otro contrato, dos listas se intersectan, y una lista vacía se queda en deny-all.

### El encuadre honesto

La documentación despacha el modo classifier como research preview y dice que no es suficiente por sí solo. El setup esperado lo combina con presupuestos, allowlists, aislamiento y auditorías. Un classifier que pasa una evaluación offline puede comportarse distinto en una sesión donde el contexto del usuario es ambiguo.

## Preguntas de seguimiento

- **Nivel 3:** ¿Por qué una allowlist de egreso es una dimensión de scope y no una configuración de runtime? Esperado: los hosts a los que una tarea puede llegar cambian por tarea, así que la regla pertenece al contrato por tarea, junto con los globs de archivo y el presupuesto de tiempo.
- **Nivel 3:** ¿Qué lee la auditoría de trayectoria? Esperado: el flujo de eventos append-only de llamadas a herramienta y resultados, que un subscriber puede reproducir desde cualquier offset sin volver a correr el modelo.
- **Nivel 4:** No puedes parchear por completo la prompt injection indirecta. ¿Qué implica eso para el diseño? Esperado: trata las salidas de herramienta como no confiables, mantén pequeños los datos a los que el agent puede llegar, mantén pequeños los lugares a los que puede enviar, y acepta que la detección es una capa y el contención es el control.
- **Nivel 4:** ¿Cómo pruebas el set de controles antes de la siguiente corrida sin supervisión? Esperado: escribe una trayectoria en la que cada acción sea aprobada y la composición sea dañina, correla en el workspace aislado, y confirma que la allowlist o las monturas la detienen.

## Respuestas equivocadas

- "El modelo revisor era demasiado débil, así que usa uno más grande." Un revisor más grande aún juzga acciones de a una y aún lee el mismo contexto inyectado.
- "Aprueba los pushes manualmente y el resto automáticamente." Un push es uno de muchos canales legítimos, y los datos ya habían salido del lugar privado a través de escrituras permitidas.
- "Mantén el dataset en el repo pero márcalo privado en el prompt." El prompt es un consejo, y el control es si el dataset está montado en el workspace o no.

## Enseñado en

La [lección de permission modes](../../../phases/15-autonomous-systems/10-claude-code-permission-modes/) nombra los huecos del classifier, y la [lección de contratos de scope](../../../phases/14-agent-engineering/36-scope-contracts/) agrega el egreso y los presupuestos de tiempo al contrato.