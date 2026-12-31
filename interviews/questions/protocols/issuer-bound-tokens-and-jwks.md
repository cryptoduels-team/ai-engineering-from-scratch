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

Despliegas un servidor MCP remoto que acepta tokens de dos servidores de autorización, uno para el personal y otro para socios. Diseña la enrolación de clientes, la validación de tokens por solicitud y el manejo de llaves de manera que tres cosas se sostengan: un token emitido para un servidor MCP hermano es rechazado, una rotación de llave de firma no causa una caída, y un cliente dirigido a un endpoint de tokens hostil nunca entrega su authorization code.

## Respuesta corta

Publica metadata de protected-resource RFC 9728 que nombre ambos emisores, y trata esa lista como el allowlist de emisores. Enrola un cliente con sus credenciales pre-registradas cuando tiene una relación explícita con ese emisor; de otro modo con un Client ID Metadata Document cuando el emisor anuncia soporte, y usa el registro dinámico deprecado solo como un mecanismo alternativo explícito con el `application_type` correcto. En cada solicitud valida el `iss` esperado, un `aud` igual a la URI de recurso canónica de este servidor, `exp` y el scope que la herramienta necesita; responde `401` por un token inválido y `403` con `insufficient_scope` por un token válido que carece del scope. Refresca el JWKS en un schedule y vuelve a solicitarlo una vez ante un `kid` desconocido, y deja que el cliente registre el emisor antes de redirigir y compare el `iss` de RFC 9207 en la respuesta de autorización exactamente antes de canjear el code.

## Respuesta completa

### Discovery y la puerta de despliegue

El cliente arranca desde la URL del recurso MCP, obtiene el documento RFC 9728, selecciona un servidor de autorización anunciado y obtiene su metadata RFC 8414. Mantén el path del recurso cuando construyas la URL well-known: un recurso servido en el path `/mcp` resuelve a `/.well-known/oauth-protected-resource/mcp` en el mismo host. Antes de confiar en un emisor, revisa la metadata mecánicamente: `S256` debe estar anunciado o paras, `response_types_supported` es `["code"]`, y existe al menos un path de enrolación.

### Prioridad de enrolación

| Ruta | Cuándo | Nota |
|---|---|---|
| cliente pre-registrado | existe una relación explícita con ese emisor | credenciales asociadas al emisor |
| Client ID Metadata Document | el emisor anuncia soporte | la URL HTTPS con path es el `client_id` y el `client_id` del documento lo iguala |
| registro dinámico | ninguno de los anteriores | deprecado; declara `native` o `web`; nunca un mecanismo alternativo silencioso tras un fallo de CIMD |

Obtener un CIMD es una operación sensible a SSRF para el emisor. Almacena credenciales emitidas por el emisor bajo el emisor exacto y access tokens bajo `(issuer, resource)`. Si el discovery se mueve de un emisor a otro, vuelve a evaluar la confianza y nunca envíes el secreto, registration token o tokens del primer emisor al segundo. Una URL CIMD es portable porque es self-hosted, no emitida.

### Validación en cada solicitud

```text
token.iss in protected_resource_metadata.authorization_servers
token.aud == canonical MCP resource URI
token.exp in the future
required scope present
```

Un `aud` faltante es un rechazo, nunca un wildcard. El walkthrough del replay: un token para `notes.example.com` presentado a `tasks.example.com` pasa la comprobación de emisor y falla la de audiencia, y el servidor devuelve `401` con `WWW-Authenticate: Bearer error="invalid_token"` y un puntero `resource_metadata`. La especificación lo llama access-token privilege restriction. Nunca reenvíes el token entrante a una API downstream; obtén un token downstream separado.

### Rota en el emisor, refresca en el servidor

El emisor rota publicando la siguiente llave antes de retirar la anterior, así que dos llaves a la vez es el estado estable. El resource server solo refresca: un job programado sobreescribe `cache[issuer] = {keys, fetched_at}`, y un token con un `kid` desconocido dispara una nueva solicitud síncrona y luego falla si la llave aún falta. Nunca conectes el cache miss a rotate-and-mint: la clave nueva aún no coincide, y los valores `kid` elegidos por un atacante se vuelven un key-creation denial of service.

### La defensa de mix-up vive en el cliente

Un servidor de autorización hostil puede dirigir a un cliente para que canjee el código de un emisor honesto en el token endpoint del atacante. PKCE no lo detiene, porque el cliente entrega su `code_verifier` a cualquier endpoint al que fue dirigido. El cliente registra el emisor esperado antes de redirigir y compara el `iss` devuelto como una cadena simple, sin normalizar mayúsculas ni normalizar barra o puerto, antes de enviar el código a cualquier parte.

### Política de falla declarada

| Falla | Comportamiento |
|---|---|
| el refresco programado del JWKS falla, `kid` conocido aún almacenado en caché | continúa solo dentro de una ventana stale-on-error declarada |
| `kid` desconocido y el único refresco falla | rechaza |
| introspección no disponible para un token opaco | falla cerrada; nunca conviertas un error de red en `active: true` |
| la metadata del emisor cambia inesperadamente | para la enrolación nueva y la adquisición de tokens |

## Preguntas de seguimiento

- **Nivel 3:** ¿Por qué un chequeo de token por conexión no basta? Esperado: no hay sesión de protocolo; cada solicitud lleva su propio bearer token y se valida por su cuenta.
- **Nivel 3:** Se necesita un step-up de scope para una herramienta. ¿Qué devuelve el servidor? Esperado: `403` con `WWW-Authenticate: Bearer error="insufficient_scope"` nombrando el scope y la URL `resource_metadata`; el cliente obtiene el consentimiento y reintenta con un id de solicitud nuevo.
- **Nivel 4:** Dos step-ups concurrentes producen dos tokens con scopes distintos. ¿Cuál usa el validador? Esperado: el token presentado en la solicitud, nunca un lookup de "el scope actual del usuario", lo que abriría una carrera de time-of-check.
- **Nivel 4:** El emisor de socios cambia su URL de emisor en el discovery. ¿Qué puede reusar el cliente? Esperado: solo una URL CIMD portable; las credenciales emitidas por el emisor previo, los registration tokens y los access tokens son rechazados, y el cliente se re-enrola.

## Respuestas incorrectas

- "Cualquier token de nuestro propio proveedor de identidad está bien." Un token emitido para un servidor hermano pasa la comprobación de emisor; solo la de audiencia lo rechaza.
- "Obtén el JWKS una vez al arrancar." El validador rechaza cada token tras la próxima rotación hasta un reinicio; refresca en un schedule y una vez ante un miss.
- "Usa el registro dinámico como alternativa cuando falle la validación de CIMD." Un fallo de seguridad no debe seleccionar una ruta de enrolación más débil; el mecanismo alternativo es una decisión de configuración explícita.

## Enseñado en

La [lección de OAuth](../../../phases/13-tools-and-protocols/16-mcp-security-oauth-2-1/) construye la enrolación y el flow, y la [lección de auth de producción](../../../phases/13-tools-and-protocols/18-mcp-auth-production/) añade el refresco del JWKS, el replay de audiencia y la tabla de fallos.