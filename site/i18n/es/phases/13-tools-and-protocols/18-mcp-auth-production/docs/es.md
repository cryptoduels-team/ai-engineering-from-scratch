# Autenticación MCP en producción: altas y tokens ligados al emisor

> La Lección 16 construyó la máquina de estados OAuth 2.1. Esta lección refuerza sus límites de producción para MCP 2026-07-28: primero Client ID Metadata Documents, registro dinámico deprecado solo por compatibilidad, validación del emisor en la respuesta de autorización, credenciales de cliente indexadas por emisor, refresco de JWKS y tokens con la audiencia fijada en cada petición sin estado.
>
> **Nota de especificación (2026-07-28):** Dynamic Client Registration está deprecado en favor de Client ID Metadata Documents. DCR sigue siendo un mecanismo de compatibilidad. Cuando se usa, el cliente declara el `application_type` correcto. Un cliente valida el valor `iss` RFC 9207 cuando está presente y nunca reutiliza credenciales entre emisores de servidores de autorización.

**Tipo:** Construir
**Lenguajes:** Python (stdlib), TypeScript
**Prerrequisitos:** Fase 13 · 16 (máquina de estados OAuth 2.1), Fase 13 · 17 (pasarelas)
**Tiempo:** ~90 minutos

## Objetivos de aprendizaje

- Descubrir un servidor de autorización mediante metadatos RFC 8414 y verificar el contrato.
- Darse de alta mediante un Client ID Metadata Document y aislar el DCR deprecado como ruta de respaldo.
- Validar el `iss` de RFC 9207, indexar los registros por el emisor del servidor de autorización e indexar los tokens ligados a recursos por emisor más recurso.
- Almacenar en caché y refrescar las claves JWKS de forma programada para que la verificación de firmas sobreviva a la rotación de claves.
- Fijar los tokens a un único recurso MCP mediante los resource indicators de RFC 8707 y rechazar la reutilización tipo confused deputy.
- Elegir entre validación JWT o introspección de tokens, definir la frescura de revocación y fallar de forma segura cuando las dependencias de identidad no estén disponibles.
- Separar el servidor de autorización, el servidor de recursos y el cliente, de modo que cada uno aplique solo sus propias comprobaciones.
- Auditar un servidor de autorización contra una lista de verificación de despliegue y rechazar altas inseguras o reutilización de tokens.

## El problema

El simulador de la Lección 16 ejecuta OAuth 2.1 en memoria. La producción tiene tres carencias operativas que un simulador solo en memoria no ve.

La primera carencia es el aislamiento de altas y credenciales. Una organización real puede ejecutar cientos de servidores MCP y miles de clientes MCP. La revisión 2026-07-28 prefiere un **Client ID Metadata Document**: el cliente usa una URL HTTPS con una ruta que controla como su identificador, y el servidor de autorización extrae los metadatos. El registro dinámico RFC 7591 queda solo como ruta de compatibilidad deprecada. Cuando DCR es inevitable, la petición declara el `application_type` correcto. El cliente guarda los registros bajo el emisor del servidor de autorización y los tokens de acceso bajo el par `(issuer, resource)`. Un cambio de emisor implica una nueva alta, y un recurso distinto, un token con audiencia fijada por separado.

La segunda carencia es la rotación de claves. La validación JWT depende de las claves de firma del servidor de autorización, publicadas como un JSON Web Key Set (JWKS). El servidor de autorización las rota de forma programada (a menudo cada hora, a veces más rápido durante la respuesta a incidentes). Un servidor MCP que obtiene el JWKS una sola vez al arrancar valida sin problemas hasta la ventana de rotación — entonces todas las peticiones fallan hasta el reinicio. La producción cablea el JWKS como un valor en caché, con un trabajo de refresco que sobrescribe la caché antes de que expiren las claves anteriores, más una obtención de respaldo en caso de fallo de caché para cuando llega un token firmado por una clave más reciente que la caché.

La tercera carencia es el anclaje de audiencia. La Lección 16 introdujo los resource indicators de RFC 8707. En producción, ese indicador se convierte en una comprobación estricta de claim en cada petición. El servidor MCP compara `token.aud` con su propia URL canónica de recurso y rechaza las discrepancias con HTTP 401. Esta es la única defensa contra que un servidor MCP ascendente (o un cliente malicioso que posea un token destinado a un servidor) reutilice ese token contra otro servidor de la misma malla de confianza.

Esta lección mapea cada carencia sobre una pieza concreta de la superficie. El documento de metadatos es un endpoint HTTP. El refresco de la caché JWKS es un trabajo programado más una caché clave-valor. La validación JWT es una rutina que el servidor de recursos ejecuta antes de despachar cualquier herramienta. Mantén los tres roles separados y cada uno aplica solo las comprobaciones que le corresponden: el servidor de autorización emite y rota claves, el servidor de recursos cachea y valida, el cliente descubre y se da de alta.

## Alcance: aplicación en producción después de la Lección 16

[Lección 16: Seguridad MCP con OAuth 2.1](../../16-mcp-security-oauth-2-1/docs/en.md) posee la máquina de estados del código de autorización, PKCE, el descubrimiento del recurso protegido, los resource indicators y las decisiones de scope. Esta lección no define un segundo flujo OAuth. Empieza después de que existan esos contratos y pregunta cómo un servidor de recursos desplegado sigue aplicándolos durante la rotación de claves, la validación de tokens opacos, la revocación, el fallo de dependencias, el rollout y la respuesta a incidentes.

