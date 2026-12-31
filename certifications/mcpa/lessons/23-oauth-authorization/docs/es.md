# Autorizar el acceso a un servidor MCP

> Un token de portador prueba que al cliente se le emitieron credenciales para este servidor, no que el servidor deba confiar en todo lo que pida el portador del token, así que el protocolo hace que el cliente pruebe el token, pruebe la audiencia y pruebe al emisor, cada sola vez.

**Tipo:** Referencia
**Idiomas:** Python
**Prerequisitos:** Lección 22
**Tiempo:** ~45 minutos

## Objetivos de aprendizaje

- Explicar por qué el servidor MCP juega el rol de servidor de recursos de OAuth 2.1, el cliente MCP juega el rol de cliente OAuth, y un servidor de autorización separado emite tokens, y por qué se les dice a los servidores stdio que salten este flujo por completo
- Trazar el descubrimiento de Protected Resource Metadata desde el encabezado WWW-Authenticate de una respuesta 401 hasta el orden de mecanismo alternativo well-known que usa un cliente cuando el encabezado calla
- Trazar el descubrimiento de metadatos del servidor de autorización para un emisor con alcance de ruta y un emisor raíz, y explicar por qué el valor de issuer devuelto debe coincidir con el usado para construir la petición
- Generar un code challenge PKCE S256 desde un code verifier con la biblioteca estándar, y explicar por qué un cliente debe negarse a continuar cuando un servidor de autorización no publicita code_challenge_methods_supported
- Aplicar el parámetro resource de RFC 8707 para ligar una petición de token a una URI canónica de servidor única, y validar la audiencia de un token entrante contra esa misma URI
- Aplicar la tabla de validación de iss de cuatro filas de RFC 9207 para defenderse de ataques de mix-up, y distinguir 401, 403 y 400 en las respuestas de autorización de un servidor MCP

## El problema

La mayor parte de lo que esta ruta ha cubierto hasta ahora supone que una petición es legítima en el momento en que está bien formada: el `_meta` correcto, una herramienta conocida, argumentos válidos. Esa suposición se rompe en el momento en que un servidor MCP sostiene algo que vale la pena proteger, una base de datos de registros de clientes, una herramienta de rotación de claves, un sistema de facturación. Un servidor que expone ese tipo de primitiva no puede dejar pasar todo `tools/call` sintácticamente válido. Necesita saber quién pregunta, con la autoridad de quién, y para qué, antes de hacer nada que quien llama no pueda deshacer.

La autorización para MCP es opcional a nivel de protocolo: un servidor stdio local no la necesita, porque el límite de proceso y el entorno propio del usuario ya establecen la confianza, y una implementación ahí SHOULD NOT ejecutar un flujo de OAuth en absoluto, leyendo las credenciales del entorno en su lugar. En el momento en que un servidor se mueve a un despliegue remoto, basado en HTTP, ese límite desaparece, y la especificación dice que una implementación HTTP SHOULD conformarse al flujo de autorización que cubre esta lección. Lo difícil no es el cifrado ni el transporte; ambas cosas ya están manejadas por debajo de esta capa. Lo difícil es probar, en cada sola petición, que un token en mano fue emitido para este servidor exacto, por un servidor de autorización en el que el cliente realmente confía, a un usuario que realmente dio su consentimiento, todo sin una sesión sobre la que apoyarse.

## El concepto

Tres roles sostienen todo el flujo, y el vocabulario importa porque el lenguaje de la especificación lo usa con precisión. El servidor MCP es un **servidor de recursos de OAuth 2.1**: sostiene la primitiva protegida y acepta o rechaza tokens de portador. El cliente MCP es un **cliente de OAuth 2.1**: conduce el flujo de autorización basado en navegador en nombre del usuario y adjunta tokens a las peticiones. El **servidor de autorización** es un tercer rol, frecuentemente un servicio separado por completo, como un proveedor de identidad hospedado, responsable de autenticar al usuario y acuñar tokens. Ninguno de esos tres roles es el modelo: la autorización ocurre en la capa de transporte, enteramente por debajo de todo lo que el modelo ve alguna vez. Las zonas de confianza descritas en la lección anterior sitúan este tercer rol enteramente fuera del límite del host: el cliente habla con él directamente, y el servidor MCP mismo puede no ver nunca las credenciales originales del usuario, solo el token que sale por el otro extremo.

