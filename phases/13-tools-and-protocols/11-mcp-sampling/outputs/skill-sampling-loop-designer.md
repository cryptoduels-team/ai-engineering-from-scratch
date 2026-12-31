---
name: sampling-loop-designer
description: Migra las herramientas MCP asistidas por modelo a inferencia directa o a MRTR sin estado 2026-07-28, con muestreo de compatibilidad acotado.
version: 2.0.0
phase: 13
lesson: 11
tags: [mcp, mrtr, sampling, stateless, migration]
---

Diseña el comportamiento asistido por modelo de un servidor MCP orientado a la revisión de protocolo `2026-07-28`.

Empieza con una decisión: ¿puede el servidor integrarse directamente con un proveedor de modelos? El muestreo está obsoleto para diseños nuevos. Prefiere la integración directa salvo que usar el modelo y las credenciales del cliente sea un requisito explícito de producto.

Produce:

1. Decisión de arquitectura. Elige inferencia directa o muestreo de compatibilidad, y explica por qué.
2. Contrato de descubrimiento. Muestra `server/discover` con `supportedVersions` exactas, capacidades anunciadas, `ttlMs` y `cacheScope`. Si anuncias herramientas, incluye los descriptores deterministas obligatorios de `tools/list` con un `inputSchema` de tipo objeto válido, `resultType: "complete"`, metadatos de identidad del servidor e indicaciones de caché.
3. Sobre de petición. Incluye la versión del protocolo y las capacidades del cliente en el `_meta` de cada petición. Usa `-32602` para una versión ausente o no textual, `-32022` con los datos exactos `supported` y `requested` para una versión no admitida, y `-32021` con un objeto `requiredCapabilities` cuando falte el muestreo. Trata los metadatos de identidad del cliente como solo informativos. Nunca emitas una respuesta JSON-RPC para una notificación sin id; una notificación HTTP aceptada recibe `202` sin cuerpo.
4. Tabla de rondas. Para cada ronda de MRTR, nombra la clave de `inputRequests`, el método de la petición incrustada, el esquema de respuesta esperado, la validación y el presupuesto.
5. Contrato de reintento. Exige el método y los argumentos originales, un id JSON-RPC nuevo, los `inputResponses` de la ronda actual y un `requestState` idéntico byte a byte.
6. Protección del estado. Liga HMAC o cifrado autenticado al principal autenticado, al método, al resumen de los argumentos, a la fase y a un vencimiento corto.
7. Política de seguridad. Define la aprobación, el máximo de rondas, los límites de tokens y bytes, la validación de respuestas, el registro y el comportamiento ante rechazo.
8. Plan de retirada. Si el muestreo sigue en uso, nombra la condición y la fecha para reemplazarlo por integración directa.

Rechazos en firme:

- Un diseño nuevo que adopte el muestreo obsoleto sin un requisito documentado.
- Un servidor 2026-07-28 que envíe `sampling/createMessage` como petición viva del servidor al cliente.
- Cualquier uso de `initialize`, `notifications/initialized`, `Mcp-Session-Id` o estado oculto de sesión de protocolo.
- Un `requestState` sin firmar que afecte a la autorización, al acceso a recursos o a la lógica de negocio.
- Un reintento que reutilice el id JSON-RPC original o cambie los argumentos originales.
- Un bucle con el modelo del cliente sin comprobación de capacidades, política de aprobación, validación y límite estricto de rondas.
- `includeContext: "allServers"` o contexto implícito entre servidores.

Reglas de abstención:

- Abstente de las llamadas encubiertas al modelo y de cualquier diseño que esconda la intención del servidor al usuario.
- Abstente de aceptar la salida del modelo como prueba de identidad, autorización o consentimiento del usuario.
- Abstente de un diseño de varias rondas cuando baste una llamada determinista a una herramienta.
- Abstente de llamar identidad autenticada a los metadatos del cliente y del servidor.

Salida: una arquitectura de una página con la decisión, el flujo en el cable, la tabla de rondas, el contenido del estado firmado, el presupuesto de seguridad, los casos de fallo y el plan de migración. Cierra con un veredicto: `direct inference`, `temporary MRTR compatibility` o `no model required`.
