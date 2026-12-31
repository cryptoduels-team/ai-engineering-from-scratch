# Demostrar la identidad de un cliente a un servidor de autorización

> Un cliente MCP y el servidor de autorización que custodia un servidor nuevo usualmente nunca se han encontrado, así que antes de que nada sea autorizado, el servidor de autorización primero tiene que decidir si cree que el cliente es quien dice ser.

**Tipo:** Referencia
**Idiomas:** Python
**Prerequisitos:** Lección 23
**Tiempo:** ~45 minutos

## Objetivos de aprendizaje

- Explicar por qué la promesa de interoperabilidad de MCP significa que un cliente y un servidor de autorización a menudo no tienen relación previa alguna, y cómo eso moldea el registro
- Aplicar la prioridad de registro de cuatro caminos de la especificación: credenciales pre-registradas, Client ID Metadata Documents, Dynamic Client Registration, y pedirle al usuario
- Validar un Client ID Metadata Document de la manera en que debe hacerlo un servidor de autorización: una coincidencia exacta de client_id, una URL https con ruta, y los campos de metadatos requeridos
- Ligar credenciales de cliente persistidas al servidor de autorización que las emitió, y explicar por qué un cambio de servidor de autorización fuerza el re-registro
- Reconocer el riesgo de intermediario confundido que crea un proxy con client-id estático, y elegir entre las extensiones OAuth Client Credentials y Enterprise-Managed Authorization para acceso no atendido o empresarial

## El problema

Todo el caso de MCP descansa sobre una idea: un cliente escrito hoy debería poder usar un servidor que nunca ha visto, y un servidor escrito hoy debería ser utilizable por un cliente de cuyo autor su creador nunca escuchó hablar. Ese es exactamente el escenario para el que OAuth ordinario no fue construido. OAuth 2.1 supone que un cliente se registra con un servidor de autorización por adelantado, recibe de vuelta un client id, y reutiliza ese id para cada petición posterior. Registrarse por adelantado es fácil cuando una empresa escribe la única app móvil que habla con su propio servidor de autorización. No es fácil cuando cualquier cliente MCP que alguien construya puede necesitar hablar con cualquier servidor MCP que alguien más opere, a través de lo que sea que el operador de ese servidor use casualmente como servidor de autorización.

La lección anterior cubrió los roles: el servidor MCP es un resource server de OAuth, el cliente MCP es un cliente de OAuth, y un servidor de autorización separado emite tokens. Esta lección cubre el paso que tiene que ocurrir antes de cualquiera de eso: cómo consigue el cliente un client id que el servidor de autorización acepte en primer lugar, cuando los dos lados pueden no haberse coordinado nunca. Equivocarse en este paso y el resto del flujo de autorización nunca comienza, un atacante que falsifica una identidad de cliente gana ventaja en la suplantación, y un cliente que reutiliza las credenciales equivocadas contra el servidor de autorización equivocado reparte tokens que nunca fueron destinados para él.

## El concepto

La especificación le da a un cliente exactamente un orden de prioridad que seguir, y el orden importa porque cada opción solo tiene sentido una vez que la anterior ha fallado: primero, usa información de cliente pre-registrada si el cliente ya la tiene para este servidor de autorización; segundo, usa un Client ID Metadata Document si el servidor de autorización publicita soporte para uno; tercero, recurre a Dynamic Client Registration si el servidor de autorización ofrece un punto de acceso de registro; cuarto, y solo entonces, pídele a la persona que usa el cliente que teclee información de cliente a mano.

**Pre-registro** es el caso simple: un desarrollador de cliente fija en código un client id para un servidor de autorización específico y conocido, o un operador de servidor le entrega a un usuario un client id a través de una pantalla de configuración después de que el usuario se registre a mano. Funciona bien cuando los dos lados ya se conocen, lo cual es común para los servidores internos propios de una empresa pero raro para el ecosistema abierto para el que MCP fue construido.

