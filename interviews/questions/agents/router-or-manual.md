---
id: router-or-manual
title: A short router or a long manual for the agent
card: agents
kind: tradeoff
level: 2
roles: [agentic-ai-engineer, ai-developer-relations-engineer, forward-deployed-ai-engineer]
rounds: [design-review, ml-breadth]
tags: [agents-md, router, progressive-disclosure, instructions, context-budget]
minutes: 10
lessons: [phases/14-agent-engineering/32-minimal-agent-workbench, phases/14-agent-engineering/33-instructions-as-executable-constraints]
manuals: []
practice: []
cheatsheet: [agent-workbench-ops, coding-agents]
related: [agents/seven-surfaces-one-symptom-each]
updated: 2026-11-03
---

Un repo tiene un archivo de instrucciones de 3000 líneas para su coding agent. El agent sigue la mitad más o menos. Un ingeniero quiere cortarlo a una página. Otro dice que cada línea vino de un incidente y que nada puede irse. ¿Cómo lo resuelves?

## Respuesta corta

Ambos tienen razón en algo, y la respuesta es un set de archivos en capas, no un archivo más corto. Mantén un router raíz de menos de 50 líneas que contenga solo punteros y las pocas reglas duras. Mueve las reglas a un archivo de reglas con una pantalla por categoría, y mueve la profundidad a documentos de tema que el agent carga solo cuando una tarea los toca. Cada regla se queda, y el agent llega a cualquier regla en a lo sumo dos saltos.

## Respuesta completa

### Por qué falla el archivo largo

El modelo carga el archivo, lee la primera pantalla, se queda sin presupuesto de atención, y actúa sobre una fracción de lo que se le dijo. Un manual largo falla por la misma razón que falla un documento de onboarding de cuarenta páginas. El lector lo escanea una vez y nunca vuelve a la parte que importaba. Los manuales largos se ignoran. Los routers cortos se siguen.

### Los tres niveles

| Nivel | Vive en | Se lee cuando | Tamaño |
|---|---|---|---|
| Router | el archivo de instrucciones raíz | Cada sesión | Bajo unas 50 líneas |
| Reglas | `docs/agent-rules.md` | Cada sesión, al arrancar | Una pantalla por categoría |
| Docs de tema | `docs/<topic>.md` | Solo cuando la tarea toca ese tema | Tan profundos como se necesite |

El router apunta al state file, al tablero de tareas, a las reglas y al comando de verificación. Enlaza cada documento de tema por path, no por descripción.

### Dos pruebas que lo mantienen honesto

- **Alcanzabilidad.** El agent llega a cualquier regla en a lo sumo dos saltos desde el router. Un puntero que ya no resuelve es peor que una regla faltante, así que un link roto en el router es en sí una violación de arranque.
- **Frescura.** El router es lo bastante corto para que un revisor lo vuelva a leer en cada pull request. Eso es lo único que evita que crezca de nuevo hasta convertirse en manual.

### Qué rechazar mientras recortas

La lección lista anti-patterns que parecen cobertura. Instrucciones conflicting hacen que el agent pase silenciosamente de preguntar a adivinar; una medición puso la tasa de resolve en 48.8 por ciento con instrucciones claras y 28 por ciento con conflicting. Una regla de estilo sin comando de lint deja que el agent invente el cumplimiento, así que empareja cada regla de estilo con su comando. Empieza con comandos y termina con estilo. Escribe para el agent, no para un lector humano, porque la terseness ahorra contexto.

### Archivos anidados

Los repos grandes mantienen un router por subcomponente. Las herramientas caminan desde el archivo de trabajo hasta la raíz y concatenan cada router que encuentran, así que un archivo de subdirectorio extiende el archivo raíz. Un repositorio grande en la lección lleva 88 de ellos. Las mediciones de la lección sitúan los mejores archivos en un salto de calidad igual a un upgrade de modelo, y los peores archivos por debajo de no tener archivo ninguno.

## Preguntas de seguimiento

- **Nivel 2:** El equipo mantiene una regla en el router porque es importante. ¿Cuál es la prueba de si pertenece ahí? Esperado: el router contiene punteros y las pocas reglas duras que aplican a cada sesión, y cualquier cosa que aplique a un tipo de tarea va en un documento de tema.
- **Nivel 2:** ¿Cómo mantienes una única fuente de verdad cuando el equipo usa varios coding agents? Esperado: un archivo raíz y symlinks con los nombres que cada tool espera, para que cada tool lea el mismo texto.
- **Nivel 3:** ¿Qué comprueba un lint del workbench? Esperado: que el router esté bajo el presupuesto de líneas, que cada path que referencia exista, y que no dos reglas se conflicts.
- **Nivel 3:** ¿Por qué la lección ubica un link muerto por debajo de una regla que nunca se escribió? Esperado: el agent confía en el router, sigue el puntero, no encuentra nada, y procede como si la regla no existiera, mientras que una regla faltante al menos no deja una falsa promesa.

## Respuestas equivocadas

- "Corta el archivo a una página y borra el resto." Las reglas vinieron de incidentes, y borrarlas repite los incidentes, así que muévelas a niveles en vez de borrarlas.
- "Mantén el archivo largo, y dile al agent que lo lea todo." El modelo tiene un presupuesto de atención, y una instrucción de leer todo no cambia cuánto actúa sobre él.
- "Pon el archivo en el prompt de sistema para que siempre esté en contexto." Estar en contexto no es el problema; actuar sobre ello sí, y un router corto con punteros se sigue donde un bloque largo no.

## Enseñado en

La [lección del workbench mínimo](../../../phases/14-agent-engineering/32-minimal-agent-workbench/) hace del router uno de tres archivos, y la [lección de constraints ejecutables](../../../phases/14-agent-engineering/33-instructions-as-executable-constraints/) da los niveles y las dos pruebas.