El límite de producción es más estrecho y más operativo:

- Una ruta JWT verifica un emisor fijado, algoritmo, clave de firma, audiencia, claims de tiempo y scopes en cada petición mientras refresca el JWKS de forma segura.
- Una ruta de token opaco llama al endpoint de introspección autenticado del emisor y valida el estado activo devuelto, la audiencia o el recurso, la caducidad, el subject y los scopes.
- La política de revocación define con qué rapidez debe dejar de funcionar una credencial y qué caché puede retrasar ese hecho.
- La política de fallos decide qué ocurre cuando el descubrimiento, el JWKS, la introspección o la infraestructura de revocación no están disponibles.
- La evidencia registra qué metadatos del emisor, juego de claves o respuesta de introspección, claims del token, versión de política y motivo de rechazo produjeron el resultado, sin almacenar el token.

Esta distinción mantiene las lecciones componibles. La Lección 16 demuestra el flujo. La Lección 18 demuestra que un token sigue siendo fiable, o es rechazado, después de llegar a una ruta real de petición MCP.

## El concepto

### RFC 8414 — Metadatos del servidor de autorización OAuth

Un documento en `/.well-known/oauth-authorization-server` describe todo lo que un cliente necesita:

```json
{
  "issuer": "https://auth.example.com",
  "authorization_endpoint": "https://auth.example.com/authorize",
  "token_endpoint": "https://auth.example.com/token",
  "jwks_uri": "https://auth.example.com/.well-known/jwks.json",
  "client_id_metadata_document_supported": true,
  "registration_endpoint": "https://auth.example.com/register",
  "authorization_response_iss_parameter_supported": true,
  "response_types_supported": ["code"],
  "grant_types_supported": ["authorization_code", "refresh_token"],
  "code_challenge_methods_supported": ["S256"],
  "scopes_supported": ["mcp:tools.read", "mcp:tools.invoke"],
  "token_endpoint_auth_methods_supported": ["none", "private_key_jwt"]
}
```

Un cliente que recibe una URL de recurso MCP encadena el descubrimiento: `oauth-protected-resource` de RFC 9728 (el documento del servidor de recursos) nombra el emisor y luego `oauth-authorization-server` (este RFC) nombra cada endpoint. El cliente nunca codifica a mano una URL de autorización.

Para un identificador de recurso con ruta, inserta el segmento well-known delante de esa ruta. Por ejemplo, `https://mcp.example.com/team/server` resuelve los metadatos del recurso protegido en `https://mcp.example.com/.well-known/oauth-protected-resource/team/server`. Añadir `/.well-known/...` después de la ruta del recurso es incorrecto.

El contrato que verificas antes de confiar en un IdP para MCP:

- `code_challenge_methods_supported` incluye `S256` (PKCE según RFC 7636). La especificación es explícita: si este campo está **ausente**, el servidor de autorización no soporta PKCE y el cliente **DEBE** negarse a continuar.
- `grant_types_supported` incluye `authorization_code` y rechaza `password` y `implicit`.
- Hay disponible al menos una ruta de alta: `client_id_metadata_document_supported: true` (CIMD, preferido), un cliente preregistrado o `registration_endpoint` (compatibilidad RFC 7591 deprecada).
- Si `authorization_response_iss_parameter_supported` es true, el cliente exige el `iss` RFC 9207 devuelto y lo compara exactamente con el emisor registrado antes de la redirección.
- `response_types_supported` es exactamente `["code"]` para OAuth 2.1.

Si falta `S256`, el servidor MCP se niega a desplegar contra este IdP — no hay modo degradado para PKCE. Si *ninguna* ruta de alta está anunciada y no tienes un `client_id` preregistrado, tampoco puedes darte de alta; el manifiesto de despliegue está mal, no el código.

### RFC 9728 (repaso) — Metadatos del recurso protegido

La Lección 16 cubrió RFC 9728. El delta en producción: este documento es el único lugar donde mira un cliente para hallar los servidores de autorización en los que confía *este* servidor MCP. Un solo servidor MCP puede aceptar tokens de varios IdP (uno para el personal, otro para socios). RFC 9728 declara ese conjunto; RFC 8414 documenta lo que cada IdP soporta.

```json
{
  "resource": "https://notes.example.com",
  "authorization_servers": ["https://auth.example.com", "https://partners.example.com"],
  "scopes_supported": ["mcp:tools.invoke"],
  "bearer_methods_supported": ["header"],
  "resource_documentation": "https://notes.example.com/docs"
}
```

### Client ID Metadata Documents (el valor por defecto recomendado)

CIMD invierte el registro de *push* a *pull*. En lugar de pedir al servidor de autorización que acuñe un `client_id`, el cliente usa una URL HTTPS que controla **como** su `client_id`. La URL resuelve a un documento JSON de metadatos; el servidor de autorización lo obtiene a demanda durante el flujo OAuth. La confianza se arraiga en DNS: si el operador del servidor confía en `app.example.com`, confía en el cliente servido desde `https://app.example.com/client.json`. Ni ida y vuelta de registro, ni espacio de nombres `client_id` que agotar, ni estado por servidor que mantener sincronizado.