**Client ID Metadata Documents (CIMD)** son la respuesta para el caso MCP común: ninguna relación previa en absoluto. Un cliente CIMD usa una URL HTTPS como su client id en vez de una cadena opaca que un servidor de autorización emitió. Esa URL, por ejemplo `https://app.example.com/oauth/client-metadata.json`, apunta a un documento JSON que el cliente hospeda él mismo:

```json
{
  "client_id": "https://app.example.com/oauth/client-metadata.json",
  "client_name": "Example MCP Client",
  "client_uri": "https://app.example.com",
  "redirect_uris": ["http://127.0.0.1:3000/callback", "http://localhost:3000/callback"],
  "grant_types": ["authorization_code"],
  "response_types": ["code"],
  "token_endpoint_auth_method": "none"
}
```

Cuando un servidor de autorización ve un client id con forma de URL en una petición de autorización, obtiene esa URL y trata el documento como el registro del cliente. El documento debe contener al menos `client_id`, `client_name` y `redirect_uris`, y el servidor de autorización debe confirmar que el campo `client_id` dentro del documento coincide con la URL que obtuvo, exactamente. Esa comprobación de igualdad es lo que convierte a la URL en un identificador confiable en vez de una afirmación auto-otorgada: solo quien controle esa ruta HTTPS puede poner un `client_id` coincidente al final de ella. El servidor de autorización también valida cada redirect URI de la petición de autorización contra los listados en el documento, y debería poner en caché el documento obtenido respetando los encabezados de caché HTTP ordinarios en vez de obtenerlo en cada login. Un servidor que soporta este camino lo publicita en sus propios metadatos con `"client_id_metadata_document_supported": true`, que es exactamente lo que un cliente comprueba antes de intentar un login CIMD.

Dos riesgos vienen con obtener una URL suministrada por el cliente. El servidor de autorización está haciendo una petición HTTP saliente basada en entrada alcanzable por un atacante, así que tiene que protegerse contra la falsificación de peticiones del lado del servidor: validar la URL y la dirección a la que resuelve antes de obtenerla, limitar el tamaño de la respuesta, y aplicar un tiempo de espera. Y un client id CIMD no puede, por sí solo, impedir que alguien suplante a un cliente legítimo en `localhost`: un atacante puede reclamar la URL de metadatos del cliente real y ligarse al mismo puerto loopback, así que la especificación pide a los servidores de autorización que muestren advertencias extra para redirect URIs solo de localhost y que muestren siempre el hostname de redirección durante la pantalla de consentimiento. A pesar de esas salvedades, los ids CIMD tienen una ventaja real que los ids de DCR nunca tuvieron: son portables. Porque el id es solo una URL que el servidor de autorización resuelve bajo demanda, el mismo client id funciona sin cambios a través de cada servidor de autorización con el que el cliente hable alguna vez.

**Dynamic Client Registration (DCR)** es en lo que MCP se apoyaba antes de que CIMD existiera, y la especificación ahora la marca deprecated, conservada solo para que un cliente pueda aún registrarse con un servidor de autorización que aún no ha añadido soporte CIMD. Un cliente que cae hasta DCR envía sus metadatos a un `registration_endpoint` y recibe de vuelta un client id recién acuñado, específico de ese servidor de autorización. Un detalle aquí aún importa para el examen: cuando un servidor de autorización implementa OpenID Connect sobre DCR, puede aplicar reglas de redirect URI diferentes dependiendo del `application_type` que un cliente declare. Una aplicación nativa, significando una app de escritorio, una app móvil, una herramienta CLI, o una app hospedada localmente alcanzada a través de `localhost`, debería declarar `application_type: "native"`. Una aplicación remota basada en navegador debería declarar `"web"`. Omitir el campo toma por defecto `"web"` bajo OIDC, lo cual es exactamente equivocado para una herramienta CLI que redirige a un puerto loopback, y el registro puede ser rechazado como resultado.

