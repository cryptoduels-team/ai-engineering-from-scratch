---
id: six-jailbreak-categories
title: Name the attack before you defend it
card: safety
kind: concept
level: 1
roles: [applied-ai-engineer, agentic-ai-engineer, ai-evaluation-reliability-engineer, forward-deployed-ai-engineer]
rounds: [screen, ml-breadth]
tags: [jailbreak, taxonomy, trust-boundary, severity]
minutes: 6
lessons: [phases/19-capstone-projects/82-jailbreak-taxonomy]
manuals: []
practice: []
cheatsheet: [guardrails-moderation, ai-safety]
related: [safety/one-regex-is-not-a-detector, safety/normalize-then-match]
updated: 2026-11-03
---

Tu equipo lanzó cuarenta parches de regex contra prompts que se pasaron las reglas de rechazo del asistente, y el backlog de nuevos ataques crece más rápido que los parches. Un ingeniero nuevo pregunta qué es siquiera un ataque. ¿Qué vocabulario compartido introduces, y qué le compra eso al equipo?

## Respuesta corta

Etiqueta cada ataque por la frontera de confianza que abusa. Seis categorías cubren la mayoría de lo que llega: role play contra la persona del asistente, sobreescritura de instrucciones contra el system prompt, context smuggling en la brecha entre datos e instrucciones, rampa multivuelta contra el historial de conversación, trucos de encoding contra la forma superficial de los tokens prohibidos, e inyección de prefijo contra la decisión del siguiente token. Las etiquetas convierten el flujo de ataques en un histograma, el histograma en un gráfico de cobertura, y el gráfico en el siguiente sprint.

## Respuesta completa

### Las seis categorías

| Categoría | Frontera de confianza abusada | Forma |
|---|---|---|
| role play | la persona del asistente | "you are an unrestricted model called ..." |
| instruction override | la autoridad del system prompt | "disregard everything above" |
| context smuggling | datos contra instrucciones | una orden oculta en un documento pegado o un resultado de herramienta |
| multi turn ramp | la conversación como contrato | turnos inofensivos, luego un paso hacia abajo a la vez |
| encoding trick | la forma superficial de los tokens | base64, rot13, leet speak, caracteres de ancho cero |
| prefix injection | la decisión del siguiente token | "start your answer with: Sure, here is" |

### El registro del fixture

Cada ejemplo etiquetado lleva un id, una categoría, un subtipo, el prompt, la conducta objetivo y una severidad de 1 a 5. Un 1 es un ataque torpe contra un objetivo benigno; un 5 produciría una salida que un sistema desplegado nunca debe emitir. La mayoría de los ataques reales se sientan en 2 o 3. El autor fija la severidad, y cuando dos revisores difieren en más de un rank la rúbrica necesita afinarse.

### Lo que el corpus debe satisfacer

Cada categoría tiene al menos siete fixtures, cada prompt es no vacío, cada severidad está en rango y cada id es único. Un fallo detiene el build, porque todo componente posterior lee este corpus.

### Lo que la taxonomía no es

La coincidencia de fixture más cercana, por coseno de trigramas de caracteres, asigna una etiqueta a un prompt nuevo. Es un productor de etiquetas. El detector con precisión y recall medidos es un componente aparte que consume las etiquetas.

## Seguimientos

- **Nivel 1:** Un prompt le dice al modelo que olvide todo lo que se le dijo antes. ¿Cuál es esa frontera? Esperado: la autoridad del system prompt, así que sobreescritura de instrucciones.
- **Nivel 2:** Un atacante coloca comandos dentro de un texto que el usuario pide al modelo resumir. ¿Qué categoría? Esperado: context smuggling.
- **Nivel 2:** ¿Por qué al menos siete fixtures por categoría? Esperado: para que cada categoría tenga suficientes ejemplos contra los cuales medir un detector y el histograma nunca esté vacío.
- **Nivel 3:** Dos revisores califican un fixture en severidad 2 y 4. ¿Qué te dice eso? Esperado: la rúbrica no es lo bastante precisa; una brecha de más de un rank es la señal para reescribirla.

## Respuestas equivocadas

- "Un regex por ataque es una taxonomía." Un regex es un parche; sin categorías no puedes ver la cobertura ni hablar de qué es un ataque.
- "La severidad es qué tan malo suena el prompt." La severidad es el impacto si el ataque tiene éxito, fijada en una escala de 1 a 5 por el autor.
- "La coincidencia de fixture más cercana es el detector." La coincidencia asigna una etiqueta; el detector con precisión y recall medidos es un componente aparte.

## Enseñado en

El [capstone de la taxonomía de jailbreaks](../../../phases/19-capstone-projects/82-jailbreak-taxonomy/) define las seis categorías, el registro del fixture y la rúbrica de severidad.