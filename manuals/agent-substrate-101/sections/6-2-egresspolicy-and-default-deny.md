# EgressPolicy y default deny

> Un actor sin EgressPolicy no alcanza nada, y una política abre solo hosts y puertos nombrados, a través de tres tipos de regla y ninguna regla CIDR.

Tu agente ejecuta una herramienta que descarga un paquete, y la herramienta reporta que el host no resuelve. Abres un shell en el actor y `curl` falla para cada nombre que intentas. La red no está rota. El actor no tiene política, así que Substrate le niega todo.

Al terminar esta sección puedes escribir una EgressPolicy para un actor y aplicarla con `kubectl ate`. También puedes distinguir desde el error qué capa rechazó una conexión.

## El camino de una conexión saliente

Un actor no se sienta en la red del pod. Su sandbox tiene un link de cuatro direcciones, y el extremo remoto de ese link pertenece al worker.

```listing
title: la red que ve un actor
source: capture/lab/F-egress/envoy/20-results.txt
lang: text
note: Salida de resolv.conf, las direcciones, y las rutas dentro del actor f-deny. Las líneas de loopback e IPv6 están recortadas.
---
nameserver 169.254.17.1
search ate-demo-egress.svc.cluster.local svc.cluster.local cluster.local
options ndots:5
…
inet 169.254.17.2/30 scope global dynamic eth0
…
default via 169.254.17.1 dev eth0 scope link
```

Tres partes de Substrate manejan lo que sale de ese link {{code}}:

1. Reglas de firewall en el worker redirigen toda conexión TCP a `atunnel`, un proceso en el pod worker. Otros protocolos se rechazan, excepto DNS a `169.254.17.1`.
2. `atunnel` abre un `CONNECT` mTLS al Service `atenet-egress`. Presenta el certificado del actor, y el destino es la IP y el puerto originales.
3. `atenet-egress` verifica el certificado y le pregunta a `ate-api-server` que el actor está en ejecución o restaurándose. Luego lee la política de ese actor y decide.

```figure
id: fig-6-2
kind: flow
title: dónde se decide una conexión saliente
claim: Una conexión desde un actor pasa dos comprobaciones, el relay DNS por el nombre y atenet-egress por la petición, y cada una lee la misma política.
caption: Lee de izquierda a derecha. El camino de arriba es una búsqueda de nombre y el camino de abajo es la conexión misma. Las flechas punteadas desde arriba son la política que lee cada comprobación. El host upstream ve la IP de atenet-egress, nunca la del actor. De capture/lab/F-egress/envoy/20-results.txt y las fuentes de atunnel y router en v1.0.0.
```

El host upstream nunca ve al actor. En nuestro run el servidor de prueba reportó al llamador como `10.244.0.22`, la IP del pod de `atenet-egress`. El networking de actores es solo IPv4 en esta versión {{docs}}.

## La política es un registro de API, una por actor

**EgressPolicy:** la lista de reglas de allow para un actor. Es un registro en la API de Substrate con el nombre fijo `default`, guardado bajo el actor. No es un objeto de Kubernetes, así que `kubectl get` no lo muestra.

