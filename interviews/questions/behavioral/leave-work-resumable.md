---
id: leave-work-resumable
title: Leave work so that someone else can resume it
card: behavioral
kind: concept
level: 1
roles: [agentic-ai-engineer, applied-ai-engineer, inference-engineer, ai-data-engineer]
rounds: [behavioral, screen]
tags: [handoff, planning, resumable-work]
minutes: 6
lessons: [phases/14-agent-engineering/44-plan-from-evidence]
manuals: []
practice: []
cheatsheet: [agent-planning]
related: [behavioral/plan-you-would-reject]
updated: 2026-11-03
---

Tu sesión termina sin aviso en medio de un cambio de varios pasos, y un colega lo retoma la mañana siguiente. ¿Qué debe poder encontrar, y dónde?

## Respuesta corta

Necesitan ver qué ítems están hechos, qué prueba corrió para cada uno, qué archivos cambiaron, qué dependencias están desbloqueadas ahora y cuál es el siguiente ítem seguro. Ese estado vive junto al trabajo, en el repositorio, como ítems pequeños con prueba explícita, no como casillas marcadas dentro de un chat.

## Respuesta completa

### Diseña para la interrupción

Las sesiones terminan de forma inesperada. Un plan reanudable tiene ítems de trabajo lo bastante pequeños para que otra persona, u otro agent, pueda determinar el estado de cada uno solo con los artefactos. Las cinco cosas que deben poder leer:

- qué ítem está completo;
- qué prueba corrió y qué devolvió;
- qué artefactos cambiaron;
- qué dependencias están desbloqueadas ahora;
- cuál es el siguiente ítem seguro.

### Por qué el chat es el lugar equivocado

Una casilla marcada en una conversación dice que alguien creyó que un ítem estaba hecho. No dice qué comando lo probó ni qué archivos tocó. La siguiente persona o confía en la casilla o rehace el trabajo. Un plan almacenado junto al código, con un identificador por ítem y el comando de prueba escrito, les permite verificar en vez de confiar.

### El hábito

Me detengo en los límites de ítem cuando puedo. Cuando no puedo, el plan aún muestra la última prueba que pasó, así que el punto de reanudación es el primer ítem cuya prueba no ha corrido.

## Preguntas de seguimiento

- **Nivel 1:** ¿Dónde guardas el plan? Expected: en el repositorio junto al trabajo, como fuente de verdad, con cualquier renderizado como una vista Markdown generada a partir de él.
- **Nivel 2:** Un ítem está marcado como hecho pero no tiene prueba registrada. ¿Qué hace el colega? Expected: lo trata como no hecho y corre su prueba; una casilla sin prueba es una creencia.
- **Nivel 2:** ¿Por qué importa el tamaño del ítem para la reanudación? Expected: un ítem pequeño o terminó o no; un ítem grande a medio hacer obliga a la siguiente persona a reconstruir dónde se detuvo.

## Respuestas equivocadas

- "Escribe un mensaje de resumen al final de la sesión." La sesión puede terminar antes del resumen; el estado debe existir a medida que avanza el trabajo.
- "El git log basta." Los commits muestran qué cambió, no qué prueba corrió o cuál es el siguiente ítem.
- "Solo la persona que empezó puede terminarlo." Esa es la falla que el plan debería prevenir.

## Enseñado en

La [lección de plan respaldado por evidencia](../../../phases/14-agent-engineering/44-plan-from-evidence/) cubre diseñar un plan para la interrupción y almacenarlo junto al trabajo.