El documento de metadatos que el cliente aloja:

```json
{
  "client_id": "https://app.example.com/oauth/client.json",
  "client_name": "Example MCP Client",
  "client_uri": "https://app.example.com",
  "application_type": "native",
  "redirect_uris": ["http://127.0.0.1:7333/callback", "http://localhost:7333/callback"],
  "grant_types": ["authorization_code", "refresh_token"],
  "response_types": ["code"],
  "token_endpoint_auth_method": "none"
}
```

El valor `client_id` del documento **DEBE** ser igual a la URL desde la que se sirve (el servidor de autorización lo verifica; las discrepancias se rechazan). El servidor de autorización anuncia su soporte con `client_id_metadata_document_supported: true` en sus metadatos RFC 8414.

Para el contrato CIMD actual, se requieren `client_id`, `client_name` y un array `redirect_uris` no vacío. El identificador de cliente es una URL HTTPS absoluta con una ruta. `application_type` puede incluirse, pero no es un campo obligatorio de CIMD. No copies el requisito DCR de `application_type` a la ruta CIMD preferida.

Dos hechos de seguridad sobre los que la especificación es contundente:

- **SSRF.** El servidor de autorización obtiene una URL suministrada por un atacante. Debe defenderse contra la falsificación de peticiones del lado del servidor (nada de obtenciones a endpoints internos o de administración).
- **Suplantación de localhost.** CIMD por sí solo no puede impedir que un atacante local reclame la URL de metadatos de un cliente legítimo y vincule cualquier redirección `localhost`. El servidor de autorización **DEBE** mostrar claramente el nombre de host de la URI de redirección durante el consentimiento y **DEBERÍA** advertir ante redirecciones únicamente a `localhost`.

Como CIMD no necesita estado del lado del servidor, no hay un registrar que levantar como exige DCR. El lado del cliente es de solo lectura: sirve tu documento de metadatos desde un endpoint HTTPS estático y deja que el servidor de autorización lo extraiga.

Si el operador del servidor de autorización ya aprovisionó un identificador de cliente, usa ese registro acotado al emisor antes de intentar el alta automática. En caso contrario, prefiere CIMD. Usa el DCR deprecado solo cuando el emisor no pueda usar ni el preregistro ni CIMD.

### RFC 7591: alta de compatibilidad deprecada

DCR está deprecado en la revisión 2026-07-28. Consérvalo solo para servidores de autorización que no pueden consumir CIMD y donde el preregistro no es práctico. Un cliente de compatibilidad envía:

```json
POST /register
Content-Type: application/json

{
  "application_type": "native",
  "redirect_uris": ["http://127.0.0.1:7333/callback"],
  "grant_types": ["authorization_code", "refresh_token"],
  "response_types": ["code"],
  "token_endpoint_auth_method": "none",
  "scope": "mcp:tools.invoke",
  "client_name": "Cursor",
  "software_id": "com.cursor.cursor",
  "software_version": "0.42.0"
}
```

El servidor responde con `client_id` y un `registration_access_token` para actualizaciones posteriores:

```json
{
  "client_id": "c_3e7f1a",
  "client_id_issued_at": 1769472000,
  "redirect_uris": ["http://127.0.0.1:7333/callback"],
  "grant_types": ["authorization_code", "refresh_token"],
  "registration_access_token": "regt_b2...",
  "registration_client_uri": "https://auth.example.com/register/c_3e7f1a"
}
```

`application_type` no es decorativo. Un cliente de escritorio en loopback declara `native`; un cliente alojado en servidor declara `web` y usa URIs de redirección HTTPS. `token_endpoint_auth_method: none` es el valor por defecto adecuado para un cliente nativo público. Obtiene únicamente un `client_id`, con PKCE aportando la prueba de posesión.

Tres trampas de producción:

- El endpoint de registro debe limitar la tasa por IP de origen. Sin eso, un actor hostil automatiza millones de registros falsos y agota el espacio de nombres `client_id`. Ejecuta la comprobación de límite de tasa antes de que el registrar procese la petición.
- `software_statement` (un JWT firmado que avala al cliente) es exigido por algunos IdP empresariales. El mock de la lección lo omite; la producción cablea un paso de verificación que rechaza los registros no firmados de todo lo que no sean URIs de redirección localhost.
- El `registration_access_token` debe guardarse como hash, no como texto plano. El robo de este token significa que el atacante puede reescribir las URIs de redirección del cliente.

### RFC 8707 (repaso) — Resource Indicators

La Lección 16 estableció la forma. La regla de producción: cada petición de token incluye `resource=<canonical-mcp-url>` y el servidor MCP verifica en cada llamada que `token.aud` coincide con su propia URL de recurso. La URI canónica es el identificador *más específico* del servidor: usa esquema y host en minúsculas, sin fragmento y, por convención, sin barra final. El componente de ruta **no** se elimina por regla — la especificación lo conserva cuando se necesita para identificar un servidor MCP concreto. `https://mcp.example.com`, `https://mcp.example.com/mcp`, `https://mcp.example.com:8443` y `https://mcp.example.com/server/mcp` son todas URIs canónicas válidas. Elige una por servidor y fija `aud` exactamente a esa. (El mock de esta lección usa audiencias de solo host como `https://notes.example.com` por brevedad; un despliegue que aloje varios servidores MCP bajo un mismo origen los distingue por ruta.)

