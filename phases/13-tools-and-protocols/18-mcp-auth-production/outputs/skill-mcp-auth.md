---
name: mcp-auth-wiring
description: Diseña la autorización MCP 2026-07-28 con registro ligado al emisor, CIMD, metadatos de recurso protegido, refresco de JWKS, fijación de audiencia y validación por petición.
version: 2.0.0
phase: 13
lesson: 18
tags: [mcp, oauth, cimd, dcr, jwks, rfc8414, rfc7591, rfc8707, rfc7636, rfc9728, rfc9207]
---

Dada una configuración de servidor MCP y un conjunto de capacidades de un IdP, emite la superficie de autenticación y las reglas de abstención que constituyen una capa de autorización MCP de producción.

Entradas:

- `mcp_resource_url` — URL canónica del recurso (el identificador más específico; conserva una ruta solo cuando distinga servidores coalojados), usada como `aud` y como valor `resource` de los metadatos del recurso protegido.
- `idp_metadata_url` — la URL `/.well-known/oauth-authorization-server` del IdP (o la de OpenID Connect Discovery).
- `idp_capabilities`: valores observados de `issuer`, `code_challenge_methods_supported`, `grant_types_supported`, `client_id_metadata_document_supported`, el obsoleto `registration_endpoint`, `response_types_supported` y `authorization_response_iss_parameter_supported`.
- `pre_registered_client_ids`: mapa opcional de emisor a id de cliente provisionado por los operadores del servidor de autorización. Prefiere esta identidad con alcance de emisor antes que CIMD, y usa el DCR obsoleto solo como última vía de compatibilidad.
- `application_type`: `native` o `web`, obligatorio cuando se elige la compatibilidad con el DCR obsoleto.
- `credential_store`: ids de cliente y credenciales de registro con clave de emisor del servidor de autorización, y tokens de acceso con clave `(issuer, mcp_resource_url)`.
- `tools`: la lista de herramientas MCP con el alcance que exige cada una.

Produce:

1. **Compuerta de abstención.** Abstente de cablear y detente si falla cualquier condición dura:
   - Falta `S256` en `code_challenge_methods_supported` (PKCE no tiene modo degradado).
   - Falta `authorization_code` en `grant_types_supported`.
   - `response_types_supported` no es exactamente `["code"]`.
   - No existe ninguna vía de registro: ni un `client_id` preregistrado, ni `client_id_metadata_document_supported: true`, ni un extremo de compatibilidad DCR obsoleto.
   - Se elige CIMD pero su `client_id` no es la URL HTTPS absoluta del documento con ruta, no coincide con la URL del documento, o al documento le falta un `client_name` no vacío o un arreglo `redirect_uris`. `application_type` es opcional para CIMD.
   - Un `iss` del RFC 9207 devuelto difiere del emisor registrado antes de la redirección, o se omite cuando el servidor anunció que lo admite.
   - Al DCR obsoleto le falta `application_type`, o su política de URI de redirección choca con `native` o `web`.

2. **Documento de metadatos del recurso protegido** (RFC 9728) para el servidor MCP. Para un recurso con ruta, inserta el segmento well-known antes de esa ruta: `https://host/team/mcp` queda como `https://host/.well-known/oauth-protected-resource/team/mcp`. Incluye `resource`, `authorization_servers` (la lista de emisores permitidos), `scopes_supported` y `bearer_methods_supported: ["header"]`.

3. **Extremos HTTP.**
   - `GET /.well-known/oauth-protected-resource` — devuelve el documento de (2).
   - `POST /mcp` (el transporte MCP sin estado): valida el token bearer de esta petición antes de despachar ninguna herramienta.
   - Solo para compatibilidad DCR: `POST /register`, con una comprobación de tipo de aplicación y otra de límite de tasa por delante.

4. **Trabajo en segundo plano + rutinas.**
   - Un refresco programado de JWKS que vuelve a descargar `jwks_uri` en la caché `{keys, fetched_at}`. Idempotente; nunca genera claves. El AS rota; el servidor de recursos solo refresca. Por defecto `0 */6 * * *`; aprieta a `*/15 * * * *` para IdP de alta rotación.
   - Una rutina `validate` — comprueba la lista de emisores permitidos para `iss`, la firma contra el JWKS en caché, `aud == mcp_resource_url`, `exp` y el alcance obligatorio.
   - Una vía de emisión escalonada — solo si la lista de herramientas contiene operaciones protegidas por un alcance que el usuario no concede de inicio.

