---
id: tool-call-security-rules
title: Design the executor behind an agent's tool calls
card: prompting-structured-output
kind: design
level: 3
roles: [agentic-ai-engineer, applied-ai-engineer, forward-deployed-ai-engineer]
rounds: [system-design, design-review]
tags: [function-calling, security, allowlist, sandbox, argument-validation]
minutes: 15
lessons: [phases/11-llm-engineering/09-function-calling]
manuals: []
practice: [tool-call-parser]
cheatsheet: [tool-calling]
related: [prompting-structured-output/tool-description-is-a-prompt, prompting-structured-output/structured-output-vs-function-call]
updated: 2026-11-03
---

Diseña la capa de ejecución para un agente que puede consultar una database, correr fragments de código pequeños y leer archivos en nombre de un usuario. El modelo decide qué tool llamar. ¿Qué reglas enforcement el executor, y qué nunca hace?

## Respuesta corta

El executor nunca pasa SQL generado por el modelo o texto de shell directo a un sistema. Expone un allowlist de funciones con nombre con parámetros tipados, valida cada argumento contra el schema antes de la ejecución, sanitiza los resultados de tools antes de que vuelvan al modelo, y topa el número de llamadas por conversación en 10 a 20. Para código, un filtro in-process es un aid de enseñanza y no una frontera; el código no confiable corre en un proceso o contenedor separado.

## Respuesta completa

### Las cinco reglas

1. **Nunca pases SQL generado a la database.** El modelo puede y generará sentencias destructivas e inyecciones. El ejercicio de la lección forma la tool para aceptar un nombre de tabla y condiciones de filtro, con las tablas en un allowlist y los operadores restringidos a un conjunto pequeño; tu código construye la query.
2. **Allowlist las funciones.** El modelo llama solo a lo que tú defines. Si existen cincuenta funciones internas, expón las cinco que el usuario necesita. Nunca construyas una tool genérica de llamada por nombre.
3. **Valida los argumentos.** Revisa campos requeridos, campos desconocidos, tipos y membership de enum contra el schema antes de la ejecución; un nombre de ciudad puede llevar un string de inyección.
4. **Sanitiza los resultados.** Un resultado de tool vuelve al prompt verbatim, así que remueve keys, datos personales y errores internos, y trata instrucciones dentro de un resultado como tool poisoning.
5. **Topa las llamadas.** Un loop puede llamar una tool cientos de veces; 10 a 20 llamadas por conversación es el rango de la lección, con un conteo de retry acotado por llamada que falle.

### La tool de archivos

Rechaza cualquier path con una referencia a padre o una barra inicial, y devuelve un error estructurado con la lista de archivos que existen. La shape del error importa: un mensaje, un código y sugerencias le dejan al modelo corregir sus argumentos; una respuesta vacía o una falla genérica no.

### La tool de código

Un blocklist de substrings lee el código como texto y pierde cualquier cosa que no deletree literalmente. Parsear el código en un árbol de sintaxis le deja al guard rejecting imports, acceso a atributos dunder y nombres unsafe por estructura. Incluso así, el guard comparte el intérprete con el código que corre, y un caller determinado encuentra objetos alcanzables. Producción corre código no confiable en un proceso separado con privilegios dropped, en un sandbox o en un runner hosted, para que un escape aterrice en una caja desechable.

### Lo que el modelo nunca hace

Nunca ejecuta nada. Emite un nombre y argumentos. Todo lo que sigue es tu código, y cada regla de arriba vive allí.

## Preguntas de seguimiento

- **Nivel 3:** ¿Por qué un blocklist de substrings no basta para la tool de código? Esperado: matchea spelling, no estructura; un árbol de sintaxis parseado rechaza imports, acceso dunder y nombres unsafe por shape, e incluso eso comparte el intérprete con el código.
- **Nivel 3:** ¿Cómo formas la tool de database para que el modelo nunca escriba SQL? Esperado: acepta un nombre de tabla y condiciones de filtro, allowlist las tablas, restringe los operadores, y construye la query en tu código.
- **Nivel 4:** ¿Qué es el tool poisoning y dónde está el control? Esperado: resultados que llevan instrucciones al modelo; sanitiza cada resultado antes de que vuelva, y remueve datos sensibles como keys y errores internos.
- **Nivel 4:** El agente hace loop en una tool que falla. ¿Qué lo detiene? Esperado: un número máximo de llamadas por conversación, 10 a 20 en la lección, errores estructurados que le dejan al modelo arreglar sus argumentos, y un cap de retry de cerca de 3 por llamada.

## Respuestas incorrectas

- "El modelo se comporta, parametriza después." El modelo puede y generará queries destructivas o inyecciones; la regla es nunca pasar su SQL.
- "Una tool genérica run-any-function es más simple." El allowlist es la regla: expón las cinco funciones que el usuario necesita, no las cincuenta.
- "El filtro de código bloquea imports, así que es seguro." Comparte el intérprete con el código que corre; producción usa un proceso o contenedor separado.

## Enseñado en

La lección de [function calling](../../../phases/11-llm-engineering/09-function-calling/) enuncia las cinco reglas de seguridad, construye el validador de argumentos y los guards de archivo y código, y fija el presupuesto de llamadas.