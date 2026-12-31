---
id: seven-surfaces-one-symptom-each
title: Seven surfaces, and the symptom when each is missing
card: agents
kind: concept
level: 1
roles: [agentic-ai-engineer, ai-developer-relations-engineer, forward-deployed-ai-engineer]
rounds: [screen, ml-breadth]
tags: [workbench, surfaces, harness, definition-of-done, system-of-record]
minutes: 6
lessons: [phases/14-agent-engineering/31-agent-workbench-why-models-fail]
manuals: []
practice: []
cheatsheet: [agent-harness, agent-workbench-ops]
related: [agents/a-login-fix-touched-five-files]
updated: 2026-11-03
---

Un equipo corrió un modelo frontier en una tarea pequeña de repo. El resultado tenía código plausible, dos tests rojos, una edición en un archivo que no tenía nada que ver con la tarea, y ninguna nota de lo que el modelo supuso o de lo que queda. El equipo quiere comprar un modelo más grande. ¿Qué les dices?

## Respuesta corta

El modelo tuvo razón sobre el lenguaje y se equivocó sobre el trabajo, y un modelo más grande no arregla eso. Los agents confiables necesitan un workbench con siete superficies alrededor del modelo: instrucciones, state, scope, feedback, verificación, revisión y handoff. Cada síntoma de la ejecución mapea a una superficie faltante. Puedes cambiar el modelo y mantener las superficies, pero no puedes soltar las superficies y mantener la confiabilidad.

## Respuesta completa

### Las siete superficies

| Superficie | Qué lleva | Falla cuando falta |
|---|---|---|
| Instrucciones | Reglas de arranque, acciones prohibidas, la definición de done | El agent adivina qué significa done |
| State | Tarea actual, archivos tocados, bloqueos, siguiente acción | Cada sesión empieza de cero |
| Scope | Archivos permitidos, archivos prohibidos, criterios de aceptación | Las ediciones se esparcen a código no relacionado |
| Feedback | Output real de comandos capturado al bucle | El agent declara éxito sobre un error |
| Verificación | Tests, lint, smoke run, scope check | "Se ve bien" llega a la rama main |
| Revisión | Una segunda pasada con un rol distinto | El constructor califica su propio trabajo |
| Handoff | Qué cambió, por qué, qué queda | La sesión siguiente vuelve a encontrar todo de nuevo |

### Mapea la ejecución a la tabla

- Dos tests rojos y una afirmación de éxito: feedback y verificación faltaban.
- Una edición en un archivo no relacionado: scope faltaba.
- Ninguna nota de supuestos o de lo que queda: state y handoff faltaban.
- Nadie más que el constructor leyó el diff: revisión faltaba.

### Por qué no un modelo más grande

El bucle cierra sobre el state file, no sobre el historial de chat. El chat es volátil. El repo es el system of record. La lección reúne los recibos: un coding agent pasó de fuera del top 30 al puesto cinco en un benchmark de terminal con el mismo modelo y un harness cambiado, y un equipo eliminó el 80 por ciento de las herramientas de su agent y vio la tasa de éxito pasar del 80 al 100 por ciento. La carga hoy la sostiene la ingeniería alrededor del modelo.

### Lo que un workbench no es

No es prompt engineering, que le dice al modelo lo que quieres este turno. No es el framework, que te da un runtime. El workbench es el lugar donde el agent trabaja, entre turnos y entre sesiones, dentro del runtime que hayas elegido.

## Preguntas de seguimiento

- **Nivel 1:** ¿Cuál de las siete superficies cubre una plantilla de pull request? Esperado: handoff, porque registra qué cambió, por qué, y qué queda.
- **Nivel 2:** ¿Qué superficie atrapa a un agent que escribe un archivo extra que nadie pidió? Esperado: scope primero, porque la comprobación de diff compara los archivos tocados con el contrato, y luego verificación, que se niega a la escritura prohibida.
- **Nivel 2:** ¿Por qué la lección dice que el bucle cierra sobre un archivo y no sobre el chat? Esperado: las sesiones terminan y las conversaciones se recortan, así que el archivo es el único registro en el que la sesión siguiente puede confiar.
- **Nivel 3:** La lección mapea cada superficie a una primitiva de sistemas distribuidos. ¿Qué es la verificación? Esperado: una función que es determinista sobre sus entradas, disparada cuando la tarea se cierra, y que falla cerrada.

## Respuestas equivocadas

- "El modelo alucinó, así que elige un modelo que alucine menos." El modelo no sabía qué significaba done ni dónde podía escribir, y ningún modelo sabe eso sin las superficies.
- "Escribe un prompt de sistema más largo con todas las reglas." Un prompt cubre un turno, mientras que las superficies llevan el trabajo entre turnos y sesiones.
- "El framework ya hace esto." Un framework le da al agent un runtime, y el workbench es lo que el agent lee y escribe dentro de ese runtime.

## Enseñado en

La [lección de por qué los modelos capaces aún fallan](../../../phases/14-agent-engineering/31-agent-workbench-why-models-fail/) nombra las siete superficies y corre la misma tarea con y sin ellas.