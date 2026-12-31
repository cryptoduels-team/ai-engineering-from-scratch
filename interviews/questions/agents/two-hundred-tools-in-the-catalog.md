---
id: two-hundred-tools-in-the-catalog
title: Two hundred registered tools, forty visible at a time
card: agents
kind: design
level: 4
roles: [agentic-ai-engineer, forward-deployed-ai-engineer]
rounds: [system-design, design-review]
tags: [tool-registry, progressive-disclosure, tool-catalog, schema, dispatcher]
minutes: 15
lessons: [phases/19-capstone-projects/21-tool-registry-schema-validation, phases/14-agent-engineering/31-agent-workbench-why-models-fail]
manuals: []
practice: []
cheatsheet: [tool-calling, agent-harness]
related: [agents/error-paths-the-model-can-fix]
updated: 2026-11-03
---

Tu harness ha crecido a unas doscientas herramientas entre varios equipos. El modelo no puede sostenerlas todas en contexto, dos equipos registraron una vez el mismo nombre y el segundo reemplazó silenciosamente al primero, y la tasa de éxito ha caído a medida que el catálogo creció. Diseña el registro y la política para lo que el modelo ve en cada turno.

## Respuesta corta

Haz del registry la única fuente de verdad de qué existe, qué forma llevan los argumentos y qué handler corre, y muestra solo de diez a cuarenta herramientas por turno. El registro guarda un registro tipado por herramienta, rechaza un segundo registro de un nombre a menos que quien hace la llamada pida override, y valida cada llamada contra un subset pequeño de esquema con errores en forma de pointer. La política de exposición carga metadata de herramientas al contexto solo cuando la tarea lo necesita, y cuanto menos herramientas vea el modelo, mejor las llama.

## Respuesta completa

### El registro

| Campo | Propósito |
|---|---|
| `name` | Único, segmentos en minúsculas separados por puntos |
| `description` | Una línea mostrada al modelo |
| `schema` | Un subset de JSON Schema con ocho keywords |
| `handler` | El callable, opaco para el validador |
| `idempotent` | Le deja al dispatcher decidir si un reintento es seguro |
| `timeout_ms` | Override por herramienta del valor predeterminado del dispatcher |

El esquema son datos y el controlador es código. Mantenlos separados para que la validación nunca termine dentro de los controladores.

### Tres reglas del registro

1. **Sin sobreescritura silenciosa.** `register` lanza en un nombre conocido a menos que `override=True`. El incidente del prompt es esta regla faltante.
2. **Valida antes de despachar.** Un recorrido puro y recursivo sobre el esquema devuelve `Ok` o una lista de errores con paths de JSON pointer. Sin coerción, sin llamada al handler, sin I/O, así que el validador puede correr de nuevo sobre un registro de reproducción.
3. **El registro es forma, no seguridad.** Los tiempos de espera y el sandboxing viven en el dispatcher. Una llamada validada aún puede comportarse mal.

### La política de exposición

Un catálogo de doscientas herramientas y un contexto que caben cuarenta es un problema de routing. Muestra un subset por turno según la tarea, y carga el resto just in time. La lección del workbench describe el patrón como skills que se revelan paso a paso: un function registry cuya metadata entra al contexto solo cuando se necesita. La misma lección reporta un equipo que eliminó el 80 por ciento de las herramientas de su agent y vio la tasa de éxito pasar del 80 al 100 por ciento. Más herramientas a la vista significa más elecciones equivocadas, prompts más largos y más schema que malinterpretar.

Señales prácticas de selección: el contrato de scope activo, el tipo de tarea en el tablero, las herramientas usadas en los últimos turnos, y una solicitud explícita del modelo de una familia nombrada. Registra el set expuesto por turno para que una falla pueda trazarse a una herramienta faltante en vez de a una llamada equivocada.

### Qué crece después

Pasadas unas cincuenta herramientas, agrega `$ref` contra un bloque local de definitions para que las formas de argumento compartidas se escriban una vez, y `additionalProperties: false` para que un argumento extra sea un error en vez de un drop silencioso. Ambas son pequeñas. Ambas son comunes.

## Preguntas de seguimiento

- **Nivel 3:** Dos equipos quieren el mismo nombre de herramienta para handlers distintos. ¿Qué haces? Esperado: rechaza la colisión, usa namespace por segmento con punto, y deja que la política de exposición elija la familia que la tarea necesita.
- **Nivel 3:** ¿Cómo pruebas que el validador sigue siendo correcto tras un refactor? Esperado: córrelo sobre un registro de reproducción guardado de llamadas reales, lo que funciona porque no tiene I/O, ni reloj, ni globals.
- **Nivel 4:** ¿Qué se rompe si la política de exposición es en sí una llamada al modelo? Esperado: un segundo paso no determinista en cada turno, así que la selección debería ser por reglas desde el contrato y el tablero, permitiendo al modelo solo solicitar una familia nombrada.
- **Nivel 4:** El dispatcher reintenta una llamada fallida. ¿Qué campo del registro decide si puede? Esperado: `idempotent`, porque un reintento de una herramienta no idempotente puede repetir un efecto secundario.

## Respuestas equivocadas

- "Dale al modelo el catálogo entero y deja que elija." El modelo no puede sostener doscientos schemas, y el éxito cayó a medida que el catálogo creció, así que el arreglo es menos herramientas a la vista.
- "Pon la validación en cada handler, cerca del código que protege." La validación dentro de los controladores se desvía por equipo y convierte al dispatcher en un juego de adivinar que termina en un stack trace.
- "Permite el re-registro para que los equipos puedan hot-fixear una herramienta." Un replace silencioso es el incidente del prompt, y un arreglo debería pasar un override explícito que aparezca en revisión.

## Enseñado en

La [lección del tool registry](../../../phases/19-capstone-projects/21-tool-registry-schema-validation/) construye el registro y el validador, y la [lección de por qué los modelos capaces aún fallan](../../../phases/14-agent-engineering/31-agent-workbench-why-models-fail/) coloca las skills y los catálogos de herramientas entre las primitivas del harness.