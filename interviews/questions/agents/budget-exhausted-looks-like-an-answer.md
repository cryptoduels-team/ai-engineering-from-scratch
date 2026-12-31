---
id: budget-exhausted-looks-like-an-answer
title: Read the loop, what the caller gets at the turn cap
card: agents
kind: code-reading
level: 2
roles: [agentic-ai-engineer, ai-evaluation-reliability-engineer]
rounds: [coding, debugging]
tags: [agent-loop, turn-budget, code-reading, return-type]
minutes: 8
lessons: [phases/14-agent-engineering/01-the-agent-loop, phases/19-capstone-projects/20-agent-harness-loop-contract]
manuals: []
practice: []
cheatsheet: [agent-harness]
related: [agents/the-agent-loops-forever]
updated: 2026-11-03
---

Lee este método run del bucle de agent de juguete. Un caller muestra el string devuelto al usuario como si fuera la respuesta. ¿Qué está mal con el contrato, y cómo lo cambiarías?

```python
def run(self, user_message: str) -> str:
    self.history.append(Turn(kind="user", content=user_message))
    for step in range(self.max_turns):
        reply = self.llm.respond(self.history)
        if reply["kind"] == "finish":
            self.history.append(Turn(kind="final", content=reply["content"]))
            return reply["content"]
        thought = reply.get("thought", "")
        self.history.append(Turn(kind="thought", content=thought))
        call = ToolCall(name=reply["action"], args=reply.get("args", {}))
        observation = self.tools.dispatch(call)
        self.history.append(Turn(kind="action", content=call.name, tool_call=call, observation=observation))
    self.history.append(Turn(kind="final", content="budget exhausted"))
    return "budget exhausted"
```

## Respuesta corta

El método devuelve un string plano en ambos casos, así que quien hace la llamada no puede distinguir una respuesta real de una ejecución que choco con el límite. El texto `budget exhausted` le llega al usuario como si lo hubiera dicho el modelo. El arreglo es devolver un resultado tipado con un reason, o ceder el control como hace el contrato del harness, para que quien hace la llamada decida si extender el presupuesto o parar.

## Respuesta completa

### Lo que hace el código

El bucle corre a lo más `max_turns` iteraciones. Cada iteración le pide al modelo una respuesta. Una respuesta `finish` termina la ejecución y devuelve su contenido. Cualquier otra respuesta es una acción: el bucle registra el thought, despacha la herramienta, y agrega la observación. Cuando al bucle se le acaban las iteraciones, agrega un turno final con el texto `budget exhausted` y devuelve ese texto.

### Los tres problemas

1. **Un tipo de retorno para dos resultados.** Una ejecución terminada y una ejecución capped ambas devuelven `str`. Quien hace la llamada no tiene ningún campo que probar. Cualquier código que muestre el resultado al usuario muestra el mensaje del límite como respuesta.
2. **El límite es un callejón sin salida.** El estado parcial está en `self.history`, pero nada le dice a quien hace la llamada que la ejecución puede continuar. El contrato del harness trata el presupuesto como un yield: emite `budget.warn`, dispara `on_budget_exceeded`, y devuelve un pull request con un reason. Quien hace la llamada inspecciona el estado y llama a `resume`.
3. **Una respuesta sin acción y sin finish es un crash.** El código lee `reply["action"]` para toda respuesta que no sea finish. Un modelo que responde en prosa sin una llamada a herramienta lanza un `KeyError`. La lección lista un turno sin llamadas a herramienta como condición de parada normal.

### El cambio

Devuelve un objeto de resultado pequeño con el texto final, un reason como `finished`, `budget` o `no_tool_call`, y el conteo de turnos. Mantén el historial en el objeto para que quien hace la llamada pueda reanudar o hacer handoff. Trata una respuesta sin acción como una parada, no como un error. Mantén el presupuesto como un límite de esta llamada, y deja que quien hace la llamada decida qué hacer después.

## Preguntas de seguimiento

- **Nivel 2:** ¿Dónde está el observation formatter en este código? Esperado: dentro de `tools.dispatch`, que devuelve un string de error para una herramienta desconocida, argumentos malos, o una excepción, así que el modelo siempre recibe un string de vuelta.
- **Nivel 2:** Una herramienta lanza una excepción. ¿Qué ve el modelo en el turno siguiente? Esperado: una observación que empieza con `error:` y lleva el tipo y el texto de la excepción, lo que le permite corregir la llamada.
- **Nivel 3:** ¿Cómo sabe el harness a qué estado volver después de una pausa por presupuesto? Esperado: registra el estado previo antes de pausar, restablece los contadores al reanudar, y re-entra a executing o reflecting desde ese registro.
- **Nivel 3:** ¿Qué propiedad del harness hace que un trace guardado sea reproducible sin el modelo? Esperado: la máquina de estados es determinista, así que el mismo log de eventos re-entra al mismo estado.

## Respuestas equivocadas

- "Devuelve un string vacío en el cap, y el caller lo maneja." Un string vacío sigue siendo un string, y quien hace la llamada sigue sin tener un reason code que probar.
- "Lanza una excepción en el cap." El historial parcial es útil, y una excepción obliga a quien hace la llamada a reiniciar de cero en vez de reanudar.
- "Ajusta los turnos máximos tan alto que el cap nunca se alcance." El límite existe para la ejecución que no converge, y un límite alto solo hace esa corrida más larga.

## Enseñado en

La [lección del agent loop](../../../phases/14-agent-engineering/01-the-agent-loop/) despacha este loop, y el [contrato del loop del harness](../../../phases/19-capstone-projects/20-agent-harness-loop-contract/) reemplaza el string con un pull point que el caller reanuda.