### RFC 7636 (repaso) — PKCE

PKCE es obligatorio en OAuth 2.1. El flujo de código de autorización de la lección siempre lleva `code_challenge` y `code_verifier`. El servidor rechaza cualquier petición de token sin verifier o con un verifier cuyo hash no coincide con el challenge almacenado.

### Perfil de autorización MCP 2026-07-28

La revisión actual de MCP mantiene el límite del servidor de recursos OAuth mientras hace el transporte MCP sin estado. No hay sesión de protocolo sobre la que cachear una decisión de identidad. Por tanto, la capa de autorización valida cada petición de forma independiente:

- Implementa los metadatos del recurso protegido RFC 9728 y proporciona su ubicación bien mediante la cabecera `WWW-Authenticate: Bearer resource_metadata="..."` en un 401 **o** bien mediante la URI well-known `/.well-known/oauth-protected-resource` (SEP-985 hizo la cabecera opcional con una alternativa well-known). El campo `authorization_servers` de los metadatos **DEBE** nombrar al menos un servidor.
- Acepta tokens solo vía `Authorization: Bearer ...` en **todas** las peticiones — nunca en una cadena de consulta, nunca validados solo al inicio de la sesión.
- Valida `aud`, `iss`, `exp` y los scopes requeridos por petición. El servidor **DEBE** validar que el token se emitió específicamente para él (audiencia); un `aud` ausente o no coincidente se rechaza, nunca se trata como comodín.
- Ante 401/403, devuelve `WWW-Authenticate: Bearer` con `error=...`, el parámetro `resource_metadata="<PRM-URL>"` (la URL del documento de metadatos, *no* el recurso sin más) y `scope="..."` en `insufficient_scope` (403). Nota: el parámetro es `resource_metadata`, un puntero de descubrimiento — no existe un parámetro `resource` en el challenge.
- El descubrimiento del servidor de autorización acepta **o bien** metadatos OAuth RFC 8414 **o bien** OpenID Connect Discovery 1.0; los clientes deben probar ambos sufijos well-known en orden de prioridad.
- El cliente (no el servidor) se defiende contra los **ataques mix-up**: registra el `issuer` esperado antes de redirigir y valida el valor `iss` devuelto en la respuesta real de autorización (RFC 9207) antes de canjear el código. PKCE por sí solo no detiene el mix-up, porque el cliente entrega su `code_verifier` a cualquier endpoint de token al que haya sido dirigido.
- Una credencial de cliente pertenece a un único emisor de servidor de autorización. Si el descubrimiento resuelve a un emisor distinto, el cliente vuelve a darse de alta en lugar de presentar el antiguo `client_id`, el token de registro o el token de acceso.
- CIMD es el mecanismo de alta preferido. DCR está deprecado; una petición DCR de compatibilidad aún declara el `application_type` correcto.

El borrador OAuth 2.1 es el sustrato; RFC 8414/7591/8707/9728/9207 + RFC 7636 + CIMD son la superficie; la especificación MCP es el perfil.

### Lista de comprobación de capacidades para el despliegue

Las tablas de características de los proveedores quedan obsoletas rápido. Inspecciona en cambio los metadatos devueltos por el servidor de autorización que vas a desplegar de verdad. La verificación es mecánica:

| Comprobación | Decisión requerida |
|---|---|
| Emisor descubierto | Emisor HTTPS exacto esperado por la política |
| PKCE | `S256` anunciado; de lo contrario, detenerse |
| Alta | CIMD preferido, preregistro aceptado, DCR solo como compatibilidad deprecada |
| Respuesta de autorización | Validar el `iss` RFC 9207 cuando esté presente o anunciado |
| Anclaje de recurso | La petición de token lleva `resource`; el servidor de recursos exige el `aud` coincidente |
| Almacenamiento de credenciales | Indexar los client ID y credenciales de registro por emisor; indexar los tokens de acceso por emisor más recurso |
| Compatibilidad DCR | Declarar `native` o `web`; rechazar las URIs de redirección que no encajen con el tipo de aplicación declarado |

No infieras el soporte del nombre de un producto o de un nivel de precios. Captura el documento descubierto en la evidencia de despliegue y falla cerrado cuando falte un campo obligatorio.

### Patrón de refresco JWKS (rotar en el AS, refrescar en el servidor de recursos)

Mantén dos verbos separados, porque confluirlos es un bug real de producción:

- **Rotar** es lo que hace el *servidor de autorización*: acuñar una nueva clave de firma, publicarla en el JWKS y retirar la antigua más adelante. El servidor de recursos no interviene aquí y no puede hacerlo — no posee las claves privadas del IdP.
- **Refrescar** es lo que hace el *servidor de recursos*: realizar un re-`GET` del JWKS publicado a su caché. Esa es la única acción JWKS que un servidor de recursos realiza jamás.

