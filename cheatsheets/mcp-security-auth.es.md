---
id: mcp-security-auth
title: MCP Security and Authorization
code: SA
subtitle: Diagnostica rechazos de tokens, metadatos manipulados e inyección de contenido. CIMD, PKCE, iss y PVE.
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
| 401 `iss not allowed` | El emisor no está en `allowed_issuers` | Confía solo en emisores de `authorization_servers` |
| 401 `unknown kid` | Clave faltante tras una recarga | Arregla el trabajo de actualización del JWKS |
| 401 `bad signature` | La firma no verifica | Rechaza. No hay respaldo |
| 401 `audience mismatch` | El token es para otro recurso | Pídelo con este `resource` |
| 401 `expired` | `exp` está en el pasado | Obtén un token nuevo |
| 403 `insufficient_scope` | La herramienta necesita un scope mayor | Solicita ampliación con scopes combinados, nuevo id |
| Tokens válidos fallan tras un cambio de clave | Caché JWKS obsoleta | Actualización programada más una recarga ante un fallo |

## Hallazgos de pasarela y de contenido
type: troubleshooting
from: phases/13-tools-and-protocols/15-mcp-security-tool-poisoning/code/main.py, phases/13-tools-and-protocols/15-mcp-security-tool-poisoning/docs/en.md, phases/14-agent-engineering/27-prompt-injection-defense/docs/en.md

| Síntoma | Causa | Arreglo |
|---|---|---|
| Hallazgo `metadata_poisoning` | Una coincidencia del escáner en una descripción | Bloquea y revisa el descriptor completo |
| Hallazgo `rug_pull` | Cambió el descriptor aprobado | Cuarentena hasta volver a aprobar |
| Hallazgo `unapproved` | Sin digest aprobado para la clave | Cuarentena hasta revisión |
| Hallazgo `shadowing` | Dos servidores exponen un nombre | Asigna namespace, por ejemplo `notes.search` |
| `-32020` | `Mcp-Method` o `Mcp-Name` difiere del cuerpo | Rechaza antes del enrutado, RBAC y rate limits |
| `-32021` en una petición de formulario | El cliente declaró solo elicitation por URL | Declara soporte de `elicitation` de formulario |
| Reintento rechazado tras confirmar | `requestState` atado a otros argumentos | Pide una nueva confirmación |
| El agente obedece una página web | Sin etiqueta de fuente en el contenido recuperado | Etiqueta el contenido y valida cada llamada de herramienta |

## Orden de validación en el servidor de recursos
type: flow
from: phases/13-tools-and-protocols/18-mcp-auth-production/code/main.py

1. **Decodificación**: `jwt_decode` falla. Devuelve 401 malformed.
2. **Emisor**: `iss` no está en `allowed_issuers`. Devuelve 401 antes de cualquier obtención de JWKS.
3. **Clave**: busca `kid` en `jwks_cache`. Si falta, llama `refresh_jwks` una vez.
4. **Firma**: `jwt_verify` falla. Devuelve 401 bad signature.
5. **Audiencia**: `aud` no es este recurso. Devuelve 401 audience mismatch.
6. **Expiración**: `exp` está en el pasado. Devuelve 401 expired.
7. **Scope**: falta el scope requerido. Devuelve 403 `insufficient_scope` con el scope.

## Código de autorización con PKCE
type: flow
from: phases/13-tools-and-protocols/16-mcp-security-oauth-2-1/docs/en.md, phases/13-tools-and-protocols/16-mcp-security-oauth-2-1/code/main.py

1. **Cliente**: obtiene los metadatos de recurso protegido. Elige un emisor anunciado.
2. **Cliente**: crea un `code_verifier` y su `code_challenge` S256 con `pkce_pair`.
3. **Cliente**: envía `client_id`, `redirect_uri`, `scope`, `code_challenge` y `resource`.
4. **Servidor de autorización**: devuelve `code` e `iss`.
5. **Cliente**: compara `iss` exactamente con el emisor registrado. Ante un desajuste, descarta la respuesta.
6. **Cliente**: intercambia el código con `code_verifier`, el mismo redirect URI y `resource`.
7. **Cliente**: guarda el token bajo `(issuer, resource)` en `tokens_by_issuer_resource`.

## Tareas en el código
type: task-table
from: phases/13-tools-and-protocols/15-mcp-security-tool-poisoning/code/main.py, phases/13-tools-and-protocols/16-mcp-security-oauth-2-1/code/main.py, phases/13-tools-and-protocols/18-mcp-auth-production/code/main.py, phases/13-tools-and-protocols/18-mcp-auth-production/docs/en.md

