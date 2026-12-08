# El router y ingress

> Cada petición a un actor pasa por `atenet-router`, que exige un certificado de cliente con un SPIFFE ID permitido y llama a `ResumeActor` antes de reenviar un byte.

Tu actor responde a través de `kubectl ate proxy`. Luego un servicio en otro namespace llama al router directamente, y la llamada falla en el handshake TLS sin ningún status HTTP que leer. Nada está mal con el actor. El router rechazó al llamador antes de mirar la petición.

Al terminar esta sección puedes direccionar un actor a través del router y nombrar la identidad que el router acepta. También puedes leer las tres formas en que rechaza a un llamador en cada dataplane.

## Un Service para cada actor

Un actor no tiene Service ni hostname. Cada actor en el cluster se alcanza a través de un solo Service, `atenet-router.ate-system.svc`, y el llamador nombra el destino en un header.

**Header de routing:** el header HTTP `ate-target-actor`, con el valor `<atespace>/<actor>`, como `ate-demo-counter/my-counter-1`. El header `Host` queda libre para tu aplicación {{docs}}.

El Service tiene dos puertos que importan. El puerto 443 lleva peticiones HTTPS simples al puerto 80 del actor. El puerto 8444 acepta un `CONNECT` HTTP sobre TLS, para un actor que escucha en otro puerto. El header de routing va en el `CONNECT` exterior, y el puerto va en su authority {{docs}}. Nuestra sonda envió `CONNECT actor:80` y recibió la misma respuesta que en el puerto 443.

| | Dataplane Envoy | Dataplane agentgateway |
|---|---|---|
| Contenedores en el pod router | `atenet-router` y `envoy` | un `agentgateway` |
| Listeners para llamadores | 8443 y 8444 | 8443 y 8444 |
| Puertos del Service | 443 y 8444 | 443, 8444, 80, 8081, y 15020 |
| HTTP simple en 80 u 8081 | no existe ese puerto del Service | conexión rechazada |

El Service de agentgateway lista los puertos 80 y 8081, y la NetworkPolicy los admite. Ningún proceso escucha en ellos. Una petición HTTP simple a cualquiera de los dos puertos falló en 3 ms con una conexión rechazada. No leas el Service como prueba de un puerto abierto.

```listing
title: el Service del router en el dataplane agentgateway
source: capture/lab/G-dataplane/agentgateway/06-services.txt
lang: text
note: Una línea. Las columnas de la IP externa, la edad, y el selector están recortadas.
---
atenet-router             ClusterIP   10.96.5.247     <none>        443/TCP,8444/TCP,15020/TCP,80/TCP,8081/TCP …
```

Una sonda posterior probó cada puerto desde dos pods. Uno estaba en otro namespace y no tenía certificado. El otro estaba en `ate-system` y sostenía la identidad permitida.

| Puerto | Dataplane Envoy | Dataplane agentgateway |
|---|---|---|
| Service 443, contenedor 8443 | TLS. La conexión se cierra sin certificado de cliente. Con la identidad permitida y el header de routing: `200`. Sin el header: `404`, `invalid actor reference` | TLS. Sin certificado de cliente: la alerta `certificate required`. Con la identidad permitida y el header de routing: `200`. Sin el header: `404`, `ingress failed` |
| Service 8444 | TLS. La conexión se cierra sin certificado de cliente. Un `POST` con la identidad recibe `404` | TLS, con la misma alerta. Un `POST` con la identidad recibe `405`, `method not allowed`, porque el listener acepta solo `CONNECT` |
| Service 80, contenedor 8080 | no está en el Service, timeout | está en el Service, conexión rechazada, sin listener |
| Service 8081 | no está en el Service, timeout | está en el Service, conexión rechazada, sin listener |
| Service 15020, stats | no está en el Service, timeout | abierto sin TLS y sin credenciales. `/metrics` devuelve `200` a un pod de otro namespace |
| Puerto de pod 15021 | timeout | `404` en HTTP simple, el listener de readiness |
| Puerto de pod 15000 | timeout | timeout |

**Medimos** cada puerto una vez en cada dataplane, en un segundo guest de servidor x86 (16 vCPU, 23 GB), con un timeout de cliente de 4 s. Los puertos 443 y 8444 necesitan un certificado de cliente en ambos dataplanes. Con agentgateway el Service tiene cinco puertos y el contenedor declara seis, y la configuración renderizada liga 8443 y 8444 para los llamadores. Los puertos 80 y 8081 son entradas muertas en el Service. Con Envoy el Service tiene dos puertos.