El modo de fallo de producción es una caché obsoleta. Resuélvelo con un trabajo de refresco programado más una caché clave-valor. El servidor de recursos ejecuta un trabajo (cron, timer, lo que ofrezca tu entorno de ejecución) que, a intervalos fijos, obtiene `<issuer>/.well-known/jwks.json` y sobrescribe `cache[issuer] = {keys, fetched_at}`. El validador lee de esa caché. Un token cuyo `kid` falta en la caché dispara **un** refresco síncrono como respaldo y luego vuelve a comprobar. Esto cubre dos casos a la vez: el refresco programado y las ventanas de solapamiento de claves en las que llega un token firmado por una clave totalmente nueva antes del siguiente refresco programado.

El respaldo **debe ser una re-obtención, nunca una rotación**. Si cableas la ruta de fallo de caché a un rotate-and-mint, se rompen dos cosas: (1) acuñar una clave nueva produce un `kid` que *sigue* sin coincidir con el token, así que la búsqueda falla de todos modos; y (2) un atacante que rocía tokens con valores `kid` aleatorios fuerza una serie ilimitada de creaciones de claves — un DoS autoinfligido. Una re-obtención es idempotente, así que un `kid` falso cuesta como mucho una obtención desperdiciada.

La forma de la caché:

```json
{
  "https://auth.example.com": {
    "keys": [
      {"kid": "k_2026_03", "kty": "RSA", "n": "...", "e": "AQAB", "alg": "RS256", "use": "sig"},
      {"kid": "k_2026_04", "kty": "RSA", "n": "...", "e": "AQAB", "alg": "RS256", "use": "sig"}
    ],
    "fetched_at": 1772668800
  }
}
```

Dos claves a la vez es el estado estacionario. Los servidores de autorización rotan introduciendo la siguiente clave (`k_2026_04`) antes de retirar la anterior (`k_2026_03`), de modo que los tokens emitidos bajo la clave antigua siguen siendo válidos hasta que expiran. La caché contiene la unión; el validador elige por `kid`.

### La rutina de validación

El servidor MCP ejecuta la validación antes de despachar cualquier herramienta. La forma que usa `code/main.py`:

```python
result = server.validate(bearer_token, required_scope="mcp:tools.invoke")
if not result["valid"]:
    return {"status": result["status"], "WWW-Authenticate": result["www_authenticate"]}
```

`validate` decodifica el JWT, resuelve la clave de firma desde la caché JWKS (refrescando una vez en caso de fallo), verifica la firma y luego comprueba `iss` contra la allow-list, `aud` contra el recurso canónico de este servidor, `exp` y el scope requerido — devolviendo un challenge `WWW-Authenticate` al primer fallo. Mantenerlo como una única rutina en el servidor de recursos significa que cada punto de entrada (cada llamada a herramienta, cada transporte) pasa por las mismas comprobaciones; no hay ninguna ruta que llegue a una herramienta sin validar primero.

### Los tokens opacos usan introspección, no conjeturas

No todos los tokens de acceso son un JWT. Si el emisor documenta un token opaco, el servidor de recursos no puede decodificarlo en claims confiables. Envía el token al endpoint de introspección RFC 7662 del emisor por un backchannel autenticado y exige `active: true`, el contexto del emisor esperado, la audiencia o recurso MCP exactos, claims de tiempo no vencidos y los scopes que exige la herramienta concreta.

Cachea la introspección por emisor, un digest unidireccional del token y recurso MCP. Nunca uses el token en claro como etiqueta de log o de caché. Acota una entrada positiva de caché por lo más temprano entre la caducidad del token, la guía de caché del emisor y el objetivo de frescura de revocación del despliegue. Mantén la caché negativa lo bastante corta para que un token recién emitido no permanezca falsamente inactivo. Un resultado para un recurso no puede autorizar otro recurso incluso cuando la cadena del token opaco es idéntica.

No elijas el modo de validación a partir de contenidos del token controlados por el atacante. Fija el comportamiento JWT frente a introspección en metadatos del emisor validados y en la configuración de despliegue. En la ruta JWT, fija los algoritmos aceptados y los `jwks_uri` de confianza; nunca sigas una URL de clave o un algoritmo elegidos solo por la cabecera del token.

### La revocación es un contrato de frescura

RFC 7009 permite a un cliente pedir a un servidor de autorización que revoque un token. Esa petición no borra las copias ya cacheadas por todos los servidores de recursos. Define el retraso máximo aceptable de revocación y haz que cada caché lo respete.

Los despliegues con token opaco pueden lograr una revocación más ajustada introspectando en cada llamada de alto riesgo o usando una caché positiva corta. Los despliegues JWT autocontenidos suelen combinar ciclos de vida cortos del token de acceso con revocación del refresh token, retirada de claves para incidentes de todo el emisor y una denylist opcional por subject, sesión o id de token para el rechazo local de emergencia. Un JWT firmado sigue siendo criptográficamente válido hasta que expira, salvo que el servidor de recursos tenga evidencia de revocación externa actual.

El cierre de sesión, la desactivación de cuentas, la retirada del consentimiento y la respuesta a incidentes son disparadores distintos, pero deben converger en una afirmación medible: después de como mucho la ventana de revocación declarada, cada réplica rechaza la credencial. Prueba esa afirmación a través del balanceador de carga, no solo contra un único proceso en caliente.

### El fallo de dependencias necesita una decisión declarada

