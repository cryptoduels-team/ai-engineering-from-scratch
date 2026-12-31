---
id: finish-tool-or-silence
title: Explicit finish tool or no-tool-call stop
card: agents
kind: tradeoff
level: 2
roles: [agentic-ai-engineer, ai-developer-relations-engineer]
rounds: [ml-breadth, design-review]
tags: [stop-condition, finish-tool, early-termination, agent-loop]
minutes: 8
lessons: [phases/14-agent-engineering/01-the-agent-loop, phases/19-capstone-projects/20-agent-harness-loop-contract]
manuals: []
practice: []
cheatsheet: [agent-harness]
related: [agents/budget-exhausted-looks-like-an-answer]
updated: 2026-11-03
---

Dos ingenieros no coinciden sobre cómo debería terminar el bucle. Uno quiere una herramienta `finish` explícita que el modelo deba llamar. El otro quiere que el bucle termine en cuanto un turno del assistant no tenga ninguna llamada a herramienta. ¿Cuál eliges, y qué tiene de malo cada elección?

## Respuesta corta

Ambas son condiciones de parada, y un bucle de producción necesita ambas más un presupuesto. La parada de no-tool-call es simple y coincide con el comportamiento de los modelos, pero termina la ejecución en cualquier turno donde el modelo responda en prosa, incluido un turno donde solo pretendía pensar en voz alta. Un finish explícito da una señal clara con un payload, pero un modelo que nunca lo llama corre hasta el presupuesto. Elige la parada de no-tool-call como valor predeterminado, mantén finish como una herramienta que lleva la respuesta final, y haz del presupuesto el último guardián.

## Respuesta completa

### Lo que cada una tiene de bueno

| Parada | Fortaleza | Debilidad |
|---|---|---|
| Herramienta `finish` explícita | El final es una llamada estructurada con la respuesta como payload, así que quien hace la llamada nunca adivina qué texto es la respuesta | Un modelo que olvida llamarla, o al que se le dice que no lo haga, nunca para por sí solo |
| No tool call en el turno | No necesita herramienta extra, y coincide con un modelo que responde cuando ya terminó | Un turno de prosa en medio de una tarea termina la ejecución temprano con una respuesta incompleta |

### La terminación temprana es el riesgo real

La lección pregunta cuál elección es más segura contra bugs de terminación temprana. La parada de no-tool-call termina la ejecución en el primer turno de prosa. Un modelo que escribe un plan antes de actuar, o que comenta una observación sin una llamada siguiente, detiene el bucle demasiado pronto. Un finish explícito no puede terminar temprano por accidente, porque terminar necesita una llamada deliberada.

### Por qué necesitas el presupuesto de todas formas

Ninguna parada ayuda cuando el modelo entra en loop. Una herramienta finish nunca es llamada por un modelo que sigue reintentando. Una parada de no-tool-call nunca se dispara cuando cada turno tiene una llamada. El presupuesto de turnos es la parada que no depende de lo que emita el modelo. En el contrato del harness el presupuesto hace yield a quien hace la llamada, y quien hace la llamada decide si reanudar.

### Una forma práctica

1. Registra `finish` como una herramienta cuyo argumento es la respuesta final.
2. Trata un turno sin llamada a herramienta como una parada con reason `no_tool_call`, y devuelve la prosa como respuesta borrador, no como final.
3. Pon un límite de turnos por clase de tarea, y haz yield en el límite.
4. Registra cuál parada se disparó en el resultado, para que quien hace la llamada y el eval puedan distinguirlas.

## Preguntas de seguimiento

- **Nivel 2:** Un modelo devuelve prosa y una llamada a herramienta en el mismo turno. ¿Cuál parada aplica? Esperado: ninguna, porque el turno tiene una llamada a herramienta, así que el bucle la despacha y continúa.
- **Nivel 3:** ¿Por qué el resultado necesita el nombre de la parada que se disparó? Esperado: un eval que cuente una parada de no-tool-call como éxito premia la terminación temprana, así que el reason debe ser visible para el scorer.
- **Nivel 3:** El reasoning ahora viaja en un canal separado. ¿Eso cambia la parada de no-tool-call? Esperado: sí, un turno con contenido de reasoning y sin texto visible ni llamada a herramienta no debe contar como respuesta, así que la comprobación debe leer el output visible.
- **Nivel 4:** ¿Cómo medirías la terminación temprana en un conjunto de tareas? Esperado: compara el reason de parada con un gate que revise los comandos de aceptación, y cuenta las ejecuciones que pararon sin llamada a herramienta mientras los comandos de aceptación nunca corrieron.

## Respuestas equivocadas

- "Usa solo la herramienta finish, porque es explícita." Un modelo que nunca la llama corre hasta el presupuesto en cada tarea que no puede terminar.
- "Usa solo la parada de no-tool-call, porque el modelo sabe cuándo terminó." Un modelo que pausa para pensar en prosa termina la ejecución con la mitad del trabajo hecho.
- "El presupuesto basta por sí solo." El presupuesto es el guardián para un bucle que nunca converge, y una ejecución que espera por él desperdicia cada turno después del final real.

## Enseñado en

La [lección del agent loop](../../../phases/14-agent-engineering/01-the-agent-loop/) lista ambas paradas y pregunta cuál es más segura, y el [contrato del loop del harness](../../../phases/19-capstone-projects/20-agent-harness-loop-contract/) convierte el presupuesto en un yield.