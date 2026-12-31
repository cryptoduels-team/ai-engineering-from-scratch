---
id: the-agent-ignores-a-written-rule
title: The rule is in the repo, and the agent keeps breaking it
card: agents
kind: debug
level: 3
roles: [agentic-ai-engineer, forward-deployed-ai-engineer, ai-evaluation-reliability-engineer]
rounds: [debugging, design-review]
tags: [agent-rules, reachability, conflicting-instructions, aspirational-rule, router]
minutes: 12
lessons: [phases/14-agent-engineering/33-instructions-as-executable-constraints, phases/14-agent-engineering/32-minimal-agent-workbench]
manuals: []
practice: []
cheatsheet: [agent-workbench-ops, coding-agents]
related: [agents/router-or-manual, agents/rules-the-workbench-can-check]
updated: 2026-11-03
---

Una regla dice que ningún archivo de migración puede cambiar sin una aprobación. Vive en `docs/database.md`, que `docs/architecture.md` enlaza, que el archivo de instrucciones de nivel superior enlaza. El archivo raíz también dice usar siempre el ORM, mientras que el documento de base de datos dice escribir SQL crudo en las migraciones. El agent cambió una migración dos veces esta semana sin preguntar. Encuentra las causas y arréglalas en orden.

## Respuesta corta

Hay tres causas independientes, y cualquiera de ellas basta. La regla está a tres saltos del router, más allá del límite de alcanzabilidad de dos saltos, así que el agent nunca la carga, y es prosa sin comprobación, así que nada se niega a la escritura aunque el agent la lea. Y el archivo raíz conflictúa con el documento de base de datos, y las instrucciones conflicting mueven silenciosamente a un agent de preguntar a adivinar. Arregla primero el alcance, haz de la regla una regla de categoría approval con una comprobación de severidad block, y elimina el conflicto.

## Respuesta completa

### Causa uno: alcanzabilidad

El agent debería llegar a cualquier regla en a lo sumo dos saltos desde el router. Esta regla necesita tres. El router debe enlazar cada documento de tema por path, así que `docs/database.md` pertenece al router, y la regla en sí pertenece a `docs/agent-rules.md`, que el agent lee en cada arranque. Un puntero que no resuelve es una falla peor que una regla faltante, así que comprueba que cada path en el router exista, y haz de un link roto una violación de arranque.

### Causa dos: una regla aspiracional

"No cambies migraciones sin aprobación" es un deseo hasta que existe una comprobación. Reescríbela como una regla de categoría approval con un slug, una descripción de una línea, un `check` que compare el diff contra `migrations/**` y busque un registro de aprobación, y severidad `block`. El runtime se niega en block. El verificador lo reporta. Un override necesita una firma humana en el log de auditoría.

### Causa tres: instrucciones conflicting

El archivo raíz exige el ORM en todas partes. El documento de base de datos exige SQL crudo dentro de los archivos de migración. El agent no puede satisfacer ambas, y el efecto medido de las instrucciones conflicting es un cambio silencioso de un modo interactivo, donde el agent pregunta, a un modo greedy, donde adivina. Una medición en la lección puso la tasa de resolve en 48.8 por ciento sin el conflicto y 28 por ciento con él. Un agent en modo greedy no pide aprobación. Numera las prioridades en vez de apilarlas planas, o acota la regla del ORM al código de aplicación y la regla del SQL a las migraciones para que ya no se solapen.

### El orden

1. Mueve la regla al archivo de reglas y enlaza el documento de base de datos desde el router. Ahora el agent la lee.
2. Agrega la comprobación y la severidad. Ahora el runtime se niega.
3. Resuelve el conflicto. Ahora el agent pregunta en vez de adivinar.
4. Agrega un lint del workbench que falle cuando el router exceda su presupuesto de líneas o referencie un archivo faltante, para que la regresión no pueda volver.

### Pruébalo

Corre el verificador sobre las dos ejecuciones de esta semana. El reporte de la regla debe mostrar la regla de aprobación fallando en ambas, con severidad block. Luego corre el agent en una tarea que toque una migración y confirma que abre una solicitud de aprobación antes de la escritura.

## Preguntas de seguimiento

- **Nivel 3:** ¿Por qué ayuda aquí un archivo raíz más corto? Esperado: un router corto se lee completo en cada sesión y en cada revisión de pull request, así que un puntero al documento de base de datos se mantiene al día y alcanzable.
- **Nivel 3:** El equipo quiere mantener la regla en el documento de base de datos porque ahí está el contexto. ¿Qué haces? Esperado: mantén la explicación ahí, pon la regla y su comprobación en el archivo de reglas, y enlaza ambos desde el router, para que la regla esté a dos saltos y aún tenga su contexto.
- **Nivel 4:** ¿Cómo encontrarías dos reglas que se contradicen antes de un incidente? Esperado: un lint que marque dos reglas cuyos scopes se solapan con verbos distintos, y un hábito de revisión de numerar prioridades en el router.
- **Nivel 4:** El verificador pasa en CI, y el agent aún edita una migración en una sesión live. ¿Dónde está el hueco? Esperado: el verificador corre a posteriori, así que la misma comprobación debe correr también como hook pre-tool en el runtime, donde puede negarse a la escritura antes de que ocurra.

## Respuestas equivocadas

- "Agrega la regla al prompt de sistema en mayúsculas." La énfasis no agrega una comprobación, y el conflicto en el router aún empuja al agent a adivinar.
- "El modelo está ignorando las instrucciones, así que cambia de modelo." La regla era inalcanzable, incomprobable y contradictoria, y un modelo distinto encuentra los mismos tres problemas.
- "Borra la regla del ORM, ya que causó el conflicto." La regla del ORM es correcta para el código de aplicación, así que acótalala en vez de borrarla.

## Enseñado en

La [lección de constraints ejecutables](../../../phases/14-agent-engineering/33-instructions-as-executable-constraints/) fija la regla de dos saltos y las cinco categorías, y la [lección del workbench mínimo](../../../phases/14-agent-engineering/32-minimal-agent-workbench/) mide el costo de instrucciones que se contradicen.