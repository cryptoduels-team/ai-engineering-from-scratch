---
id: two-error-layers
title: A protocol error is not a tool error
card: protocols
kind: concept
level: 1
roles: [agentic-ai-engineer, forward-deployed-ai-engineer]
rounds: [screen, coding]
tags: [mcp, json-rpc, iserror, output-schema, tools]
minutes: 6
lessons: [phases/13-tools-and-protocols/07-building-an-mcp-server, phases/13-tools-and-protocols/28-mcp-tool-contracts-and-content]
manuals: []
practice: []
cheatsheet: [mcp-server-build]
related: [protocols/tool-resource-or-prompt]
updated: 2026-11-03
---

Tu servidor MCP tiene una tool `route_report` que lee un reporte desde una fuente upstream. Un revisor lee el handler y encuentra dos cosas. Cuando la fuente upstream está caída, el handler devuelve un error JSON-RPC. Cuando un cliente envía un nombre de tool que el servidor no conoce, el handler devuelve un resultado con `isError: true`. ¿Está al revés?

## Respuesta corta

No, ambos casos están al revés. Un error JSON-RPC significa que la request no pudo dispatchearse en absoluto: un nombre de tool desconocido, un envelope mal formado, metadata de request faltante o un cursor inválido. Un resultado completo con `isError: true` significa que una llamada válida alcanzó la tool y la tool reporta una falla sobre la que el modelo puede actuar, como una fuente que no está disponible ahora mismo.

## Respuesta completa

### Dos capas, dos audiencias

| Capa | Úsala para | Quién la arregla |
|---|---|---|
| `error` JSON-RPC | el envelope o los parámetros del método son inválidos | el cliente o el desarrollador |
| resultado con `isError: true` | la tool corrió y reporta una falla accionable | a menudo el modelo, cambiando argumentos o esperando |

Un modelo puede leer "fuente de reporte no disponible" e intentar más tarde o decírselo al usuario. No puede reparar un servidor que rechazó una request bien formada como una falla de tool, porque no sabe que la request nunca corrió.

### El output schema aún sostiene

Una vez que un servidor publica un `outputSchema`, cada resultado completo se compromete a conformar `structuredContent`. El flag `isError` clasifica el resultado. No exime el contrato. Así que modela la falla dentro del schema. La falla de ejemplo `route_report` devuelve su región solicitada con `accepted: false`, más texto de error, más `isError: true`.

### Los códigos equivocados envían la señal equivocada

Metadata de request faltante es invalid params, `-32602`. Una versión de protocolo no soportada es `-32022` con `requested` y `supported` en la data del error. Un método desconocido es un error method-not-found. Mantén esos distintos, porque un cliente lee el código para decidir si corrige la request, reintenta otra versión, o para.

### Las anotaciones no deciden nada de esto

`readOnlyHint`, `destructiveHint`, `idempotentHint` y `openWorldHint` son hints para presentación y confirmación. El servidor aún enforcement la autorización, y el cliente aún valida los resultados.

## Preguntas de seguimiento

- **Nivel 1:** Llega una request sin la versión de protocolo en `params._meta`. ¿Qué código? Esperado: `-32602`, invalid params, nunca rellenado desde una llamada anterior.
- **Nivel 2:** La tool publica un output schema. ¿Debe matchearlo un resultado de error? Esperado: sí; cada resultado completo, con `isError: true` incluido, debe devolver `structuredContent` conforme.
- **Nivel 2:** ¿Por qué el host valida `structuredContent` en vez de confiar en el descriptor? Esperado: un servidor puede violar su propio schema, un modelo no puede reparar eso, así que el cliente valida antes del uso por el modelo.
- **Nivel 3:** Una llamada de tool válida tiene un argumento que falla el input schema. ¿Qué capa? Esperado: los parámetros del método son inválidos, así que un error JSON-RPC; el modelo TypeScript del capstone en cambio devuelve un resultado completo con `isError: true` sin invocar el executor, así que nombra tu elección y aplícala en todas partes.

## Respuestas incorrectas

- "Devuelve `isError` para todo para que el modelo siempre reciba texto." Un envelope mal formado entonces parece una falla de tool, y el modelo reintenta una request que nunca puede correr.
- "Una tool desconocida es una falla de tool." La llamada nunca alcanzó una tool, así que es un error de dispatch en la capa de protocolo.
- "Un resultado de error puede saltarse el output schema." El flag clasifica el resultado, y el contrato publicado aún sostiene.

## Enseñado en

La [lección del servidor](../../../phases/13-tools-and-protocols/07-building-an-mcp-server/) nombra las dos capas, y la [lección de tool contracts](../../../phases/13-tools-and-protocols/28-mcp-tool-contracts-and-content/) liga los resultados de error al output schema.