El flujo empieza con el rechazo. Un cliente envía un `tools/call` ordinario sin token, y el servidor responde con HTTP `401 Unauthorized` plano, no un error JSON-RPC: en este punto la petición nunca llegó lo bastante lejos como para siquiera parsearse como mensaje de protocolo, así que no hay cuerpo `result` ni `error`, solo el estatus y los encabezados de la capa HTTP misma. Un servidor SHOULD incluir un encabezado `WWW-Authenticate` nombrando dónde encontrar más información:

```http
HTTP/1.1 401 Unauthorized
WWW-Authenticate: Bearer resource_metadata="https://mcp.example.com/.well-known/oauth-protected-resource/mcp"
```

Esa URL apunta a un documento de **metadatos de recurso protegido** (RFC 9728), que todo servidor MCP MUST implementar. Un cliente que encuentra `resource_metadata` en el encabezado obtiene exactamente esa URL. Un cliente que no lo encuentra, el encabezado puede estar ausente por razones de infraestructura o simplemente carecer del parámetro, MUST caer en construir las URI well-known él mismo, en orden: primero la ubicación específica de ruta, `/.well-known/oauth-protected-resource` más la ruta propia del punto de acceso MCP, luego la raíz, `/.well-known/oauth-protected-resource` sin ninguna ruta. Para un punto de acceso en `https://mcp.example.com/mcp` sin encabezado que leer, son exactamente dos URLs que intentar, la específica de ruta primero. El documento que vuelve nombra al servidor o servidores de autorización detrás de este recurso:

```json
{
  "resource": "https://mcp.example.com/mcp",
  "authorization_servers": ["https://auth.example.com/tenant-a"],
  "scopes_supported": ["vault:rotate"]
}
```

Con un servidor de autorización identificado, el cliente descubre sus puntos de acceso. MCP reutiliza el sufijo well-known por defecto `oauth-authorization-server` de RFC 8414 en vez de inventarse el propio, y porque los emisores aparecen tanto con como sin componente de ruta, un cliente MUST intentar más de una forma. Un emisor con ruta, `https://auth.example.com/tenant-a`, se intenta en este orden: metadatos de OAuth con la ruta insertada después de `.well-known`, luego descubrimiento OpenID Connect con la ruta insertada de la misma manera, luego descubrimiento OpenID Connect con la ruta añadida antes de `.well-known`. Un emisor sin ruta salta directo a las dos primeras formas, sin ninguna inserción de ruta. Cualquiera que sea la URL que responda, el campo `issuer` propio del documento MUST ser igual, carácter por carácter, al identificador de emisor usado para construir esa URL. Un documento obtenido de `https://attacker.example/.well-known/oauth-authorization-server` que reclame `"issuer": "https://honest.example"` MUST ser rechazado de inmediato: aceptarlo le permitiría a un atacante que meramente controle un hostname avalar la identidad de un servidor de autorización completamente diferente.

Antes de redirigir el navegador del usuario a ninguna parte, el cliente genera un par PKCE, porque MCP requiere PKCE incondicionalmente y requiere específicamente el método `S256` siempre que el cliente sea técnicamente capaz de él. Como ni OAuth 2.1 ni PKCE definen una manera de preguntarle a un servidor de autorización si soporta PKCE, los clientes MCP leen `code_challenge_methods_supported` del documento de metadatos en su lugar: si ese campo falta, el cliente MUST negarse a continuar, punto, porque no hay otra manera de saber que PKCE será honrado. El verificador es una cadena aleatoria que el cliente se guarda para sí; el desafío es lo que viaja a través del protocolo:

