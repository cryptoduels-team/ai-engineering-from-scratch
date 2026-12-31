# Autorización MCP: CIMD, vinculación al emisor, PKCE y step-up

> Una solicitud MCP remota es sin estado, pero su autorización no es anónima. Vincule cada credencial al emisor que la creó y cada token al recurso que la recibe.

**Tipo:** Construir
**Lenguajes:** Python, TypeScript
**Prerrequisitos:** Fase 13 · 09 (transportes), Fase 13 · 15 (seguridad)
**Tiempo:** ~90 minutos

## Objetivos de aprendizaje

- Descubra servidores de autorización mediante los metadatos de recurso protegido.
- Prefiera los Client ID Metadata Documents al obsoleto Dynamic Client Registration.
- Declare el `application_type` correcto cuando una vía de compatibilidad DCR sea inevitable.
- Valide el `iss` de la respuesta de autorización y aísle las credenciales por emisor.
- Use PKCE, los indicadores de recurso, la validación de la audiencia y los alcances incrementales.
- Envíe solicitudes MCP 2026-07-28 autorizadas sin sesiones de protocolo.

## El problema

Un servidor MCP remoto puede leer registros privados, escribir en sistemas externos o desencadenar trabajo costoso. La autenticación le indica quién presentó una credencial. La autorización también debe responder:

- ¿Qué servidor de autorización emitió la credencial?
- ¿Para qué recurso MCP es el token?
- ¿Qué cliente y URI de redirección completaron el flujo?
- ¿Qué operaciones aprobó el usuario?
- ¿Esta solicitud exacta sigue correspondiendo a esa aprobación?

El perfil de autorización 2026-07-28 refuerza la inscripción de clientes y el manejo de emisores. Prefiere los Client ID Metadata Documents, declara obsoleto el Dynamic Client Registration, exige el `application_type` correcto en DCR, valida las respuestas de emisor de RFC 9207 y prohíbe la reutilización de credenciales entre emisores.

Estas reglas complementan el núcleo sin estado. No restauran un handshake del núcleo ni `Mcp-Session-Id`.

## El concepto

### Conozca los tres roles

- **Cliente MCP:** envía solicitudes en nombre de un propietario de recurso.
- **Servidor de recurso MCP:** acepta el token de acceso y sirve el endpoint MCP.
- **Servidor de autorización:** autentica al propietario del recurso, recoge el consentimiento y emite tokens.

El servidor de recurso y el servidor de autorización pueden operarse juntos, pero mantenga separados sus identificadores y sus responsabilidades de validación.

### La autorización se aplica a HTTP

La especificación de autorización de MCP se aplica a los transportes basados en HTTP. Un servidor stdio local se ejecuta dentro del límite de confianza del proceso y del sistema operativo. No añada a stdio un flujo OAuth de navegador simulado solo por simetría.

Para Streamable HTTP remoto, envíe el token bearer en el encabezado `Authorization` de cada solicitud. Nunca lo coloque en la URL.

### Comience por los metadatos de recurso protegido

El servidor de recurso publica los metadatos de RFC 9728:

```json
{
  "resource": "https://notes.example.com/mcp",
  "authorization_servers": ["https://auth.example.com"],
  "scopes_supported": ["notes:delete", "notes:read", "notes:write"]
}
```

El cliente parte de la URL del recurso MCP, obtiene este documento, selecciona un servidor de autorización anunciado y luego obtiene los metadatos OAuth u OpenID Connect de ese servidor.

Conserve la ruta del recurso al construir la URL well-known de RFC 9728. Para el recurso `https://notes.example.com/mcp`, esta lección usa `https://notes.example.com/.well-known/oauth-protected-resource/mcp`. Omitir el sufijo `/mcp` puede seleccionar metadatos de un recurso protegido distinto en el mismo origen.

No deduzca el servidor de autorización a partir de un nombre de host. No siga un emisor descubierto en un cuerpo de error sin validar. Mantenga una política sobre los emisores en los que el cliente está dispuesto a confiar.

### Verifique los metadatos del servidor de autorización

Los metadatos deben exponer los endpoints y los controles soportados:

```json
{
  "issuer": "https://auth.example.com",
  "authorization_endpoint": "https://auth.example.com/authorize",
  "token_endpoint": "https://auth.example.com/token",
  "code_challenge_methods_supported": ["S256"],
  "authorization_response_iss_parameter_supported": true,
  "client_id_metadata_document_supported": true
}
```

Exija S256 para PKCE. Registre la cadena de emisor exacta. Ese valor exacto se convierte en la clave para el registro y el almacenamiento de tokens.

### Siga la prioridad de registro