Nunca mesures la política de disponibilidad de improvisto dentro de un manejador de excepciones.

| Fallo | Comportamiento seguro en producción |
|---|---|
| El refresco programado del JWKS falla, un `kid` conocido permanece en una caché acotada aún válida | Continuar solo dentro de la ventana stale-on-error declarada y emitir evidencia de salud degradada |
| El token tiene un `kid` desconocido y el único refresco permitido falla | Rechazar; nunca aceptar una firma no verificable |
| La introspección no está disponible | Fallar cerrado para las llamadas protegidas; no convertir un fallo de red en `active: true` |
| Los metadatos del recurso protegido o del emisor cambian de forma inesperada | Detener las nuevas altas y la adquisición de tokens; conservar solo la configuración fijada explícitamente y no vencida bajo una política de incidentes acotada |
| El endpoint de revocación no está disponible | Informar el cierre de sesión o la revocación como incompletos, retener la credencial localmente como inutilizable cuando sea posible y no afirmar que la revocación global tuvo éxito |
| La fuente de reloj o el tipo de claim es inválido | Rechazar en lugar de ampliar el desfase hasta que el token pase |

Clasifica los fallos por separado de las credenciales inválidas. Una caída de dependencia es un error operativo con política de salud y de reintento. Una firma, emisor, audiencia, caducidad o scope incorrecto es un rechazo de autorización. Ninguno llega al manejador de herramientas y ninguno debería filtrar el contenido del token a la evidencia de auditoría.

### Paso a paso del replay de audiencia (restricción de privilegios del token de acceso)

El servidor A (`notes.example.com`) y el servidor B (`tasks.example.com`) se registran ambos contra el mismo servidor de autorización. El servidor A queda comprometido. El atacante toma el token de notas de un usuario y lo reutiliza contra el servidor B.

El validador del servidor B:

1. Decodifica el JWT, obtiene el JWKS por `kid` y verifica la firma.
2. Comprueba `iss` contra el `authorization_servers` de sus metadatos del recurso protegido. (Pasa — mismo IdP.)
3. Comprueba `aud == "https://tasks.example.com"`. (Falla — el `aud` del token es `https://notes.example.com`.)
4. Devuelve 401 con `WWW-Authenticate: Bearer error="invalid_token", error_description="audience mismatch", resource_metadata="https://tasks.example.com/.well-known/oauth-protected-resource"`.

El claim de audiencia es la única defensa contra este ataque en la capa de protocolo. Omitirlo por rendimiento es el error de producción más común; el validador debe ejecutarse en cada petición, no solo al inicio de la sesión. La especificación llama a esto **restricción de privilegios del token de acceso**: un servidor MCP `MUST` rechazar cualquier token que no lo nombre en la audiencia.

> **Nota de nomenclatura.** La especificación reserva el término *confused deputy* para un problema relacionado pero distinto: un servidor MCP que actúa como **proxy** OAuth hacia una API de terceros, con un client ID estático, y que reenvía un token sin obtener el consentimiento del usuario por cliente. El anclaje de audiencia corrige el replay anterior; la corrección para el confused deputy es el consentimiento por cliente **más** nunca enviar el token entrante a las APIs ascendentes (el servidor MCP `MUST` obtener su propio token ascendente aparte).

### Ataques mix-up (una defensa del lado cliente que el servidor no puede proporcionar)

Un cliente habla con muchos servidores de autorización a lo largo de su vida. Un AS malicioso puede intentar que el cliente canjee el código de autorización de un AS honesto en el endpoint de token del atacante. El anclaje de audiencia no ayuda aquí — el ataque ocurre antes de que exista cualquier token. La defensa vive en el cliente (RFC 9207):

1. Antes de redirigir, el cliente registra el `issuer` esperado a partir de los metadatos validados del AS.
2. En la respuesta de autorización, el cliente compara el parámetro `iss` devuelto contra ese emisor registrado (comparación simple de cadenas, sin normalización) antes de enviar el código a cualquier parte.
3. Discrepancia (o `iss` ausente cuando el AS anunció `authorization_response_iss_parameter_supported`) → rechazar, y ni siquiera mostrar los campos `error`.

PKCE por sí solo no detiene el mix-up, porque el cliente entrega su `code_verifier` a cualquier endpoint de token al que haya sido dirigido. Por eso la especificación registra el emisor por petición junto al verifier PKCE y `state`.

### Modos de fallo

