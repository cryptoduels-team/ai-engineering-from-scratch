---
id: compact-or-hand-off
title: Compact the context, or end the session and hand off
card: agents
kind: tradeoff
level: 3
roles: [agentic-ai-engineer, forward-deployed-ai-engineer]
rounds: [design-review, system-design]
tags: [compaction, handoff, context-budget, fresh-session, long-running]
minutes: 10
lessons: [phases/14-agent-engineering/40-multi-session-handoff]
manuals: []
practice: []
cheatsheet: [agent-workbench-ops, coding-agents]
related: [agents/a-handoff-is-not-a-status-report]
updated: 2026-11-03
---

Una sesión larga de coding usó la mayor parte de su ventana de contexto. El runtime se ofrece a resumir los turnos viejos y seguir. Tu compañero quiere dejarla correr hasta el límite, porque la compaction es automática. ¿Cuándo compactas, cuándo terminas la sesión, y qué mides para elegir?

## Respuesta corta

La compaction extiende una sesión, y un handoff cierra una limpiamente y arranca la siguiente en contexto fresco. La compaction está bien mientras el historial comprimido aún carries lo que la tarea necesita, pero la calidad decae a medida que la compaction se acumula. La guía de la lección es terminar la sesión con un handoff generado al 50-75 por ciento del presupuesto, no en el muro, porque el paquete es barato de escribir mientras el contexto está intacto y caro cuando el modelo ya está perdiendo el hilo.

## Respuesta completa

### Dos operaciones distintas

| Operación | Qué hace | Qué cuesta |
|---|---|---|
| Compaction | Comprime el historial in situ y continúa la misma sesión | Cada pasada pierde detalle, y las pérdidas se acumulan |
| Handoff de sesión fresca | Escribe un paquete, termina la sesión, y reanuda en un contexto nuevo | Un corte limpio, con el costo de generar y cargar el paquete |

Los runtime implementan la compaction de distintas formas: un resumen opaco server-side, un resumen local agregado como mensaje de usuario, una compaction progresiva multi-etapa cerca del tope de la ventana, o un ocultamiento de mensajes viejos por timestamp más un resumen corto. El mecanismo varía. La necesidad es la misma. Lo que sobreviva a la compaction debe serializarse en un artefacto portable, y ese artefacto es el paquete de handoff.

### Por qué no correr hasta el muro

Un runtime que compacta al 95 por ciento compacta un contexto ya lleno de artefactos de compaction. El generador de paquetes entonces resume un estado degradado. El error es seguir comprimiendo hasta que la calidad colapse. El arreglo es presupuestar un handoff temprano y limpio. Una sesión que termina al 50-75 por ciento aún tiene el historial intacto, los registros reales de comandos y una siguiente acción clara.

### Haz la elección medible

- Rastrea la fracción de contexto en la que termina la sesión, y compara los resultados de las tareas entre los dos rangos.
- Cuenta cuántas veces una sesión fue compactada antes de terminar, y correlaciónalo con los hallazgos de revisión.
- Lee los paquetes de handoff: un paquete con un `next_action` vago es una señal de que el generador corrió demasiado tarde.

### Un handoff activo por rama

El trabajo multi-agent se rompe más por handoffs viejos que por mal output. Cada paquete lleva la rama, el último commit bueno conocido y un status de active, superseded o archived. Solo el paquete active conduce la sesión siguiente.

## Preguntas de seguimiento

- **Nivel 3:** ¿Por qué una sesión fresca es mejor que una tercera compaction? Esperado: las pérdidas de compaction se acumulan, mientras que una sesión fresca arranca desde el paquete, el state file y el repo, que son el system of record.
- **Nivel 3:** ¿Qué debe ser cierto del árbol antes de que corra el handoff? Esperado: la comprobación de limpieza pasa, así que el árbol está en commit o stash con una nota, no quedan archivos temporales, los tests están verdes o nombrados como riesgos, y la rama es la correcta.
- **Nivel 4:** El handoff es barato, pero la sesión siguiente tiene que reconstruir su contexto de trabajo. ¿Cómo mantienes ese costo bajo? Esperado: el paquete lista los artefactos exactos que la sesión siguiente debe cargar antes de actuar, y el router apunta a ellos, para que la sesión cargue el state, el tablero y el contrato activo y nada más.
- **Nivel 4:** Se usan dos productos de coding agent en una tarea, uno detrás de otro. ¿Qué hace que la transición funcione? Esperado: el esquema del paquete, porque la forma JSON es neutral al producto y ambos runtime leen los mismos campos.

## Respuestas equivocadas

- "La compaction es automática, así que deja que el runtime se encargue." La compaction automática decide cuándo comprimir, no si el estado comprimido aún es lo bastante bueno para trabajar desde él.
- "Termina toda sesión lo antes posible para estar seguro." Cada handoff cuesta un paquete y una recarga, así que el objetivo es un rango, no un mínimo.
- "Una ventana de contexto más larga elimina el problema." Una ventana más grande retrasa el muro, y la degradación de calidad por compaction acumulada es la misma.

## Enseñado en

La [lección de handoff multi-sesión](../../../phases/14-agent-engineering/40-multi-session-handoff/) compara estrategias de compaction y fija la ventana de handoff.