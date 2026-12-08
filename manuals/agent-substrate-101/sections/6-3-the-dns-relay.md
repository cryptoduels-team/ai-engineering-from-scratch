# El relay DNS

> El relay DNS responde solo por los nombres en la política del actor, así que un host denegado falla como NXDOMAIN antes de que el actor abra una conexión.

Un agente reporta `Could not resolve host: example.com`. Revisas CoreDNS, y está sano y no tiene registro de la consulta. Resuelves el nombre desde un pod de debug y funciona. El actor nunca pidió a CoreDNS. Le pidió a un resolver que Substrate ejecuta para él, y ese resolver leyó la política primero.

Al terminar esta sección puedes explicar cada fallo de DNS dentro de un actor. También puedes decir cuánto tarda un cambio de política en llegar a las búsquedas de nombres.

## Un resolver, y lee la política

El archivo `/etc/resolv.conf` en un actor nombra un servidor, `169.254.17.1`. Esa dirección es el extremo worker del link del actor.

**Relay DNS:** un resolver dentro de `atunnel` en el pod worker, con una instancia por cada actor. Reenvía una consulta al resolver del cluster solo cuando el nombre matchea un hostname en una regla de ese actor {{code}}. El tipo de regla no importa. Para cualquier otro nombre responde `NXDOMAIN`.

El relay marca una denegación para que los clientes no la cacheen, y no registra el nombre que negó {{code}} {{docs}}. Por eso tu búsqueda en los logs del cluster no encontró nada.

La misma consulta desde un actor, antes y después de que su política nombró el host:

```listing
title: un nombre, sin y con una regla para él
source: capture/lab/F-egress/envoy/20-results.txt
lang: console
note: Dos corridas del mismo comando dig. El primer actor no tiene política. El segundo tiene una regla http para el nombre. Las líneas de advertencia están recortadas.
---
$ dig +time=2 +tries=1 +noall +comments +answer whoami.egress-target.svc.cluster.local | grep -E 'status|IN'
…
;; ->>HEADER<<- opcode: QUERY, status: NXDOMAIN, id: 58397
…
;; ->>HEADER<<- opcode: QUERY, status: NOERROR, id: 26542
…
whoami.egress-target.svc.cluster.local.	30 IN A	10.96.79.253
```

El default deny cubre también los nombres del cluster. Un actor sin regla para la API de Kubernetes no puede resolver `kubernetes.default.svc.cluster.local`. Un actor no es un pod, y no recibe DNS del cluster gratis.

## Otro resolver no ayuda

Una herramienta que desconfía del resolver local a veces consulta uno público. Desde un actor, esa consulta no recibe ninguna respuesta.

```listing
title: una consulta a un resolver público desde un actor
source: capture/lab/F-egress/envoy/20-results.txt
lang: console
note: El comando y su salida. El actor no tenía política.
---
$ dig @8.8.8.8 +time=2 +tries=1 example.com | grep -E 'status|timed out|refused|unreachable' ; echo rc=$?
;; communications error to 8.8.8.8#53: timed out
```

Solo el DNS al extremo worker del link alcanza al relay {{code}}. Una consulta a cualquier otro servidor no es tráfico DNS para Substrate, y Substrate no reenvía UDP fuera del sandbox. El resultado fue el mismo en ambos dataplanes, porque esta comprobación ocurre en el worker y no en el gateway.

Espera lo mismo de DNS sobre HTTPS. Es una petición HTTPS a un host, y la política la decide como a cualquier otro host.

## Nombres cortos contra nombres completos

Los usuarios de Kubernetes escriben nombres cortos de Service todos los días, y dentro de un pod funcionan. Dentro de un actor un nombre corto falla de una forma que parece un bug de política. Lo vimos en el run con kagent.

La política del actor de kagent permitía `mock-llm.kagent.svc.cluster.local` en el puerto 8080. La lista de búsqueda del actor era `kagent.svc.cluster.local svc.cluster.local cluster.local`. Pedimos la lista de modelos de cuatro formas.

| Petición desde el actor | Resultado |
|---|---|
| `mock-llm.kagent.svc.cluster.local:8080` | `200`, la lista de modelos |
| `mock-llm.kagent:8080` | `403 Forbidden` |
| `example.com` | `bad address`, el resolver respondió `NXDOMAIN` |
| `kubernetes.default.svc.cluster.local` | `bad address` |

El nombre corto recibió un `403`, no un error de DNS. El resolver dentro del actor agregó un sufijo de búsqueda, el relay vio el nombre completo, y la búsqueda tuvo éxito. Luego la petición HTTP llevó `Host: mock-llm.kagent:8080`. El gateway compara el header `Host` con la política, y la política sostiene solo el nombre completo.

```listing
title: cuatro peticiones desde un actor de kagent
source: capture/lab/K-kagent/session1/turn5-egress.out
lang: text
note: Salida de la llamada de herramienta en un turno. Las líneas de las otras sondas están recortadas.
---
A http-outside:
wget: bad address 'example.com'
…
E allowed-host:
{"object": "list", "data": [{"id": "mock-1", "object": "model", "owned_by": "lab"}]}
…
G kube-api:
wget: bad address 'kubernetes.default.svc.cluster.local'
H short-name:
wget: server returned error: HTTP/1.1 403 Forbidden
```

