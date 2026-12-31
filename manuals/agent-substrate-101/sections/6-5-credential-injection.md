# Inyección de credenciales

> El gateway reemplaza un header placeholder con un secret que el actor nunca guarda, y un upstream que devuelve sus headers de petición le regresa ese secret al actor.

Un agente necesita una API key para llamar a un modelo o a un host de código. El agente también ejecuta código que escribió un modelo. Substrate puede copiar la memoria y los archivos de su sandbox a un object store en cada suspend. No quieres la key dentro de esa sandbox, en su environment, ni en sus snapshots.

Al terminar esta sección puedes escribir una regla que inyecte una credencial, y otorgar a un atespace acceso a un Kubernetes Secret. También puedes nombrar los casos donde el intercambio falla, y el único caso donde el secret llega al actor.

## El intercambio en una petición

La inyección de credenciales es un efecto en una regla `http` o `https`. La regla nombra un header y un secret. El actor envía ese header con cualquier valor, y el gateway sobrescribe el valor antes de que la petición salga del cluster.

**Header placeholder:** el header que el actor envía con un valor que no es un secret, como `Authorization: placeholder-from-actor`. Su presencia pide el intercambio. Su valor se descarta.

Este es el archivo de regla de nuestra prueba. Tiene tres headers, para que una petición pueda ejercitar cada resultado.

```listing
title: una regla con tres headers de credencial
source: capture/lab/F-egress/envoy/P4.yaml
lang: yaml
note: El archivo de regla completo. Solo el primer header nombra un Secret que existe en un namespace otorgado.
---
rules:
- http:
    hostnames: ["whoami.egress-target.svc.cluster.local"]
    effects:
      replaceHeaders:
      - header: Authorization
        prefix: "Bearer "
        credentialUri: ate-secret://k8s.io/default/cred-ns/api-token/token
      - header: X-Other-Token
        credentialUri: ate-secret://k8s.io/default/cred-ns-not-granted/api-token/token
      - header: X-Missing-Token
        credentialUri: ate-secret://k8s.io/default/cred-ns/does-not-exist/token
```

