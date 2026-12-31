---
id: code-exec-sandbox-contract
title: Score generated code without an exec in the eval process
card: evaluation
kind: design
level: 3
roles: [ai-evaluation-reliability-engineer, agentic-ai-engineer, applied-ai-engineer]
rounds: [system-design, design-review]
tags: [code-exec, sandbox, timeout, denylist, exit-codes]
minutes: 10
lessons: [phases/19-capstone-projects/72-code-exec-metric, phases/19-capstone-projects/49-lm-eval-harness]
manuals: []
practice: []
cheatsheet: [eval-driven-agents]
related: [evaluation/two-pass-at-k-formulas]
updated: 2026-11-03
---

Tienes que puntuar código generado corriéndolo. Un compañero propone una llamada a la función eval del intérprete dentro del proceso del harness con un bloque try alrededor. Diseña el contrato de ejecución en vez de eso, y di cómo aparecen en el resultado un tiempo de espera, un crash y un golpe de denylist.

## Respuesta corta

Corre cada candidato en un subprocess de intérprete fresco con un tiempo de espera de wall clock, un tope de salida y una denylist de imports, nunca en el proceso del harness. La puntuación es la fracción de aserciones que pasan. Un tiempo de espera, un error de sintaxis, una falla de aserción y cualquier otro crash se mapean cada uno a una razón de salida distinta, para que un revisor pueda distinguir una solución lenta de una equivocada mientras la puntuación de la mayoría de ellas es cero.

## Respuesta completa

### Por qué el subprocess

Una llamada in process no puede sobrevivir un bucle infinito generado, y no puede sobrevivir una llamada generada que borre el sistema de archivos. Un intérprete fresco por candidato toma el código por entrada estándar, escribe un envelope JSON de resultados por aserción a la salida estándar, y muere cuando se pasa. El harness sigue corriendo.

### El contrato

1. **Extrae** el primer bloque de código cercado de la generación, con la misma regla post proceso que usa la especificación de la tarea.
2. **Construye** un script runner alrededor del código con las cadenas de aserción de la tarea.
3. **Lanza** un intérprete nuevo con un presupuesto por defecto de 3 segundos de wall clock, acotado entre 0.1 y treinta segundos por el runner.
4. **Topa** la salida: el runner hace stream de la salida estándar y mata al hijo cuando el total pasa 256 KB, registrado como un error con el detalle output overflow.
5. **Niega** imports peligrosos reescribiéndolos para que lancen un import error: la llamada al shell del sistema operativo, subprocess, socket, shutil, las librerías de solicitud, y la interfaz de funciones extrañas. La lista es un respaldo. El tiempo de espera y el tope son los controles que cargan el peso.

### El vocabulario del resultado

| Razón de salida | Significado |
|---|---|
| pass | todas las aserciones pasaron |
| assertion_fail | el código corrió y al menos una aserción falló |
| syntax_error | el código no importó |
| timeout | el wall clock expiró |
| error | cualquier otro crash, incluyendo un golpe de denylist y overflow de salida |

La puntuación sigue siendo una fracción: dos de tres aserciones es 0.667. La razón de salida es metadata, así que la capa del leaderboard puede decidir si un timeout cuenta como cero o como dato faltante.

### Qué hace el harness más pequeño

El harness más pequeño de la lección del leaderboard corre la predicción en un namespace con builtins removidos, y su test afirma que un import del módulo de sistema operativo falla. También topa el tamaño de lote para rate limits y fija los archivos de la tarea con un hash para que un score movido se pueda rastrear a una tarea movida.

### Lo que esto no es

No es un sandbox para código no confiado de la web abierta, no es un hogar para tareas con estado que usan archivos o red. Esas necesitan un contenedor o una microVM.

## Preguntas de seguimiento

- **Nivel 3:** ¿Por qué la denylist no es el control principal? Esperado: el código determinado puede escapar de cualquier guard in process; el tiempo de espera de wall clock y el tope de salida acotan el tiempo de corrida y el tamaño de salida haga lo que haga el código. No acotan memoria ni escrituras a archivos, así que producción agrega un sistema de archivos de solo lectura y aislamiento de red, o un contenedor.
- **Nivel 3:** Un candidato imprime dentro de un bucle infinito. ¿Cuál control se dispara? Esperado: el tope de salida en 256 KB, registrado como un error con el detalle output overflow; el tiempo de espera se dispararía después.
- **Nivel 4:** ¿Cómo debería tratar el leaderboard los tiempos de espera, cero o faltantes? Esperado: una elección documentada; cero si el código lento está mal para la tarea, faltante si mides solo corrección, y la razón de salida te permite reportar ambos.
- **Nivel 4:** ¿Cuándo dejan de bastar las cadenas de aserción? Esperado: cuando el eval deba coincidir con el CI de producción; reemplázalas por archivos de unit test reales en un contenedor y deja de llamar tests a las cadenas.

## Respuestas equivocadas

- "Un bloque try alrededor de la llamada es un sandbox." Atrapa excepciones, no loops infinitos, no borrado de archivos, no inundaciones de memoria.
- "La denylist lo hace seguro." Es un respaldo conservador; el capstone afirma que no es a prueba de balas.
- "Puntúa un timeout como un crash." Mantén las razones de salida distintas; la puntuación puede ser cero para ambos, pero la razón te dice si subir el presupuesto.

## Enseñado en

El [capstone de la métrica code exec](../../../phases/19-capstone-projects/72-code-exec-metric/) da el contrato del subprocess, las razones de salida y los límites, y el [capstone del harness de evaluación de modelos de lenguaje](../../../phases/19-capstone-projects/49-lm-eval-harness/) corre predicciones en un namespace removido y fija los archivos de la tarea.