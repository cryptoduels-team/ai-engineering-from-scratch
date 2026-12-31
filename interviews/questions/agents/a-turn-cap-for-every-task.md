---
id: a-turn-cap-for-every-task
title: One turn cap for every task, what number do you give
card: agents
kind: estimate
level: 2
roles: [agentic-ai-engineer, forward-deployed-ai-engineer]
rounds: [screen, system-design]
tags: [turn-budget, task-class, budgets, wall-clock, cost-cap]
minutes: 8
lessons: [phases/14-agent-engineering/01-the-agent-loop, phases/15-autonomous-systems/10-claude-code-permission-modes]
manuals: []
practice: []
cheatsheet: [agent-harness, autonomous-agents]
related: [agents/the-agent-loops-forever, agents/pick-the-permission-mode]
updated: 2026-11-03
---

El equipo de producto quiere un único número máximo de turnos que aplique a cada ejecución de tu agent. El agent maneja ediciones de una línea, refactors multi-archivo, y corridas sin supervisión que manejan una computadora durante horas. ¿Qué número les das, y cómo lo defiendes?

## Respuesta corta

No hay un solo número, y la estimación muestra por qué. Los agents corren de 40 a 400 pasos por tarea, y una tarea de computer-use corre de decenas a cientos de pasos como caso normal. Un límite que le quede a una edición de una línea detiene todo refactor, y un límite que le quede a una ejecución sin supervisión deja que una edición atascada gaste cientos de turnos. Da un límite por clase de tarea, ajusta cada uno desde la distribución de traces de las ejecuciones exitosas de esa clase, y empareja cada cap con un presupuesto de tiempo real y un tope de costo.

## Respuesta completa

### Por qué un número falla

| Clase de tarea | Longitud normal | Efecto de un límite compartido |
|---|---|---|
| Edición de una línea | Un puñado de turnos | Un límite alto deja que una ejecución atascada queme cientos de turnos antes de que alguien lo vea |
| Refactor multi-archivo | Decenas de turnos | Un límite bajo termina la ejecución con la mitad de los archivos cambiados |
| Computer use sin supervisión | De decenas a cientos de pasos | Un límite bajo hace el modo inutilizable |

La regla de la lección es elegir un límite que le quede a la clase de tarea, no uno para todos los tamaños.

### Cómo ajustar cada cap

1. Saca los traces de la clase y lee los conteos de turnos de las ejecuciones que pasaron el gate.
2. Ajusta el límite por encima de la ejecución exitosa más larga con un margen, y por debajo del punto donde los traces muestran acciones repetidas.
3. Trata el límite como un yield, no como un kill. Cuando el bucle lo alcanza, quien hace la llamada ve el estado parcial y decide si extender.
4. Revisa los caps cuando los traces se muevan. Un modelo nuevo o una herramienta nueva cambian la distribución.

### Los otros dos presupuestos

Un turn cap solo deja fuera dos formas de falla. Una ejecución puede gastar pocos turnos y mucho tiempo real, esperando herramientas lentas. Una ejecución puede gastar pocos turnos y mucho dinero, con contextos largos en un modelo caro. El modo sin supervisión de la lección trae un turn cap, un tope en dólares que aborta la sesión, y límites de cantidad de acciones por herramienta. Una ejecución sin supervisión de 24 horas necesita los tres, más una allowlist, y cada número necesita una razón escrita.

### Qué decirle al equipo de producto

Dales una tabla, no un número: una fila por clase de tarea con el turn cap, el presupuesto de tiempo real, el tope de costo y los límites por herramienta, y los datos de traces de los que salió cada fila. Ofrece un valor predeterminado para una tarea sin clasificar, ajustado bajo, para que una tarea desconocida haga yield temprano y un humano decida.

## Preguntas de seguimiento

- **Nivel 2:** Una ejecución alcanza el límite con la tarea casi terminada. ¿Qué pasa? Esperado: el bucle hace yield con un reason de presupuesto, quien hace la llamada inspecciona el estado parcial, y quien hace la llamada extiende el presupuesto o cierra la sesión con un handoff.
- **Nivel 2:** ¿Por qué el límite de fallback para una tarea sin clase debería ser pequeño? Esperado: una tarea desconocida es la más propensa a entrar en loop, y un yield temprano cuesta una decisión humana mientras que uno tardío cuesta horas.
- **Nivel 3:** ¿Cómo distingues una ejecución larga de una atascada antes del límite? Esperado: un detector de repeticiones sobre los hashes de acciones y observaciones, para que cinco acciones casi idénticas seguidas pausen la ejecución temprano.
- **Nivel 3:** Los traces de una clase muestran dos clusters de conteos de turnos. ¿Qué te dice eso? Esperado: la clase son dos clases, y cada una necesita su propio cap.

## Respuestas equivocadas

- "Ajustarlo alto para que ninguna tarea legítima se corte." Un límite alto en una clase de tarea corta deja que una ejecución atascada gaste cientos de turnos, y la purpose del límite es atrapar la ejecución atascada.
- "Ajustarlo bajo y deja que los usuarios reintenlen." Un límite bajo en un refactor termina cada ejecución con la mitad del trabajo, y un reintento empieza de cero.
- "El turn cap basta, porque los turnos son lo que cuesta dinero." Los turnos son un eje, y una ejecución puede ser lenta en tiempo o cara en tokens con pocos turnos.

## Enseñado en

La [lección del agent loop](../../../phases/14-agent-engineering/01-the-agent-loop/) ajusta el cap por clase de tarea, y la [lección de permission modes](../../../phases/15-autonomous-systems/10-claude-code-permission-modes/) lo empareja con un tope de costo y límites por herramienta.