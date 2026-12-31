---
id: two-workers-return-different-facts
title: Two workers returned different facts, the report shows one
card: multi-agent
kind: debug
level: 3
roles: [agentic-ai-engineer, ai-evaluation-reliability-engineer]
rounds: [debugging, design-review]
tags: [synthesis-conflict, supervisor, provenance, worker-timeout, scope]
minutes: 12
lessons: [phases/16-multi-agent-and-swarms/05-supervisor-orchestrator-pattern]
manuals: []
practice: []
cheatsheet: [multi-agent, research-agent-pipeline]
related: [multi-agent/why-a-fresh-context-wins]
updated: 2026-11-03
---

En un sistema de investigación de lead-and-workers, dos workers respondieron sub-preguntas solapadas con números que se contradicen. El reporte final contiene uno de los números y ninguna mención del otro. El usuario encontró el segundo número en una fuente y pregunta por qué el reporte lo escondió. ¿Dónde falló el sistema, y qué cambias?

## Respuesta corta

El lead resolvió un conflicto de síntesis escogiendo un lado en silencio, lo cual la lección llama el peor fallo de este patrón, porque el usuario nunca aprende que ocurrió un desacuerdo. Dos causas aguas abajo lo hicieron probable: la descomposición le dio a dos workers el mismo terreno, y ningún worker tenía un scope que lo impidiera derivar al territorio del otro. El arreglo es un lead que detecta contradicción entre las salidas de los workers y o bien re-pregunta con una pregunta más estrecha o escribe el desacuerdo en la respuesta, más procedencia en cada claim sintetizado.

## Respuesta completa

### Tres modos de fallo del patrón

| Fallo | Qué pasó aquí |
|---|---|
| El lead alucina el plan | Las sub-preguntas se solaparon, así que dos workers investigaron el mismo hecho |
| Los workers sobreexploran | Un worker sin frontera de scope derivó pasado su pregunta hacia la de otro |
| Conflicto de síntesis | Llegaron dos hechos contradictorios, y el lead escogió uno sin nota |

El tercero es el que vio el usuario. Los dos primeros lo hicieron pasar.

### Detecta el conflicto sin un modelo

La lección pregunta cómo detectar contradicción sin una llamada a modelo. Canonicaliza los claims: extrae cada número con su unidad y la entidad que describe, asígnale una llave por sub-pregunta, y compara. Dos valores distintos bajo una llave son un conflicto. Para claims no numéricos, marca una llave solo cuando los dos workers afirman claims diferentes. Diferentes fuentes citadas por sí solas no son un conflicto. Deja que el lead maneje una llave marcada.

### Qué hace el lead con un conflicto

1. **Re-pregunta.** Genera un worker sobre una pregunta más apretada apuntando al desacuerdo, lo cual agrega una ronda.
2. **Exponlo.** Escribe ambos valores en la respuesta con sus fuentes y di que discrepan.
3. **Nunca escojas en silencio.** Un valor escogido sin nota es el fallo del enunciado.

### Previene el solape

Descompón lo amplio primero y estrecha después, y dale a cada worker un scope explícito en su prompt: la sub-pregunta, qué está fuera de scope, y las fuentes a preferir. Agrega un tiempo de espera de worker de unas dos veces el runtime mediano y un tope de tokens por worker, de modo que un worker que deambula se corta y el lead lo re-genera con una pregunta más estrecha o procede sin él.

### Procedencia en la síntesis

Cada claim de la respuesta final lleva al worker y la fuente de la que vino. Eso hace imposible el segundo número escondido, porque un claim con dos fuentes muestra dos valores, y hace del post-mortem una lectura del trace en vez de una suposición.

## Seguimientos

- **Nivel 3:** ¿Por qué una elección silenciosa es peor que una elección equivocada con nota? Esperado: un desacuerdo anotado le permite al lector revisar las fuentes, mientras que una elección silenciosa presenta un hecho no resuelto como zanjado.
- **Nivel 3:** El re-pregunta agrega una ronda y el objetivo de latencia está apretado. ¿Qué haces? Esperado: expón el desacuerdo en la respuesta en vez de re-preguntar, y registra la llave para una ejecución posterior.
- **Nivel 4:** ¿Cómo pruebas el detector de conflictos? Esperado: aliméntalo con salidas de workers con una contradicción plantada en una llave y valores coincidentes en otras, y afirma que exactamente esa llave queda marcada.
- **Nivel 4:** Los dos workers coinciden y están ambos equivocados. ¿Qué atrapa eso? Esperado: nada en el lead, porque el acuerdo no es correctitud, así que un verifier independiente con su propio acceso a fuentes tiene que revisar el claim.

## Respuestas incorrectas

- "Agrega una regla al prompt del lead que diga tener cuidado con los números." El lead no sabía que existía un conflicto, y un prompt no compara outputs de workers.
- "Confía en el worker con mayor confianza." La confianza no es correctitud, y el usuario aun nunca aprende que ocurrió un desacuerdo.
- "Corre tres workers por sub-pregunta y toma la mayoría." Una mayoría puede equivocarse junto, triplica el costo, y el solape que causó el conflicto se queda en el plan.

## Enseñado en

La [lección del patrón supervisor](../../../phases/16-multi-agent-and-swarms/05-supervisor-orchestrator-pattern/) nombra el conflicto de síntesis y el timeout y el tope de tokens del worker.