Cualquiera que sea el camino que los produjo, las credenciales persistidas pertenecen a un servidor de autorización, nunca a un servidor MCP o a un despliegue en abstracto. La especificación requiere que un cliente indexe las credenciales almacenadas por el emisor que las emitió, y prohíbe reutilizar credenciales de un servidor de autorización contra otro. Un cliente detecta un cambio de servidor de autorización observando los metadatos del recurso protegido del servidor MCP al que está llamando: si esos metadatos ahora nombran un servidor de autorización diferente, las credenciales viejas son para el emisor equivocado, y el cliente debe re-registrarse en vez de intentarlas de nuevo en silencio de todos modos. Las credenciales CIMD esquivan este problema en su mayoría, ya que el mismo id basado en URL es válido en todas partes; las credenciales de DCR no, ya que cada servidor de autorización acuñó su propio id.

La identidad de registro también moldea un ataque específico que la especificación nombra por su nombre: el problema del intermediario confundido. Un proxy MCP que reenvía muchos clientes intermedios registrados dinámicamente a un servidor de autorización de terceros usando un client id estático compartido puede ser engañado para reenviar un código de autorización que pertenece a un cliente intermedio diferente del que el usuario realmente aprobó. La mitigación es procedimental, no criptográfica: el proxy debe obtener el consentimiento del usuario para cada cliente intermedio registrado dinámicamente individualmente antes de reenviar la petición de ese cliente hacia adelante, en vez de tratar el consentimiento al client id estático como consentimiento para cada cliente que se esconde detrás de él.

Cada camino hasta ahora supone que hay una persona presente para hacer clic en aprobar. Dos extensiones oficiales de autorización cubren los casos en que esa suposición se rompe, y ambas se negocian exactamente como cualquier otra extensión MCP: un cliente declara soporte en `io.modelcontextprotocol/clientCapabilities.extensions` en cada petición, un servidor publicita su propio soporte en las capacidades que `server/discover` devuelve, y ninguno de los dos lados está obligado a soportarlas.

```json
{
  "io.modelcontextprotocol/clientCapabilities": {
    "extensions": {
      "io.modelcontextprotocol/oauth-client-credentials": {}
    }
  }
}
```

**OAuth Client Credentials** encaja para un servicio en segundo plano, una tubería de CI, o un daemon que necesita llamar un servidor MCP según un horario con nadie disponible para aprobar nada interactivamente. El cliente se autentica directamente ante el servidor de autorización con sus propias credenciales, ya sea una aserción JWT de portador que él mismo firma, lo cual la especificación recomienda porque la clave de firma nunca tiene que salir del cliente, o un secreto de cliente enviado al punto de acceso de token, lo cual es más simple pero es una credencial de larga duración que otorga acceso a quien la robe. **Enterprise-Managed Authorization** encaja para la forma opuesta del problema: una organización quiere que su propio proveedor de identidad, no el servidor de autorización de cada servidor MCP individual, sea el lugar que decide quién puede alcanzar qué. Un empleado inicia sesión en el cliente MCP con su sesión SSO corporativa normal, el cliente intercambia esa identidad por un token de vida corta llamado ID-JAG del proveedor de identidad empresarial, e intercambia el ID-JAG por un token de acceso MCP sin redirigir nunca al usuario a la página de inicio de sesión propia del servidor de autorización MCP. Centralizar la decisión ahí significa que un administrador revoca el acceso una sola vez, en el proveedor de identidad, en vez de cazar cada emparejamiento de cliente y servidor MCP que un empleado haya autorizado individualmente alguna vez.

```figure
mcpa-24-registration-paths
```

## Laboratorio interactivo

