---
id: issuer-bound-tokens-and-jwks
title: Two issuers, one resource server, no outage
card: protocols
kind: design
level: 4
roles: [agentic-ai-engineer, forward-deployed-ai-engineer]
rounds: [system-design, design-review]
tags: [mcp, oauth, cimd, audience, jwks, issuer]
minutes: 15
lessons: [phases/13-tools-and-protocols/16-mcp-security-oauth-2-1, phases/13-tools-and-protocols/18-mcp-auth-production]
manuals: []
practice: []
cheatsheet: [mcp-security-auth]
related: [protocols/header-body-mismatch-order, protocols/descriptor-pin-rug-pull]
updated: 2026-11-03
---

Despliegas un servidor MCP remoto que acepta tokens de dos authorization servers, uno para el staff y otro para partners. Diseña la enrollación de clientes, la validación de tokens por request y el manejo de llaves de manera que tres cosas se sostengan: un token minteado para un servidor MCP hermano es rechazado, una rotación de llave de firma no causa outage, y un cliente steered a un token endpoint hostil nunca entrega su authorization code.

## Respuesta corta

Publica metadata de protected-resource RFC 9728 que nombre ambos issuers, y trata esa lista como el issuer allow-list. Enrolla un cliente con sus credenciales pre-registradas cuando tiene una relación explícita con ese issuer; de otro modo con un Client ID Metadata Document cuando el issuer anuncia soporte, y usa el registro dinámico deprecado solo como un fallback explícito con el `application_type` correcto. En cada request valida el `iss` pineado, un `aud` igual a la URI de recurso canónica de este servidor, `exp` y el scope que la tool necesita; responde `401` por un token inválido y `403` con `insufficient_scope` por un token válido que carece del scope. Refresca el JWKS en un schedule y re-fetch-ea una vez ante un `kid` desconocido, y deja que el cliente registre el issuer antes de redirigir y compare el `iss` de RFC 9207 en la respuesta de autorización exactamente antes de canjear el code.

## Respuesta completa

### Discovery y la puerta de despliegue

El cliente arranca desde la URL del recurso MCP, fetch-ea el documento RFC 9728, selecciona un authorization server anunciado y fetch-ea su metadata RFC 8414. Mantén el path del recurso cuando construyas la URL well-known: un recurso servido en el path `/mcp` resuelve a `/.well-known/oauth-protected-resource/mcp` en el mismo host. Antes de confiar en un issuer, revisa la metadata mecánicamente: `S256` debe estar anunciado o paras, `response_types_supported` es `["code"]`, y existe al menos un path de enrollación.

### Prioridad de enrollación

| Path | Cuándo | Nota |
|---|---|---|
| cliente pre-registrado | existe una relación explícita con ese issuer | credenciales keyed por issuer |
| Client ID Metadata Document | el issuer anuncia soporte | la URL HTTPS con path es el `client_id` y el `client_id` del documento lo iguala |
| registro dinámico | ninguno de los anteriores | deprecado; declara `native` o `web`; nunca un fallback silencioso tras una falla de CIMD |

Fetchear un CIMD es una operación sensible a SSRF para el issuer. Almacena credenciales minteadas por el issuer bajo el issuer exacto y access tokens bajo `(issuer, resource)`. Si el discovery se mueve de un issuer a otro, re-evalúa la confianza y nunca envíes el secreto, registration token o tokens del primer issuer al segundo. Una URL CIMD es portable porque es self-hosted, no minteada.

### Validación en cada request

```text
token.iss in protected_resource_metadata.authorization_servers
token.aud == canonical MCP resource URI
token.exp in the future
required scope present
```

Un `aud` faltante es un rechazo, nunca un wildcard. El walkthrough del replay: un token para `notes.example.com` presentado a `tasks.example.com` pasa el chequeo de issuer y falla el chequeo de audience, y el servidor devuelve `401` con `WWW-Authenticate: Bearer error="invalid_token"` y un puntero `resource_metadata`. La spec lo llama access-token privilege restriction. Nunca forwardes el token entrante a una API downstream; obtén un token downstream separado.

### Rota en el issuer, refresca en el servidor

El issuer rota publicando la siguiente llave antes de retirar la anterior, así que dos llaves a la vez es el steady state. El resource server solo refresca: un job scheduled sobreescribe `cache[issuer] = {keys, fetched_at}`, y un token con un `kid` desconocido dispara un re-fetch síncrono y luego falla si la llave aún falta. Nunca cables el cache miss a rotate-and-mint: la llave nueva aún no matchea, y los valores `kid` elegidos por un atacante se vuelven un key-creation denial of service.

### La defensa de mix-up vive en el cliente

Un authorization server hostil puede steerear un cliente para que canje el code de un issuer honesto en el token endpoint del atacante. PKCE no lo detiene, porque el cliente entrega su `code_verifier` a cualquier endpoint al que fue steereado. El cliente registra el issuer esperado antes de redirigir y compara el `iss` devuelto como un string simple, sin case folding ni normalización de slash o puerto, antes de enviar el code a cualquier parte.

### Política de falla declarada

| Falla | Comportamiento |
|---|---|
| el refresh scheduled del JWKS falla, `kid` conocido aún cacheado | continúa solo dentro de una ventana stale-on-error declarada |
| `kid` desconocido y el único refresh falla | rechaza |
| introspección no disponible para un token opaco | falla cerrada; nunca conviertas un error de red en `active: true` |
| la metadata del issuer cambia inesperadamente | para la enrollación nueva y la adquisición de tokens |

## Preguntas de seguimiento

- **Nivel 3:** ¿Por qué un chequeo de token por conexión no basta? Esperado: no hay sesión de protocolo; cada request lleva su propio bearer token y se valida por su cuenta.
- **Nivel 3:** Se necesita un step-up de scope para una tool. ¿Qué devuelve el servidor? Esperado: `403` con `WWW-Authenticate: Bearer error="insufficient_scope"` nombrando el scope y la URL `resource_metadata`; el cliente obtiene el consentimiento y reintenta con un request id nuevo.
- **Nivel 4:** Dos step-ups concurrentes producen dos tokens con scopes distintos. ¿Cuál usa el validador? Esperado: el token presentado en la request, nunca un lookup de "el scope actual del usuario", lo que abriría una carrera de time-of-check.
- **Nivel 4:** El issuer de partners cambia su URL de issuer en el discovery. ¿Qué puede reusar el cliente? Esperado: solo una URL CIMD portable; las credenciales minteadas por el issuer previo, los registration tokens y los access tokens son rechazados, y el cliente se re-enrolla.

## Respuestas incorrectas

- "Cualquier token de nuestro propio identity provider está bien." Un token minteado para un servidor hermano pasa el chequeo de issuer; solo el chequeo de audience lo rechaza.
- "Fetcha el JWKS una vez al boot." El validador rechaza cada token tras la próxima rotación hasta un restart; refresca en un schedule y una vez ante un miss.
- "Haz fallback a registro dinámico cuando falle la validación de CIMD." Una falla de seguridad no debe seleccionar un path de enrollación más débil; el fallback es una decisión de configuración explícita.

## Enseñado en

La [lección de OAuth](../../../phases/13-tools-and-protocols/16-mcp-security-oauth-2-1/) construye la enrollación y el flow, y la [lección de auth de producción](../../../phases/13-tools-and-protocols/18-mcp-auth-production/) añade el refresh del JWKS, el replay de audience y la tabla de fallas.