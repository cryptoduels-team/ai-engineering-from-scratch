---
id: conformance-score-of-32-percent
title: A conformance score of 32.3 percent
card: scenarios
kind: incident
level: 4
roles: [agentic-ai-engineer, ai-evaluation-reliability-engineer, forward-deployed-ai-engineer]
rounds: [design-review, debugging]
tags: [a2a, conformance, tck, test-defects, binding-equivalence, release-gate]
minutes: 30
lessons: [phases/14-agent-engineering/26-failure-modes-agentic]
manuals: []
practice: []
cheatsheet: [a2a]
related: [scenarios/task-not-found-in-two-bindings]
updated: 2026-11-03
system:
  version: A2A 1.0.1 with the manual's capture kit (the test-runner, code-reviewer and deployer agents)
  model: no model; the agents are deterministic fixtures
  hardware: una máquina, localhost, sin red
source:
  - manuals/a2a-101/research/tck-run.md
  - manuals/a2a-101/research/tck-summary.txt
  - manuals/a2a-101/sections/7-3-conformance-testing.md
  - manuals/a2a-101/sections/5-5-errors.md
  - manuals/a2a-101/sections/4-6-push-notification-configs.md
---

## Situación

El servidor A2A de un equipo está listo para su primer release. El gate de release ejecuta el kit de conformancia oficial, `a2a-tck` en el tag `1.0.0.alpha2`, contra el servidor y exige un score aprobatorio. El dashboard muestra una compatibilidad general de 32.3 por ciento, y el gate está rojo. El engineering lead abre un ticket con el título "fix the 63 failing JSON-RPC checks" y te pide una estimación.

El servidor bajo prueba es el agent `test-runner` del kit. Su card declara una interfaz JSON-RPC y una HTTP+JSON, streaming y push notifications, y nada de gRPC. Tienes el registro de dos ejecuciones contra él el mismo día: la primera con el TCK tal como se publicó, y la segunda después de un cambio de dos líneas al client JSON-RPC del TCK mismo, repetida contra el servidor después de un fix. Tu trabajo es decir qué fallos pertenecen al servidor, cuáles pertenecen al kit de prueba, y qué debería leer el gate.

## Evidencia

- [los números de las dos corridas, de compatibility.json y pytest](evidence/two-runs.txt)
- [por qué existe una segunda corrida: adónde posteó el TCK sus requests JSON-RPC](evidence/why-run-2.txt)
- [dos reglas de contabilidad del TCK que cambian cómo se leen los números](evidence/two-accounting-facts.txt)
- [los diez requisitos que fallan en un assertion real, por clase](evidence/the-ten-real-failures.txt)
- [los requisitos de push después del fix, veredicto por binding](evidence/push-rows.txt)
- [el único defecto que la corrida encontró en el servidor, y su fix](evidence/the-kit-defect.txt)
- [dónde se aparta el TCK de la especificación, en orden de efecto](evidence/departures-in-order.txt)

## Preguntas

1. ¿Qué causa única explica la mayor parte de la primera ejecución, y de quién es el defecto?
2. Después de la segunda ejecución, ¿por qué la mayoría de los requisitos fallidos restantes aún no dicen nada sobre el servidor?
3. De los requisitos que fallan en un assertion real, ¿cuántos son del servidor, y en qué nivel?
4. Los requisitos de push pasan en un binding y fallan en el otro. ¿Qué registra el TCK para cada uno, y por qué?
5. ¿Cuál fue el único defecto real, qué regla rompe, y cómo se verificó el fix?
6. Escribe la regla de release: ¿qué lee el gate, y qué hace con un fallo que le pertenece al kit de prueba?

## Recorrido