```python
import base64
import hashlib
import secrets

verifier = base64.urlsafe_b64encode(secrets.token_bytes(32)).rstrip(b"=").decode("ascii")
digest = hashlib.sha256(verifier.encode("ascii")).digest()
challenge = base64.urlsafe_b64encode(digest).rstrip(b"=").decode("ascii")
```

Dos valores más viajan tanto en la petición de autorización como en la petición de token posterior. El parámetro `resource` (RFC 8707) nombra la URI canónica del servidor MCP con el que el cliente realmente quiere usar el token, esquema y host en minúsculas, sin fragmento, sin barra final a menos que la barra tenga significado; enviarlo es obligatorio incluso cuando el servidor de autorización lo ignora, porque es lo que le permite a un servidor de autorización cuidadoso acuñar un token acotado a exactamente un recurso en vez de a cada recurso para el que alguna vez emitió. El parámetro `state`, generado fresco por petición y comprobado al regresar, es lo que detiene a un atacante de sustituir una respuesta de autorización diferente por la que el cliente realmente comenzó.

El servidor de autorización emite el código y reporta de vuelta con una redirección. Antes de que el cliente confíe en nada de esa redirección, aplica la comprobación `iss` de RFC 9207, porque un atacante que controle un servidor de autorización en el que el cliente casualmente confíe puede de otro modo engañar al cliente para que envíe un código de autorización destinado a un emisor a uno completamente diferente, un ataque de mix-up. El emisor registrado antes de redirigir se compara contra el `iss` devuelto por estas cuatro reglas:

| El servidor publicita `authorization_response_iss_parameter_supported` | `iss` en la respuesta | Acción del cliente |
|---|---|---|
| true | presente | comparar con el emisor registrado exactamente |
| true | ausente | rechazar la respuesta |
| false o ausente | presente | comparar con el emisor registrado exactamente |
| false o ausente | ausente | continuar |

Solo una coincidencia exacta continúa, sin plegado de mayúsculas, sin omitir el puerto, ni normalización de barra final antes de la comparación. La comprobación aplica también a respuestas de error: ante una discrepancia el cliente no debe actuar sobre ni mostrar `error`, `error_description` ni `error_uri`, porque vinieron de un emisor que el cliente nunca eligió. Con el código validado, el cliente lo intercambia en el punto de acceso de token, enviando el mismo parámetro `resource` y el `code_verifier` PKCE para que el servidor de autorización pueda comprobarlo contra el `code_challenge` que vio antes. Lo que vuelve es un token de portador.

Usar ese token repite una disciplina que esta ruta ya estableció: una credencial viaja fresca en cada petición, en un encabezado, de la misma manera en que `_meta` lleva la versión de protocolo y las capacidades en cada petición en vez de una sola vez al inicio de una conexión, en consonancia con el núcleo sin estado de la lección anterior. Concretamente: `Authorization: Bearer <token>` en cada petición HTTP al servidor, y el token de acceso MUST NOT aparecer en la cadena de consulta de la URI, donde se filtraría a los registros, los proxies y el historial del navegador. Recibir un token no es lo mismo que confiar en él. El servidor de recursos MUST validar que la audiencia del token nombre específicamente a este servidor, la misma URI canónica del parámetro `resource`, y MUST rechazar cualquier otra cosa, incluido un token perfectamente válido que algún otro servidor MCP emitió para sí mismo. Si este servidor llama a más APIs aguas arriba en nombre del usuario, actúa como su propio cliente OAuth ahí y usa un token separado para ese salto; reenviar el token que acaba de recibir, es decir, reenvío directo de token, está tajantemente prohibido, porque le permite a la API aguas arriba confundir la autoridad de este servidor con la del llamador original, saltándose cualquier alcance que aguas arriba realmente pretendía otorgar.

