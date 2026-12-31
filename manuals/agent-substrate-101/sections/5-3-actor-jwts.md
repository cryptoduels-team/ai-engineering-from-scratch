# Actor JWTs

> Un actor no guarda su propio token de identidad: el egress gateway emite un actor JWT y lo pone en un header que nombra una regla de egress.

Tu actor llama a un servicio que tú operas, y el servicio debe saber qué actor llama. La respuesta usual es un secreto dentro del workload. Un actor es un mal lugar para un secreto, porque su memoria entra en cada snapshot y cualquier editor puede copiarlo. Substrate le da al actor una identidad que el actor no guarda. El actor aún puede leer el token cuando un servicio lo devuelve.

Al terminar esta sección puedes escribir la regla de egress que adjunta un actor JWT y listar los claims del token. También puedes decir qué debe comprobar un servicio antes de confiar en uno.

Nuestras ejecuciones muestran dos reglas así funcionando. Una es la regla que kagent escribe para cada sesión. La otra es nuestra propia regla, que envió un token a un servicio que devuelve sus headers de petición. Así pudimos decodificar el token. Los límites del final vienen de la documentación en v1.0.0, y decimos cuáles de ellos vimos.

## El gateway pregunta, el actor no

**Actor JWT:** un token firmado, emitido por `ate-api-server`, que nombra un actor y una o más audiencias.

Ninguna API deja que un actor solicite su propio token. El token aparece solo en peticiones salientes, y solo donde una regla de egress lo pide {{code}}.

```figure
id: fig-5-3
kind: sequence
title: cómo un actor JWT llega al servicio que llama un actor
claim: El egress gateway emite el token y reemplaza un header con él, así que el servicio recibe una identidad que el actor no envió.
caption: Lee de arriba abajo. El verde es el actor, el índigo es el egress gateway, el azul es el control plane, el ciruela es el controller de kagent. Los nombres y los números son de la política de una sesión de kagent. De capture/lab/K-kagent/session1/egress-policy-actor.yaml.
```

Los pasos son estos:

1. El actor envía una petición simple a un host que su política de egress permite.
2. El egress gateway encuentra la regla para ese host y ve el efecto `actorJwt`.
3. El gateway llama a `MintActorJwt` en `ate-api-server`, con las audiencias y la vida del token de la regla.
4. El gateway escribe el token en el header que la regla nombra, y envía la petición.