Use información de cliente preregistrada cuando el cliente ya tenga una relación explícita con el emisor seleccionado. Si no, prefiera los Client ID Metadata Documents cuando el servidor de autorización anuncie soporte. Use DCR solo como fallback de compatibilidad obsoleto y, si ninguno de esos mecanismos está disponible, pida la información del cliente.

### Prefiera los Client ID Metadata Documents

Un Client ID Metadata Document proporciona al servidor de autorización una URL HTTPS que es a la vez el identificador del cliente y la ubicación de sus metadatos:

```json
{
  "client_id": "https://client.example.com/oauth/metadata.json",
  "client_name": "Notes desktop client",
  "application_type": "native",
  "redirect_uris": ["http://127.0.0.1:8765/callback"],
  "grant_types": ["authorization_code"],
  "response_types": ["code"]
}
```

El servidor de autorización obtiene y valida el documento. El `client_id` debe ser una URL HTTPS con una ruta, y el valor dentro del documento debe coincidir exactamente con esa URL. Los campos obligatorios del documento son `client_id`, `client_name` y `redirect_uris`. `application_type` aparece en este ejemplo, pero no es un requisito de CIMD. Su nuevo uso obligatorio corresponde específicamente a la vía DCR.

Trate la obtención del documento como una operación sensible a SSRF. Resuelva y valide el destino, rechace las direcciones loopback, privadas, link-local y demás direcciones no permitidas, vuelva a comprobar tras redirecciones y cambios de DNS, limite redirecciones, bytes y tiempo, exija JSON y almacene en caché solo conforme a los controles de caché HTTP validados. Trate `client_name` y los demás campos de visualización como texto no confiable.

CIMD elimina la necesidad de generar un identificador dinámico nuevo en cada primer contacto. No elimina la validación de la URI de redirección, la política de emisores ni el consentimiento del usuario.

### DCR es una vía de compatibilidad

Dynamic Client Registration sigue disponible para servidores de autorización antiguos, pero está obsoleto para las nuevas implementaciones MCP.

Al usar DCR, declare `application_type`:

```json
{
  "client_name": "Notes desktop client",
  "application_type": "native",
  "redirect_uris": ["http://127.0.0.1:8765/callback"],
  "grant_types": ["authorization_code"],
  "response_types": ["code"]
}
```

- Los clientes de escritorio, móviles, de línea de comandos y loopback usan `native`.
- Las aplicaciones de navegador alojadas remotamente usan `web` y redirecciones HTTPS remotas.

Omitir el campo puede hacer que una implementación de registro de OpenID Connect adopte por defecto `web` y que falle una redirección loopback legítima.

Mantenga el código DCR tras una decisión de fallback explícita. No retroceda silenciosamente tras cualquier fallo de validación de CIMD. Eso podría convertir un fallo de seguridad en una vía de inscripción más débil.

### Vincule las credenciales al emisor

Almacene el material de inscripción emitido por el emisor bajo el emisor exacto:

```text
issuer_credentials[issuer] = pre_registered_or_dcr_client
tokens[(issuer, resource)] = access_token
```

Si el descubrimiento del recurso protegido cambia de `https://auth-one.example` a `https://auth-two.example`, reevalúe la confianza. Nunca envíe al segundo emisor el secreto de cliente, el identificador de cliente DCR, el token de acceso de registro, el token de refresco ni el token de acceso del primer emisor. Los clientes preregistrados y los DCR deben usar credenciales emitidas para el nuevo emisor.

Un identificador de cliente CIMD es distinto porque es una URL HTTPS autoalojada, no una credencial emitida por un servidor de autorización. La misma URL CIMD es portable: un nuevo emisor de confianza obtiene y valida el documento sin re-registro DCR. Las respuestas de autorización y los tokens siguen validándose y almacenándose bajo el nuevo emisor.

### Código de autorización con PKCE

El flujo interactivo es:

1. Genere un `code_verifier` de alta entropía.
2. Derive el `code_challenge` S256.
3. Envíe la solicitud de autorización con `client_id`, `redirect_uri`, `scope`, `code_challenge` y `resource` exactos.
4. Reciba una respuesta de autorización que contenga `code` y, cuando se proporcione, `iss`.
5. Valide `iss` contra el emisor registrado exacto antes de usar cualquier campo de la respuesta.
6. Canjee el código con `code_verifier`, la misma URI de redirección y el mismo `resource`.
7. Almacene el token resultante bajo `(issuer, resource)`.

El parámetro `resource` de RFC 8707 aparece tanto en las solicitudes de autorización como en las de token. Identifica la URI canónica del servidor MCP.

### Valide `iss` exactamente

RFC 9207 evita que una respuesta de autorización de un emisor se confunda con la de otro.