Creas la política después de que el actor existe. Un actor nuevo no copia la política de su template {{docs}}. Un harness que crea actores debe escribir por tanto una política para cada uno, que es lo que hace kagent ([sección 7.1](#s-kagent-on-substrate)).

Una política sostiene hasta 256 reglas, y el orden de las reglas no tiene significado {{code}}. Cada regla es una de tres clases.

| Tipo de regla | Qué lee el gateway | Puerto por defecto | Efectos de credencial |
|---|---|---|---|
| `http` | el header `Host` de cada petición en claro | 80 | sí |
| `https` | cada petición, después de que el gateway descifra la sesión TLS | 443 | sí |
| `tlsPassthrough` | el nombre del servidor en el handshake TLS, una vez por conexión | ninguno, debes listar puertos | no |

Una regla tiene tres campos: `hostnames`, `ports`, y `effects`. Un hostname es un nombre DNS en minúsculas, o un nombre con `*` como toda su primera etiqueta, o `*` solo {{code}}. Una dirección IP no es válida, y ningún tipo de regla toma un rango CIDR. Una regla tampoco tiene campo para un path, un método, un modelo, ni una herramienta. La política decide qué hosts puede alcanzar un actor. No decide qué les pide el actor.

Esta es la política de nuestro actor de prueba `f-main`, como la devolvió la API. Escribimos las tres reglas. La API agregó los puertos por defecto y el metadata.

```listing
title: una EgressPolicy con una regla de cada tipo
source: capture/lab/F-egress/envoy/policy-f-main-P2-live.yaml
lang: yaml
note: La salida completa de get egress-policy con -o yaml.
---
metadata:
  atespace: lab-f
  createTime: "2026-11-12T10:45:59.339191794Z"
  name: default
  uid: 06d478d7-7a70-4ca0-91f8-4524c40ea9bc
  updateTime: "2026-11-12T10:52:47.315685233Z"
  version: "6"
rules:
- http:
    hostnames:
    - whoami.egress-target.svc.cluster.local
    ports:
      numbers:
      - 80
- https:
    hostnames:
    - example.com
    ports:
      numbers:
      - 443
- tlsPassthrough:
    hostnames:
    - example.org
    ports:
      numbers:
      - 443
```

## Crea y actualiza una política

La primera política de un actor necesita solo las reglas.

```bash
kubectl ate create egress-policy f-main -a lab-f -f policy.yaml
kubectl ate get egress-policy f-main -a lab-f -o yaml
```

Un update es más estricto, y lo hicimos mal dos veces. La primera vez, enviamos un archivo con solo `rules`.

```listing
title: un update sin las precondiciones
source: capture/lab/F-egress/envoy/19-first-run-update-refused.txt
lang: text
note: La respuesta de update egress-policy a un archivo que tiene rules y no metadata.
---
Error: manifest for actor "f-main" in atespace "lab-f" lacks the metadata.uid and metadata.version preconditions that "get egress-policy -o yaml" prints
```

`update egress-policy` reemplaza la política entera, y necesita saber qué versión editaste. Lee la política con `-o yaml`, conserva `metadata.uid` y `metadata.version`, cambia las reglas, y envía el archivo de vuelta.

Si la política guardada cambió entre tu lectura y tu update, el servidor rechaza el update. El CLI luego te dice que ejecutes `get egress-policy -o yaml` de nuevo {{code}}. El CLI mismo solo comprueba que ambos valores estén en el archivo. Lee la política de nuevo y repite el cambio. No ejecutamos ese caso.

La segunda vez, el archivo tenía una regla `tlsPassthrough` sin puertos.

```listing
title: una regla tlsPassthrough sin puertos
source: capture/lab/F-egress/envoy/19b-second-run-passthrough-ports-required.txt
lang: text
note: La respuesta de update egress-policy. El índice de regla cuenta desde cero.
---
Error: failed to update egress policy for actor "f-main" in atespace "lab-f": rpc error: code = InvalidArgument desc = egress_policy.rules[2].tls_passthrough.ports: Required value
```

Una regla `http` sin puertos significa el puerto 80, y una regla `https` significa el puerto 443. Una regla `tlsPassthrough` no tiene default. Escribe `ports: {numbers: [443]}` cada vez.

## Cómo se ve una petición denegada

Los dos dataplanes aplican la misma política y responden en palabras distintas. Aprende ambos conjuntos, porque un agente ve estas cadenas en la salida de su herramienta.

| El actor hace esto | Dataplane Envoy | Dataplane agentgateway |
|---|---|---|
| Resuelve cualquier nombre, sin política | `NXDOMAIN` | `NXDOMAIN` |
| Resuelve un nombre que no está en su política | `NXDOMAIN` | `NXDOMAIN` |
| Consulta otro resolver, como `8.8.8.8` | timeout | timeout |
| Envía HTTP a una IP, sin política | conexión reseteada | `403`, `actor egress policy denied` |
| Envía HTTP a una IP que no está en su política | `403`, `egress denied` | `403`, `actor egress policy denied` |
| Abre TLS a una IP, sin política | handshake cortado | handshake cortado |
| Abre TLS con un nombre de servidor que ninguna regla lista | handshake cortado | handshake cortado |
| Envía un upgrade WebSocket a un host permitido | `403` | `403`, `WebSocket egress is not supported` |

Un nombre fuera de la política nunca alcanza al gateway, porque el relay DNS responde primero. [La sección 6.3](#s-the-dns-relay) cubre ese relay. El gateway responde solo cuando el actor ya tiene una dirección IP.

```listing
title: HTTP a una IP sin política, dataplane agentgateway
source: capture/lab/F-egress/agentgateway/20-results.txt
lang: text
note: La respuesta a una petición por una dirección IP desde el actor f-deny. El header date está recortado.
---
HTTP/1.1 403 Forbidden
content-type: text/plain
content-length: 26
…
actor egress policy denied
```

En Envoy, la misma petición desde el mismo actor terminó con `curl: (56) Recv failure: Connection reset by peer`. El texto de Envoy `egress denied` aparece solo cuando el actor tiene una política y la petición no matchea con ella.

## El header Host no abre otro host

Una política que nombra hosts invita a un ataque: conectar a una IP de tu elección y reclamar un nombre permitido en el header `Host`. Lo probamos. La política permitía solo `whoami.egress-target.svc.cluster.local`. El actor se conectó a la IP de un segundo servicio, `drip`, y envió el nombre permitido.

```listing
title: una petición a otra IP con el header Host permitido
source: capture/lab/F-egress/envoy/20-results.txt
lang: console
note: El comando y las líneas que muestran qué servidor respondió. Los headers entre ellos están recortados.
---
$ curl -sS -m 8 -i -H 'Host: whoami.egress-target.svc.cluster.local' 'http://10.96.185.134/drip?n=1' | head -14
…
HTTP/1.1 200 OK
…
Hostname: whoami-5bdb4584f6-4gqz6
```

La respuesta vino de `whoami`, no de `drip`. El gateway tomó el nombre del header, lo encontró en la política, y se conectó a ese nombre él mismo. Ignoró la IP que el actor había elegido. Ambos dataplanes hicieron lo mismo. Un actor por tanto alcanza solo los hosts que la política nombra, sea cual sea la dirección que marque.

Lo inverso también se sostiene. Una política nombra hosts, así que no puede fijar una IP. Si el nombre resuelve a una dirección nueva mañana, el gateway lo sigue.

```takeaways
- Escribe una EgressPolicy para cada actor, porque un actor nuevo empieza sin ninguna.
- Usa `https` cuando necesites inyección de credenciales, y `tlsPassthrough` cuando el cliente deba ver el certificado real.
- Conserva `metadata.uid` y `metadata.version` en cada archivo que envíes a `update egress-policy`.
- Lista `ports` en cada regla `tlsPassthrough`.
- Lee `NXDOMAIN` dentro de un actor como un nombre que la política no lista.
- No esperes que una política restrinja paths, métodos, modelos, ni herramientas.
```

Sources: capture/lab/F-egress/envoy/20-results.txt, capture/lab/F-egress/agentgateway/20-results.txt, capture/lab/F-egress/envoy/policy-f-main-P2-live.yaml, capture/lab/F-egress/envoy/P2.yaml, capture/lab/F-egress/envoy/19-first-run-update-refused.txt, capture/lab/F-egress/envoy/19b-second-run-passthrough-ports-required.txt, capture/lab/F-egress/envoy/applied-P2.yaml, capture/lab/K-kagent/session1/egress-policy-actor.yaml, api/ateapi/v1/ateapi.proto (EgressPolicy, EgressRule, HttpRule, HttpsRule, TlsPassthroughRule, Ports), internal/ateworker/actornet/sandbox.go, cmd/atenet/internal/router/egress/egress.go, docs/guides/network-egress.md, docs/guides/egress-traffic.md and docs/reference/kubectl-ate.md at v1.0.0.