La figura traza el orden de prioridad de cuatro caminos de arriba hacia abajo, cada caja marcada con la condición que tiene que sostenerse antes de que un cliente la intente, y una flecha etiquetada "if unavailable" mostrando hacia dónde cae un cliente al siguiente camino. La tercera caja, Dynamic Client Registration, se dibuja con borde punteado para marcarla como deprecated, no eliminada: aún funciona, simplemente ya no es donde un cliente debería empezar. Al lado de la escalera, una pequeña lista de comprobación repite lo que un servidor de autorización realmente verifica sobre un Client ID Metadata Document y por qué las credenciales terminan indexadas por emisor en vez de por servidor. Traza la decisión de un cliente a través de las cajas antes de abrir el código: ¿tiene algo archivado para este servidor de autorización ya, los metadatos propios del servidor de autorización mencionan soporte CIMD, expone un punto de acceso de registro, o pedirle a una persona es la única opción que queda?

## Laboratorio de práctica

Abre `code/main.py`. Modela tres servidores de autorización con capacidades diferentes: uno publicita soporte CIMD, uno solo ofrece un `registration_endpoint` de DCR, y uno ofrece ninguno. `choose_registration_path` recorre el mismo orden de prioridad que la sección del concepto: ejecútalo contra el primer servidor de autorización con un almacén pre-registrado vacío y elegirá `cimd`; ejecútalo de nuevo con el emisor de ese servidor de autorización ya presente en el almacén pre-registrado y el pre-registro gana en cambio, aunque CIMD esté disponible, exactamente porque el pre-registro se comprueba primero. El segundo servidor de autorización no tiene soporte CIMD, así que el planificador recurre a `dcr` y marca la decisión como deprecated. El tercero no tiene ninguno, así que el planificador reporta `ask-user`.

```bash
python3 code/main.py
```

`validate_cimd` hace el papel del servidor de autorización cuando recibe un client id con forma de URL: comprueba que la URL use https con una ruta real, comprueba que el documento contenga `client_id`, `client_name` y `redirect_uris`, comprueba que el `client_id` del documento coincida exactamente con la URL obtenida, y comprueba que cada redirect URI sea https o una dirección loopback. Ejecuta la demostración y compara cuatro documentos contra ella: uno válido pasa sin problemas, uno tiene un `client_id` que no coincide con su propia URL, uno usa `http` en vez de `https`, y uno le falta `redirect_uris` por completo. `CredentialStore` luego aplica la ligazón al servidor de autorización: registra credenciales bajo el emisor que las emitió, y llamar `.use()` con un emisor diferente lanza un `ValueError` nombrando exactamente a qué emisor pertenecen realmente las credenciales. `ProxyConsentLedger` modela la mitigación del intermediario confundido como un pequeño conjunto de pares de client-id estático y client-id intermedio para los que un proxy tiene consentimiento explícito para reenviar; `may_forward` reporta false hasta que `record_consent` ha sido llamado para ese par exacto. Por último, `recommend_auth_extension` elige entre las dos extensiones de autorización a partir de una descripción de escenario, y el último intercambio de la demostración muestra al cliente registrado `acme-ops-cli`, que ya lleva un token de client-credentials, enviando un `server/discover` y un `tools/call` reales a través del protocolo con el token anotado en los encabezados HTTP de la petición, los mismos encabezados que una petición Streamable HTTP realmente lleva.

## Artefacto entregado

`outputs/client-registration-guide.md` es la versión de una página: el orden de prioridad, los requisitos CIMD que comprueba un servidor de autorización, la regla de `application_type`, la regla de ligazón al servidor de autorización, la mitigación del intermediario confundido, y una tabla que contrasta las dos extensiones de autorización. Mantenla a la mano cuando estés decidiendo cómo un cliente MCP nuevo debería registrarse.

## Verifícalo

Ejecuta los tests desde el directorio de la lección:

```bash
python3 -m unittest discover code/tests
```

