---
id: locked-bounded-delegated
title: Write a specification that leaves judgment where it belongs
card: behavioral
kind: design
level: 3
roles: [agentic-ai-engineer, applied-ai-engineer, ai-evaluation-reliability-engineer]
rounds: [behavioral, design-review]
tags: [specification, decision-modes, proof, invariants]
minutes: 12
lessons: [phases/14-agent-engineering/51-write-specifications-that-preserve-judgment]
manuals: []
practice: []
cheatsheet: [agent-planning, delegation-feedback]
related: [behavioral/agent-decides-alone, behavioral/plan-you-would-reject]
updated: 2026-11-03
---

Entregas una tarea a un coding agent, o a un ingeniero nuevo, para agregar un paso de diagnóstico de solo lectura a una herramienta de incidentes. La última vez el brief eran dos frases y el resultado adivinó el sistema. La vez anterior, el brief era un diseño de doce páginas y el resultado transcribió un error de él. ¿Cómo escribes esta?

## Respuesta corta

Escribo un contrato ejecutable con seis superficies: el resultado, los invariantes que deben cumplirse siempre, ejemplos concretos, non-goals, una política de decisiones y la prueba requerida antes de la finalización. Cada decisión está marcada como locked, bounded o delegated según su consecuencia y reversibilidad. El límite de escritura a producción es locked, el presupuesto de tiempo de la fuente de datos es bounded, y la estructura local y los nombres son delegated con una explicación requerida.

## Respuesta completa

### Dos extremos malos

Una tarea subespecificada hace que quien construye adivine el sistema. Una tarea sobrespecificada hace que transcriba un diseño que puede estar equivocado. El medio útil fija invariantes y evidencia y deja abiertas las elecciones reversibles.

### Las seis superficies

| Superficie | Propósito |
|---|---|
| Outcome | El resultado observable |
| Invariants | Condiciones que deben permanecer verdaderas siempre |
| Examples | Casos concretos que muestran la intención |
| Non-goals | Comportamiento adyacente excluido a propósito |
| Decision policy | Qué elecciones son locked, bounded o delegated |
| Proof | Evidencia requerida antes de la finalización |

### Tres modos de decisión

- Locked: quien construye no debe elegir. Compatibilidad pública, autoridad, seguridad, costo irreversible, compromisos de producto.
- Bounded: quien construye puede elegir dentro de límites explícitos. Presupuestos de búsqueda, conteos de reintento, dependencias permitidas, una familia de interfaces conocida.
- Delegated: quien construye es dueño de la elección y la explica. Estructura local, nombres, refactors reversibles, detalle de implementación.

"La implementación puede usar cualquier fuente de solo lectura que responda dentro del presupuesto de tiempo" no es vago. Es una decisión delegated con un límite y una prueba.

### Los ejemplos comprimen la intención

"Útil", "robusto" y "listo para producción" no son ejecutables. Un conjunto pequeño de casos normales, de borde, de falla y prohibidos le da a quien construye y a quien verifica el mismo objetivo. Los ejemplos no reemplazan a los invariantes; un caso que pasa no puede probar una regla universal de seguridad.

### La prueba coincide con la afirmación

Un unit test prueba un contrato de función local. Un wire test prueba serialización y transporte. Un journey en el navegador prueba una ruta de interfaz. Un conjunto de replays prueba comportamiento sobre casos representativos. Un registro de auditoría prueba que los límites de autoridad se sostuvieron. No acepto una capa inferior como prueba de una afirmación de capa superior.

## Preguntas de seguimiento

- **Nivel 3:** Alguien mueve la decisión de escritura a producción de locked a delegated. El esquema la acepta. ¿Por qué sigue estando mal? Esperado: el esquema revisa la forma, no el riesgo de producto; una escritura a producción es irreversible y cambia autoridad, así que permanece locked.
- **Nivel 3:** Un conteo de reintentos se fija a un número en el brief. ¿Eso es locked o bounded? Esperado: bounded es el mejor modo; quien construye puede elegir dentro de un rango enunciado y el rango lleva la razón.
- **Nivel 4:** Tres instrucciones de implementación describen el mismo comportamiento. ¿Con qué las reemplazas? Esperado: un invariante y dos ejemplos, para que la intención sobreviva a un cambio de implementación.
- **Nivel 4:** ¿Por qué registras la razón detrás de cada elección locked? Esperado: para que un equipo posterior pueda revisarla cuando cambie la evidencia, sin arqueología por hilos viejos.

## Respuestas equivocadas

- "Especifica cada paso para que nada pueda salir mal." Un guion paso a paso transcribe los errores del autor y elimina el juicio que los atrapa.
- "Da el objetivo y confía en quien construye." Sin invariantes y prueba, quien construye adivina el sistema y el resultado no se puede verificar.
- "Un unit test que pasa prueba que la feature funciona." Un unit test prueba un contrato local, no una ruta de interfaz ni un límite de autoridad.

## Enseñado en

La [lección de especificación](../../../phases/14-agent-engineering/51-write-specifications-that-preserve-judgment/) da las seis superficies, los tres modos de decisión y la regla de que la prueba debe coincidir con la afirmación.