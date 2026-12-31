---
id: agent-decides-alone
title: Decide which choices an agent may make alone
card: behavioral
kind: tradeoff
level: 4
roles: [agentic-ai-engineer, applied-ai-engineer, ai-evaluation-reliability-engineer]
rounds: [behavioral, design-review]
tags: [autonomy, authority, decision-modes, delegation]
minutes: 12
lessons: [phases/14-agent-engineering/45-delegate-with-isolation, phases/14-agent-engineering/51-write-specifications-that-preserve-judgment]
manuals: []
practice: []
cheatsheet: [delegation-feedback, agent-planning]
related: [behavioral/locked-bounded-delegated, behavioral/split-that-only-looks-parallel]
updated: 2026-11-03
---

Tu organización quiere dejar que coding agents fusionen cambios sin un humano en el bucle para una clase de tareas. Te piden que escribas la política que dice qué decisiones puede tomar un agent por su cuenta. ¿Cómo trazas esa línea y cómo se mueve con el tiempo?

## Respuesta corta

La línea sigue la consecuencia y la reversibilidad, no la dificultad de la tarea. Un humano conserva las decisiones que cambian el comportamiento público, el riesgo, la autoridad o el costo irreversible; un agent es dueño de la investigación acotada, la implementación, la verificación y la revisión. Yo lo expreso como decisiones locked, bounded y delegated en cada contrato de tarea, y ensanchó el conjunto delegado solo donde la evidencia y el rollback son fuertes, lo que es autonomía calibrada y no un switch fijo.

## Respuesta completa

### Autonomía calibrada

El sistema concede libertad donde la evidencia y el rollback son fuertes, y exige un checkpoint donde la consecuencia es alta. Eso es una propiedad de cada decisión, así que la política se escribe por clase de decisión, no por tarea ni por modelo.

### Responsabilidades de la persona y del agente

| El humano conserva | El agent puede ser dueño |
|---|---|
| Cambios en el comportamiento público o la compatibilidad | Estructura local, nombres, refactors reversibles |
| Cambios en la postura de riesgo o seguridad | Investigación acotada que devuelve una tabla de hechos |
| Concesiones de autoridad o acceso | Implementación dentro de rutas exclusivas con prueba |
| Costo irreversible: migraciones, borrados, gasto | Verificación y revisión de solo lectura de artefactos terminados |

### Los tres modos lo hacen ejecutable

Cada decisión de un contrato de tarea es locked, bounded o delegated. Las decisiones locked llevan un checkpoint humano. Las decisiones bounded enuncian los límites, como una allowlist de dependencias o un rango de reintentos, y el agent propone dentro de ellos. Las decisiones delegated exigen que el agent explique la elección y pruebe el resultado. El modo se elige a partir de la consecuencia y la reversibilidad, y la razón queda registrada para que un equipo posterior pueda revisarla.

### Cómo se mueve la línea

La autonomía se expande con evidencia. Cuando una clase de decisiones delegated tiene una capa de prueba fuerte, un rollback limpio y una ventana sin incidentes, una decisión bounded puede volverse delegated. Cuando un incidente muestra un control faltante, el movimiento va en la dirección contraria hasta que el control exista. La política misma es un control con dueño y fecha de revisión.

### Lo que nunca se mueve

La prueba debe coincidir con la afirmación. Un unit test no prueba una ruta de interfaz pública, y el resumen de un agent no reemplaza leer la salida de la prueba. El integrador lee la prueba, no la historia.

## Preguntas de seguimiento

- **Nivel 3:** Un agent propone una dependencia fuera de la allowlist con un buen argumento. ¿Qué pasa? Esperado: la decisión bounded escala a un humano; el argumento es insumo de la decisión, no un permiso.
- **Nivel 4:** ¿Cómo ensanchas la autonomía de una clase de decisiones de forma segura? Esperado: muestra la capa de prueba, el rollback y una ventana sin incidentes de esa clase, luego cambia el modo y registra la evidencia y el revisor.
- **Nivel 4:** ¿Qué evidencia te haría estrechar de nuevo la autonomía? Esperado: un incidente que un control de nivel inferior no haya atrapado, lo que muestra que la capa de prueba era más débil de lo que la política asumía.

## Respuestas equivocadas

- "Deja que el agent decida las tareas fáciles y quédate con las difíciles." La dificultad no es el eje; un borrado trivial puede ser irreversible y un refactor difícil puede ser reversible.
- "La autonomía es un único ajuste por equipo." Cada clase de decisión tiene su propia consecuencia y reversibilidad, así que un switch único está mal en ambas direcciones.
- "Una suite de tests en verde basta para fusionar cualquier cosa." La suite prueba contratos locales; el comportamiento público, la autoridad y el costo irreversible necesitan su propia prueba y un checkpoint humano.

## Enseñado en

La [lección de delegación](../../../phases/14-agent-engineering/45-delegate-with-isolation/) define la autonomía calibrada y la [lección de especificación](../../../phases/14-agent-engineering/51-write-specifications-that-preserve-judgment/) da los tres modos de decisión.