```figure
id: fig-6-3
kind: decision
title: cuatro nombres desde un actor de kagent
claim: Un nombre corto de Service pasa el relay DNS a través de la lista de búsqueda, y el gateway luego lo rechaza porque el header Host no está en la política.
caption: Lee cada fila desde el nombre hasta el resultado. La primera comprobación es el relay DNS y la segunda es atenet-egress. De capture/lab/K-kagent/session1/turn5-egress.out y capture/lab/K-kagent/session1/egress-policy-actor.yaml.
```

La reparación está de tu lado. Escribe nombres completos en la política, y dale al agente nombres completos en su configuración, sus prompts, y sus definiciones de herramientas. No probamos una regla para el nombre corto. Los nombres completos funcionaron en cada run, así que úsalos.

## Qué tan rápido llega un cambio de política a DNS

El relay conserva la política de su actor en una caché por 5 segundos {{code}}. Un cambio a la política por tanto llega a las búsquedas de nombres unos segundos después de que la API lo acepta. Sondeamos un nombre cada 2 segundos y cambiamos la política durante el sondeo.

```listing
title: un sondeo mientras se agrega una regla para example.com, dataplane Envoy
source: capture/lab/F-egress/envoy/40-supplement.txt
lang: text
note: El update devolvió a las 10:56:39.119. Los primeros cinco de 40 muestras.
---
10:56:33 com=status: NXDOMAIN org=status: NXDOMAIN
10:56:35 com=status: NXDOMAIN org=status: NXDOMAIN
10:56:37 com=status: NXDOMAIN org=status: NXDOMAIN
10:56:39 com=status: NOERROR org=status: NOERROR
10:56:41 com=status: NOERROR org=status: NOERROR
```

**Medimos** seis cambios de política en un segundo guest de servidor x86 (16 vCPU, 23 GB): una regla agregada y dos reglas quitadas en cada dataplane. En cinco de los seis, la primera muestra con la respuesta nueva vino dentro de 2 s del update. En el sexto vino dentro de 3 s. Nuestro intervalo de sondeo era de unos 2 s, así que no podemos dar un número más fino.

Un run no encajó. En el dataplane Envoy agregamos una regla para `example.com`, un nombre que el actor nunca había consultado, y esperamos 12 segundos. Las peticiones que terminaron 14 s y 16 s después del update aún fallaron con `Could not resolve host`. Una petición a los 18 s funcionó. Vimos esta demora una vez y no la reproducimos, así que no podemos nombrar su causa.

```figure
id: fig-6-3b
kind: timeline
title: respuestas de DNS después de un cambio de política
claim: En nuestros runs sondeados una regla nueva llegó a DNS dentro de 3 segundos, y en un run sin sondeo en Envoy el nombre se quedó sin resolver durante 16 segundos.
caption: Lee cada pista de izquierda a derecha. Cero es el momento en que devolvió el comando de update. El rosa marca búsquedas fallidas y el violeta marca respuestas. De capture/lab/F-egress/envoy/40-supplement.txt, capture/lab/F-egress/agentgateway/40-supplement.txt, y capture/lab/F-egress/envoy/20-results.txt.
```

Planea para el caso lento, porque muchas herramientas reportan un fallo de DNS una vez y se detienen. Escribe la política antes de que el actor haga su primera petición. Cuando agregues un host a un actor en ejecución, espera y reintenta por 20 segundos antes de reportar un fallo.

Un comportamiento que no probamos, y que debes conocer del código. Cuando el relay no puede refrescar la política, conserva la última política que leyó y responde desde ella {{code}}. El gateway hace lo contrario y rechaza peticiones cuando no puede leer la política. Un host removido por tanto puede conservar su respuesta de DNS durante una caída del control plane, y la conexión aún falla en el gateway.

```takeaways
- Lee `NXDOMAIN` o `bad address` dentro de un actor como un nombre que ninguna regla lista, o que no existe.
- Agrega una regla por cada Service del cluster que necesite el actor, con su nombre completo.
- Dale a los agentes nombres completos de Service, y nunca la forma corta.
- No apuntes una herramienta a un resolver público, porque la consulta expira por timeout.
- Escribe la política antes de la primera petición del actor.
- Reintenta por 20 segundos después de agregar un host a un actor en ejecución.
```

Sources: capture/lab/F-egress/envoy/20-results.txt, capture/lab/F-egress/envoy/40-supplement.txt, capture/lab/F-egress/agentgateway/20-results.txt, capture/lab/F-egress/agentgateway/40-supplement.txt, capture/lab/K-kagent/session1/turn5-egress.out, capture/lab/K-kagent/session1/egress-policy-actor.yaml, capture/lab/K-kagent/probes/egress-deny-lines.txt, internal/atunnel/dns/readme.md, internal/atunnel/egresspolicy.go, internal/ateworker/actornet/sandbox.go, docs/guides/egress-traffic.md and docs/guides/network-egress.md at v1.0.0.