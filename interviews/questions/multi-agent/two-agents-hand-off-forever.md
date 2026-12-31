---
id: two-agents-hand-off-forever
title: Two agents hand off to each other until the cap
card: multi-agent
kind: debug
level: 2
roles: [agentic-ai-engineer, forward-deployed-ai-engineer]
rounds: [debugging, screen]
tags: [handoff-loop, routines, stateless, loop-detection, fallback-agent]
minutes: 8
lessons: [phases/16-multi-agent-and-swarms/11-handoffs-and-routines]
manuals: []
practice: []
cheatsheet: [multi-agent, agent-failure-modes]
related: []
updated: 2026-11-03
---

Un sistema de soporte usa orquestación por handoff: cada agent es un prompt más un set de herramientas, y una de las herramientas devuelve otro agent. El trace muestra al agent de triage pasando al usuario a billing, a billing devolviendo al usuario a triage, y los dos repitiendo hasta que el tope de rondas termina la ejecución. El usuario nunca recibió respuesta. ¿Por qué pasa esto, y cuál es el arreglo barato?

## Respuesta corta

En este patrón el routing vive en los prompts, y el agent actual escoge a su sucesor con una llamada a tool. El prompt de triage dice que una pregunta de billing va a billing, y el prompt de billing dice que cualquier cosa fuera de sus tools regresa a triage, y el mensaje del usuario satisface ambas. Nada persiste entre handoffs, así que el agent nuevo empieza desde su prompt y el historial y no sabe que el mismo handoff ya falló. El arreglo barato es un detector de loop sobre los últimos handoffs que fuerza una salida a un agent de fallback, más un evento de trace por cada handoff.

## Respuesta completa

### Por qué el patrón loopea

Las dos primitivas son la routine, un system prompt que define un rol y sus herramientas, y el handoff, una herramienta que devuelve al siguiente agent. El único trabajo del framework es ver el retorno con valor de agent y cambiar. No hay grafo ni máquina de estados. El routing es lo que digan los prompts, y dos prompts pueden describir un ciclo sin que nadie escriba uno. El patrón es stateless entre corridas, y dentro de una ejecución la única memoria es el historial de mensajes, que los agents no leen para un patrón repetido.

### Encuéntralo en el trace

Un bucle de handoff es dos agents alternando sin turno de usuario ni resultado de herramienta entre ellos. Lee los eventos de handoff del par. Si cada handoff lleva la misma razón, los prompts discrepan sobre quién es dueño del caso.

### El arreglo barato

1. **Detección de loop.** Mantén los últimos handoffs en un ring. Cuando los mismos dos agents han hecho handoff tres veces seguidas, fuerza una salida.
2. **Un agent de fallback.** La salida va a un default seguro que puede responder o escalar a un humano. El mismo fallback atrapa un handoff a un agent que no existe.
3. **Logging de handoffs.** Cada handoff escribe un evento con el emisor, el receptor y un snapshot del contexto, para que el bucle sea visible antes del tope.

### El arreglo real

Arregla los prompts para que exactamente un agent sea dueño de cada caso, y dale al agent de billing una herramienta que maneje el caso en vez de una razón para mandarlo de vuelta. Decide qué contexto transfiere en cada handoff: el historial completo es caro, los últimos N mensajes pierden la razón, y un summary escrito por el agent saliente es el punto medio usual. El sucesor en producción de este patrón agrega sesiones, guardrails y tracing alrededor de la misma primitiva, y un filtro de handoff que controla lo que ve el agent entrante.

### El ángulo de seguridad

Un handoff a un agent con diferentes permisos de herramientas debe ser autenticado, porque un mensaje que el usuario no escribió, como texto extraído de un documento, puede pedir un handoff a un agent más capaz. Trata un handoff como un cambio de permiso, no como un detalle de routing.

## Seguimientos

- **Nivel 2:** ¿Por qué el agent de billing no nota que ya mandó a este usuario de vuelta una vez? Esperado: es stateless y empieza desde su prompt más el historial, y nada en el bucle lee el historial para un handoff repetido.
- **Nivel 2:** ¿Qué debe hacer el agent de fallback? Esperado: responder con lo que pueda, o pasar el caso a un humano con el trace, y nunca hacer handoff a ninguno de los dos agents del bucle.
- **Nivel 3:** ¿Cómo eliges qué contexto se mueve en un handoff? Esperado: historial completo cuando el caso es corto, un summary escrito por el agent saliente cuando es largo, y nunca nada, porque entonces el agent entrante repite las preguntas.
- **Nivel 3:** ¿Cómo evita un group chat con selector este loop específico? Esperado: el selector está fuera de los agents y puede ver la alternancia, mientras que en el patrón de handoff el agent que está loopeando es el que toma la decisión.

## Respuestas incorrectas

- "Sube el tope de rondas para que los agents tengan tiempo de asentarse." El tope es lo que terminó el bucle, y más rondas dan más de los mismos dos handoffs.
- "Dile a triage que nunca acepte un handoff de billing." Eso bloquea un regreso legítimo cuando billing de verdad no puede ayudar, y el arreglo es propiedad clara más un detector.
- "Cámbiate a un framework de grafo y el problema desaparece." Un grafo puede codificar el mismo ciclo con dos edges, y el detector de loop sirve en ambos.

## Enseñado en

La [lección de handoffs y routines](../../../phases/16-multi-agent-and-swarms/11-handoffs-and-routines/) construye el loop de handoff y lista la detección de loop y el agent de fallback en su checklist.