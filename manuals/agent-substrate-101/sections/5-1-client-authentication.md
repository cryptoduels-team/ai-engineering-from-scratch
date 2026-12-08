# Autenticación de clientes

> Substrate comprueba una credencial en dos lugares, la API y el router, y la instalación por defecto le da a cada usuario de `kubectl ate` una identidad owner compartida.

Un colega obtiene acceso a tu cluster de prueba y ejecuta `kubectl ate get actors`. El comando imprime una advertencia, y luego lista todos los actores de todos los equipos. El colega también puede suspenderlos, revertirlos y eliminarlos. Nada está roto. La instalación funciona así hasta que la cambias.

Al terminar esta sección puedes nombrar la credencial que necesita cada tipo de cliente. También puedes decir qué permite la instalación por defecto a cada usuario.

Esta sección mezcla dos tipos de evidencia. Una frase marcada como vista en nuestros runs viene de una sonda registrada, y lo mismo vale para cada listado. Las otras declaraciones vienen del código y la documentación en v1.0.0.

## Dos lugares comprueban a un cliente

| Lugar | Quién lo llama | Credencial | Qué decide el acceso |
|---|---|---|---|
| `ate-api-server`, la API | `kubectl ate`, un harness, tu controller | un certificado de cliente, o un JWT bearer | políticas de acceso, en [la sección 5.2](#s-access-policies) |
| `atenet-router`, el camino a un actor | lo que sea que envíe peticiones a actores | un certificado de cliente | una lista de identidades permitidas para toda la instalación |

Los dos lugares no comparten ninguna regla. Un principal puede ser owner de un atespace en la API y aún no poder llamar a un actor. El router lo sirve solo si su certificado está en la lista del router.

## La API: un certificado o un token

**Principal:** la identidad que `ate-api-server` deriva de una credencial, y el nombre al que las políticas de acceso otorgan roles.

`ate-api-server` acepta dos credenciales, en este orden {{docs}}:

1. **Un certificado de cliente** del signer de identidad de pods del cluster. El principal es el SPIFFE ID en el certificado, como `spiffe://cluster.local/ns/kagent/sa/kagent-controller`.
2. **Un JWT bearer** de un issuer en el que el servidor confía. El principal es el claim `sub`. Para un token de ServiceAccount de Kubernetes eso es `system:serviceaccount:<namespace>:<name>`.

Una llamada con ninguna de las dos recibe el error gRPC `Unauthenticated`. La instalación confía en un issuer, el Kubernetes API server del cluster, para tokens con la audiencia `api.ate-system.svc`. La lista de issuers es un ConfigMap que el servidor lee solo al arranque.

## Qué hace la instalación por defecto

Cada comando `kubectl ate` en nuestros runs empezaba con la misma línea.

```listing
title: la primera línea de cada comando kubectl ate
source: capture/lab/A-quickstart/50-create-actor.log
lang: text
---
Warning: no --token-file given; acting as the shared identity system:serviceaccount:ate-system:ate-client rather than as yourself. Pass --token-file to act as yourself.
```

Sin `--token-file`, el CLI le pide a Kubernetes un token de la ServiceAccount `ate-client` y envía ese. Toda persona que use el CLI de esta forma es el mismo principal. El instalador nos dijo qué puede hacer ese principal.

```listing
title: la advertencia que imprime ate-setup
source: capture/lab/A-quickstart/22-deploy-ate-system-retry.log
lang: text
---
Warning: system:serviceaccount:ate-system:ate-client is a bootstrap owner, so anyone who can mint a token for it is a global owner of this install. It is the default so the demos, benchmarks and e2e tests work; for a shared or production install, set --ateapi-authz-bootstrap-owners (ATE_API_AUTHZ_BOOTSTRAP_OWNERS) to your operators' own principals. See docs/authorization.md.
```

Así que la regla de acceso real de una instalación por defecto es una regla de Kubernetes. Quien pueda crear un token para `ate-client`, o crear un pod en `ate-system`, es owner de cada actor.

Para actuar como tú mismo, crea una ServiceAccount por persona y pasa su token {{docs}}. Ejecutamos estos comandos para una ServiceAccount llamada `alice`, contra el atespace `lab-v`.

```bash
kubectl create namespace ate-users
kubectl -n ate-users create serviceaccount alice
kubectl create token alice -n ate-users --audience api.ate-system.svc --duration 1h > alice.token
kubectl ate --token-file alice.token get actors -a lab-v
```

El archivo sostiene un bearer token. Ejecuta `umask 077` antes de crearlo, para que ningún otro usuario de la máquina pueda leerlo.

El principal es entonces `system:serviceaccount:ate-users:alice`. Puede hacer nada hasta que una política de acceso le otorgue un rol. El servidor aceptó el token y rechazó la llamada.

```listing
title: un token válido sin ningún rol
source: capture/lab/V-validation/08-access-control/10-access.tsv
lang: text
note: Una línea de la traza. El tiempo y el nombre del paso al inicio de la línea están recortados.
---
…Error: failed to list actors: rpc error: code = PermissionDenied desc = permission denied: principal "user:system%3Aserviceaccount%3Aate-users%3Aalice" lacks "can_list_actors" on "atespace:lab-v" 
```

`PermissionDenied` significa que el servidor sabe quién eres. Una credencial que no puede verificar recibe un error distinto, y el error no dice por qué.

| Lo que sostenía `--token-file` | Resultado de `get actors` |
|---|---|
| un token para `alice` con la audiencia `api.ate-system.svc`, y sin ningún rol | `PermissionDenied`, con el principal y el permiso faltante |
| un token para `alice` con la audiencia por defecto de Kubernetes | `Unauthenticated desc = invalid bearer token` |
| un texto que no es un token | `Unauthenticated desc = invalid bearer token` |

Ejecutamos cada fila una vez en el guest de servidor x86. La segunda fila es el error que debes esperar: `kubectl create token` sin `--audience` da un token que Substrate rechaza. [Políticas de acceso](#s-access-policies) continúa con la misma ServiceAccount.

Tres hechos de la documentación limitan qué tan lejos puedes confiar en esta configuración:

- **Un token sobrevive a su ServiceAccount.** El servidor comprueba la firma y la expiración, y no le pregunta a Kubernetes si la cuenta aún existe. El token funciona hasta su tiempo de expiración más cinco minutos, que el servidor permite por diferencias de reloj. Para detener a una persona al instante, quítala de las políticas de acceso. Un bootstrap owner no está en ninguna política: quítalo de la flag del servidor y reinicia `ate-api-server`.
- **El CLI necesita derechos de port-forward.** Sin `--endpoint`, `kubectl ate` abre un port-forward dentro de `ate-system`. En la práctica ese derecho cubre cada pod y puerto en el namespace, así que también alcanza los puertos de admin del dataplane.
- **Los issuers no forman parte del principal.** Si confías en dos issuers, cualquiera de los dos puede emitir un token con el `sub` de un principal del otro.

Una regla de red se adelanta a todo esto. En nuestro run con kagent, un pod en el namespace `default` no podía abrir conexión a la API en absoluto. La misma sonda desde el namespace `kagent` alcanzó el servidor {{run}}. La instalación admite solo namespaces con la etiqueta `ate.dev/api-access=true` {{docs}}.

## El router: un certificado en una lista

Una petición a un actor no va a la API. Va a `atenet-router`, y el router exige un certificado de cliente cuyo SPIFFE ID esté en su lista. La lista es la flag del router `--ingress-allowed-spiffe-ids`. En nuestras instalaciones con `ate-setup` sostenía una identidad, `spiffe://cluster.local/ns/ate-system/sa/atenet-client`. Una instalación de kagent es distinta. El instalador de kagent fija la lista al SPIFFE ID del controller de kagent, y `atenet-client` no está en ella {{kagent}}.

Enviamos la misma petición desde tres clientes, en el dataplane Envoy y luego en el dataplane agentgateway. El destino era el actor `my-counter-1` en el atespace `ate-demo-counter`. La figura pone las dos comprobaciones una junto a la otra, con los resultados del dataplane Envoy.

```figure
id: fig-5-1
kind: flow
title: los dos lugares que comprueban a un cliente
claim: La API y el router comprueban a un cliente por separado: el token compartido ate-client es owner de cada actor, y el router sirve cualquier identidad en su única lista.
caption: Lee cada banda de izquierda a derecha. El oliva es el cliente, el azul es la API, y el índigo es el router. El verde es lo que el cliente alcanza, y el rosa es una conexión rechazada. Los rechazos son los del dataplane Envoy. De capture/lab/A-quickstart/22-deploy-ate-system-retry.log, capture/lab/G-dataplane/envoy/ingress-auth/10-results.txt, y capture/lab/G-dataplane/envoy/ingress-auth/51-rightid-results.txt.
```

```listing
title: Envoy, un certificado con la identidad equivocada
source: capture/lab/G-dataplane/envoy/ingress-auth/10-results.txt
lang: text
note: Dos líneas de la sonda en el puerto 443. El certificado nombraba spiffe://cluster.local/ns/probe/sa/default.
---
* TLSv1.3 (IN), TLS alert, certificate unknown (558):
curl: (56) OpenSSL SSL_read: OpenSSL/3.3.2: error:0A000416:SSL routines::ssl/tls alert certificate unknown, errno 0
```

```listing
title: agentgateway, sin certificado
source: capture/lab/G-dataplane/agentgateway/ingress-auth/10-results.txt
lang: text
note: Una línea de la sonda en el puerto 443.
---
curl: (56) OpenSSL SSL_read: OpenSSL/3.3.2: error:0A00045C:SSL routines::tlsv13 alert certificate required, errno 0
```

```listing
title: la identidad permitida en agentgateway
source: capture/lab/G-dataplane/agentgateway/ingress-auth/51-rightid-results.txt
lang: text
note: La primera línea es el certificado que presentó el cliente.
---
cert right-id: subject=CN = HBCORTIJRCAXAVJEJY3YTOYS3X X509v3 Subject Alternative Name:      URI:spiffe://cluster.local/ns/ate-system/sa/atenet-client
### 23-rightid-https-443
preserved memory count: 7 | preserved file counter: 7 | preserved rootfs counter: 7
 code=200 t=0.035022
```

Tres resultados de estas sondas te importan {{run}}:

- **Ambos dataplanes autentican.** El Service del router del dataplane agentgateway lista los puertos planos 80 y 8081. Nada escuchaba en ellos, y ambos puertos TLS exigieron un certificado. Una sonda posterior de cada puerto dio el mismo resultado para 443 y 8444 en ambos dataplanes. Encontró un puerto que no necesita credenciales: el puerto de stats 15020 del router agentgateway, que responde `/metrics` a cualquier pod. [El router y ingress](#s-the-router-and-ingress) tiene la tabla de puertos.
- **La ServiceAccount permitida no existe.** Después de la instalación, `ate-system` no tenía ninguna ServiceAccount llamada `atenet-client`. La creamos antes de la tercera sonda. `kubectl ate proxy` obtiene un certificado para esa identidad por otro camino, lo que [el router y ingress](#s-the-router-and-ingress) describe.
- **La lista no tiene atespaces.** La única identidad permitida alcanzó un actor en un atespace en el que no tiene ningún rol. Un usuario reportó lo mismo como el issue 3589 {{issue #3589}}.

El último resultado decide tu diseño. El router responde una pregunta: ¿está este cliente en la lista? No pregunta qué actor puede llamar el cliente. Pon tu propio servicio entre tus usuarios y el router, dale solo a ese servicio una identidad permitida, y comprueba a cada usuario ahí.

Un segundo issuer de tokens está planeado para la próxima edición. Esta edición tampoco cubre un token de una ServiceAccount eliminada ni una lista con más de una identidad.

```takeaways
- Trata una instalación por defecto como abierta a quien pueda crear un token para ate-client.
- Dale a cada persona una ServiceAccount y pasa su token con --token-file.
- Crea el token con --audience api.ate-system.svc, o el servidor lo rechaza.
- Quita a una persona de las políticas de acceso para detenerla, porque los tokens siguen siendo válidos.
- Dale una identidad de router solo a tu propio servicio, y comprueba usuarios ahí.
- Etiqueta un namespace con ate.dev/api-access=true antes de que sus pods llamen a la API.
```

Sources: capture/lab/Q-network/m-router-ports/agentgateway/10-port-probes.tsv, capture/lab/Q-network/m-router-ports/envoy/10-port-probes.tsv, capture/lab/Q-network/m-router-ports/agentgateway/11-port-probes-supplement.txt, capture/lab/A-quickstart/50-create-actor.log, capture/lab/A-quickstart/22-deploy-ate-system-retry.log, capture/lab/G-dataplane/envoy/ingress-auth/10-results.txt, capture/lab/G-dataplane/agentgateway/ingress-auth/10-results.txt, capture/lab/G-dataplane/envoy/ingress-auth/00-serviceaccounts.txt, capture/lab/G-dataplane/envoy/ingress-auth/50-create-sa.log, capture/lab/G-dataplane/envoy/ingress-auth/51-rightid-results.txt, capture/lab/G-dataplane/agentgateway/ingress-auth/51-rightid-results.txt, capture/lab/G-dataplane/02-agentgateway-without-ingress-allowlist/14-probe-no-allowlist.txt, capture/lab/I-capacity/17-router-args.txt, capture/lab/K-kagent/parallel/ingress-probe.txt, capture/lab/V-validation/08-access-control/10-access.tsv, capture/lab/V-validation/_scripts/v4-items-5-12.sh; docs/guides/authentication.md, docs/guides/authorization.md at v1.0.0; internal/ateclient/builder.go, cmd/kubectl-ate/internal/cmd/root.go, manifests/ate-install/ate-system-networkpolicies.yaml, manifests/ate-install/atenet-router.yaml at v1.0.0; issue https://github.com/agent-substrate/substrate/issues/3589.