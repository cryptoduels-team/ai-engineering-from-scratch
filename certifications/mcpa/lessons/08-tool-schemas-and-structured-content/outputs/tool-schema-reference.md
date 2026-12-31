---
description: Una referencia de una página para el dominio "Architecture and Components" de MCPA: los campos dentro de una definición de herramienta, las reglas de JSON Schema que rigen inputSchema y outputSchema, y los dos canales de error que un servidor conforme a 2026-07-28 mantiene separados.
---

# Referencia de esquemas de herramientas

Una referencia de una página para el dominio "Architecture and Components" de MCPA: los campos dentro de una definición de herramienta, las reglas de JSON Schema que rigen inputSchema y outputSchema, y los dos canales de error que un servidor conforme a 2026-07-28 mantiene separados.

## Campos de una definición de herramienta

- **name**: único dentro de un servidor; consulta las reglas de nombres más abajo.
- **title**: nombre de visualización legible para humanos, opcional.
- **description**: texto en lenguaje natural que un modelo lee para decidir si la herramienta es relevante.
- **icons**: opcional, solo URIs `https` o `data`, del mismo origen que el servidor.
- **inputSchema**: un objeto JSON Schema, obligatorio, nunca null.
- **outputSchema**: objeto JSON Schema opcional que restringe structuredContent.
- **annotations**: indicaciones opcionales (readOnlyHint, destructiveHint, idempotentHint, openWorldHint); no confiables salvo que el propio servidor sea confiable.

## Dialecto de JSON Schema

- Sin campo `$schema`: el esquema usa JSON Schema 2020-12 por defecto.
- Un esquema puede declarar explícitamente otro dialecto con `$schema`.
- Desde SEP-2106, inputSchema conserva `type: object` pero admite cualquier otra palabra clave de 2020-12 (`oneOf`, `anyOf`, `allOf`, `if`/`then`/`else`, `$defs`); outputSchema admite cualquier JSON Schema válido, sin exigir `type: object`.
- Herramientas sin parámetros: `{"type": "object", "additionalProperties": false}` es la forma recomendada; solo acepta un objeto vacío.

## Reglas de $ref

- Nunca resuelvas automáticamente un `$ref` que apunte a una URI de red (solo es seguro seguir automáticamente un puntero del mismo documento, como `#/$defs/Foo`).
- Un modo de descarga opt-in, si se ofrece, debe estar desactivado por defecto, limitado por lista de permitidos, por tiempo de espera y por tamaño.
- Un esquema que no valida porque tiene un `$ref` externo sin resolver debe rechazarse, no tratarse como permisivo.
- Las palabras clave de composición (`anyOf`, `oneOf`, `allOf`, `if`/`then`/`else`) y `$defs` deben acotarse (profundidad, número de subesquemas o un presupuesto de tiempo) frente a denegación de servicio.

## outputSchema y structuredContent

- `structuredContent` acepta cualquier valor JSON: un objeto, un array, una cadena, un número, un booleano o null.
- Cuando existe outputSchema, el servidor debe devolver un structuredContent que lo cumpla, y el cliente debería validarlo.
- Por compatibilidad, una herramienta que devuelve structuredContent también debería serializar el mismo valor en un bloque de contenido `text`.

## Reglas de nombres de herramientas

- De 1 a 128 caracteres, distinguiendo mayúsculas y minúsculas.
- Caracteres permitidos: `A-Z`, `a-z`, `0-9`, guion bajo, guion y punto.
- Sin espacios, comas ni otros caracteres especiales.
- Únicos dentro de un servidor; un agregador antepone a los nombres un identificador de servidor, ya que `serverInfo.name` no tiene garantía de ser único.

## Los dos canales de error

| Situación | Canal | Ejemplo |
|---|---|---|
| La herramienta nombrada no existe en este servidor | Error JSON-RPC | `-32602` Invalid params |
| La petición en sí no cumple el esquema de CallToolRequest | Error JSON-RPC | `-32602` Invalid params |
| Los argumentos no cumplen el inputSchema de la propia herramienta | Error de ejecución de herramienta | resultado con `isError: true` |
| Una regla de negocio dentro del handler rechaza la llamada | Error de ejecución de herramienta | resultado con `isError: true` |

Un argumento que no cumple el esquema nunca es `-32602`. Ese código está reservado para una petición que el servidor ni siquiera puede intentar ejecutar, como un nombre de herramienta que nunca anunció. Todo lo que el modelo podría corregir reintentando con argumentos distintos pertenece a un resultado normal con `isError: true`, porque solo ese canal llega de forma fiable al contexto del modelo (SEP-1303).

## Datos de examen para este dominio

- Architecture and Components forma parte del temario de MCPA.
- El examen está alineado a la especificación MCP 2026-07-28.
- Fuente: `certifications/mcpa/research/mcp-2026-07-28-brief.md`, secciones 5 y 10.
