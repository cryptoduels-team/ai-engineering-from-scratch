---
id: who-picks-the-next-speaker
title: Round-robin, a model selector, or the current agent decides
card: multi-agent
kind: tradeoff
level: 2
roles: [agentic-ai-engineer, ai-developer-relations-engineer]
rounds: [design-review, ml-breadth]
tags: [speaker-selection, group-chat, handoff, orchestrator, termination]
minutes: 10
lessons: [phases/16-multi-agent-and-swarms/10-group-chat-speaker-selection, phases/16-multi-agent-and-swarms/11-handoffs-and-routines]
manuals: []
practice: []
cheatsheet: [multi-agent, agent-frameworks-compared]
related: [multi-agent/two-agents-hand-off-forever, multi-agent/four-primitives-for-any-framework]
updated: 2026-11-03
---

Cuatro agents, un coder, un reviewer, un tester y un researcher, comparten una conversación. Debes decidir cómo se escoge al siguiente speaker en cada turno. Las opciones sobre la mesa son una rotación fija, un modelo que lee los mensajes recientes y escoge, y dejar que el agent actual nombre a su sucesor. Compáralos y di con cuál te enviarías cada uno.

## Respuesta corta

Una rotación fija es determinista y barata, y le da el turno al coder cuando el tema es una pregunta legal. Un selector por modelo es consciente del contexto, y cuesta una llamada a modelo extra por turno, escoge distinto con input idéntico, y tiende a favorecer a un agent. Un handoff por el agent actual mantiene el routing en los prompts sin manager externo, y es el patrón que loopea cuando dos prompts discrepan. La mayoría de los chats en producción usa un selector con reglas de fallback, un tope de rondas, una señal de terminación y un registro de cada selección.

## Respuesta completa

### Los tres selectores

| Selector | Fortaleza | Debilidad |
|---|---|---|
| Round-robin | Determinista, sin llamadas extra, escala linealmente en agents | Ignora el contexto, así que el agent equivocado recibe el turno |
| Seleccionado por modelo | Lee el pool y escoge al mejor siguiente speaker | Una llamada extra por turno, inconsistente entre corridas, y puede favorecer a un speaker caliente |
| El agent actual hace handoff | Sin manager, el routing vive en cada prompt | Dos prompts pueden formar un ciclo, y un mensaje inyectado puede forzar un handoff |

### Quién decide, y dónde

La diferencia entre el segundo y el tercero es dónde vive la decisión. En un group chat el selector está fuera de los agents y lee el pool compartido. En el patrón de handoff el agent activo decide llamando una herramienta que devuelve al siguiente agent. Un manager afuera puede ver una alternancia entre dos agents y romperla. Un agent dentro del bucle no puede.

### Qué se tuerce en un group chat

- **Indeterminismo.** El mismo pool da distintos siguientes speakers en distintas corridas, lo cual daña la auditoría y el replay.
- **Cascadas de deferencia.** Los agents siguen a quien habló con más confianza, así que los prompts deben decir cuándo discrepar.
- **Crecimiento de contexto.** Cada agent lee cada mensaje, y tras unos 10 turnos el pool es grande, así que dale a cada agent una vista con scope.
- **Un agent domina.** El selector sigue escogiendo al agent cuya especialidad calza con los mensajes recientes, así que rastrea turnos por agent y alerta sobre desbalance.

### Qué enviar

1. Un tope de rondas, 10 a 20 para una tarea típica.
2. Una señal de terminación: un token centinela de un agent, o un verifier que comprueba el objetivo cada turno.
3. Una métrica de balance de speakers, con una alerta cuando un agent toma demasiados turnos.
4. Un selector custom que combine la elección del modelo con reglas como "el tester habla después del coder".
5. Un registro de la entrada del selector y su elección, porque sin eso una selección equivocada no se puede debuggear.

### Cuándo encaja cada uno

Una rotación fija le calza a una pipeline por etapas donde el orden se conoce. Un selector por modelo le calza a una conversación exploratoria donde el flow no es un grafo. Los handoffs le calzan al triage, donde un agent de frente enruta a un usuario a un especialista y la conversación es corta.

## Seguimientos

- **Nivel 2:** ¿Por qué el selector por modelo necesita un registro de su input además de su salida? Esperado: la elección depende de lo que vio el selector, y sin el input un revisor no puede decir si la elección fue equivocada o lo estaba el pool.
- **Nivel 2:** ¿Qué agrega una terminación por verifier sobre un token centinela? Esperado: el chat se detiene cuando pasa una revisión, no cuando un agent reclama que terminó, lo cual quita la terminación temprana por un agent confiado.
- **Nivel 3:** ¿Cuál de los tres empeora la inyección de prompt, y por qué? Esperado: el patrón de handoff, porque la llamada a tool que decide la hace el agent que acaba de leer el texto inyectado, mientras que un selector externo puede aplicar reglas que los agents no controlan.
- **Nivel 3:** ¿Cómo arregla un selector custom el problema del speaker caliente sin perder conciencia de contexto? Esperado: deja que el modelo proponga, luego aplica una regla que tope turnos consecutivos por agent y mete a la fuerza al verifier o a un agent en silencio.

## Respuestas incorrectas

- "Usa el selector por modelo, porque entiende la conversación." También agrega una llamada por turno, escoge de forma inconsistente, y favorece a un agent salvo que reglas y una métrica de balance lo constraint.
- "Round-robin es justo, así que es seguro." Turnos justos no son turnos útiles, y un coder hablando de una pregunta legal desperdicia una ronda y agrega ruido al pool.
- "Deja que los agents decidan entre ellos." Ese es el patrón de handoff, y es el que forma ciclos y el que un mensaje inyectado puede direccionar.

## Enseñado en

La [lección de group chat](../../../phases/16-multi-agent-and-swarms/10-group-chat-speaker-selection/) construye los tres selectores y las reglas de terminación, y la [lección de handoffs y routines](../../../phases/16-multi-agent-and-swarms/11-handoffs-and-routines/) contrapone la decisión del manager con la del agent.