- **JWKS obsoleto.** El validador rechaza tokens válidos después de que el AS rote una clave. La solución es el patrón refresco-por-cron + re-obtención-en-fallo-de-caché de arriba. Nunca cachees el JWKS sin un trabajo de refresco.
- **Rotar como respaldo.** Cablear la ruta de fallo de caché a un rotate-and-mint en lugar de una re-obtención es un bug real: nunca produce el `kid` que falta y convierte los valores `kid` controlados por el atacante en un DoS de creación de claves. El respaldo debe ser el `refresh-jwks` idempotente.
- **Falta el claim `aud`.** Algunos IdP omiten `aud` por defecto a menos que `resource` esté presente en la petición de token. El validador debe rechazar los tokens con `aud` ausente, no tratar la ausencia como comodín.
- **Mix-up por falta de comprobación de `iss`.** Un cliente que no valida el parámetro `iss` RFC 9207 de la respuesta de autorización contra el emisor que registró antes de redirigir puede ser dirigido a canjear el código de un AS honesto en el endpoint de token del atacante. Este es un fallo del lado cliente; el servidor de recursos no puede compensarlo.
- **Carrera de escalado de scopes.** Dos flujos step-up concurrentes para el mismo usuario pueden ambos tener éxito y producir dos tokens de acceso con scopes distintos. El validador debe usar el token presentado en la petición, no buscar "el scope actual del usuario" — eso crea una ventana TOCTOU.
- **Robo del token de registro.** Un `registration_access_token` filtrado permite al atacante reescribir las URIs de redirección. Guárdalos con hash en reposo; exige al cliente presentar el texto en claro en cada actualización; rota ante sospecha.
- **`iss` no fijado.** Un validador que acepta cualquier `iss` permite a un atacante levantar su propio servidor de autorización, registrar un cliente para la audiencia objetivo y emitir tokens. La lista `authorization_servers` de los metadatos del recurso protegido es la allow-list; hazla cumplir.
- **Colisión de caché de credenciales o tokens.** Un cliente que indexa los registros solo por recurso puede presentar la identidad de un servidor de autorización ante otro. Un cliente que indexa los tokens de acceso solo por emisor puede reutilizar un token con la audiencia equivocada. Indexa los registros por el emisor validado, indexa los tokens de acceso por `(issuer, resource)` y vuelve a darte de alta siempre que cambie el emisor.

```figure
t3-jwks-rotate
```

## Úsalo

`code/main.py` recorre el flujo completo de producción con Python stdlib y tres roles: `AuthorizationServer`, `ResourceServer` y `Client`. El flujo:

Desde la raíz del repositorio, ejecuta:

```bash
cd phases/13-tools-and-protocols/18-mcp-auth-production
python3 code/main.py
npx tsx code/main.ts
python3 -m unittest discover -s code/tests -v
```

El primer comando imprime la transcripción del alta ligada al emisor y de la
validación de tokens. El segundo informa de dieciocho comprobaciones superadas. Ningún comando abre un
escucha de red ni escribe credenciales.

1. El servidor de autorización publica metadatos RFC 8414 en `/.well-known/oauth-authorization-server`.
2. El cliente MCP llama al endpoint de metadatos y comprueba sus opciones de alta (`client_id_metadata_document_supported` para CIMD, `registration_endpoint` para DCR) y el soporte PKCE `S256`.
3. El cliente comprueba si existe un preregistro acotado al emisor; en caso contrario, se da de alta con su Client ID Metadata Document HTTPS. El DCR deprecado sigue siendo un método de compatibilidad comprobable por separado.
4. El cliente registra el emisor validado, crea un challenge S256, recibe un código de autorización de un solo uso más `iss`, valida el emisor devuelto y canjea el código con el verifier original y el indicador RFC 8707 `resource`.
5. El cliente MCP llama a una herramienta del servidor MCP con `Authorization: Bearer ...`.
6. El servidor MCP ejecuta `validate`, resolviendo la clave de firma desde la caché JWKS.
7. El IdP rota una clave; el refresco programado vuelve a extraer el JWKS a la caché.
8. La siguiente llamada valida contra las claves refrescadas sin reinicio, y el token anterior sigue validando durante la ventana de solapamiento.
9. Un intento de replay de audiencia contra un recurso MCP distinto obtiene un 401 con `audience mismatch` y un puntero `resource_metadata`.

El JWT aquí usa HS256 con un secreto compartido (así la lección funciona solo con stdlib). La producción usa RS256 o EdDSA con el patrón JWKS de arriba; la lógica de validación es por lo demás idéntica. Como el IdP y el servidor de recursos viven en un solo proceso, `refresh_jwks` lee directamente la lista de claves del servidor de autorización; por la red es una petición HTTP `GET` a `jwks_uri`.

## Envíalo a producción

Esta lección produce `outputs/skill-mcp-auth.md`. Dada una configuración de servidor MCP y un conjunto de capacidades de IdP, la skill emite la superficie de autenticación que hay que levantar — los metadatos del recurso protegido, la ruta de alta a usar (CIMD, preregistro o respaldo DCR), el calendario de refresco JWKS, el mapeo de scopes y las reglas de rechazo a aplicar cuando el IdP no soporte el perfil RFC completo.

## Ejercicios

1. Ejecuta `code/main.py`. Traza el flujo. Observa cómo el IdP rota una clave en el paso 6 de la salida del script (paso 7 del flujo anterior), el `refresh_jwks` programado vuelve a extraer el conjunto publicado, y tanto el token antiguo (ventana de solapamiento) como un token fresco validan sin reinicio.

2. Añade un nuevo IdP a la lista `authorization_servers` de los metadatos del recurso protegido. Emite un token firmado por el nuevo IdP y confirma que el validador lo acepta. Emite un token firmado por un IdP no listado y confirma que el validador rechaza con `WWW-Authenticate: Bearer error="invalid_token", error_description="iss not allowed"`.

3. Añade a `register_client` una comprobación de límite de tasa que se ejecute antes de que el registrar acepte una petición. Usa un token-bucket por IP de origen guardado en un pequeño dict indexado por IP.

