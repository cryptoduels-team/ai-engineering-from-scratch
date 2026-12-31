---
id: five-agents-and-a-vote
title: Five agents and a vote made the answers worse
card: multi-agent
kind: tradeoff
level: 2
roles: [agentic-ai-engineer, applied-ai-engineer, ai-evaluation-reliability-engineer]
rounds: [design-review, ml-breadth]
tags: [self-consistency, heterogeneity, debate, topology, coordination-tax]
minutes: 10
lessons: [phases/16-multi-agent-and-swarms/15-voting-debate-topology]
manuals: []
practice: []
cheatsheet: [multi-agent, agent-reasoning-patterns]
related: [multi-agent/three-copies-of-one-model-voted]
updated: 2026-11-03
---

Un equipo agregó un ensemble a una tarea de question-answering: cinco agents sobre el mismo modelo debaten hasta que coinciden, luego responden. La precisión cayó por debajo del agent único. Quieren agregar más agents. ¿Qué salió mal, y qué cambiarías primero?

## Respuesta corta

Si el debate ayuda depende de la estructura, no del conteo: quién le habla a quién, cuántas rondas, si los agents son distintos, y si alguien argumenta en contra. Cinco copias de un modelo comparten sus errores, así que el voto está correlacionado, y debater hasta el acuerdo premia al agent más confiado a través de la conformidad. Cambia la composición antes que el conteo: empieza con self-consistency sobre un modelo fuerte, luego cambia un agent por un base model diferente, acota las rondas en dos o tres, y agrega un evaluador que no vote.

## Respuesta completa

### La línea base que se saltaron

La self-consistency muestrea un modelo varias veces a una temperatura sobre cero y toma la mayoría sobre los caminos de razonamiento. En un set de matemáticas de primaria dio ganancias grandes con 40 samples sobre un decode greedy único. Su límite es que los errores de un modelo están correlacionados por construcción. Un sesgo sistemático está en cada sample. Eso también es el ensemble del equipo con coordinación extra.

### La heterogeneidad es la perilla

Reemplazar uno de los agents por un base model diferente da una ganancia mayor que agregar una copia más. Cada fuente independiente de error vale más que otra sample correlacionada. En el límite, tres modelos distintos le ganan a cinco copias de uno en tareas con un ground truth limpio. El nombre en la literatura para el diseño que se apoya en esto es adversarial heterogeneous debate: modelos distintos, y uno de ellos argumenta en contra.

### Rondas y conformidad

El debate también puede degradar la precisión. Los agents ajustan su postura para calzar con un crítico aun cuando el crítico está equivocado, y debater hasta el acuerdo premia a quien empuja más fuerte. Acota las rondas, dos a tres es lo típico, y dale la llamada final a un evaluador separado que puntúa el consenso y no vota. Un survey de estrategias de debate encontró que las variantes estructuralmente iguales a la self-consistency a menudo rinden por debajo de ella con el mismo presupuesto, y que el debate ayuda más cuando los agents son heterogéneos y la estructura es adversarial.

### Topología y el impuesto

| Topología | Mejor para |
|---|---|
| Grafo, cualquiera a cualquiera | Investigación, donde los agents se critican entre sí |
| Estrella, un hub | Consolidación factual rápida |
| Cadena | Refinamiento paso a paso |

En un grafo el impuesto de coordinación aparece pasado unos 4 agents: el wall-clock y los tokens crecen más rápido que la calidad, porque cada ventana se llena con la salida de cada par. El techo es empírico y está atado a la capacidad de contexto actual, no es fundamental.

### Una secuencia que mide cada paso

1. Self-consistency con cinco samples sobre un modelo fuerte. Esta es la línea base barata.
2. Votación heterogénea con tres agents si importa la precisión. Mide el delta.
3. Debate solo cuando la tarea tiene estructura y las rondas acotadas son factibles.
4. Registra el cluster minoritario cada vez. Una minoría que está persistentemente en lo correcto es una señal de diversidad.
5. Reporta tokens y wall-clock junto a la precisión, porque mejor precisión a diez veces el costo es una decisión de negocio.

## Seguimientos

- **Nivel 2:** ¿Por qué agregar una sexta copia del mismo modelo no ayuda? Esperado: agrega una sample correlacionada más, así que el sesgo compartido recibe un voto más.
- **Nivel 2:** ¿Qué hace el evaluador que no puedan los votantes? Esperado: puntúa el consenso final sin haber tomado una posición, así que la presión de conformidad no lo mueve.
- **Nivel 3:** ¿Cuándo la self-consistency simple es la respuesta final correcta? Esperado: una tarea simple con un ground truth limpio, donde cinco samples de un modelo fuerte son tan precisos como cualquier ensemble y mucho más baratos.
- **Nivel 3:** La tarea tiene forma de opinión. ¿Qué le pasa al voto? Esperado: los agents convergen en la respuesta de aspecto más confiado en vez de la más correcta, así que un voto es una encuesta de opinión y debería etiquetarse como tal.

## Respuestas incorrectas

- "Agrega más agents hasta que el voto se estabilice." Un voto equivocado estable sigue siendo equivocado, y pasados unos cuatro agents en un grafo el costo crece más rápido que la calidad.
- "Déjalos debater hasta que coincidan, porque el acuerdo significa confianza." Un debate sin límite premia la conformidad, y la respuesta acordada es la más ruidosa, no la correcta.
- "Usa el mismo modelo a diferentes temperaturas para diversidad." Eso es self-consistency, y el sesgo sistemático del modelo sobrevive a toda temperatura.

## Enseñado en

La [lección de topología de votación y debate](../../../phases/16-multi-agent-and-swarms/15-voting-debate-topology/) construye las cuatro topologías y mide el impuesto de coordinación.