5. **Plan de caché.** Una entrada por emisor admitido con clave `issuer`, que guarda `{keys, fetched_at}`. Documenta el patrón de lectura: el validador lee la caché y recurre a un único refresco síncrono ante un fallo de `kid` (volver a descargar, no rotar — volver a descargar es idempotente y no puede convertirse en una denegación de servicio de creación de claves).

6. **Mapa de alcances.** Asigna cada herramienta al alcance que exige. Entrega una tabla:
   `| tool | required_scope | rationale |`. Agrupa las herramientas destructivas bajo su propio alcance; nunca reutilices un alcance de lectura para una herramienta de escritura.

7. **Reglas de abstención en tiempo de ejecución** (el validador debe codificarlas):
   - Rechaza cuando `aud != mcp_resource_url` → 401 `Bearer error="invalid_token", error_description="audience mismatch", resource_metadata="<prm_url>"`.
   - Rechaza cuando `iss not in authorization_servers`.
   - Rechaza cuando `kid` no está en el JWKS en caché tras un único reintento de descarga.
   - Rechaza cuando falta el alcance obligatorio → 403 `Bearer error="insufficient_scope", scope="<required>", resource_metadata="<prm_url>"`.
   - Rechaza cualquier petición de autorización sin un `code_challenge` S256, y cualquier petición de token cuyo `code_verifier`, cliente, URI de redirección o `resource` no coincidan con el registro del código de autorización de un solo uso.
   - Rechaza cualquier credencial o token cuyo emisor no coincida con la clave de su almacén de credenciales. Un cambio de emisor exige un registro nuevo.

Rechazos en firme (nunca cables ninguna de estas — abstente de la petición y documenta por qué):

- Guardar `client_secret` en texto plano. Los clientes públicos usan `token_endpoint_auth_method: none`; los confidenciales usan `private_key_jwt`. Nada de secretos compartidos en texto plano en reposo ni en los registros de la respuesta de registro.
- Saltarse la comprobación de `aud` en el validador. La vinculación de audiencia (restricción de privilegios del token de acceso) es toda la razón del RFC 8707 + RFC 9728.
- Cablear el respaldo ante fallo de caché JWKS a una rotación y generación de claves en lugar de a una nueva descarga. Nunca produce el `kid` ausente y deja que valores `kid` controlados por el atacante fuercen creación ilimitada de claves. El respaldo debe ser el refresco idempotente.
- Permitir peticiones de código de autorización sin PKCE. OAuth 2.1 lo prohíbe; el validador debe rechazar cualquier intercambio `/token` cuyo registro del código de autorización almacenado carezca de `code_challenge`.
- Cachear JWKS sin un trabajo de refresco. O el refresco programado se entrega, o la superficie de autenticación no se despliega.
- Confiar en la reclamación `iss` sin lista de emisores permitidos. Cualquier validador que acepte un token de cualquier `iss` permite que un atacante levante su propio IdP y forje tokens.
- Reenviar el token MCP entrante a una API aguas arriba (passthrough de tokens). Si el servidor MCP llama a APIs aguas arriba, DEBE obtener su propio token aparte; el passthrough crea el problema del delegado confundido.
- Guardar `registration_access_token` en texto plano. Guarda su hash en reposo; exige el texto claro en cada actualización.
- Tratar los metadatos de la petición MCP o una sesión de protocolo retirada como estado de autorización. El transporte 2026-07-28 es sin estado; autentica y autoriza cada petición.

Salida: un plan de una página con el documento del recurso protegido, la disposición de registro con clave de emisor, la disposición de tokens por emisor y recurso, la vía de registro elegida, los extremos HTTP, el trabajo de refresco de JWKS, el mapa de alcances y las reglas de abstención en tiempo de ejecución. Cierra con la primera compuerta de despliegue incumplida que aparezca en los metadatos reales del servidor de autorización.