```listing
title: tres sondas más en el dataplane agentgateway
source: capture/lab/Q-network/m-router-ports/agentgateway/11-port-probes-supplement.txt
lang: text
note: Tres líneas del archivo. La primera es desde un pod en otro namespace, y las otras dos usaron el certificado de cliente permitido. Los campos después del status son el tamaño en bytes, el número de familias de métricas, y la primera línea del cuerpo.
---
stats 15020 /metrics from another namespace: 200|13394|58|# HELP agentgateway_substrate_request_parking_active Number of requests waiting for a Substrate actor to become routable.|
…
service 8444 with allowed client cert, POST with routing header: 405 exit=0 err=|method not allowed
service 443 with allowed client cert, no routing header: 404|ingress failed
```

**Nota de seguridad: el puerto de stats de agentgateway no necesita credenciales.** Cualquier pod que pueda alcanzar el Service puede leer `/metrics` en el puerto 15020, en HTTP simple. Nuestro pod en otro namespace recibió 13,394 bytes con 58 familias de métricas, y los nombres incluyen el request parking para actores. No encontramos ningún nombre de actor ni ningún valor de header en esa salida, y no leímos el contenido de cada etiqueta. Hasta que hayas leído tu propia salida, trata el puerto como legible por cada inquilino del cluster. Una NetworkPolicy para el puerto 15020 de los pods router lo cierra.

Usa el nombre corto del Service. El certificado del router es válido para `atenet-router.ate-system.svc`. El nombre más largo `atenet-router.ate-system.svc.cluster.local` falló la comprobación del nombre del certificado en ambos dataplanes.

## Una petición, paso a paso

El router no mantiene ninguna tabla de actores en ejecución. Por cada petición le pregunta a `ate-api-server` dónde está el actor, con la misma llamada `ResumeActor` que despierta a un actor suspendido. La respuesta lleva el estado, la IP del worker, y la identidad del worker. Luego el router abre un túnel mTLS a ese worker y reenvía la petición.

```figure
id: fig-6-1
kind: sequence
title: una petición a través del router
claim: El router llama a ResumeActor por cada petición, también cuando el actor ya corre, y solo entonces abre un túnel al worker.
caption: Lee de arriba abajo. El paso 2 ocurre por cada petición, lo que pone a ate-api-server y Postgres en el camino de cada una. El corchete es el tiempo desde el paso 2 hasta el paso 4 para esta petición, desde el log del router. De capture/lab/G-dataplane/envoy/ingress-auth/51-rightid-results.txt y capture/lab/G-dataplane/envoy/ingress-auth/52-router-log-atenet-router.log.
```

El log del router muestra la llamada para un actor que ya estaba `ACTOR_STATE_RUNNING`. Nuestro prober envió una petición por segundo, y cada una produjo este par.

```listing
title: el router pregunta por un actor en ejecución
source: capture/lab/E-dependency-loss/15-T2-router-during.log
lang: text
note: Dos líneas para una petición. Los campos de traza al final de cada línea están recortados.
---
{"time":"2026-11-12T11:04:04.204261373Z","level":"INFO","msg":"ResumeActor","actor":{"type":"*ateapi.Actor","atespace":"lab-e","name":"e-run"},…
{"time":"2026-11-12T11:04:04.208776711Z","level":"INFO","msg":"ResumeActor result","actor":{"type":"*ateapi.Actor","atespace":"lab-e","name":"e-run"},"state":"ACTOR_STATE_RUNNING","workerIP":"10.244.0.36","workerSPIFFEID":"spiffe://cluster.local/ns/lab-e/sa/ateworker",…
```

