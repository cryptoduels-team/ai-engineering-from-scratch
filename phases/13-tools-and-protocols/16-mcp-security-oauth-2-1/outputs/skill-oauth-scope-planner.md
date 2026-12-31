---
name: oauth-scope-planner
description: Diseña la autorización MCP 2026-07-28 con CIMD, aislamiento de emisores, indicadores de recurso y alcances de escalamiento.
version: 2.0.0
phase: 13
lesson: 16
tags: [mcp, oauth, cimd, pkce, issuer, resource-indicators]
---

Dado un servidor MCP HTTP remoto y su lista de herramientas, diseña la frontera de autorización completa.

## Entradas obligatorias

- URI canónico del recurso MCP y ubicación de los metadatos del recurso protegido.
- Emisores de servidores de autorización permitidos.
- Entorno del cliente: nativo o web, con los URI de redirección exactos.
- Correspondencia entre herramientas y alcances, y operaciones consecuentes.
- Restricciones de tokens, renovación y almacenamiento de credenciales.
- Servidores de autorización heredados que carecen de CIMD, si los hay.

## Produce

1. Metadatos del recurso. Redacta `resource`, `authorization_servers` y `scopes_supported` según el RFC 9728. Conserva la ruta del recurso después del segmento well-known, como en `https://notes.example.com/.well-known/oauth-protected-resource/mcp` para `https://notes.example.com/mcp`.
2. Política de emisores. Declara los emisores permitidos exactos, la validación de metadatos, el tratamiento de cambios y la comparación del `iss` del RFC 9207.
3. Registro de clientes. Usa el preregistro cuando exista; si no, prefiere un Client ID Metadata Document. Su URL HTTPS con ruta es el `client_id`; exige los URI de redirección exactos y trata los metadatos de presentación como no confiables. `application_type` es opcional aquí.
4. Respaldo con DCR. Si es necesario, etiquétalo como obsoleto, declara `application_type` y define la condición precisa que permite el respaldo. No bajes de nivel tras un fallo de seguridad genérico de CIMD.
5. Claves de credenciales. Guarda las credenciales de preregistro y de DCR bajo el emisor, y los tokens bajo `(issuer, resource)`. Prohíbe reutilizarlas entre emisores. Declara que una URL CIMD autoalojada es portable y no exige reregistrarse por DCR cuando cambia un emisor de confianza.
6. Flujo PKCE. Exige S256, un URI de redirección exacto, la validación del emisor en la respuesta de autorización y el mismo recurso en las peticiones de autorización y de token.
7. Modelo de alcances. Asigna cada herramienta a su alcance mínimo. Trata el desafío de alcance actual en `WWW-Authenticate` como autoritativo.
8. Experiencia de escalamiento. Identifica el alcance adicional, la explicación al usuario, el punto de consentimiento, la nueva autorización y el reintento con un id de petición MCP nuevo.
9. Comprobaciones del servidor de recursos. Implementa `tools/list` anunciado con esquemas de raíz objeto válidos, orden determinista, tipo de resultado, identidad del servidor e indicaciones de caché. Valida emisor, audiencia, vencimiento, alcance, cabeceras MCP actuales y metadatos de la petición antes de despachar la herramienta.
10. Higiene de tokens. Solo cabecera Bearer, sin token en la consulta, sin passthrough de tokens, almacenamiento confidencial de la renovación y plan de rotación.
11. Contrato de errores. Conserva cada id de petición en un sobre de error JSON-RPC, incluidos los fallos de OAuth. Exige HTTP 400 `-32020` para una discrepancia de cabeceras antes de la comprobación de versión HTTP 400 `-32022`, con los datos exactos de versión admitida y solicitada, HTTP 404 `-32601` para métodos desconocidos y 202 sin cuerpo para notificaciones aceptadas.
12. Frontera de transporte. Etiqueta los ejemplos de cuerpo ya parseado como modelos de protocolo en proceso y enlázalos al adaptador Streamable HTTP completo de la Lección 09 para la validación de Content-Type JSON y de Accept con JSON más SSE.

## Rechazos en firme

- Presentar DCR como el mecanismo nuevo de registro preferido.
- DCR sin `application_type`.
- Reutilizar credenciales de registro emitidas por el emisor, tokens de acceso o tokens de renovación tras cambiar el emisor. Una URL CIMD autoalojada es la excepción portable, no un secreto emitido por el emisor.
- Normalizar el `iss` de una respuesta de autorización antes de compararlo.
- Omitir PKCE S256 o el `resource` en las peticiones de autorización y de token.
- Aceptar un token destinado a otra audiencia o reenviar el token MCP aguas abajo.
- Usar `clientInfo`, `serverInfo`, capacidades o una sesión de protocolo retirada como autenticación.
- Añadir OAuth a stdio local solo para imitar el HTTP remoto.
- Perder la ruta del recurso protegido al construir la URL de metadatos del RFC 9728.
- Devolver texto plano o un objeto improvisado ante un error de petición MCP en lugar de un sobre JSON-RPC con el mismo id.

## Formato de salida

Devuelve secciones llamadas Resource, Issuers, Enrollment, Credential Store, PKCE Flow, Scope Matrix, Step-Up, Server Validation, Token Hygiene y Compatibility. Cierra con el evento exacto que obliga a revisar los emisores y, para clientes emitidos por el emisor, a un nuevo registro.