Comprueban las afirmaciones de esta lección: que las credenciales pre-registradas ganan incluso cuando CIMD está publicitado, que CIMD se elige sobre un mecanismo alternativo DCR obsoleto, que un servidor de autorización con ninguno deja al cliente pidiéndole al usuario, que un Client ID Metadata Document válido pasa sin problemas, que una discrepancia de client_id y un client_id con esquema http son cada uno rechazado con una razón específica, que un documento al que le falta un campo requerido es rechazado, que `application_type` sale native para una redirección loopback y web para una remota, que credenciales registradas para un emisor no pueden usarse contra otro, que un proxy de intermediario confundido no puede reenviar un cliente intermedio hasta que se registre consentimiento para ese par exacto, que las dos extensiones de autorización son recomendadas para el escenario correcto, y que el intercambio de mensajes del cliente registrado lleva su token de portador y los encabezados HTTP requeridos. El verificador de mensajes del protocolo del repositorio también valida la transcripción de la lección contra las reglas 2026-07-28:

```bash
python3 scripts/check_mcpa_wire.py certifications/mcpa/lessons/24-client-registration-and-identity
```

## Conexión con el proyecto final

El intercambio de extremo a extremo del proyecto final incluye una llamada autorizada, y esa llamada solo tiene un token que presentar porque algún camino de registro de esta lección ya corrió: un id pre-registrado, un CIMD obtenido y validado, o, hoy menos seguido, un viaje de ida y vuelta de DCR. Cualquiera que sea el camino que tomó el cliente del proyecto final, sus credenciales deberían estar en un almacén indexado por emisor, la misma forma que construye `CredentialStore` aquí. La siguiente lección retoma exactamente donde esta termina: una vez que un cliente ha probado quién es, el consentimiento decide qué se le permite hacer de verdad.

## Términos clave

| Término | Significado |
|------|---------|
| Registro de cliente | Cómo un cliente MCP obtiene un client id que un servidor de autorización reconocerá antes de que pida un token |
| Client ID Metadata Document (CIMD) | Un documento HTTPS, auto-hospedado por el cliente en su URL client_id, que un servidor de autorización obtiene y valida bajo demanda |
| Dynamic Client Registration (DCR) | El flujo obsoleto de punto de acceso de registro de RFC 7591, conservado para servidores de autorización que no han añadido soporte CIMD |
| Pre-registro | Información de cliente establecida con un servidor de autorización por adelantado, fijada en código o tecleada por una persona |
| Ligazón al servidor de autorización | Credenciales de cliente persistidas indexadas por el emisor que las emitió, nunca reutilizadas contra un servidor de autorización diferente |
| application_type | El parámetro de DCR, native o web, que le dice a un servidor de autorización OIDC qué forma de redirect URI esperar |
| Suplente confundido | Un proxy que usa un client id estático en nombre de muchos clientes intermedios sin consentimiento por cliente |
| Extensión de autorización | Un mecanismo opt-in, negociado, que cambia cómo obtiene un cliente un token, como OAuth Client Credentials o Enterprise-Managed Authorization |

## Lecturas adicionales

- [MCP specification 2026-07-28: Client Registration](https://modelcontextprotocol.io/specification/2026-07-28/basic/authorization/client-registration)
- [MCP specification 2026-07-28: Authorization Security Considerations](https://modelcontextprotocol.io/specification/2026-07-28/basic/authorization/security-considerations)
- [MCP Authorization Extensions overview](https://modelcontextprotocol.io/extensions/auth/overview)
- [OAuth Client Credentials extension](https://modelcontextprotocol.io/extensions/auth/oauth-client-credentials)
- [Enterprise-Managed Authorization extension](https://modelcontextprotocol.io/extensions/auth/enterprise-managed-authorization)
- [SEP-991: Enable URL-based Client Registration using OAuth Client ID Metadata Documents](https://modelcontextprotocol.io/seps/991-enable-url-based-client-registration-using-oauth-c)
- `certifications/mcpa/research/mcp-2026-07-28-brief.md`, sección 12