Cuando `iss` esté presente, compárelo con el emisor registrado sin plegado de mayúsculas y minúsculas, sin cambios en la barra final, sin eliminación del puerto por defecto ni normalización de la codificación porcentual. Ante una discrepancia, no actúe sobre el código ni siquiera muestre los detalles de error controlados por el atacante de esa respuesta.

Un servidor de autorización que incluye `iss` anuncia `authorization_response_iss_parameter_supported: true`. Los clientes actuales siguen validando un `iss` presente aunque falte ese anuncio.

### Valide la audiencia en el servidor MCP

El servidor de recurso solo acepta tokens emitidos para sí mismo:

```text
token.issuer == configured_authorization_server
token.audience == canonical_mcp_resource
```

Los tokens inválidos, caducados, con emisor incorrecto o con audiencia incorrecta reciben 401. El servidor MCP no debe aceptar ni transmitir un token destinado a otro servicio.

### Solicite el alcance actual mínimo

Comience con el alcance necesario ahora. Si una herramienta posterior requiere más, el servidor devuelve 403 con un desafío de alcance autoritativo:

```text
WWW-Authenticate: Bearer error="insufficient_scope",
  scope="notes:delete",
  resource_metadata="https://notes.example.com/.well-known/oauth-protected-resource/mcp"
```

El cliente explica el nuevo permiso, obtiene el consentimiento, realiza un nuevo flujo de autorización con el conjunto de alcances combinado y reintenta la solicitud MCP con un nuevo id JSON-RPC.

No suponga que el alcance del desafío es un subconjunto de `scopes_supported`. El desafío es autoritativo para la operación actual.

### La autorización y el formato de mensajes MCP sin estado

Una llamada de herramienta autorizada sigue llevando el envoltorio de solicitud actual completo:

```text
POST /mcp
Authorization: Bearer <access-token>
MCP-Protocol-Version: 2026-07-28
Mcp-Method: tools/call
Mcp-Name: notes.delete
```

```json
{
  "jsonrpc": "2.0",
  "id": 12,
  "method": "tools/call",
  "params": {
    "name": "notes.delete",
    "arguments": {"id": "note-7"},
    "_meta": {
      "io.modelcontextprotocol/protocolVersion": "2026-07-28",
      "io.modelcontextprotocol/clientCapabilities": {},
      "io.modelcontextprotocol/clientInfo": {
        "name": "oauth-lesson-client",
        "version": "1.0.0"
      }
    }
  }
}
```

El token autoriza al principal. Los metadatos de la solicitud negocian el comportamiento del protocolo. Ninguno sustituye al otro.

Valide los mensajes en un orden fijo: tipos JSON-RPC y de metadatos, igualdad entre encabezado y cuerpo, y después el soporte de protocolo. Una discrepancia de enrutamiento o de encabezado de versión devuelve HTTP 400 con `-32020`. Si el encabezado y el cuerpo coinciden en una versión no soportada, devuelva HTTP 400 con `-32022` y `data` exactamente `{"supported":["2026-07-28"],"requested":"<actual>"}`. Un método desconocido devuelve HTTP 404 con `-32601`.

Cada error de solicitud, incluidos 401 con token inválido y 403 con alcance insuficiente, es un envoltorio de error JSON-RPC con el `id` de la solicitud original. La información estructurada de recuperación va en el `data` opcional del error; `WWW-Authenticate` permanece como encabezado de respuesta HTTP. Una notificación no tiene `id`, por lo que no recibe cuerpo JSON-RPC. Una notificación HTTP aceptada devuelve 202 con el cuerpo vacío.

El servidor implementa `server/discover` y anuncia herramientas, por lo que también implementa el método obligatorio `tools/list`. Sus descriptores de herramienta tienen nombres estables, descripciones y valores `inputSchema` con raíz de objeto. La lista es determinista y devuelve `resultType`, metadatos de identidad del servidor, un `ttlMs` acotado y `cacheScope`. El descubrimiento y una lista de herramientas independiente del usuario pueden estar disponibles antes de la autorización. Aplique la política normal y el almacenamiento en caché privado si alguno varía según el principal.

### Sin traspaso de tokens

Un servidor MCP no debe reenviar el token de acceso MCP del cliente a una API aguas abajo. Obtenga un token aguas abajo independiente con la audiencia correcta o use un diseño explícito de intercambio de tokens. La validación de la audiencia solo funciona cuando los servicios rechazan tokens emitidos para otro.

### Tokens de refresco

Los tokens de refresco son opcionales. Cuando se emitan, almacénelos de forma confidencial y use como clave el emisor y el recurso. No suponga que existen. Rote los tokens cuando el servidor de autorización soporte la rotación y detecte la reutilización de valores invalidados.

