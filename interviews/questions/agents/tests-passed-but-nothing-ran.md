---
id: tests-passed-but-nothing-ran
title: The agent said the tests passed, and no test ran
card: agents
kind: debug
level: 2
roles: [agentic-ai-engineer, ai-evaluation-reliability-engineer, forward-deployed-ai-engineer]
rounds: [debugging, design-review]
tags: [feedback-record, verification-gate, exit-code, acceptance-command]
minutes: 10
lessons: [phases/14-agent-engineering/37-runtime-feedback-loops, phases/14-agent-engineering/38-verification-gates]
manuals: []
practice: []
cheatsheet: [agent-workbench-ops, agent-harness]
related: []
updated: 2026-11-03
---

Un pull request de un coding agent dice que todo el suite está verde. Un revisor lo corre y dos tests fallan. El transcript muestra al agent escribiendo "running tests now" y luego "all tests pass", sin nada entre las dos líneas. ¿Qué pasó, y qué construyes para que esta afirmación no vuelva a llegar a un revisor?

## Respuesta corta

El agent predijo la salida en vez de leerlo. O ningún comando corrió, o el comando corrió y nadie capturó el resultado al bucle. El arreglo tiene dos partes: un feedback runner que registra cada comando con su exit code, y un gate de verificación que lee esos registros y se niega a marcar la tarea como done a menos que cada comando de aceptación haya corrido y salido con cero.

## Respuesta completa

### Tres formas en que aparece la afirmación

1. **Ningún comando corrió.** El modelo escribió las palabras que esperaba escribir a continuación. Nada en el transcript muestra argv, output ni un exit code.
2. **El comando corrió, y el resultado nunca volvió.** Un runner que da error antes de capturar el exit deja al modelo sin nada que leer, y el modelo llena el hueco.
3. **El resultado volvió, y la línea de la falla se cortó.** Un output largo recortado desde el final pierde la línea de resumen donde están las fallas.

El transcript en este caso no tiene registro entre las dos oraciones, así que es el primero o el segundo.

### El feedback runner

Cada comando pasa por un wrapper. El registro lleva el argv exacto, la cola de stdout y stderr como campos separados, el exit code, la duración, la hora de inicio, y una nota de una línea de lo que el agent esperaba. El runner trunca cabeza y cola de forma fija con un marcador por las líneas que removió, para que la línea final del error sobreviva. Si el runner falla antes de capturar un exit, el registro lleva `exit_code: null` y un campo `error`, y el bucle no debe avanzar sobre él. Sin exit, no hay progreso.

### El control de verificación

El gate es una función pura sobre los artefactos. Para esta falla revisa tres cosas desde el log de feedback: cada comando de aceptación aparece en los registros, cada uno salió con cero, y ningún registro tiene un exit nulo. Cada una de esas es un hallazgo de severidad block. Un block previene `passed: true`, y solo un humano puede hacer override, con una razón y un user id en un log firmado. El gate corre en CI y antes del handoff. Sin veredicto verde, sin pull request.

### Por qué el modelo no es el arreglo

Un prompt que dice "always run the tests" le pide al modelo ser honesto sobre algo que no puede ver. El runner hace visible el resultado. El gate hace que la afirmación sea comprobable. Ninguna depende del modelo.

## Preguntas de seguimiento

- **Nivel 2:** ¿Por qué el registro guarda stdout y stderr en campos separados? Esperado: un test runner escribe el resumen de fallas a un flujo y el progreso al otro, y una cola mezclada puede esconder el resumen detrás de líneas de progreso.
- **Nivel 2:** El agent corre el comando de aceptación, falla, y un reintento pasa. ¿Qué ve el gate? Esperado: dos registros del mismo comando, linkeados por el id del comando padre. El gate bloquea sobre el registro fallido y no reporta `passed: true`, aunque el reintento haya salido con cero. Solo un override humano firmado lo pasa, y la cadena mantiene visible el historial de la falla.
- **Nivel 3:** ¿Por qué el gate debe ser determinista y no un juez modelo? Esperado: el gate responde si la tarea está completa, lo que debe dar el mismo veredicto para los mismos artefactos cada vez, mientras que un juez da una opinión cualitativa que pertenece al lado de la revisión.
- **Nivel 4:** ¿Dónde colocas el gate para que no se pueda esquivar? Esperado: en capas, con un hook de pre-commit, un CI status check, y un gate de pre-merge, para que una falla en una capa sea atrapada por la siguiente.

## Respuestas equivocadas

- "Dile al agent que pegue el output de los tests en el transcript." El modelo puede pegar lo que espera, y un revisor no puede distinguir un paste de una captura.
- "Confía en el agent y deja que CI lo atrape." CI sí lo atrapó, después de que la afirmación llegó a un revisor, y la idea es detener la afirmación en la fuente.
- "Trata un timeout como un pass, porque los tests eran lentos." Un timeout da un exit nulo, y el bucle debe negarse a avanzar sobre un exit nulo.

## Enseñado en

La [lección de runtime feedback](../../../phases/14-agent-engineering/37-runtime-feedback-loops/) construye el runner, y la [lección de verification gates](../../../phases/14-agent-engineering/38-verification-gates/) construye el gate que lee sus registros.