4. Lee el RFC 7591 e identifica dos campos que el manejador `/register` de la lección no valida. Añade la validación. (Pista: `software_statement` y el esquema URI de `redirect_uris`).

5. Añade un segundo servidor de autorización. Confirma que el cliente guarda una alta separada indexada por emisor y se niega a reutilizar el token o el `client_id` del primer emisor.

6. Demuestra la corrección del DoS. Envía al validador un token con un `kid` aleatorio y confirma que `refresh_jwks` se ejecuta como máximo una vez y que el recuento de claves del servidor de autorización no crece. Después recablea deliberadamente el respaldo a un rotate-and-mint y observa cómo el número de claves sube por cada token falso — restaura después la re-obtención.

7. Ejercita el DCR deprecado con clientes tanto `native` como `web`. Confirma que se rechazan un cliente web con una URI de redirección HTTP y un cliente nativo sin una redirección de loopback exacta.

## Términos clave

| Término | Lo que la gente dice | Lo que realmente significa |
|------|----------------|------------------------|
| ASM | "Documento de metadatos OAuth" | JSON RFC 8414 `/.well-known/oauth-authorization-server` |
| CIMD | "URL de metadatos del cliente" | Client ID Metadata Document: una URL HTTPS usada como `client_id`; el AS extrae el JSON. Alta preferida en MCP 2026-07-28 |
| DCR | "Registro de clientes de autoservicio" | RFC 7591 `POST /register`; deprecado para el MCP actual y conservado solo por compatibilidad |
| JWKS | "Claves públicas para la validación JWT" | JSON Web Key Set, obtenido de `jwks_uri` e indexado por `kid` |
| Rotar vs refrescar | "Actualizar las claves" | *Rotar* = el AS acuña/retira claves de firma; *refrescar* = el servidor de recursos vuelve a obtener el conjunto publicado. Los servidores de recursos solo refrescan |
| Resource indicator | "Parámetro de audiencia" | Parámetro RFC 8707 `resource` que fija el token a un solo servidor |
| Claim `aud` | "Audiencia" | Claim JWT que el validador compara con la URL canónica del recurso |
| Replay de audiencia | "Replay de token" | Token emitido para el servidor A presentado al servidor B; defendido por la validación de audiencia (en la especificación: restricción de privilegios del token de acceso) |
| Confused deputy | "Mal uso del token por el proxy" | Un proxy MCP con un client ID estático que reenvía un token sin consentimiento por cliente; distinto del replay de audiencia |
| Ataque mix-up | "Endpoint de token equivocado" | Cliente dirigido a canjear el código de un AS honesto en el endpoint de un atacante; defendido en el cliente vía RFC 9207 `iss` |
| Allow-list `iss` | "Servidores de autorización de confianza" | El conjunto nombrado en el `authorization_servers` de los metadatos del recurso protegido |
| `resource_metadata` | "Dónde encontrar el documento PRM" | Parámetro `WWW-Authenticate` que nombra la URL de metadatos RFC 9728 en un 401/403 |
| Cliente público | "Cliente nativo o de navegador" | Cliente OAuth sin `client_secret`; PKCE lo compensa |
| `WWW-Authenticate` | "Cabecera de respuesta 401/403" | Transporta directivas `Bearer error=...` que guían la recuperación del cliente |

## Lecturas adicionales

- [Especificación de autorización MCP (2026-07-28)](https://modelcontextprotocol.io/specification/2026-07-28/basic/authorization) - el perfil de autorización MCP actual
- [Changelog de MCP 2026-07-28](https://modelcontextprotocol.io/specification/2026-07-28/changelog) - CIMD, validación del emisor, deprecación de DCR y cambios en las credenciales indexadas por emisor
- [OAuth Client ID Metadata Document (draft-ietf-oauth-client-id-metadata-document-00)](https://datatracker.ietf.org/doc/html/draft-ietf-oauth-client-id-metadata-document-00) — CIMD
- [RFC 8414 — OAuth 2.0 Authorization Server Metadata](https://datatracker.ietf.org/doc/html/rfc8414) — contrato de descubrimiento
- [RFC 7591 — OAuth 2.0 Dynamic Client Registration Protocol](https://datatracker.ietf.org/doc/html/rfc7591) — DCR (ruta de respaldo)
- [RFC 7636 — Proof Key for Code Exchange (PKCE)](https://datatracker.ietf.org/doc/html/rfc7636) — prueba de posesión del cliente público
- [RFC 8707 — Resource Indicators for OAuth 2.0](https://datatracker.ietf.org/doc/html/rfc8707) — anclaje de audiencia
- [RFC 9728 — OAuth 2.0 Protected Resource Metadata](https://datatracker.ietf.org/doc/html/rfc9728) — descubrimiento del servidor de recursos
- [RFC 9207 — OAuth 2.0 Authorization Server Issuer Identification](https://datatracker.ietf.org/doc/html/rfc9207) — el parámetro `iss` que defiende contra los ataques mix-up
- [RFC 7662: OAuth 2.0 Token Introspection](https://datatracker.ietf.org/doc/html/rfc7662)
- [RFC 7009: OAuth 2.0 Token Revocation](https://datatracker.ietf.org/doc/html/rfc7009)