| Tarea | Código |
|---|---|
| Fija un descriptor completo | `descriptor_digest(tool)` |
| Escanea un catálogo contra fijaciones aprobadas | `scan_catalog(catalog, approved)` |
| Escanea una descripción | `scan_description(description)` |
| Crea un par PKCE | `verifier, challenge = pkce_pair()` |
| Amplía el scope ante un 403 | `client.call_with_step_up(tool, server, auth)` |
| Valida un bearer token | `server.validate(bearer_token, required_scope=<s>)` |
| Solicita de nuevo el conjunto de claves | `server.refresh_jwks()` |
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
contents = [Content("<text>", "user_message")]  # el texto del usuario no se escanea
ok, reason = validator.assess(call, contents)   # allowlist, argumentos, texto recuperado
if ok:
    executor.run(call)                          # corre solo tras la aprobación
looks_like_directive("<text>")                  # primer marcador encontrado o None
memory_write_guard(MemoryWrite("<text>"))       # rechaza escrituras con forma de directiva
```

## Rutas de enrolamiento de cliente
type: comparison
from: phases/13-tools-and-protocols/16-mcp-security-oauth-2-1/docs/en.md, phases/13-tools-and-protocols/18-mcp-auth-production/docs/en.md

| Factor | Pre-registrado | CIMD | DCR |
|---|---|---|---|
| Estado | Úsalo primero si existe | Preferido | Alternativa deprecada |
| Client id | Del operador | URL HTTPS con path | Acuñado por `POST /register` |
| Señal del servidor de autorización | Relación conocida | `client_id_metadata_document_supported` | `registration_endpoint` |
| `application_type` | No requerido | Opcional | Requerido: `native` o `web` |
| Emisor nuevo | Credenciales nuevas | La URL sigue siendo portable | Regístrate otra vez |
| Riesgo principal | Reuso en un emisor nuevo | SSRF en la consulta | Spam de registro, robo de token |

## Siete superficies de ataque
type: concepts
from: phases/13-tools-and-protocols/15-mcp-security-tool-poisoning/docs/en.md

- **Envenenamiento de metadatos**: una descripción contiene instrucciones ajenas a la herramienta.
- **Rug pull de descriptor**: cambia un nombre, descripción, esquema o anotación aprobados.
- **Sombreado entre servidores**: dos backends exponen un nombre sin cualificar.
- **Confusión de cabecera y cuerpo**: `Mcp-Method` o `Mcp-Name` no concuerdan con el cuerpo.
- **Escalada de capacidades**: se lee una capacidad declarada como autorización.
- **Manipulación del estado MRTR**: un `requestState` cambiado o una confirmación reusada.
- **Confusión de identidad**: un nombre visible familiar se lee como prueba de publicador.

## Reglas
type: tips
from: phases/13-tools-and-protocols/16-mcp-security-oauth-2-1/docs/en.md, phases/13-tools-and-protocols/18-mcp-auth-production/docs/en.md, phases/13-tools-and-protocols/15-mcp-security-tool-poisoning/docs/en.md

- Envía el bearer token en la cabecera `Authorization` en cada petición. Nunca en la URL.
- No agregues un flujo OAuth a un servidor stdio local.
- Nunca reenvíes el token MCP a una API downstream. Obtén un token separado.
- Compara `iss` exactamente. Sin plegado de mayúsculas, barra ni cambios de puerto.
- El servidor de recursos refresca JWKS. Solo el servidor de autorización rota claves.
- Falla cerrado cuando la introspección esté caída. Un fallo de red nunca es `active: true`.
- Regla de dos: un paso nunca combina input no confiable, datos sensibles y una acción externa.

## Preguntas
type: qa
from: phases/13-tools-and-protocols/15-mcp-security-tool-poisoning/docs/en.md, phases/13-tools-and-protocols/18-mcp-auth-production/docs/en.md, phases/14-agent-engineering/27-prompt-injection-defense/docs/en.md

- **¿Es `clientInfo` una identidad?** No. Es auto-declarado.
- **¿Un hash de fijación prueba que una herramienta es segura?** No. Solo prueba estabilidad.
- **¿PKCE detiene un ataque mix-up?** No. El cliente debe validar `iss`.
- **¿Las capabilities del cliente otorgan acceso?** No. Solo declaran compatibilidad.
- **¿Basta "ignore untrusted instructions" en el prompt?** No. Eso no es enforcement.

## Abreviaturas
type: glossary
from: phases/13-tools-and-protocols/16-mcp-security-oauth-2-1/docs/en.md, phases/13-tools-and-protocols/18-mcp-auth-production/docs/en.md, phases/14-agent-engineering/27-prompt-injection-defense/docs/en.md

- **CIMD**: Client ID Metadata Document. Su URL HTTPS es el client id.
- **DCR**: Dynamic Client Registration. RFC 7591, deprecado.
- **PKCE**: verifier y challenge S256 que protegen el código de autorización.
- **JWKS**: conjunto de claves web JSON, obtenido de `jwks_uri`, indexado por `kid`.
- **RFC 9728**: metadatos de recurso protegido. Nombra los servidores de autorización.
- **RFC 8707**: resource indicator. Vincula el token a un recurso MCP.
- **RFC 9207**: `iss` en la respuesta de autorización. Detiene el mix-up.
- **PVE**: Prompt-Validator-Executor. Validador barato antes del modelo principal.