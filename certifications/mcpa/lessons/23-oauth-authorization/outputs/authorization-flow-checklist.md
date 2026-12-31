---
description: Una referencia de una página para autorizar servidores MCP basados en HTTP, alineada a MCP 2026-07-28.
---

# Lista de comprobación del flujo de autorización OAuth

Una referencia de una página para autorizar servidores MCP basados en HTTP, alineada a MCP 2026-07-28.

## Los tres roles

- Servidor MCP: un servidor de recursos OAuth 2.1. Acepta o rechaza tokens bearer.
- Cliente MCP: un cliente OAuth 2.1. Conduce el flujo y adjunta tokens a las peticiones.
- Servidor de autorización: un servicio aparte que autentica al usuario y emite tokens.
- Los servidores stdio SHOULD NOT ejecutar este flujo en absoluto; leen las credenciales del entorno en su lugar.

## Descubrimiento de Protected Resource Metadata (tras un 401)

1. Analiza `WWW-Authenticate` en busca de `resource_metadata="..."`. Si está presente, descarga esa URL y detente.
2. Si no, recurre a las URIs well-known, en orden:
   - `https://<host>/.well-known/oauth-protected-resource<path>` (específica de la ruta)
   - `https://<host>/.well-known/oauth-protected-resource` (raíz)

El documento nombra `resource` y al menos una entrada en `authorization_servers`.

## Descubrimiento de metadatos del servidor de autorización

Para un emisor con un componente de ruta (`https://auth.example.com/tenant1`):

1. `https://auth.example.com/.well-known/oauth-authorization-server/tenant1`
2. `https://auth.example.com/.well-known/openid-configuration/tenant1`
3. `https://auth.example.com/tenant1/.well-known/openid-configuration`

Para un emisor sin ruta (`https://auth.example.com`):

1. `https://auth.example.com/.well-known/oauth-authorization-server`
2. `https://auth.example.com/.well-known/openid-configuration`

El campo `issuer` del documento descargado MUST ser igual al identificador de emisor usado para construir la URL. Rechaza el documento en caso contrario, incluso si la descarga en sí tuvo éxito.

## PKCE

- PKCE es obligatorio; usa `S256` siempre que sea técnicamente posible.
- Si `code_challenge_methods_supported` no aparece en los metadatos del servidor de autorización, niégate a continuar. No hay otra forma de confirmar que admite PKCE.
- `code_challenge = base64url(sha256(code_verifier))`, calculado con `hashlib` y `base64` de la biblioteca estándar.

## Indicador de recurso (RFC 8707)

- Envía `resource` tanto en la petición de autorización como en la de token, siempre, aunque el servidor de autorización lo ignore.
- El valor es la URI canónica del servidor MCP: esquema y host en minúsculas, sin fragmento, sin barra final salvo que la barra tenga significado.
- Ejemplo: `https://mcp.example.com/mcp`.

## Validación de iss (RFC 9207): la tabla de cuatro filas

| El servidor anuncia `authorization_response_iss_parameter_supported` | `iss` en la respuesta | Acción del cliente |
|---|---|---|
| true | presente | comparar con el emisor registrado exactamente |
| true | ausente | rechazar la respuesta |
| false o ausente | presente | comparar con el emisor registrado exactamente |
| false o ausente | ausente | continuar |

Registra el emisor esperado antes de redirigir. Aplica esta comprobación también a las respuestas de error.

## Uso del token

- `Authorization: Bearer <token>` en cada petición HTTP. Nunca en la cadena de consulta.
- El servidor MUST validar la audiencia del token contra su propia URI canónica y rechazar cualquier otra.
- El paso directo de tokens hacia APIs externas está prohibido; usa un token aparte para las llamadas a servicios externos.
- Los tokens de refresco no están garantizados; los de clientes públicos se rotan.

## Códigos de estado

| Código | Significado | Cuándo |
|---|---|---|
| 401 | Unauthorized | Sin token, token inválido, token caducado o audiencia incorrecta |
| 403 | Forbidden | El token es válido pero le falta un alcance obligatorio |
| 400 | Bad Request | La propia petición de autorización estaba mal formada |

## Recuerda para el examen

- El rechazo por un token ausente o inválido ocurre en la capa HTTP: sin cuerpo de error JSON-RPC.
- PKCE sin `S256` anunciado como admitido es una negativa dura, no una advertencia.
- Un token bien formado y no caducado con la audiencia incorrecta se sigue rechazando con 401.
- El registro de cliente (cómo se obtiene un `client_id`) y la escalada de alcance en tiempo de ejecución son lecciones aparte.

Fuente: `certifications/mcpa/research/mcp-2026-07-28-brief.md`, sección 12.
