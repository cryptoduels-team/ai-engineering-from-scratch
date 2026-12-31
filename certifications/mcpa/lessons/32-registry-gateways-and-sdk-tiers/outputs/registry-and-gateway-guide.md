---
description: Una referencia de una página para el dominio "Use Cases and Ecosystem" de MCPA, alineada a MCP 2026-07-28. El MCP Registry es actualmente una vista previa: espera cambios incompatibles y reinicios de datos antes de la disponibilidad general.
---

# Guía de registro y pasarela

Una referencia de una página para el dominio "Use Cases and Ecosystem" de MCPA, alineada a MCP 2026-07-28. El MCP Registry es actualmente una vista previa: espera cambios incompatibles y reinicios de datos antes de la disponibilidad general.

## Lista de comprobación de admisión en el registro

Una entrada de server.json se admite solo cuando se cumple todo lo siguiente:

- [ ] El nombre es un par de DNS inverso, `io.github.username/server` (autenticado por GitHub) o `com.example/server` (autenticado por dominio)
- [ ] El publicador ha probado la propiedad de esa autoridad exacta (OAuth de GitHub, un registro TXT de DNS o un archivo HTTP en una ruta conocida); un espacio de nombres nunca verificado, o verificado para otro, se rechaza
- [ ] El servidor es accesible públicamente: un paquete público (npm, PyPI, NuGet, Cargo o un registro OCI público) o una URL remota alcanzable en la internet abierta; los servidores de red privada o de feed privado se rechazan
- [ ] La cadena de versión es única para esta publicación, inmutable una vez publicada, y no un rango de versiones (se prohíben `^1.2.3`, `~1.2.3`, `>=1.2.3`, `1.x` y sintaxis de rango similares)
- [ ] El artefacto subyacente lleva su propia prueba de propiedad que coincide con el nombre de server.json: `mcpName` en package.json para npm, una cadena `mcp-name: name` en el README renderizado para PyPI, NuGet y Cargo (texto visible para Cargo, ya que crates.io quita los comentarios HTML), o una etiqueta `io.modelcontextprotocol.server.name` para imágenes de Docker u OCI

## Paquetes frente a remotos

| Campo | A qué apunta | El cliente lo elige cuando |
|---|---|---|
| `packages` | Un artefacto lanzado por stdio en un registro de paquetes (npm, PyPI, NuGet, Cargo, OCI o MCPB) | Quiere ejecutar el servidor localmente |
| `remotes` | Una URL `streamable-http` (o `sse`, obsoleta) a la que el servidor responde directamente | Quiere llamar a un servidor alojado por la red |

Ambos pueden estar presentes en una entrada; el host elige. Alinea la `version` al principio de server.json con la versión de la API del paquete o remoto subyacente para que las dos nunca se separen en significado.

## Un dato que vale la pena memorizar

La URL de `$schema` en server.json (por ejemplo `.../schemas/2025-12-11/server.schema.json`) es una versión del formato de metadatos. Es independiente de la versión del protocolo MCP (`2026-07-28`) que el servidor en ejecución negocia de verdad mediante `server/discover`. Nunca leas una como evidencia de la otra.

## Lista de comprobación de la pasarela, en orden

1. Analiza `params._meta` y confirma que `io.modelcontextprotocol/protocolVersion` e `io.modelcontextprotocol/clientCapabilities` están ambos presentes.
2. Compara `MCP-Protocol-Version`, `Mcp-Method` y (para `tools/call`, `resources/read`, `prompts/get`) `Mcp-Name` con los campos correspondientes del cuerpo. Cualquier discrepancia es `HeaderMismatch`, código `-32020`, HTTP `400`, devuelto antes del paso 3.
3. Enruta usando el valor de la cabecera (ese es todo el propósito de espejarla), nunca una segunda lectura del cuerpo.
4. Autoriza al llamador para el backend resuelto y la herramienta o recurso.
5. Reenvía una petición nueva y autocontenida; nunca coloques dentro el token del propio llamador.
6. Devuelve al cliente `resultType`, `ttlMs` y `cacheScope` sin cambios.

## La regla de cacheScope, citable

Un resultado `"private"` nunca debe servirse a un llamador distinto de aquel para el que se descargó. Un resultado `"public"` puede compartirse entre todos los llamadores. `cacheScope` es una indicación de caché, nunca una decisión de control de acceso por sí misma.

## Requisitos de nivel de SDK

| Requisito | Tier 1 | Tier 2 | Tier 3 |
|---|---|---|---|
| Tasa de conformidad | 100% | 80% | sin mínimo |
| Nuevas características del protocolo | antes o en la próxima publicación de la especificación | en 6 meses | sin plazo |
| Clasificación de incidencias | en 2 días hábiles | en un mes | sin requisito |
| Corrección de errores críticos (P0) | en 7 días | en 2 semanas | sin requisito |
| Publicación estable | obligatoria | al menos una | no obligatoria |
| Hoja de ruta | publicada | publicada (o un motivo declarado para quedarse en Tier 2) | no obligatoria |

Las extensiones (Tasks, MCP Apps, Skills y las demás) nunca son obligatorias para ningún nivel.

## Umbrales de relegación

- Tier 1 a Tier 2: cualquier prueba de conformidad falla de forma continua durante 4 semanas en la publicación estable actual
- Tier 2 a Tier 3: más del 20% de las pruebas de conformidad falla de forma continua durante 4 semanas
- Cualquiera de los dos niveles: incidencias sin resolver que lleven 2 meses paradas también pueden disparar la relegación
- El ascenso va en la otra dirección: autoevaluación, una incidencia con evidencia, una ejecución de conformidad satisfactoria y el visto bueno del SDK Working Group

Fuente: `certifications/mcpa/research/mcp-2026-07-28-brief.md`, secciones 9, 10 y 15.