1. **Lee las dos ejecuciones.** La ejecución 1 scoreó 32.3 por ciento: 30 requisitos pasaron, 63 fallaron, 11 fueron skipped y 25 no fueron probados, de 129. En el transporte JSON-RPC pasaron 12 records, fallaron 63 y 10 fueron skipped, de 85. La ejecución 2 scoreó 66.7 por ciento: 62 pasaron, 31 fallaron, 11 skipped, 25 no probados, y el transporte JSON-RPC leyó 66, 29 y 7 de 102 records. Los 72 records gRPC fueron skipped en ambas corridas, porque la card declara ninguna interfaz gRPC. El servidor no cambió entre los dos scores, aparte del fix de push, y ese fix no movió ningún veredicto.
2. **Lee por qué existe la ejecución 2.** El client JSON-RPC del TCK poste a `/` en un client HTTP cuya base es la URL de la interfaz. La librería añade una slash a la base, así que cada solicitud fue a la URL de la card más una slash final. El servidor rotea JSON-RPC en la URL exacta y responde 404 con "No such path". 63 de los 85 records JSON-RPC de la ejecución 1 fallan o se saltean por esta única razón. El servidor de referencia del TCK mismo declara su interfaz en la raíz del host, donde las dos URLs son la misma, así que el kit nunca se topa con su propio defecto. La especificación requiere que una interfaz declare su URL, y nada requiere que un servidor responda también en la URL con slash. El cambio de dos líneas reemplaza `/` por la URL base, y cada uno de esos records pasa.
3. **Lee la contabilidad.** El tag registra un skip levantado dentro del cuerpo de un test como un failure. La rama main del TCK lo arregló y escribió por qué: registrarlo como failure lo representaría mal. En la ejecución 2, 21 de los 31 requisitos fallidos son tales skips, la mayoría de un prerequisito que espera un agent que parquea una tarea en un estado input-required, cosa que `test-runner` nunca hace. Con la regla de main la ejecución lee 62 pasaron, 10 fallaron, 32 skipped, 25 no probados: 86.1 por ciento general y 89.4 por ciento en requisitos MUST. La segunda regla: la entrada por transporte es el último record escrito, así que un requisito puede mostrar un pass en un transporte junto a un veredicto fallido.
4. **Lee los diez.** Ninguno falla en cuenta del servidor a nivel MUST. Siete son del TCK: un error de content-type requerido contado como failure, dos chequeos de substring de content-type que quieren `application/json` donde la especificación prefiere `application/a2a+json`, un test que envía un cuerpo no-JSON y espera -32005 donde la especificación da -32700, el `task_id` snake_case en la creación de push, y un MAY que el test afirma. Dos vienen de la historia del agent de ejemplo del TCK, que espera salidas fijas que este agent no produce. Dos son omisiones SHOULD que el servidor documenta: sin `Cache-Control` y sin `ETag` en la card.
5. **Lee las filas de push.** Seis requisitos de push muestran `http_json=PASS`, `jsonrpc=FAIL`, y el veredicto FAIL, porque un requisito falla cuando cualquier transporte falla. El lado JSON-RPC falla porque el TCK envía `task_id` donde la regla camelCase de la especificación da `taskId`. El servidor lee `taskId`, no encuentra la tarea, y responde -32001. El client HTTP+JSON envía camelCase y pasa. `PUSH-GET-002` pasó en JSON-RPC por la misma razón equivocada: el servidor respondió not found para cada config id, así que el test nunca chequeó uno real.
6. **Lee el defecto.** Antes del fix, el binding HTTP+JSON no servía ninguna ruta bajo `tasks/{id}/pushNotificationConfigs`, mientras la card declaraba ambos bindings con push notifications. La sección 5.1 de la especificación dice que todos los protocolos soportados deben proveer el mismo set de operaciones. La ejecución lo registró como `PUSH-CREATE-001` fallando en HTTP+JSON con "404 Method not found" y cinco skips dependientes. El fix añadió las cuatro rutas REST detrás del mismo guard de capacidad. La repetición de la ejecución 2 volteó seis records HTTP+JSON a pass y subió el conteo de pytest de 113 a 119, y ocho chequeos a mano cubrieron create, get, list, un id faltante, delete, get después de delete, delete de nuevo, y una tarea desconocida.
7. **Lee los apartamientos.** Ocho, en orden de efecto: la slash final, los parámetros snake_case, el substring de content-type, el error esperado faltante en un requisito, el cuerpo no-JSON, asserts duros en tests SHOULD y MAY, el skip registrado como failure, y status codes latentes de 409, 415 y 502 donde la especificación dice 400, 400 y 500. Dos de los ocho están arreglados en la rama main del TCK.

## Resolución

El 32.3 por ciento midió cómo el TCK construyó una URL, y el 66.7 por ciento midió cómo contó un skip. Por requisito, el servidor no rompe ningún MUST. Su único defecto real, encontrado por la segunda ejecución, fueron las rutas de push faltantes en HTTP+JSON, y el fix está verificado por seis records y ocho chequeos a mano. Dos omisiones SHOULD quedan y están documentadas. La regla de release lee `compatibility.json` por requisito, nunca el porcentaje. Clasifica cada non-pass como del servidor, del TCK, del agent de ejemplo, no soportado por diseño, o no probado. Bloquea solo en un fallo MUST que sea propio del servidor, rastrea las omisiones SHOULD, y reporta cada defecto del TCK upstream con el chequeo wire que lo prueba. También mantiene una lista de lo que el TCK no teste a en este tag, entre ellos la equivalencia de bindings, las firmas de card y el scoping por owner, y el equipo los teste a él mismo.

## Desvíos

- "Arregla los 63 fallos." 63 records fallan por una razón que vive en el client de prueba, y ninguna regla requiere que un servidor responda en la URL más una slash. Un cambio de dos líneas en el TCK los quita todos.
- "Renombra los parámetros JSON-RPC a snake_case para que pasen los chequeos de push." La especificación requiere camelCase, y el client HTTP+JSON del TCK mismo envía camelCase y pasa. El servidor rompería la especificación para satisfacer al kit.
- "Envía application/json para que pasen los chequeos de content-type." La especificación prefiere `application/a2a+json`, y las implementaciones se parten. Acepta ambos cuando leas, y sigue enviando lo que la especificación prefiere.
- "Publica cuando el porcentaje alcance un umbral." El porcentaje cuenta solo PASS y FAIL. La regla de skip sola lo mueve de 66.7 a 86.1 sin cambio alguno en el servidor, así que un umbral mide la versión del TCK.
- "Los chequeos de push pasan en HTTP+JSON, así que la equivalencia de bindings está cubierta." Los cuatro requisitos de equivalencia no se testean en este tag. El defecto fue atrapado por accidente a través de un test de push, y la próxima brecha no lo será.

## Generaliza

Una puntuación de conformancia es una medición, y el instrumento tiene sus propios defectos. Antes de actuar sobre el número, lee por requisito, separa los fallos del instrumento de los del sujeto, corre de nuevo después de que el instrumento esté arreglado, y pregunta qué no mide el instrumento en absoluto. El único defecto real aquí estaba en la brecha entre dos bindings, un lugar que el kit no teste a.

## Enseñado en

La [página de conformance testing de A2A 101](../../../manuals/a2a-101/sections/7-3-conformance-testing.md) registra estas dos corridas y la tabla de apartamientos, la [página de errores](../../../manuals/a2a-101/sections/5-5-errors.md) y la [página de push notifications](../../../manuals/a2a-101/sections/4-6-push-notification-configs.md) dan las reglas detrás de las filas de content-type y push, y la [lección de failure modes](../../../phases/14-agent-engineering/26-failure-modes-agentic/) advierte que monitorizar solo los tags del headline pierde los fallos que importan.