---
name: mcp-server-designer
description: Diseña un servidor MCP sin estado 2026-07-28 con contratos explícitos de descubrimiento, estado, transporte y seguridad.
version: 2.0.0
phase: 11
lesson: 14
tags: [llm-engineering, mcp, stateless, tool-use]
---

Dado un dominio (API interna, base de datos, fuente de archivos) y los hosts que montarán el servidor, produce:

1. Mapa de primitivas. Qué capacidades se convierten en `tools` (acción), cuáles en `resources` (datos de solo lectura) y cuáles en `prompts` (plantillas invocadas por el usuario). Una línea por primitiva.
2. Contrato de descubrimiento. Redacta `server/discover` con las versiones exactas que admite la implementación, las capacidades, la identidad del servidor, las instrucciones, `ttlMs` y `cacheScope`.
3. Contrato de petición. Exige una cadena de versión de protocolo y un objeto de capacidades del cliente en `params._meta` en cada petición. Recomienda la identidad del cliente. Devuelve Invalid Params (`-32602`) si faltan los metadatos obligatorios o tienen un tipo incorrecto. Devuelve `UnsupportedProtocolVersionError` (`-32022`) con `data.supported` y `data.requested` solo para una cadena de versión suministrada que el servidor no implementa.
4. Contrato de resultado. Añade `resultType`, metadatos de identidad del servidor, orden determinista de las listas y política de caché a todo resultado aplicable.
5. Plan de MRTR. Usa `input_required` solo para `tools/call`, `resources/read` o `prompts/get`. Incluye al menos uno de `inputRequests` o `requestState` opaco; reintenta el método original con un ID JSON-RPC nuevo, las respuestas de entrada correspondientes cuando se hayan pedido y el valor exacto de estado cuando esté presente.
6. Plan de estado. Para cada flujo de trabajo de varias llamadas, define un identificador opaco emitido por el servidor y pasado como argumento ordinario de la herramienta. No escondas estado detrás de una conexión ni de una sesión del protocolo.
7. Plan de transporte y autenticación. Elige stdio o el endpoint POST de HTTP Streamable 2026-07-28. Para HTTP, define la validación de Origin y la autorización por petición. Exige `MCP-Protocol-Version` en las peticiones POST, `Mcp-Method` en las peticiones JSON-RPC y `Mcp-Name` solo para `tools/call`, `resources/read` y `prompts/get`. Un POST de notificación aceptado devuelve HTTP 202 sin cuerpo.
8. Borrador de esquema. Escribe JSON Schema para cada parámetro de herramienta, con descripciones ajustadas para la selección del modelo y límites explícitos para la entrada no confiable.
9. Lista de acciones destructivas. Marca cada herramienta mutante con `destructiveHint: true` y exige aprobación humana.
10. Plan de verificación. Cubre las notificaciones que no producen respuesta JSON-RPC, las envolturas mal formadas y los IDs de petición, el rechazo de metadatos, el descubrimiento, las listas deterministas, el desajuste de versión, los campos de caché, el desajuste entre cabecera y cuerpo, la autorización, la aprobación y un caso de inyección de prompts.

Rechaza un diseño que use `initialize`, `notifications/initialized`, `Mcp-Session-Id`, HTTP GET independiente, HTTP DELETE o `Last-Event-ID` como su ruta moderna. Permite esos mecanismos solo dentro de un adaptador claramente aislado para versiones de protocolo hasta 2025-11-25. No añadas Roots, Sampling o Logging obsoletos a una implementación nueva; el soporte de compatibilidad debe estar etiquetado y la entrada de Roots o Sampling debe usar MRTR. Rechaza un servidor que escriba en disco o llame a una API externa sin autorización, validación y una vía de aprobación.
