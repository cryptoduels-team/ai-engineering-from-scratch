---
id: five-parts-of-an-agent-loop
title: What makes a loop an agent and not a chat bot
card: agents
kind: concept
level: 1
roles: [agentic-ai-engineer, ai-developer-relations-engineer, forward-deployed-ai-engineer]
rounds: [screen, ml-breadth]
tags: [agent-loop, react, tool-registry, stop-condition, turn-budget]
minutes: 5
lessons: [phases/14-agent-engineering/01-the-agent-loop]
manuals: []
practice: []
cheatsheet: [agent-harness]
related: []
updated: 2026-11-03
---

Un compañero dice que su aplicación de chat es un agent porque llama a un modelo dentro de un while loop. Nombra las partes que necesita un bucle de agent real, y di qué sale mal cuando falta cada una.

## Respuesta corta

Un bucle de agent necesita cinco partes: un buffer de mensajes que crece con cada turno, un registro de herramientas que el modelo llama por nombre, una condición de parada, un presupuesto de turnos, y un formatter de observaciones. El modelo es el mismo en un chat bot y en un agent. La diferencia es que el agent puede pausar, llamar una herramienta, leer el resultado y continuar. Sin las cinco partes, el bucle es un chat bot con pasos extra.

## Respuesta completa

### El bucle

El patrón es el del paper de ReAct. El modelo escribe un thought, elige una acción, lee una observación, y repite hasta que decide terminar. Los modelos modernos mueven el thought a un canal de reasoning separado, pero el flujo de control es el mismo. Observar, pensar, actuar, observar, pensar, actuar, parar.

### Las cinco partes

| Parte | Qué hace | Falla cuando falta |
|---|---|---|
| Buffer de mensajes | Contiene el turno del usuario, los turnos del assistant, los turnos de herramienta y el turno final en orden | El modelo olvida lo que ya hizo y repite trabajo |
| Registro de herramientas | Mapea un nombre de herramienta a un esquema y a un callable | El modelo nombra herramientas que no existen, y nada corre |
| Condición de parada | Termina la ejecución en un finish explícito, en un turno sin llamada a herramienta, en un presupuesto, o en un guardrail | La ejecución nunca termina, o termina solo cuando el contexto se llena |
| Presupuesto de turnos | Limita la cantidad de iteraciones para esta clase de tarea | Una mala decisión en el paso 38 se vuelve una ejecución infinita |
| Formatter de observaciones | Convierte cada salida de herramienta, incluido cada error, en un string que el modelo puede leer | Una llamada fallida se vuelve un crash en vez de una corrección |

El formatter es la parte que la gente olvida. La lección dice que cada error 400 en el stack debe volverse un string de observación, no una excepción. Un modelo que ve el error puede corregir la siguiente llamada. Un modelo que nunca lo ve, no.

### Por qué las partes importan ahora

Los agents corren de 40 a 400 pasos por tarea. Cada framework en uso hoy construye el mismo loop bajo sus propios nombres. Lo que difiere vive alrededor del bucle: checkpoints, actor messaging, plantillas de roles, tracing. El bucle en sí no cambia.

## Preguntas de seguimiento

- **Nivel 1:** ¿Qué es una observación? Esperado: la forma string de un resultado de herramienta que el bucle agrega al buffer para la siguiente llamada al modelo.
- **Nivel 2:** ¿Por qué un presupuesto de turnos es una parte separada de la condición de parada? Esperado: la condición de parada depende de lo que emite el modelo, y el presupuesto protege la ejecución cuando el modelo nunca emite una parada.
- **Nivel 2:** ¿Dónde va el thought en un modelo con un canal de reasoning nativo? Esperado: en un campo separado que el runtime pasa entre turnos, así que el transcript muestra llamadas a herramienta y resultados sin texto de thought inline.
- **Nivel 3:** ¿Qué cambia cuando dos llamadas a herramienta en un turno devuelven fuera de orden? Esperado: cada resultado necesita un correlation id que lo ate a su llamada, o el modelo lee el resultado equivocado para una llamada.

## Respuestas equivocadas

- "Un agent es un modelo con un prompt de sistema largo." Un prompt no puede ejecutar una herramienta ni leer un resultado, así que el modelo sigue parando en su primera suposición equivocada.
- "El loop termina cuando el modelo dice que ya terminó." Un modelo puede decir que terminó demasiado pronto o nunca, así que el bucle también necesita un presupuesto de turnos y una parada de no-tool-call.
- "Los errores de herramienta deberían lanzarse para que el desarrollador los vea." Un error que se lanza termina la ejecución, mientras que un error que se vuelve una observación le deja al modelo arreglar la llamada.

## Enseñado en

La [lección del agent loop](../../../phases/14-agent-engineering/01-the-agent-loop/) construye las cinco partes con un modelo scripted y tres herramientas.