Tres códigos de estatus HTTP cargan el resultado, y al examen le gusta difuminarlos: `401 Unauthorized` significa ningún token o uno inválido, faltante, expirado, no parseable, o ligado a la audiencia equivocada, `403 Forbidden` significa un token que autentica bien pero le falta un alcance requerido, y `400 Bad Request` significa que la petición de autorización misma era mal formada antes de que un token entrara siquiera en escena. Registrar un cliente, cómo consigue un `client_id` en primer lugar, y pedir más alcance cuando ya existe un token, son suficientemente sustanciales cada uno como para ganarse su propia lección a continuación.

```figure
mcpa-23-oauth-flow
```

## Laboratorio interactivo

La figura sigue una llamada de rotación de credenciales a través de los tres carriles. En el carril superior, el primer intento del cliente no lleva token en absoluto, y la única respuesta del servidor es un HTTP 401 con un encabezado `WWW-Authenticate`, sin cuerpo JSON-RPC, porque el rechazo ocurre antes de que el mensaje llegue a parsearse jamás como mensaje de protocolo. En el carril del medio, el cliente resuelve ese encabezado en una obtención de Protected Resource Metadata, luego una obtención de metadatos del servidor de autorización usando el orden de emisor-con-ruta, genera su par PKCE, y regresa del servidor de autorización con un código y un valor `iss` que comprueba contra lo que registró antes de redirigir a ninguna parte. En el carril inferior, el cliente repite el `tools/call` exactamente mismo, esta vez con `Authorization: Bearer` establecido, y la capa de servidor de recursos del servidor lo acepta porque la audiencia del token es la URI canónica propia de este servidor, y solo entonces la petición llega al código ordinario de manejo de herramientas que esta ruta ha estado construyendo desde las lecciones anteriores.

## Laboratorio de práctica

Abre `code/main.py`. `simulate_authorization_flow` construye el descubrimiento de metadatos, PKCE, el indicador de recurso y las comprobaciones de emisor enteramente como datos de Python, de la manera en que un cliente realmente los calcula, sin JSON-RPC en ninguna parte de esa sección: un `dict` para metadatos de recurso protegido, un `dict` para metadatos del servidor de autorización, dataclasses `AuthorizationRequest` y `TokenRequest` para las dos peticiones OAuth. Por separado, `McpServer` y `McpClient` modelan solo el lado MCP: una herramienta, `rotate_credential`, custodiada por un `ResourceServer` que sostiene dos tokens emitidos, uno cuya audiencia coincide con la URI canónica de este servidor y uno emitido para un servidor completamente diferente. Ejecútalo desde el directorio de la lección:

```bash
python3 code/main.py
```

Lee primero los órdenes de descubrimiento impresos contra la sección del concepto: dos URLs de metadatos de recurso protegido, la específica de ruta y luego la raíz, y tres URLs de metadatos del servidor de autorización, porque el emisor usado en la demostración tiene un componente de ruta. Luego lee las dos entradas de la transcripción. La primera es el `tools/call` sin autenticar, envuelto con el estatus HTTP y los encabezados que realmente lo cargaron, `401`, sin `result`, sin `error`, exactamente la forma que produce la especificación cuando el rechazo ocurre por debajo de la capa JSON-RPC. El segundo par es la misma llamada reintentada con un token de portador válido: la petición envuelta ahora lleva `Authorization: Bearer tok_valid_abc` y estatus `200`, seguida de un resultado `resultType: "complete"` ordinario con un id de petición nuevo. Cambia el valor de `foreign_token` por el usado en la llamada válida y vuélvelo a ejecutar para ver cómo un token emitido para `https://other-server.example.com/mcp` es rechazado por la comprobación de audiencia de este servidor aunque el token mismo esté perfectamente bien formado.

## Artefacto entregado

`outputs/authorization-flow-checklist.md` es la versión de una página: el orden de descubrimiento tanto para los metadatos de recurso protegido como para los metadatos del servidor de autorización, la regla de negativa de PKCE, cómo debe verse el parámetro `resource`, la tabla de decisión de `iss`, y los tres códigos de estatus con lo que cada uno significa realmente. Mantenla a la mano la primera vez que montes autorización para un servidor MCP remoto.

## Verifícalo

