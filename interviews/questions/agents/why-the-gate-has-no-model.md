---
id: why-the-gate-has-no-model
title: Why the verification gate has no model in it
card: agents
kind: concept
level: 3
roles: [agentic-ai-engineer, ai-evaluation-reliability-engineer]
rounds: [design-review, ml-depth]
tags: [verification-gate, deterministic, llm-judge, override-log, defense-in-depth]
minutes: 10
lessons: [phases/14-agent-engineering/38-verification-gates]
manuals: []
practice: []
cheatsheet: [agent-workbench-ops, eval-driven-agents]
related: [agents/tests-passed-but-nothing-ran, agents/rules-the-workbench-can-check]
updated: 2026-11-03
---

Una propuesta reemplaza el script que decide si una tarea de agent está done con un juez modelo. El argumento es que un juez lee el diff, entiende la intención, y atrapa más de lo que atrapa un script. Argumenta a favor o en contra, y di dónde sí belongs un juez.

## Respuesta corta

En contra. El gate responde una sola pregunta, ¿está completa esta tarea?, y ese veredicto debe ser el mismo para los mismos artefactos cada vez, en control de versiones, en CI, sin forma de que el agent discuta con él. Un juez modelo da una respuesta distinta en un día distinto y puede ser persuadido de dar un pass. Un juez belongs del lado de la revisión, donde la pregunta es cualitativa: ¿el código es legible, seguro y sigue el estilo?

## Respuesta completa

### Lo que el gate lee y decide

| Comprobación | Fuente | Severidad |
|---|---|---|
| Cada comando de aceptación corrió | feedback records | block |
| Cada comando de aceptación salió con cero | feedback records | block |
| Ninguna escritura a una ruta prohibida | scope report | block |
| Ninguna escritura off-scope | scope report | block o warn |
| Cada regla de severidad block pasó | rule report | block |
| Ningún exit code nulo | feedback records | block |
| Los archivos tocados coinciden con los globs permitidos | ambos | warn |

Un warn anota el veredicto. Un block previene `passed: true`. Cada comprobación es una comparación entre artefactos que el agent ya produjo. No se necesita juicio, así que no se necesita juez.

### Por qué el determinismo es la purpose

Tres formas de falla dominan el trabajo de agent: "se ve bien", "tests pasaron" sin registro, y una aceptación leída con laxitud suficiente para significar cualquier cosa. Un juez modelo está sujeto a las tres. Lee el diff y decide que se ve bien. Lee el transcript y cree la afirmación. Interpreta la línea de aceptación con generosidad. El script no puede hacer nada de eso, porque nunca lee prosa. La lección empareja los dos tipos de señal: las comprobaciones verificables como tests, comprobaciones de schema y exit codes responden si el código resolvió el problema, y los jueces de rúbrica responden si es legible y sigue el estilo. Mezclarlos colapsa la señal.

### Los overrides son humanos y firmados

Un block no puede ser overroneado por el agent. Un humano puede overronearlo, y el override escribe una fila con el código del hallazgo, una razón, el usuario que firma y el commit actual en un log de auditoría que git rastrea. El runtime se niega a un override sin firma. Esa es la línea entre una política de override y un teatro de override.

### Un reporte, varias capas

El gate escribe un `verification_report.json` por tarea bajo un path, y CI lee el mismo path. Alrededor hay otras capas deterministas: un hook de pre-commit, un CI status check, un hook de autorización pre-tool y un gate de pre-merge. Una falla en una capa es atrapada por la siguiente. El hook de pre-commit no depende de que el agent siga instrucciones, pero es una comprobación local que `git commit --no-verify` salta, así que el CI status check y el gate de pre-merge sostienen el veredicto.

### Dónde va el juez

El revisor, una pasada separada con un rol distinto, lee el diff y los reportes después de que el gate pasa. Califica legibilidad, seguridad y estilo. Su output va a un humano o al handoff, nunca al veredicto del gate.

## Preguntas de seguimiento

- **Nivel 3:** Un agent elimina tests que fallan, y el gate se queda verde. ¿Qué comprobación falta? Expected: un piso de cobertura leído de un reporte de cobertura, con un block cuando la cobertura cae bajo el piso o baja más de un punto porcentual contra el merge previo.
- **Nivel 3:** ¿Cuándo es correcto promover todo warning a block como default? Expected: en ramas de release y en el triage post-incidente mediante un flag strict, y no globalmente, porque estricto en todas partes erosiona el flujo diario.
- **Nivel 4:** ¿Qué evita que el log de overrides se vuelva una formalidad? Expected: el runtime se niega a una entrada sin firmar, el log está en git, y la revisión lo lee, así que cada override tiene un nombre y una razón adjuntos.
- **Nivel 4:** El gate y el revisor discrepan. ¿Quién gana? Expected: el gate decide si la tarea está done, y el revisor decide si es buena, así que una falla del gate bloquea sin importar la revisión, y una falla de revisión reabre la tarea sin tocar el veredicto.

## Respuestas equivocadas

- "Un juez entiende la intención, así que atrapa más." El gate no necesita intención, y un juez que infiere intención puede ser convencido de que una tarea incompleta está completa.
- "Corre el juez y el script, y pasa si uno de los dos pasa." El juez entonces se vuelve la forma de esquivar el script, así que las comprobaciones deterministas deben decidir done y el juez debe solo anotar.
- "Deja que el agent explique por qué un block no aplica." El agent es la parte bajo prueba, y un override necesita una firma humana con una razón.

## Enseñado en

La [lección de verification gates](../../../phases/14-agent-engineering/38-verification-gates/) construye el gate determinista, el log de override firmado y el piso de cobertura.