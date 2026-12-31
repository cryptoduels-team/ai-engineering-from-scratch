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

Alguien propone sustituir el script que comprueba si un agente terminó su tarea por un modelo evaluador. Argumenta que el modelo puede leer los cambios, entender la intención y detectar más problemas. ¿Apoyas la propuesta? Explica en qué parte del proceso usarías el modelo.

## Respuesta corta

No sustituiría el script. Un control de aceptación versionado y ejecutado en integración continua debe dar siempre el mismo veredicto ante los mismos artefactos. Un modelo puede variar su respuesta o dejarse convencer por lo que afirma el agente. Lo usaría en una revisión aparte para valorar la legibilidad, la seguridad y el estilo del código.

## Respuesta completa

### Qué datos usa el control y qué decide

| Comprobación | Fuente | Severidad |
|---|---|---|
| Se ejecutaron todos los comandos de aceptación | Registros de ejecución | block |
| Todos los comandos de aceptación terminaron con código cero | Registros de ejecución | block |
| No se escribió en rutas prohibidas | Informe de alcance | block |
| No hubo escrituras fuera del alcance acordado | Informe de alcance | block o warn |
| Se cumplieron todas las reglas de nivel block | Informe de reglas | block |
| Ningún código de salida es nulo | Registros de ejecución | block |
| Los archivos modificados coinciden con los patrones de ruta autorizados | Ambos informes | warn |

Una advertencia (warn) añade una nota al veredicto. Un bloqueo (block) impide que el resultado sea `passed: true`. El control compara los artefactos producidos por el agente. No necesita interpretar sus explicaciones.

### Por qué importa obtener siempre el mismo resultado

Hay tres errores frecuentes al evaluar el trabajo de un agente: confiar en que «parece correcto», aceptar que «las pruebas pasaron» sin un registro e interpretar con demasiada flexibilidad los criterios de aceptación. Un modelo puede cometer los tres al leer los cambios y la conversación. El script, en cambio, no interpreta la prosa. Las pruebas, la validación del esquema y los códigos de salida indican si se cumplieron los requisitos verificables. Una rúbrica permite evaluar la legibilidad y el estilo. Si se combinan ambos resultados en un solo veredicto, ya no se sabe qué se comprobó.

### Las excepciones requieren una firma humana

El agente no puede levantar un bloqueo. Si una persona autoriza una excepción, el registro de auditoría debe contener el código del hallazgo, la justificación, la identidad de quien firma y el commit actual. Git conserva el historial y el entorno de ejecución rechaza las excepciones sin firma.

### Un informe y varias capas de control

El control genera un archivo `verification_report.json` por tarea. La integración continua lo lee desde la misma ruta. Hay controles deterministas antes de invocar herramientas, antes de crear el commit, en la integración continua y antes de fusionar los cambios. Si una capa falla, la siguiente puede detectar el problema. El control local previo al commit no depende de que el agente siga las instrucciones, pero `git commit --no-verify` lo omite. Por eso también se exige la comprobación en integración continua y antes de la fusión.

### Cuándo interviene el modelo evaluador

Tras superar el control de aceptación, un revisor con un rol distinto examina los cambios y los informes. Evalúa la legibilidad, la seguridad y el estilo. Envía sus observaciones a una persona o las incluye en el traspaso de la tarea, sin modificar el veredicto del control.

## Preguntas de seguimiento

- **Nivel 3:** El agente elimina las pruebas que fallan y aun así supera el control. ¿Qué falta? Esperado: comprobar el informe de cobertura. Bloquea la entrega si la cobertura cae por debajo del mínimo o disminuye más de un punto porcentual respecto de la fusión anterior.
- **Nivel 3:** ¿Cuándo conviene que toda advertencia bloquee la entrega? Esperado: en ramas de publicación y durante el análisis posterior a un incidente, mediante una opción de validación estricta. Aplicarla siempre puede entorpecer el trabajo diario.
- **Nivel 4:** ¿Qué evita que el registro de excepciones sea una mera formalidad? Esperado: se rechazan las entradas sin firma, Git conserva el registro y el revisor lo consulta. Cada excepción queda vinculada a una persona y a un motivo.
- **Nivel 4:** ¿Qué pasa si el control y el revisor discrepan? Esperado: un control fallido bloquea la entrega aunque la revisión sea favorable. Si el control se supera pero la revisión detecta problemas, se reabre la tarea sin alterar el veredicto del control.

## Respuestas equivocadas

- "El modelo entiende la intención y por eso detecta más errores." El control comprueba hechos. Interpretar la intención puede llevar al modelo a aceptar una tarea incompleta.
- "Basta con que apruebe el modelo o el script." Eso permitiría eludir las comprobaciones deterministas. El modelo aporta observaciones, pero no sustituye al control.
- "Deja que el agente explique por qué no se aplica el bloqueo." El agente es quien está bajo evaluación. Autorizar una excepción requiere una firma humana y una justificación.

## Enseñado en

La [lección sobre controles de verificación](../../../phases/14-agent-engineering/38-verification-gates/) enseña a implementar el control determinista, el registro de excepciones firmadas y el umbral mínimo de cobertura.