Este diseño tiene un costo en el camino caliente. Un actor en ejecución está tan disponible como `ate-api-server` y Postgres. Escalamos `ate-api-server` a cero durante 60 segundos. El actor en ejecución devolvió `503` con el cuerpo `actor lab-e/e-run unavailable` durante 60 peticiones seguidas. [La sección 8.2](#s-when-a-dependency-is-down) tiene la línea de tiempo completa.

**Medimos** el camino permitido en un segundo guest de servidor x86 (16 vCPU, 23 GB, dataplane Envoy), una petición cada uno. Una petición en el puerto 443 a un actor en ejecución tomó 0.037 s. El log del router le da 9.2 ms de eso a la llamada `ResumeActor`. La misma petición a través de `CONNECT` en el puerto 8444 tomó 0.032 s. En el dataplane agentgateway las dos peticiones tomaron 0.035 s y 0.029 s.

Cuando ningún worker tiene espacio, el router sostiene la petición y vuelve a intentar. [La sección 4.4](#s-request-parking) cubre esa espera.

## A quién deja entrar el router

El router sirve solo TLS. Exige un certificado de cliente del signer de identidad de pods del cluster. Luego compara el SPIFFE ID en ese certificado con una lista fija.

**Lista de permitidos de ingress:** la lista de SPIFFE IDs que el router acepta, fijada en la instalación con `--ingress-allowed-spiffe-ids`. La flag no tiene default. Una identidad en la lista puede alcanzar cada actor en cada atespace {{docs}}.

Esa última frase es la que debes recordar. El router autentica al llamador. No comprueba que a este llamador se le permita alcanzar a este actor. Pon un servicio tuyo delante suyo cuando los llamadores deban ver solo sus propios actores. [La sección 5.1](#s-client-authentication) cubre el lado del cliente.

Enviamos la misma petición desde tres pods. El primero no tenía certificado de cliente. El segundo tenía un certificado válido para `spiffe://cluster.local/ns/probe/sa/default`, que no está en la lista. El tercero tenía la identidad permitida.

| Llamador | Dataplane Envoy | Dataplane agentgateway |
|---|---|---|
| Sin certificado de cliente | conexión cortada, `Broken pipe` en curl | alerta TLS `certificate required` |
| Certificado válido, identidad no en la lista | alerta TLS `certificate unknown` | conexión reseteada |
| Identidad permitida | `200` en 443 y a través de 8444 | `200` en 443 y a través de 8444 |
| Identidad permitida, el actor no existe | `404`, `actor ate-demo-counter/does-not-exist not found` | `404`, `ingress failed` |
| Identidad permitida, sin header de routing | `404`, `invalid actor reference` | `404`, `ingress failed` |

```figure
id: fig-6-1b
kind: decision
title: lo que ve un llamador del router en cada dataplane
claim: Ambos dataplanes rechazan a un llamador sin certificado o con el SPIFFE ID equivocado en la capa TLS, así que el llamador no recibe ningún status HTTP.
caption: Lee cada fila desde la petición hasta su resultado en cada dataplane. Una caja rosa punteada es un rechazo sin status HTTP. Una caja rosa sólida es un 404 con cuerpo. Una caja verde es una petición que alcanzó al actor, con el tiempo en el llamador. De capture/lab/G-dataplane/envoy/ingress-auth/10-results.txt, capture/lab/G-dataplane/agentgateway/ingress-auth/10-results.txt, capture/lab/G-dataplane/envoy/ingress-auth/51-rightid-results.txt, y capture/lab/G-dataplane/agentgateway/ingress-auth/51-rightid-results.txt.
```

```listing
title: sin certificado de cliente, dataplane agentgateway
source: capture/lab/G-dataplane/agentgateway/ingress-auth/10-results.txt
lang: text
note: Tres líneas de la salida de curl. Las líneas de setup TLS antes de ellas están recortadas.
---
* TLSv1.3 (IN), TLS alert, unknown (628):
curl: (56) OpenSSL SSL_read: OpenSSL/3.3.2: error:0A00045C:SSL routines::tlsv13 alert certificate required, errno 0
exit=56
```

Ningún rechazo lleva un status HTTP, así que una librería cliente reporta un error de transporte. Cuando depures un llamador, busca la alerta TLS primero. El cuerpo de error de agentgateway también es menos útil después de la autenticación: dice `ingress failed` tanto para un actor desconocido como para un header faltante.

Una afirmación en material antiguo es incorrecta para un cluster instalado. El router agentgateway sí autentica llamadores. El instalador agrega la comprobación del certificado de cliente y la lista de permitidos a cada instalación de agentgateway que hace. También instalamos con una lista de permitidos vacía. La regla en la configuración del router se volvió `source.spiffeId in []`, y el router rechazó a ambos llamadores que probamos.

## La identidad del quickstart no existe

El quickstart pasa una identidad al instalador: `spiffe://cluster.local/ns/ate-system/sa/atenet-client`. Después de la instalación, el namespace `ate-system` no tiene ninguna ServiceAccount con ese nombre.

```listing
title: ServiceAccounts en ate-system después de la instalación
source: capture/lab/G-dataplane/envoy/ingress-auth/00-serviceaccounts.txt
lang: text
note: La lista completa, unos tres minutos después de que terminó la instalación.
---
NAME                      AGE
ate-api-server            3m33s
ate-client                3m31s
ate-controller            3m31s
ate-idp-server            3m32s
atelet                    3m30s
atenet-egress             3m20s
atenet-router             3m28s
default                   4m18s
k8s-credential-provider   3m21s
```

`kubectl ate proxy` aún funciona, porque no corre como un pod. Le pide al cluster un certificado con esa identidad, y nombra un pod y una ServiceAccount que no existen {{docs}}. Un pod tuyo no puede hacer eso. Para llamar al router desde un pod con la identidad del quickstart, primero ejecutamos `kubectl create serviceaccount atenet-client -n ate-system`. Luego montamos un certificado de pod desde el signer de identidad de pods.

No copies eso a producción. La identidad del quickstart es un nombre que comparte cada usuario de `kubectl ate proxy`. Dale a cada servicio que llama su propia ServiceAccount, y lista cada SPIFFE ID en `--ingress-allowed-spiffe-ids`. Trata el derecho de solicitar certificados en `ate-system` como el derecho de convertirse en cualquier componente de ahí {{docs}}.

```takeaways
- Envía `ate-target-actor: <atespace>/<actor>` a `atenet-router.ate-system.svc` en el puerto 443.
- Usa `CONNECT` en el puerto 8444 solo para un puerto de actor distinto de 80.
- En agentgateway, limita el puerto 15020 del router con una NetworkPolicy, porque `/metrics` no necesita credenciales.
- Lee un fallo de handshake en el router como una identidad de cliente faltante o no listada.
- Dale a cada servicio que llama su propia ServiceAccount y agrega su SPIFFE ID a la lista de permitidos.
- Pon tu propio servicio de autorización delante del router cuando los llamadores no deban alcanzar todos los actores.
- Mantén `ate-api-server` y Postgres tan disponibles como los actores, porque cada petición necesita ambos.
```

Sources: capture/lab/Q-network/m-router-ports/agentgateway/00-service.yaml, capture/lab/Q-network/m-router-ports/agentgateway/02-router-containers.json, capture/lab/Q-network/m-router-ports/agentgateway/06-config-binds.txt, capture/lab/Q-network/m-router-ports/agentgateway/10-port-probes.tsv, capture/lab/Q-network/m-router-ports/agentgateway/11-port-probes-supplement.txt, capture/lab/Q-network/m-router-ports/envoy/00-service.yaml, capture/lab/Q-network/m-router-ports/envoy/02-router-containers.json, capture/lab/Q-network/m-router-ports/envoy/10-port-probes.tsv, capture/lab/Q-network/m-router-ports/envoy/11-port-probes-supplement.txt, capture/lab/summary/network-x86.json, capture/lab/G-dataplane/envoy/ingress-auth/10-results.txt, capture/lab/G-dataplane/envoy/ingress-auth/51-rightid-results.txt, capture/lab/G-dataplane/envoy/ingress-auth/52-router-log-atenet-router.log, capture/lab/G-dataplane/envoy/ingress-auth/00-serviceaccounts.txt, capture/lab/G-dataplane/envoy/ingress-auth/50-create-sa.log, capture/lab/G-dataplane/envoy/06-services.txt, capture/lab/G-dataplane/envoy/03-containers-atenet-router.tsv, capture/lab/G-dataplane/envoy/11-listening.txt, capture/lab/G-dataplane/agentgateway/ingress-auth/10-results.txt, capture/lab/G-dataplane/agentgateway/ingress-auth/51-rightid-results.txt, capture/lab/G-dataplane/agentgateway/06-services.txt, capture/lab/G-dataplane/agentgateway/11-listening.txt, capture/lab/G-dataplane/agentgateway/10-atenet-router-agentgateway-config.yaml, capture/lab/G-dataplane/02-agentgateway-without-ingress-allowlist/14-probe-no-allowlist.txt, capture/lab/G-dataplane/02-agentgateway-without-ingress-allowlist/30-config-diff.txt, capture/lab/E-dependency-loss/15-T2-router-during.log, capture/lab/E-dependency-loss/20-analysis.txt, cmd/atenet/internal/router/README.md, cmd/atenet/internal/router/ingress/ingress.go, docs/reference/api-guide.md and docs/get-started/quickstart.md at v1.0.0.