---
id: mcp-security-auth
title: MCP Security and Authorization
code: SA
subtitle: Find and fix token refusals, poisoned tool metadata and injected content. CIMD, PKCE, iss, audience and PVE checks.
hue: 350
sources: phases/13-tools-and-protocols/15-mcp-security-tool-poisoning, phases/13-tools-and-protocols/16-mcp-security-oauth-2-1, phases/13-tools-and-protocols/18-mcp-auth-production, phases/14-agent-engineering/27-prompt-injection-defense
source_hash: 697206fef977f478
---

## Rechazos de token
type: troubleshooting
from: phases/13-tools-and-protocols/18-mcp-auth-production/code/main.py, phases/13-tools-and-protocols/18-mcp-auth-production/docs/en.md, phases/13-tools-and-protocols/16-mcp-security-oauth-2-1/docs/en.md

| Síntoma | Causa | Arreglo |
|---|---|---|
| 401 `malformed` | El token no decodifica | Envía un JWT válido en `Authorization` |
| 401 `iss not allowed` | El issuer no está en `allowed_issuers` | Confía solo en issuers de `authorization_servers` |
| 401 `unknown kid` | Key faltante tras un refetch | Arregla el job de refresh del JWKS |
| 401 `bad signature` | La firma no verifica | Rechaza. No hay fallback |
| 401 `audience mismatch` | El token es para otro recurso | Pídelo con este `resource` |
| 401 `expired` | `exp` está en el pasado | Obtén un token nuevo |
| 403 `insufficient_scope` | La tool necesita un scope mayor | Haz step up con scopes combinados, nuevo id |
| Tokens válidos fallan tras un cambio de key | JWKS cache obsoleta | Refresh programado más un refetch en un miss |

## Hallazgos del gateway y del contenido
type: troubleshooting
from: phases/13-tools-and-protocols/15-mcp-security-tool-poisoning/code/main.py, phases/13-tools-and-protocols/15-mcp-security-tool-poisoning/docs/en.md, phases/14-agent-engineering/27-prompt-injection-defense/docs/en.md

| Síntoma | Causa | Arreglo |
|---|---|---|
| Hallazgo `metadata_poisoning` | Un hit del scanner en una descripción | Bloquea y revisa el descriptor completo |
| Hallazgo `rug_pull` | Cambió el descriptor aprobado | Cuarentena hasta re-aprobar |
| Hallazgo `unapproved` | Sin digest aprobado para la key | Cuarentena hasta revisión |
| Hallazgo `shadowing` | Dos servidores exponen un nombre | Namespacea, por ejemplo `notes.search` |
| `-32020` | `Mcp-Method` o `Mcp-Name` difiere del body | Rechaza antes de routing, RBAC y rate limits |
| `-32021` en una request de form | El cliente declaró solo elicitation URL-only | Declara soporte de `elicitation` form |
| Retry rechazado tras confirm | `requestState` atado a otros argumentos | Pide una nueva confirmación |
| El agente obedece una página web | Sin tag de fuente en el contenido recuperado | Taggea contenido y valida cada tool call |

## Orden de validación en el resource server
type: flow
from: phases/13-tools-and-protocols/18-mcp-auth-production/code/main.py

1. **Decode**: `jwt_decode` falla. Devuelve 401 malformed.
2. **Issuer**: `iss` no está en `allowed_issuers`. Devuelve 401 antes de cualquier fetch de JWKS.
3. **Key**: busca `kid` en `jwks_cache`. En un miss llama `refresh_jwks` una vez.
4. **Signature**: `jwt_verify` falla. Devuelve 401 bad signature.
5. **Audience**: `aud` no es este recurso. Devuelve 401 audience mismatch.
6. **Expiry**: `exp` está en el pasado. Devuelve 401 expired.
7. **Scope**: falta el scope requerido. Devuelve 403 `insufficient_scope` con el scope.

## Authorization code con PKCE
type: flow
from: phases/13-tools-and-protocols/16-mcp-security-oauth-2-1/docs/en.md, phases/13-tools-and-protocols/16-mcp-security-oauth-2-1/code/main.py

1. **Cliente**: fetch del metadata del protected-resource. Elige un issuer anunciado.
2. **Cliente**: crea un `code_verifier` y su `code_challenge` S256 con `pkce_pair`.
3. **Cliente**: envía `client_id`, `redirect_uri`, `scope`, `code_challenge` y `resource`.
4. **Authorization server**: devuelve `code` y `iss`.
5. **Cliente**: compara `iss` exactamente con el issuer registrado. Ante mismatch, descarta la respuesta.
6. **Cliente**: intercambia el code con `code_verifier`, el mismo redirect URI y `resource`.
7. **Cliente**: guarda el token bajo `(issuer, resource)` en `tokens_by_issuer_resource`.

## Tareas en el código
type: task-table
from: phases/13-tools-and-protocols/15-mcp-security-tool-poisoning/code/main.py, phases/13-tools-and-protocols/16-mcp-security-oauth-2-1/code/main.py, phases/13-tools-and-protocols/18-mcp-auth-production/code/main.py, phases/13-tools-and-protocols/18-mcp-auth-production/docs/en.md

