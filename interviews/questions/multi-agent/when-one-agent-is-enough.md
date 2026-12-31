---
id: when-one-agent-is-enough
title: Five agents for a task that one call handles
card: multi-agent
kind: tradeoff
level: 2
roles: [agentic-ai-engineer, forward-deployed-ai-engineer, ai-evaluation-reliability-engineer]
rounds: [design-review, system-design]
tags: [single-agent, complexity-cost, lossy-boundary, coordination, latency]
minutes: 8
lessons: [phases/16-multi-agent-and-swarms/01-why-multi-agent]
manuals: []
practice: []
cheatsheet: [multi-agent]
related: [multi-agent/the-single-agent-ceiling]
updated: 2026-11-03
---

Un equipo propone una pipeline de cinco agents, con un planner, un retriever, un writer, un critic y un formatter, para una característica de resumen que un agent maneja hoy en una docena de llamadas a herramientas. El argumento es que los especialistas producen mejor output. ¿Cómo decides, y qué te va a costar la pipeline que el slide no muestra?

## Respuesta corta

Mantén el agent único salvo que la tarea falle uno de tres tests: necesita más contexto que una ventana sostiene, necesita prompts diferentes en distintas etapas, o tiene trabajo que puede correr al mismo tiempo. Una docena de llamadas a herramientas en una tarea que cabe en una ventana no pasa ninguno. La pipeline agrega un paso de compresión con pérdida en cada una de cuatro fronteras, lógica de coordinación que tiene sus propios bugs, al menos cinco llamadas a modelo secuenciales de latencia, y cinco veces el costo de tokens.

## Respuesta completa

### Los tres tests

| Test | Qué pregunta | Esta tarea |
|---|---|---|
| Contexto | ¿El dato de trabajo excede una ventana, aproximadamente 100k tokens? | No, caben en una docena de tool calls |
| Expertise | ¿Las etapas necesitan system prompts diferentes? | Un summarizer y un formatter pueden compartir un prompt |
| Paralelismo | ¿Pueden correr partes del trabajo al mismo tiempo? | Las etapas son secuenciales |

La regla práctica de la lección es que una tarea bajo 20 tool calls y 100k tokens se queda con un agent.

### Los costos ocultos

- **Fronteras con pérdida.** Cada mensaje entre agents comprime el contexto completo del emisor en un mensaje. Cuatro fronteras son cuatro lugares donde se perdió el detalle que el critic necesitaba.
- **Bugs de coordinación.** Quién corre cuándo, en qué orden, con qué input, es código nuevo, y falla de maneras nuevas.
- **Latencia.** Cinco agents son al menos cinco llamadas a modelo secuenciales, más si el critic manda trabajo de vuelta al writer.
- **Costo.** Cada agent gasta sus propios tokens, así que la factura se multiplica.
- **Debugging.** Una conversación se vuelve cinco, y una respuesta equivocada tiene que trazarse a través de los mensajes entre ellas.

### Cuándo el slide tendría razón

Si la característica crece a resumir documentos que no caben en una ventana, divide por documento y une. Si el critic necesita un prompt que argumente en contra del writer, ese es un segundo rol real. Si se pueden leer tres fuentes a la vez, haz fan out. Cada una de esas es uno de los tres tests, y la división debería calzar con el test que pasa, no agregar todos los roles de una vez.

### Cómo zanjarlo

Corre ambos sobre el mismo set de tareas y mide calidad, latencia y tokens. La comparación de la lección muestra la versión multi-agent usando más tokens en total mientras el contexto de cada etapa se queda limpio. Si la ganancia de calidad no paga la latencia y el costo, gana el agent único.

## Seguimientos

- **Nivel 2:** El critic manda el borrador de vuelta al writer. ¿Qué le hace eso a la latencia? Esperado: cada ronda agrega dos llamadas a modelo secuenciales más, así que el bucle debe tener un tope de rondas.
- **Nivel 2:** ¿Qué división única aceptarías primero, si alguna? Esperado: un critic con un prompt adversarial, porque es el único rol que necesita un system prompt diferente, y solo si el eval muestra una ganancia.
- **Nivel 3:** ¿Por qué se describe la frontera entre agents como compresión con pérdida? Esperado: el agent receptor solo ve el mensaje, no los resultados de herramientas ni el razonamiento del emisor, así que cualquier detalle que no se escribió en el mensaje se perdió.
- **Nivel 3:** ¿Cómo cambia la elección si los summaries deben producirse bajo un objetivo estricto de latencia? Esperado: las etapas secuenciales son el enemigo de la latencia, así que quédate single o haz fan out solo de las partes que corren en paralelo.

## Respuestas incorrectas

- "Los especialistas siempre le ganan a un generalista." Los especialistas ganan cuando la tarea falla uno de los tres tests, y esta tarea no falla ninguno.
- "Más agents significan más chequeos, así que la calidad sube." Cada frontera pierde información, y un critic que nunca ve las fuentes no puede revisarlas.
- "El costo de tokens no importa a nuestra escala." Cinco agents multiplican la factura y la latencia en cada solicitud, y eso es una decisión de producto, no un detalle.

## Enseñado en

La [lección de por qué multi-agent](../../../phases/16-multi-agent-and-swarms/01-why-multi-agent/) da los tres tests, el costo de complejidad y la regla práctica.