Solo el egress gateway tiene permitido llamar a `MintActorJwt`. Un global owner es rechazado, como [políticas de acceso por atespace](#s-access-policies) explica.

## La regla que escribe kagent

kagent necesita este mecanismo para su propio tráfico. Cada sesión es un actor, y el harness dentro del actor le reporta al controller de kagent. Esta es la primera regla de la política de egress que kagent escribió para una sesión en nuestra ejecución {{run}}.

```listing
title: una regla de egress con un actor JWT
source: capture/lab/K-kagent/session1/egress-policy-actor.yaml
lang: yaml
note: La primera de tres reglas. El metadata y las otras dos reglas están recortados.
---
rules:
- http:
    effects:
      replaceHeaders:
      - actorJwt:
          audiences:
          - kagent-runtime
          expirationSeconds: "300"
        header: authorization
        prefix: 'Bearer '
    hostnames:
    - kagent-controller.kagent.svc.cluster.local
    ports:
      numbers:
      - 8083
```

Léela de abajo hacia arriba. La regla se aplica a las solicitudes HTTP sin cifrar dirigidas a un host en el puerto 8083. En esos casos, la pasarela sustituye la cabecera `authorization` por `Bearer ` seguido de un token nuevo para `kagent-runtime`. El token dura 300 segundos, el mínimo que admite la API.

El log del egress gateway muestra el resultado. El harness llamó al controller, la petición llevaba un header `authorization`, y el controller respondió 200.

```listing
title: una petición que llevó el token
source: capture/lab/K-kagent/session1/atenet-egress.excerpt.log
lang: text
note: Una línea, recortada cerca de su final. El dataplane agentgateway imprime el valor del header authorization como Sensitive en sus líneas de debug.
---
2026-11-12T10:19:50.777573Z	info	request request.id=64 gateway=default/default listener=listener1 route=default/route0 endpoint=kagent-controller.kagent.svc.cluster.local:8083 src.addr=10.244.0.23:59184 http.method=POST http.host=kagent-controller.kagent.svc.cluster.local http.path=/kagent.runtime.v1.TaskStoreService/SettleTask http.version=HTTP/2.0 http.status=200 grpc.status=0 protocol=http ate.actor.name=session-01a1cf43-d760-747a-b907-5e0640126e4e ate.actor.uid=d64e21f4-05eb-49a3-a81e-69ca2d893b06 ate.atespace=kagent …
```

Esta regla está en el kind `http`, así que el token cruzó la red del cluster sin TLS entre el gateway y el controller. Usa el kind `https` para cualquier servicio fuera de tu cluster. [Inyección de credenciales](#s-credential-injection) cubre el otro efecto de `replaceHeaders`, que lee un secreto.

## Qué dice el token

Escribimos una regla como la de kagent para un actor llamado `jw2` en el atespace `lab-v`. La audiencia era `lab-echo` y la vida era de 600 segundos. El host era un servicio del cluster que devuelve sus headers de petición. El actor llamó a ese servicio, y decodificamos el token que volvió. El listado muestra el header y los claims, y deja fuera la firma.

```listing
title: el header y los claims de un actor JWT
source: capture/lab/V-validation/09-actor-jwt/24-jwt-decoded.txt
lang: text
note: Los headers de petición al inicio del archivo y las dos líneas después de los claims están recortados.
---
…
header: {
 "typ": "JWT",
 "alg": "ES256",
 "kid": "E38XLIprTZzZkY7RinXF7sPyw-HxHT-ysnVHFvvTCAU"
}
claims: {
 "iss": "https://idp.ate-system.svc",
 "sub": "actor/lab-v/jw2",
 "aud": [
  "lab-echo"
 ],
 "exp": 1794488570,
 "nbf": 1794487670,
 "iat": 1794487970,
 "jti": "VLZDMDBJ2UA3ME2Z5M62BADKQK",
 "actor.ate.dev": {
  "atespace": "lab-v",
  "actorName": "jw2",
  "actorUID": "93e670a4-3215-41e5-be33-4dffaca75d42"
 }
}
…
```

| Claim | Valor | En nuestro token |
|---|---|---|
| `iss` | la URL del issuer de la instalación | `https://idp.ate-system.svc` |
| `sub` | `actor/<atespace>/<name>` | `actor/lab-v/jw2` |
| `aud` | las audiencias de la regla, siempre un array | `["lab-echo"]` |
| `exp` | el tiempo de emisión más `expirationSeconds`, que debe ser de 300 a 3600 {{code}} | `iat` más 600 segundos |
| `nbf` | cinco minutos antes de `iat` | `iat` menos 300 segundos |
| `iat` | el tiempo de emisión | presente |
| `jti` | un id aleatorio | presente |
| `actor.ate.dev` | un objeto con `atespace`, `actorName` y `actorUID` | los tres campos |

El header nombraba el algoritmo `ES256`. Su `kid` era igual a la única clave en el key set que publicó el issuer. El código también permite `RS256` {{code}}.

Vimos cuatro cosas más en esa ejecución, una cada una, en el guest de servidor x86:

- **El gateway reusa un token.** Dos peticiones seguidas llevaron el mismo token, con el mismo `jti`. Una petición después de un suspend y un resume del actor también lo llevó. Así que `jti` no es un id de petición, y un suspend no termina un token.
- **El actor debe enviar el header.** El efecto reemplaza un header y no agrega uno. Una petición que el actor envió sin un header `authorization` llegó al servicio sin ninguno. Nuestras otras peticiones enviaron `Bearer placeholder`, y el gateway lo reemplazó.
- **El actor puede obtener el token.** El servicio devolvió sus headers de petición, así que el actor leyó su propio token en la respuesta. Envía un token solo a un servicio que no lo devuelva.
- **Un claim estaba ausente.** El documento de discovery lista un claim llamado `worker-for-actor.ate.dev`. Nuestro token no lo tenía.

Dos detalles cambian cómo usas el token:

- **`sub` es un nombre.** Un actor que eliminas y creas de nuevo con el mismo nombre recibe el mismo `sub`. Usa `actorUID` si la diferencia importa.
- **Substrate no agrega ninguna audiencia.** La regla decide `aud`, y la persona que escribe la regla también decide qué host recibe el token.

Crea la política antes de que el actor pida el nombre. En nuestro primer intento, el actor pidió el host antes de que existiera ninguna política. Creamos la política, y 4.5 segundos después el nombre aún no resolvía. En el segundo intento la política vino primero, y el nombre resolvió al instante. [El relay DNS](#s-the-dns-relay) describe otra actualización lenta como esta.

## Qué debe comprobar el servicio

Un servicio que recibe el token es un relying party en términos de OpenID Connect. `ate-idp-server` publica el documento de discovery en `/.well-known/openid-configuration` bajo el issuer, y las claves en `/openid/v1/jwks`. Nuestra instalación de kagent fijó el issuer a `https://idp.ate-system.svc` {{run}}.

El servicio debe hacer cinco comprobaciones {{docs}}:

1. `iss` es igual al issuer que configuraste.
2. La firma verifica con la clave del key set que tiene el `kid` del token.
3. `aud` contiene la audiencia que espera el servicio.
4. `exp` y `nbf` calzan con la hora actual.
5. `sub` empieza con `actor/`.

No te saltes la última comprobación. Las mismas claves firman un segundo tipo de token, con un `sub` que empieza con `worker-for-actor/`. Los componentes de Substrate usan ese tipo para mover snapshots. Un servicio que lo acepta trata a un worker como el actor.

El issuer por defecto es un nombre de Service, así que solo un verificador dentro del cluster puede alcanzarlo. Para un verificador fuera, debes publicar los dos paths en un host que poseas y fijar el issuer a ese host. El instalador no crea el Ingress, el registro DNS, ni el certificado.

## Límites

La documentación lista estos límites {{docs}}. Vimos el segundo en nuestra ejecución, y no probamos ninguno de los otros:

- **Sin revocación.** Un token es válido hasta `exp`, también después de que elimines el actor. Mantén la vida en 300 segundos salvo que un servicio necesite más.
- **Es un bearer token.** Un servicio que devuelve sus headers de petición en la respuesta le da el token al actor. Nuestro servicio de headers hizo eso, y vimos el mismo efecto con una credencial inyectada en nuestras pruebas de egress.
- **Un actor nuevo con un nombre viejo.** Después de que creas un actor de nuevo, el gateway puede enviar un token con el `actorUID` del viejo. La ventana es hasta dos tercios de la vida del token (issue 2208) {{issue #2208}}.
- **Sin intercambio por credenciales de nube.** Los servicios de token de nube quieren el JWT en el cuerpo de la petición, y el gateway reemplaza solo headers (issue 1661) {{issue #1661}}.
- **La rotación de claves es manual.** Las claves no expiran. Agipas, activas y remueves claves con `kubectl ate admin`.

Tres comprobaciones vienen en la próxima edición. Una comprueba la firma con la clave publicada, como debe un servicio. Una rota una clave. Una arma la federación con un segundo issuer o un proveedor de nube.

## Nuestra posición

Usa el actor JWT para llamadas de un actor a servicios que tú controlas. Quita un secreto del actor, y la vida de 300 segundos limita el daño de una fuga. No trates la audiencia como toda la decisión de acceso. Cada editor de cada atespace puede escribir una regla que envíe un token con cualquier audiencia a cualquier host. Así que dale a cada servicio su propia audiencia, y haz que cada servicio rechace todas las demás. Cada servicio también debe decidir a qué actores de `sub` sirve.

```takeaways
- Adjunta un actor JWT con un efecto actorJwt bajo replaceHeaders en una regla de egress.
- Mantén expirationSeconds en 300 salvo que un servicio necesite un token más largo.
- Comprueba iss, firma, aud, exp, nbf, y que sub empiece con actor/.
- Usa actorUID en actor.ate.dev cuando un nombre pueda reusarse.
- Usa una audiencia por servicio, y rechaza tokens de otras audiencias.
```

Sources: capture/lab/K-kagent/session1/egress-policy-actor.yaml, capture/lab/K-kagent/session1/atenet-egress.excerpt.log, capture/lab/K-kagent/inventory/kagent-configmaps.yaml, capture/lab/F-egress/envoy/20-results.txt, capture/lab/V-validation/09-actor-jwt/24-jwt-decoded.txt, capture/lab/V-validation/09-actor-jwt/20-jwt-second-try.tsv, capture/lab/V-validation/09-actor-jwt/10-jwt.tsv, capture/lab/V-validation/09-actor-jwt/12-policy-live.yaml, capture/lab/V-validation/09-actor-jwt/15-openid-configuration.json, capture/lab/V-validation/09-actor-jwt/16-jwks-key-ids.json; cmd/ateapi/internal/controlapi/actor.go (MintActorJwt), internal/actoridjwt/actoridjwt.go, api/ateapi/v1/ateapi.proto (ActorJwtSource, MintActorJwtRequest), cmd/atenet/internal/router/egress/actorjwt/actorjwt.go, cmd/ate-idp-server/internal/server/server.go at v1.0.0; docs/guides/actor-jwts.md, docs/guides/actor-jwt-federation.md, docs/guides/actor-jwt-key-rotation.md, docs/guides/authorization.md at v1.0.0; issues https://github.com/agent-substrate/substrate/issues/2208 and https://github.com/agent-substrate/substrate/issues/1661.