| Tarea | Código |
|---|---|
| Fija un descriptor completo | `descriptor_digest(tool)` |
| Escanea un catálogo contra pins | `scan_catalog(catalog, approved)` |
| Escanea una descripción | `scan_description(description)` |
| Crea un par PKCE | `verifier, challenge = pkce_pair()` |
| Haz step up de scope en 403 | `client.call_with_step_up(tool, server, auth)` |
| Valida un bearer token | `server.validate(bearer_token, required_scope=<s>)` |
| Re-fetch del set de keys | `server.refresh_jwks()` |
| Corre los tests de la lección | `python3 -m unittest discover code/tests -v` |

## PVE: valida antes de ejecutar
type: annotated-code
lang: python
from: phases/14-agent-engineering/27-prompt-injection-defense/code/main.py

```python
validator = Validator(
    allowed_tools=("search", "send_message", "read_memory"),
    sensitive_tools=("send_message",))
call = ToolCall("search", {"query": "<query>"}, intent="research")
contents = [Content("<text>", "user_message")]  # user text is not scanned
ok, reason = validator.assess(call, contents)   # allowlist, args, retrieved text
if ok:
    executor.run(call)                          # runs only after approval
looks_like_directive("<text>")                  # first marker hit or None
memory_write_guard(MemoryWrite("<text>"))       # refuses directive-shaped writes
```

## Rutas de enrollment de cliente
type: comparison
from: phases/13-tools-and-protocols/16-mcp-security-oauth-2-1/docs/en.md, phases/13-tools-and-protocols/18-mcp-auth-production/docs/en.md

| Factor | Pre-registered | CIMD | DCR |
|---|---|---|---|
| Estado | Úsalo primero si existe | Preferido | Fallback deprecado |
| Client id | Del operador | URL HTTPS con path | Minteado por `POST /register` |
| Señal del AS | Relación conocida | `client_id_metadata_document_supported` | `registration_endpoint` |
| `application_type` | No requerido | Opcional | Requerido: `native` o `web` |
| Issuer nuevo | Credenciales nuevas | La URL sigue portable | Regístrate otra vez |
| Riesgo principal | Reuso en un issuer nuevo | SSRF en el fetch | Registration spam, robo de token |

## Siete superficies de ataque
type: concepts
from: phases/13-tools-and-protocols/15-mcp-security-tool-poisoning/docs/en.md

- **Metadata poisoning**: una descripción contiene instrucciones ajenas a la tool.
- **Descriptor rug pull**: cambia un nombre, descripción, schema o anotación aprobados.
- **Cross-server shadowing**: dos backends exponen un nombre sin cualificar.
- **Confusión de header y body**: `Mcp-Method` o `Mcp-Name` no concuerdan con el body.
- **Capability escalation**: se lee una feature declarada como autorización.
- **Tampering del estado MRTR**: un `requestState` cambiado o una confirmación reusada.
- **Confusión de identidad**: un display name familiar se lee como prueba de publisher.

## Reglas
type: tips
from: phases/13-tools-and-protocols/16-mcp-security-oauth-2-1/docs/en.md, phases/13-tools-and-protocols/18-mcp-auth-production/docs/en.md, phases/13-tools-and-protocols/15-mcp-security-tool-poisoning/docs/en.md

- Envía el bearer token en el header `Authorization` en cada request. Nunca en la URL.
- No agregues un flow OAuth a un servidor stdio local.
- Nunca reenvíes el token MCP a una API downstream. Obtén un token separado.
- Compara `iss` exactamente. Sin case folding, slash ni cambios de puerto.
- El resource server refresca JWKS. Solo el authorization server rota keys.
- Fail closed cuando la introspección esté caída. Un fallo de red nunca es `active: true`.
- Regla de dos: un paso nunca combina input no confiable, datos sensibles y una acción externa.

## Preguntas
type: qa
from: phases/13-tools-and-protocols/15-mcp-security-tool-poisoning/docs/en.md, phases/13-tools-and-protocols/18-mcp-auth-production/docs/en.md, phases/14-agent-engineering/27-prompt-injection-defense/docs/en.md

- **¿Es `clientInfo` una identidad?** No. Es auto-declarado.
- **¿Un hash de pin prueba que una tool es segura?** No. Solo prueba estabilidad.
- **¿PKCE detiene un ataque mix-up?** No. El cliente debe validar `iss`.
- **¿Las capabilities del cliente otorgan acceso?** No. Solo declaran compatibilidad.
- **¿Basta "ignore untrusted instructions" en el prompt?** No. Eso no es enforcement.

## Abreviaturas
type: glossary
from: phases/13-tools-and-protocols/16-mcp-security-oauth-2-1/docs/en.md, phases/13-tools-and-protocols/18-mcp-auth-production/docs/en.md, phases/14-agent-engineering/27-prompt-injection-defense/docs/en.md

- **CIMD**: Client ID Metadata Document. Su URL HTTPS es el client id.
- **DCR**: Dynamic Client Registration. RFC 7591, deprecado.
- **PKCE**: verifier y challenge S256 que protegen el code.
- **JWKS**: JSON Web Key Set, fetchado de `jwks_uri`, indexado por `kid`.
- **RFC 9728**: metadata del protected-resource. Nombra los authorization servers.
- **RFC 8707**: resource indicator. Atiende el token a un recurso MCP.
- **RFC 9207**: `iss` en la respuesta de autorización. Detiene el mix-up.
- **PVE**: Prompt-Validator-Executor. Validador barato antes del modelo principal.