```figure
t3-scope-stepup
```

## Constrúyalo

`code/main.py` es un simulador de protocolo y autorización en proceso. Implementa el descubrimiento del recurso protegido, los metadatos del servidor de autorización, la inscripción CIMD, el fallback DCR condicionado por versión, las comprobaciones del tipo de aplicación, PKCE, la validación del emisor, los tokens vinculados al recurso, el step-up de alcance, `server/discover`, `tools/list` y una solicitud de herramienta sin estado.

El modelo recibe cuerpos de solicitud analizados y encabezados de enrutamiento. No es un adaptador HTTP completo y no analiza `Content-Type` ni `Accept`. Conéctelo al adaptador Streamable HTTP de la Lección 09, que requiere `Content-Type: application/json` y un valor `Accept` que contenga tanto `application/json` como `text/event-stream`.

Ejecútelo:

```bash
cd phases/13-tools-and-protocols/16-mcp-security-oauth-2-1
python3 code/main.py
npx tsx code/main.ts
python3 -m unittest discover code/tests -v
```

La salida muestra primero el descubrimiento, la inscripción CIMD, una lectura ordinaria, dos step-up de alcance independientes y el almacenamiento de credenciales con el emisor como clave.

## Úselo

Correlacione los objetos del simulador con los componentes de producción:

- `ResourceServer.protected_resource_metadata` se convierte en el endpoint de RFC 9728.
- `AuthorizationServer.metadata` se convierte en el descubrimiento RFC 8414 u OpenID Connect.
- `Client.enroll` se convierte en resolución CIMD más una rama explícita de compatibilidad DCR.
- Las credenciales de cliente emitidas por el emisor y `tokens_by_issuer_resource` se convierten en registros cifrados. Una URL CIMD puede seguir siendo portable mientras sus resultados de autorización permanecen vinculados al emisor.
- `ResourceServer.handle` se convierte en middleware que valida los encabezados MCP actuales, el token y el alcance de la herramienta antes del despacho, manteniendo cada error de solicitud en un envoltorio JSON-RPC correspondiente.

## Publíquelo

Esta lección publica `outputs/skill-oauth-scope-planner.md`. Ahora diseña la prioridad de inscripción, el almacenamiento de credenciales vinculado al emisor, el tipo de aplicación, PKCE, los indicadores de recurso, los desafíos de alcance y el límite actual de la solicitud sin estado.

## Ejercicios

1. Añada rotación de tokens de refresco y rechace la reutilización del token de refresco anterior.
2. Añada una lista de permitidos de emisores. Ante un cambio de emisor, reutilice solo una URL CIMD portable; rechace todas las credenciales y tokens emitidos previamente por emisores.
3. Añada una caducidad a los códigos de autorización y confirme que un canje tardío falla.
4. Construya una variante de cliente web con una redirección HTTPS remota y compare sus metadatos DCR con los del cliente nativo.
5. Añada un segundo recurso bajo el mismo emisor. Confirme que su token de acceso no puede usarse en el primer recurso.

## Términos clave

| Término | Significado |
|------|---------|
| Metadatos de recurso protegido | Documento RFC 9728 que identifica el recurso y los servidores de autorización |
| CIMD | Documento de metadatos HTTPS cuya URL es el identificador de cliente OAuth |
| DCR | Registro dinámico de clientes obsoleto que se conserva por compatibilidad |
| `application_type` | `native` o `web`, usado para validar las reglas de la URI de redirección |
| PKCE | Verificador y desafío S256 que protegen un código de autorización interceptado |
| `iss` | Identificador de emisor de la respuesta de autorización RFC 9207 |
| Indicador de recurso | Parámetro RFC 8707 que vincula una solicitud de token a un recurso MCP |
| Audiencia | Recurso para el que un token es válido |
| Step-up | Nuevo consentimiento y emisión de token para un alcance adicional de la operación actual |
| Credenciales vinculadas al emisor | Registros de inscripción y de token, aislados por el emisor exacto del servidor de autorización |

## Lecturas adicionales

- [Especificación de autorización MCP 2026-07-28](https://modelcontextprotocol.io/specification/2026-07-28/basic/authorization)
- [RFC 9728: Metadatos de recurso protegido de OAuth 2.0](https://www.rfc-editor.org/rfc/rfc9728)
- [RFC 8707: Indicadores de recurso para OAuth 2.0](https://www.rfc-editor.org/rfc/rfc8707)
- [RFC 9207: Identificación del emisor del servidor de autorización de OAuth 2.0](https://www.rfc-editor.org/rfc/rfc9207)
- [Borrador del Client ID Metadata Document de OAuth](https://datatracker.ietf.org/doc/draft-ietf-oauth-client-id-metadata-document/)