Cada entrada tiene un `header`, un `prefix` opcional, y una fuente: un `credentialUri`, o un `actorJwt` que cubre [la sección 5.3](#s-actor-jwts). Una regla acepta hasta 16 entradas {{code}}.

El upstream en nuestra prueba imprime cada petición que recibe. El actor envió el placeholder, y esto es lo que llegó.

```listing
title: la petición que recibió el upstream
source: capture/lab/F-egress/envoy/20-results.txt
lang: console
note: El comando en el actor y las líneas coincidentes de la respuesta. El upstream es un servidor que devuelve la petición que recibió.
---
$ curl -sS -m 8 -i -H 'Authorization: placeholder-from-actor' http://whoami.egress-target.svc.cluster.local/ | grep -i -E 'HTTP/|authorization|x-forwarded|RemoteAddr|egress'
…
HTTP/1.1 200 OK
RemoteAddr: 10.244.0.22:36554
GET / HTTP/1.1
Host: whoami.egress-target.svc.cluster.local
Authorization: Bearer lab-granted-marker-1794480266
```

```figure
id: fig-6-5
kind: sequence
title: una petición con un header placeholder
claim: El secret viaja del Kubernetes Secret a atenet-egress y luego al upstream, y entra al actor solo si el upstream lo devuelve.
caption: Lee de arriba abajo. Los pasos 2 y 3 ocurren en cada petición que lleva el header. El paso 6 es la fuga que produjo nuestro upstream de prueba. De capture/lab/F-egress/envoy/20-results.txt y capture/lab/F-egress/envoy/P4.yaml.
```

El environment del actor no tenía ningún secret. Lo listamos, y buscamos el valor en `/run`, `/etc`, y `/tmp`. Nada coincidió. Un secret que nunca entra a la sandbox no puede estar en un snapshot de ella.

Nuestra prueba usó una regla `http` a un Service en el cluster. Con `http`, la credencial sale del gateway en texto plano {{code}}. Para una API real, pon el efecto en una regla `https`.

## La referencia `ate-secret://` y el provider incluido

**Credential provider:** un servicio gRPC que convierte una referencia en un valor de secret. El gateway elige el provider por la parte host de la referencia, y le envía la referencia y la identidad del actor {{code}}. El provider decide si ese actor recibe ese secret.

Substrate v1.0.0 instala un provider cuando pasas `--credential-provider='{"name":"k8s.io"}'`. Corre como el Deployment `k8s-credential-provider` en `ate-system`, y lee Kubernetes Secrets. Sus referencias tienen esta forma:

```text
ate-secret://k8s.io/default/<namespace>/<secret>/<key>
```

El provider lee el Secret en cada llamada que recibe y no guarda copia {{code}}. Qué tan pronto surte efecto un Secret rotado depende del dataplane, porque el gateway decide la frecuencia con la que llama al provider.

| Dataplane | Qué hace el gateway | Un Secret rotado surte efecto |
|---|---|---|
| Envoy | Llama al provider por cada petición que lleva el header, y no guarda copia {{code}}. | en la siguiente petición, o en la posterior: 1.0 a 1.6 s en nuestra ejecución |
| agentgateway v1.7.0 | Guarda cada credencial obtenida por 300 segundos, para un actor y una referencia. `ate-setup` no fija otro valor {{agentgateway}}. | después del tiempo que queda de esos 300 segundos: 100.6 a 280.5 s en nuestra ejecución |

La fila de agentgateway cubre cada instalación de kagent, porque esa distribución ejecuta agentgateway. Leímos ambas filas en el código primero, y luego las medimos.

**Medimos** tres cambios de un Secret en cada dataplane, en un segundo guest de servidor x86 (16 vCPU, 23 GB). Un actor en ejecución tenía una regla `http` con el efecto. Enviaba una petición por cada segundo a un servicio echo en el cluster. Registramos cuándo ese servicio vio cada nuevo valor por primera vez.

**Medimos** estos retrasos en esa ejecución en el mismo guest (16 vCPU, 23 GB), con n=3 cambios para cada dataplane. En agentgateway el retraso fue 280.5, 200.9, y 100.6 s. En esos tiempos 233, 168, y 84 peticiones aún llevaban el valor viejo. En Envoy el retraso fue 1.0, 1.0, y 1.6 s, y una petición en total llevaba un valor viejo. Ninguna petición falló en cualquiera de los dataplanes, en 759 y 275 peticiones.

```listing
title: tres cambios del Secret en agentgateway
source: capture/lab/Q-network/l-credential-rotation/agentgateway/20-rotations.tsv
lang: text
note: La tabla completa del archivo. Las primeras tres columnas son el cambio, la espera antes de él, y la hora del cambio. La cuarta es la hora en que el upstream vio el nuevo valor por primera vez. Las últimas dos son el retraso en segundos y las peticiones que aún llevaban el valor viejo.
---
rotation	wait_before_s	secret_changed_epoch	first_seen_epoch	lag_s	old_values_after_change
1	5	1794493351.752	1794493632.272	280.5	233
2	100	1794493732.380	1794493933.328	200.9	168
3	200	1794494133.509	1794494234.122	100.6	84
```

```figure
id: fig-6-5b
kind: chart
title: segundos hasta que el upstream vio una credencial cambiada
claim: Un Secret cambiado llegó al upstream en 1.0 a 1.6 s en Envoy y en 100.6 a 280.5 s en agentgateway.
caption: Lee cada línea de izquierda a derecha sobre los tres cambios. El eje del tiempo es logarítmico. La línea sólida es agentgateway, la línea punteada es Envoy, y la línea rosa marca 300 s. De capture/lab/summary/rotation-x86.json.
```

Los tres retrasos en agentgateway no son aleatorios. El upstream vio un nuevo valor por primera vez en tres momentos separados por 301 s. Así que el gateway volvió a obtener la credencial cada vez que su copia tenía 300 s. El retraso después de un cambio es el tiempo que falta hasta ese momento. Puede ser cualquier valor de 0 a unos 300 s. En Envoy nuestra sonda enviaba una petición por segundo, así que no podemos afirmar un retraso menor a 1 s.

Durante un cambio el upstream vio el valor viejo o el nuevo. Nunca vio un header vacío, y nunca vio el placeholder del actor. Por eso ninguna petición falló. También significa que un secret que revocas sigue en uso en agentgateway por hasta 5 minutos. Revoca el valor viejo en el upstream cuando debas detener su uso de inmediato. Cuando rotates sin un incidente, mantén el valor viejo válido en el upstream por 5 minutos después del cambio.

Probamos un Secret y un actor. Si un reinicio de `atenet-egress` fuerza una nueva obtención es una prueba para la próxima edición.

En Envoy, el costo es una llamada al provider y una lectura de la API de Kubernetes por cada petición que lleva el header. En agentgateway, la mayoría de las peticiones no hacen llamada al provider.

El provider arranca sin acceso. Un ConfigMap, `k8s-credential-provider-namespace-policy`, mapea cada atespace a los namespaces cuyos Secrets pueden usar sus actores. La instalación lo crea vacío.

```listing
title: el grant para un atespace
source: capture/lab/F-egress/envoy/provider-policy.yaml
lang: yaml
note: El contenido de la key namespace-policy.yaml en el ConfigMap.
---
policies:
- atespace: lab-f
  allowedNamespaces:
  - cred-ns
```

El provider lee este archivo una vez, cuando arranca {{docs}}. Reiniciamos el Deployment después de nuestra edición, y el grant funcionó. El grant es amplio: cada actor del atespace puede nombrar cada Secret del namespace. Mantén un namespace que guarde solo los Secrets que los agentes pueden usar.

El texto de ayuda del instalador dice que un provider requiere el dataplane Envoy. En nuestra ejecución el instalador aceptó `k8s.io` con agentgateway, y la inyección dio el mismo resultado en ambos.

## Cuándo no ocurre el intercambio

| El actor envía | La referencia apunta a | dataplane Envoy | dataplane agentgateway |
|---|---|---|---|
| `Authorization` con un placeholder | un Secret en un namespace otorgado | `200`, el upstream recibe el secret | `200`, el upstream recibe el secret |
| `X-Other-Token` con un placeholder | un Secret en un namespace sin grant | `403`, `egress denied` | `403`, `actor egress policy denied` |
| `X-Missing-Token` con un placeholder | un Secret que no existe | `403`, `egress denied` | `403`, `actor egress policy denied` |
| ningún header de credencial | cualquiera | `200`, la petición pasa sin cambio | `200`, la petición pasa sin cambio |

Los dos casos `403` devuelven el mismo body a propósito. Un llamador no puede usar la respuesta para saber qué Secrets existen {{code}}. Tú tampoco puedes, así que revisa el grant y el nombre del Secret a mano.

La última fila requiere cuidado. El efecto corre solo cuando el header está presente. Sin el header, el gateway no obtiene nada y reenvía la petición como está. El host sigue permitido, así que la petición llega sin una credencial.

```listing
title: la misma petición sin el header
source: capture/lab/F-egress/envoy/20-results.txt
lang: console
note: El comando y las líneas coincidentes. No volvió ninguna línea Authorization, porque ninguna se envió al upstream.
---
$ curl -sS -m 8 -i http://whoami.egress-target.svc.cluster.local/ | grep -i -E 'HTTP/|authorization'
…
HTTP/1.1 200 OK
GET / HTTP/1.1
```

En la práctica el síntoma es un `401` de la API, no un error del gateway. Una herramienta que arma su propia petición, como un `wget` simple en un shell, no envía placeholder y no recibe credencial. Vimos esto en la ejecución con kagent: un `wget` desde el actor llegó al host del modelo con tres headers y sin `authorization`.

## El upstream que devuelve los headers

Mira de nuevo el segundo listing de esta sección. El actor ejecutó ese `curl`, y el body de la respuesta contenía `Authorization: Bearer lab-granted-marker-1794480266`. Nuestro upstream de prueba devuelve cada petición a quien la envió, así que el actor leyó el secret que nunca recibió.

El gateway no puede evitar esto. Controla la petición, no lo que el upstream hace con ella. La consecuencia es una regla para ti: una credencial es tan privada como los hosts de su regla.

- Nombra el host exacto que es dueño de la credencial. Nunca adjuntes una credencial a una regla con `*` en sus hostnames.
- No adjuntes una credencial a un host que el actor pueda hacer devolver sus headers, como un endpoint de debug o un inspector de peticiones.
- Dale al agente una credencial con el alcance más pequeño que ofrezca la API. Trátala como conocida por el agente.

Los logs estaban limpios en nuestra ejecución. No apareció el valor inyectado en ninguna línea de log del gateway ni del provider, en ningún dataplane. El pod de egress de agentgateway corre con `RUST_LOG=debug` e imprime los headers de cada petición. Imprimió `authorization` como `Sensitive`. Para un `X-Api-Key` inyectado, imprimió el placeholder que envió el actor y nunca el secret. Un valor que el actor mismo envía en un header personalizado se registra en claro ahí.

## Qué hace kagent con ello

kagent usa esta característica para las keys del modelo, así que la obtienes sin escribir una regla. Para cada sesión, kagent escribe una política con una regla para el host del modelo del ModelConfig.

```listing
title: la regla del modelo que escribió kagent
source: capture/lab/K-kagent/session1/egress-policy-actor.yaml
lang: yaml
note: La segunda de tres reglas en la política de un actor de sesión.
---
- http:
    effects:
      replaceHeaders:
      - credentialUri: ate-secret://k8s.io/default/kagent/kagent-openai/OPENAI_API_KEY
        header: authorization
        prefix: 'Bearer '
    hostnames:
    - mock-llm.kagent.svc.cluster.local
    ports:
      numbers:
      - 8080
```

kagent también fija `OPENAI_API_KEY=kagent-credential-injected` en el environment del actor. El cliente del modelo lee esa variable y la envía como el header `authorization`, que es el placeholder. Nuestro servidor mock del modelo recibió `Bearer sk-mock-not-a-real-key`, un valor de prueba que inventamos, en 10 de 10 llamadas.

Ejecutamos kagent contra un modelo mock por HTTP en el cluster. Un host de modelo real por HTTPS está planeado para la próxima edición. [La sección 7.1](#s-kagent-on-substrate) tiene el resto de esa política.

```takeaways
- Pon el efecto de credencial en una regla `https` para cualquier host fuera del cluster.
- Otorga a cada atespace un namespace, y guarda solo Secrets de agentes en él.
- Reinicia `k8s-credential-provider` después de editar el grant de namespace.
- Mantén un secret rotado válido 5 minutos más en el upstream cuando el dataplane sea agentgateway.
- Revoca también en el upstream un secret que se filtró, porque agentgateway puede enviarlo 5 minutos más.
- Haz que cada cliente envíe el header placeholder, y lee un `401` como un placeholder faltante.
- Nombra hosts exactos en una regla que lleve una credencial, nunca `*`.
- Supón que el agente puede conocer cualquier credencial cuyo upstream devuelva headers de petición.
```

Sources: capture/lab/F-egress/envoy/20-results.txt, capture/lab/F-egress/envoy/P4.yaml, capture/lab/F-egress/envoy/policy-f-main-P4-live.yaml, capture/lab/F-egress/envoy/provider-policy.yaml, capture/lab/F-egress/envoy/04-provider-policy-apply.log, capture/lab/F-egress/envoy/32-marker-in-logs.txt, capture/lab/F-egress/agentgateway/20-results.txt, capture/lab/F-egress/agentgateway/32-marker-in-logs.txt, capture/lab/F-egress/agentgateway/50-custom-header.txt, capture/lab/G-dataplane/agentgateway/03-containers-atenet-egress.tsv, capture/lab/K-kagent/session1/egress-policy-actor.yaml, capture/lab/K-kagent/session1/mock.log, capture/lab/K-kagent/session1/turn2.out, capture/lab/K-kagent/session1/actor-template.yaml, capture/lab/Q-network/l-credential-rotation/agentgateway/20-rotations.tsv, capture/lab/Q-network/l-credential-rotation/envoy/20-rotations.tsv, capture/lab/Q-network/l-credential-rotation/agentgateway/10-probe.tsv, capture/lab/Q-network/l-credential-rotation/envoy/10-probe.tsv, capture/lab/Q-network/l-credential-rotation/agentgateway/01-policy-live.yaml, capture/lab/summary/rotation-x86.json, api/ateapi/v1/ateapi.proto (HttpRuleEffects, CredentialHeader), cmd/atenet/internal/router/egress/credentials.go, cmd/credential-provider/kubernetes-secrets/kubeprovider.go, cmd/ate-setup/internal/steps/overlay.go, docs/guides/egress-credential-injection.md at v1.0.0; agentgateway v1.7.0 crates/agentgateway/src/http/substrate/egress.rs (the credential cache of 300 seconds).