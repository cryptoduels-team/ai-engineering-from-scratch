---
id: a2a-tck-score-reading
title: How conformant is a server that scores 66.7 percent
card: protocols
kind: estimate
level: 4
roles: [agentic-ai-engineer, ai-evaluation-reliability-engineer, ai-developer-relations-engineer]
rounds: [ml-depth, design-review]
tags: [a2a, conformance, tck, testing, evidence]
minutes: 12
lessons: []
manuals: [a2a-101#s-conformance-testing, a2a-101#s-ref-errors]
practice: []
cheatsheet: [a2a]
related: [protocols/a2a-version-header-missing]
updated: 2026-11-03
---

Corres el kit oficial de conformidad A2A contra tu servidor dos veces. La primera ejecución puntúa 32.3 por ciento. Después de un cambio de dos líneas en el propio cliente JSON-RPC del kit, la segunda ejecución puntúa 66.7 por ciento: 62 PASS, 31 FAIL, 11 SKIPPED y 25 NOT TESTED de 129 requisitos. Tu responsable pregunta qué tan conforme es el servidor. Estima la cifra real y defiende cada ajuste que hagas.

## Respuesta corta

Ningún porcentaje mide solo al servidor. La primera ejecución perdió 63 de 85 registros JSON-RPC porque el kit enviaba un POST a la URL de la card con una barra final, lo que es un defecto del kit. En la segunda ejecución, 21 de los fallos son omisiones dentro de un cuerpo de prueba que el kit etiquetado registra como FAIL, así que bajo la regla de la rama principal la ejecución lee 62 PASS, 10 FAIL y 32 SKIPPED, o 86.1 por ciento, y de esos diez fallos tres pertenecían al servidor: las rutas REST de push faltantes y, a nivel SHOULD, el `Cache-Control` y el `ETag` faltantes en la card.

## Respuesta completa

### Cómo puntúa el kit

El kit es un proyecto de pytest. Lee la card, construye un cliente por entrada de `supportedInterfaces`, y ejecuta cada prueba sobre cada binding declarado. Una prueba MUST es un fallo duro, una prueba SHOULD es un fallo esperado, y una prueba MAY se omite cuando la card carece de la capacidad. Los porcentajes cuentan solo PASS y FAIL. Los 72 registros gRPC se omitieron porque el servidor no tiene interfaz gRPC, y eso es correcto, no una pérdida.

### Ejecución uno: un defecto del kit

La especificación sitúa la interfaz en `url`. El kit añadió una barra, el servidor respondió 404, y 63 registros fallaron por una razón. Arreglar el cliente del kit, no el servidor, movió la puntuación.

### Ejecución dos: separa los fallos

| Grupo | Conteo | De quién |
|---|---|---|
| omisiones dentro de un cuerpo de prueba, registradas como FAIL en la etiqueta | 21 | el kit; `main` las registra como SKIPPED |
| requisitos de push que pasan en HTTP+JSON y fallan en JSON-RPC | la mayoría del resto | el kit envía `task_id` en snake_case, donde la especificación exige camelCase |
| rutas REST de push faltantes aunque la card declaró `pushNotifications` | 1 | el servidor; cada binding declarado debe ofrecer las mismas operaciones |
| `Cache-Control` y `ETag` faltantes en la card | 2 | el servidor, a nivel SHOULD |

Después del arreglo del servidor, los seis registros de push HTTP+JSON pasan, y cada requisito aún lee FAIL por su lado JSON-RPC.

### Dónde el kit se separa de la especificación

El kit espera HTTP `409` para `TaskNotCancelableError`, `415` para `ContentTypeNotSupportedError`, `502` para `InvalidAgentResponseError`, y gRPC `UNIMPLEMENTED` para tres errores. La tabla canónica dice `400`, `400`, `500` y `FAILED_PRECONDITION`. Un servidor que sigue la especificación falla esas comprobaciones. También exige `application/json` en REST donde la especificación dice que debería usarse `application/a2a+json`, y hace hard-assert de las pruebas de caché SHOULD y MAY.

### Lo que el kit nunca prueba

Cinco comportamientos que rompen los SDK nunca se ejecutan: el verbo subscribe de REST, la paginación más allá de una llamada, un `append` a un artefacto desconocido, el task de otro solicitante, y un `messageId` reenviado. El conjunto NOT TESTED también cubre la autorización in-task, TLS, firmas de card y la cabecera de versión del cliente. Eso queda de tu lado para probarlo.

### La estimación

Di esto: un defecto MUST, encontrado y arreglado; dos brechas SHOULD en caché de card; una lectura por requisito de 86.1 por ciento bajo la regla de la rama principal, con los fallos restantes atribuibles al propio cliente del kit, y una lista explícita de comportamientos no probados con tus propias pruebas al lado. Entrega `compatibility.json`, no el porcentaje.

## Preguntas de seguimiento

- **Nivel 3:** ¿Por qué los porcentajes dejan fuera las filas SKIPPED y NOT TESTED? Esperado: esas filas no llevan veredicto, así que un porcentaje sobre ellas recompensaría una card que declara pocas capacidades.
- **Nivel 4:** Los requisitos de push pasan en un binding y fallan en el otro. ¿Cómo clasificas eso? Esperado: un defecto del kit, porque los nombres de campo JSON deben ser camelCase y el kit envía `task_id`; mantén el requisito como passing en tu propio registro con la evidencia.
- **Nivel 4:** ¿Qué enseñó el único fallo real sobre las cards? Esperado: un flag de capacidad es una promesa para cada binding declarado, así que el lado REST necesitaba las cuatro rutas de push que la card anunciaba.
- **Nivel 4:** ¿Qué comprobaciones añades que al kit le faltan? Esperado: aislamiento por dueño de los tasks, un `messageId` reenviado, `append` a un artefacto desconocido, el verbo subscribe de REST, y paginación con el token devuelto.

## Respuestas incorrectas

- "Reporta el segundo porcentaje como la cifra de conformidad." Cuenta las omisiones del kit como fallos y los parámetros snake_case del kit como tus bugs.
- "Reporta conformidad completa después de arreglar las rutas faltantes." Las dos brechas SHOULD quedan, y un cuarto de los requisitos nunca fue probado.
- "El kit es la especificación." Se separa de la tabla canónica de errores en seis lugares; la especificación gana, y el README del kit mismo llama SHOULD a un fallo esperado.

## Enseñado en

La [sección de conformance testing](../../../manuals/a2a-101/sections/7-3-conformance-testing.md) registra ambas ejecuciones, y la [referencia de errores](../../../manuals/a2a-101/sections/r-4-errors.md) sitúa la tabla de estado del kit junto a la canónica.