Ejecuta los tests desde el directorio de la lección:

```bash
python3 -m unittest discover code/tests
```

Comprueban las afirmaciones de esta lección: que el descubrimiento de metadatos de recurso protegido prefiere el valor `resource_metadata` de un encabezado `WWW-Authenticate` y si no cae en las URLs well-known en el orden específica-de-ruta-luego-raíz, que el descubrimiento de metadatos del servidor de autorización ordena tres URLs para un emisor con ruta y dos para un emisor raíz, que un documento de metadatos cuyo `issuer` no coincide con lo solicitado es rechazado, que un desafío PKCE `S256` es igual a `base64url(sha256(verifier))` calculado de forma independiente, que un servidor de autorización al que le falta `code_challenge_methods_supported` es rechazado antes de que ocurra ninguna redirección, que el parámetro `resource` es canonicado y llevado tanto en la petición de autorización como en la de token, que la tabla `iss` de cuatro filas se aplica en ambas direcciones, que un token emitido para la audiencia de un servidor diferente es rechazado con `401` aunque sea válido de otro modo, y que un token nunca se coloca en una URL. El verificador de mensajes del protocolo del repositorio también valida la transcripción de la lección contra las reglas 2026-07-28:

```bash
python3 scripts/check_mcpa_wire.py certifications/mcpa/lessons/23-oauth-authorization
```

## Conexión con el proyecto final

El intercambio de extremo a extremo del proyecto final incluye un servidor de recursos que valida la audiencia y rechaza un token emitido para otro servidor, exactamente la comprobación construida aquí. Todo lo que el proyecto final supone sobre ese paso, que un token de portador es tan confiable como la audiencia para la que fue acuñado, que un rechazo en la capa HTTP no produce cuerpo JSON-RPC, que una URI de recurso canónica es a la que los tokens realmente se ligan, viene directamente de esta lección.

## Términos clave

| Término | Significado |
|------|---------|
| Servidor de recursos | El rol que juega el servidor MCP en OAuth 2.1: acepta o rechaza tokens de portador |
| Servidor de autorización | El servicio separado que autentica al usuario y emite tokens |
| Metadatos de recurso protegido | Un documento RFC 9728 que nombra al servidor o servidores de autorización de un servidor de recursos |
| PKCE | Un par de verifier y challenge que impide que un código de autorización robado sea canjeado en otro lugar |
| S256 | El método PKCE obligatorio: el challenge es igual a base64url(sha256(verifier)) |
| Indicador de recurso | El parámetro resource de RFC 8707 que liga una petición de token a una URI canónica de servidor única |
| Validación de iss | Comparar el emisor de una respuesta de autorización contra el registrado antes de redirigir, según RFC 9207 |
| Validación de audiencia | Un servidor de recursos confirmando que un token fue emitido específicamente para él antes de aceptarlo |
| Reenvío directo de token | Reenviar el token de un cliente a una API aguas arriba en vez de usar un token separado; prohibido |
| 401 vs 403 vs 400 | Ningún token o token inválido, alcance insuficiente, y una petición de autorización mal formada, respectivamente |

## Lecturas adicionales

- [MCP specification 2026-07-28: Authorization](https://modelcontextprotocol.io/specification/2026-07-28/basic/authorization)
- [MCP specification 2026-07-28: Authorization Server Discovery](https://modelcontextprotocol.io/specification/2026-07-28/basic/authorization/authorization-server-discovery)
- [MCP specification 2026-07-28: Authorization Security Considerations](https://modelcontextprotocol.io/specification/2026-07-28/basic/authorization/security-considerations)
- [MCP tutorial: Understanding Authorization](https://modelcontextprotocol.io/docs/2026-07-28/tutorials/security/authorization)
- `certifications/mcpa/research/mcp-2026-07-28-brief.md`, sección 12
- `phases/13-tools-and-protocols/16-mcp-security-oauth-2-1` y `phases/13-tools-and-protocols/18-mcp-auth-production`, que construyen a fondo el flujo de OAuth y su hardening en producción