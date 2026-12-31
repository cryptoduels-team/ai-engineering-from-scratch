---
id: two-users-two-workflows
title: Two users describe two different workflows
card: behavioral
kind: tradeoff
level: 2
roles: [forward-deployed-ai-engineer, applied-ai-engineer, ai-developer-relations-engineer]
rounds: [behavioral, customer]
tags: [workflow-discovery, variants, requirements]
minutes: 8
lessons: [phases/14-agent-engineering/48-discover-the-real-workflow]
manuals: []
practice: []
cheatsheet: [product-discovery]
related: [behavioral/evidence-ladder-for-workflows]
updated: 2026-11-03
---

Dos analistas senior del mismo equipo te muestran cómo triagian una transacción marcada. Sus pasos difieren en el orden, en las herramientas que abren y en a quién preguntan antes de actuar. Tu deadline permite un workflow en la primera versión. ¿Qué haces con el desacuerdo?

## Respuesta corta

Mantengo ambas variantes separadas hasta saber por qué difieren. La diferencia puede venir de roles distintos, niveles de riesgo distintos, un proceso legacy junto a uno actual, una diferencia de experiencia, o un desacuerdo real de política, y cada uno de eso lleva a un producto distinto. Un workflow promediado puede no describir a nadie, así que la primera versión apunta a propósito a una variante y nombra la otra como una brecha conocida.

## Respuesta completa

### Por qué no promediar

Dos personas pueden realizar workflows distintos por buenas razones. Fusionar sus pasos en un camino produce una secuencia que ninguno de los dos sigue. El asistente entonces falla en el primer handoff o excepción, que es donde estas features fallan más.

### Qué puede significar la diferencia

| Causa | Qué le dice al build |
|---|---|
| Roles distintos | Dos tipos de usuario, quizá dos outcome frames |
| Niveles de riesgo distintos | La rama es una característica, no ruido |
| Proceso legacy y actual | Una variante puede estar en retiro; confírmalo con el dueño |
| Diferencia de experiencia | El camino del experto puede ser el objetivo y el otro la brecha de entrenamiento |
| Desacuerdo de política | Se necesita una decisión humana antes de cualquier build |

### Cómo lo resuelvo

1. Registro ambas variantes como pasos ordenados con evidencia y el peldaño de esa evidencia.
2. Busco dónde empieza la rama y qué límite de autoridad cruza cada variante.
3. Le pregunto al dueño del proceso qué causa aplica; si es un desacuerdo de política, esa decisión va a un humano y el build espera por ella.
4. Elijo una variante para el primer slice por riesgo y frecuencia, y escribo la otra como un non-goal con la razón.

### Dónde se esconde la excepción

A menudo el paso "extra" de un analista es el camino de excepción que el otro dejó de notar. Pido un caso real donde el camino normal falló antes de llamar opcional a un paso.

## Preguntas de seguimiento

- **Nivel 2:** Un analista consulta a un supervisor antes de actuar y el otro no. ¿Qué es ese paso? Esperado: un límite de autoridad; el build debe respetarlo, y las dos variantes pueden diferir en nivel de riesgo o rol.
- **Nivel 2:** Solo puedes lanzar un camino. ¿Cómo eliges? Esperado: por el riesgo y la frecuencia de cada variante, con la otra registrada como brecha nombrada, no promediando.
- **Nivel 3:** El dueño dice que ambas están bien. ¿Qué registras? Esperado: que la política permite ambas, con la evidencia, para que el asistente no fuerce una sobre todos.
- **Nivel 3:** ¿Cómo evitas que la segunda variante desaparezca del plan? Esperado: escríbela como un non-goal con su razón y un punto de revisión, para que permanezca visible como una decisión en vez de una omisión.

## Respuestas equivocadas

- "Fusiona las dos en un proceso estándar." El workflow promediado puede no describir a nadie y se rompe en el handoff.
- "Sigue a la persona más senior." La seniority no es evidencia; la causa de la diferencia decide.
- "Trata los pasos extra como opcionales y saltarlos." El paso extra suele ser el camino de excepción que carga la mayor parte del riesgo.

## Enseñado en

La [lección de workflow discovery](../../../phases/14-agent-engineering/48-discover-the-real-workflow/) explica por qué el desacuerdo no debe promediarse y lista las causas detrás de las variantes.