# sbx policy log y el proxy

> Cada conexión sale por un proxy del host, que responde una petición HTTPS bloqueada con su propio certificado y escribe una fila del log de políticas por host, con la regla que hizo match.

El agente dice que `https://example.com` se agotó. No se agotó: el proxy le respondió en 90 bytes. Toda conexión desde una sandbox pasa por un proxy en el host. `sbx policy log` guarda una fila por host con la decisión, la ruta del proxy y la regla.

Al terminar esta sección puedes leer una fila de `policy log`, nombrar su ruta de proxy y distinguir un host bloqueado de uno lento.

## Dos proxies y una CA

Dentro de `m101-demo`, el entorno trae la dirección del proxy y su certificado:

```listing
title: las líneas del proxy en el entorno de m101-demo
source: capture/out/04-env.txt
lang: text
note: Se corta toda línea que no trate del proxy o su CA. El valor de la CA se enmascara como <base64>.
---
HTTPS_PROXY=http://gateway.docker.internal:3128
HTTP_PROXY=http://gateway.docker.internal:3128
…
NODE_EXTRA_CA_CERTS=/etc/ssl/certs/ca-certificates.crt
NODE_USE_ENV_PROXY=1
NO_PROXY=localhost,127.0.0.1,::1,gateway.docker.internal
…
PROXY_CA_CERT_B64=<base64>
…
REQUESTS_CA_BUNDLE=/etc/ssl/certs/ca-certificates.crt
…
SSL_CERT_FILE=/etc/ssl/certs/ca-certificates.crt
```

La dirección es `gateway.docker.internal:3128`, no el `host.docker.internal:3128` del plugin heredado ([conflicto C26](#s-ref-sources-and-the-conflicts-register)). Las docs describen dos rutas. Los agentes envían HTTP y HTTPS por un proxy de tipo forward, y el resto del tráfico TCP se reenvía de forma transparente. Ambas rutas aplican las políticas de acceso de red {{docs-sbx Networking}}.

El primer prototipo era solo una variable de entorno, y un agente la esquivó con `no_proxy`, como dijo Kevin Wittek el 2026-01-14 {{talk 2026-01-14 T01}}. La captura envió una petición a `gateway.docker.internal:18080`, un nombre que está en `NO_PROXY`, así que curl se saltó el proxy forward y abrió una conexión TCP simple. La ruta transparente atrapó esa conexión, y el log la registró como `transparent` y bloqueada ([la captura](manuals/docker-sandboxes-101/capture/out/10-policy-log.json)).

**Intercepción TLS:** la autoridad certificadora propia del proxy, que viaja como `PROXY_CA_CERT_B64` y se fusiona en `/etc/ssl/certs/ca-certificates.crt` {{rel-sbx v0.35.0}}. La captura muestra dónde se usa:

```listing
title: una petición HTTPS bloqueada, con y sin headers
source: capture/out/09-blocked.txt
lang: text
---
$ sbx exec m101-policy sh -c 'curl -sS --max-time 10 -I https://example.com; echo exit=$?'
HTTP/1.1 200 OK

HTTP/1.1 403 Forbidden
Content-Length: 90
Content-Type: text/plain

exit=0
[exit 0]

$ sbx exec m101-policy sh -c 'curl -sS --max-time 10 https://example.com; echo; echo exit=$?'
Approval required for example.com:443.

Review and respond with:
  sbx policy approval ls

exit=0
[exit 0]
```

El `HTTP/1.1 200 OK` es el proxy aceptando el `CONNECT`. El `403 Forbidden` que sigue llegó dentro de la sesión TLS, bajo un certificado en el que la sandbox confía, y su body de 90 bytes es el mensaje de aprobación. Después de `sbx policy allow network --sandbox m101-policy example.com`, la misma petición obtuvo `HTTP/1.0 200 Connection established` y luego `HTTP/2 200` con `server: cloudflare` ([la captura](manuals/docker-sandboxes-101/capture/out/09-allowed.txt)).

El log clasificó esa como `forward-bypass`: un túnel sin inspección y sin inyección de credenciales {{docs-sbx Monitoring policies}}. Así queda resuelto C26: el proxy termina TLS solo cuando tiene que hablar. Eso es un host bloqueado o un host con una credencial asociada, y el resto lo tuneliza. Las notas de v0.47.0 nombran ambas rutas: un túnel CONNECT sin intercepción, y un chequeo de handshake tardío en el proxy transparente {{rel-sbx v0.47.0}}.

## Leer policy log

**policy log:** muestra qué hosts permitió o bloqueó el proxy, con la regla que hizo match, el tipo de proxy y el conteo de peticiones {{help-sbx sbx policy log}}. Acepta `[SANDBOX]`, `--json`, `--limit` y `--type`, y la ayuda admite que los logs de filesystem aún no están soportados ([conflicto C28](#s-ref-sources-and-the-conflicts-register)). El JSON trae dos arreglos:

```listing
title: el log de m101-policy después de la regla de deny
source: capture/out/09-policy-log-deny.json
lang: json
note: La segunda fila bloqueada, la fila de download.docker.com y la fila de ports.ubuntu.com se cortan.
---
{
  "blocked_hosts": [
    {
      "host": "example.com:443",
      "vm_name": "m101-policy",
      "proxy_type": "forward",
      "rule": "denied: rule \"local:<uuid>\" matched op(action=net:connect:tcp, resource=net:domain:example.com:443)",
      "last_seen": "<ts>",
      "since": "<ts>",
      "count_since": "<n>",
      "reason": "Denied by local rule"
    },
…
  "allowed_hosts": [
…
    {
      "host": "example.com:443",
      "vm_name": "m101-policy",
      "proxy_type": "forward-bypass",
      "rule": "",
      "last_seen": "<ts>",
      "since": "<ts>",
      "count_since": "<n>"
    },
```

Cada fila trae `host`, `vm_name`, `proxy_type`, `rule`, `reason`, `last_seen`, `since` y `count_since`. Una fila bloqueada nombra la operación, `op(action=net:connect:tcp, resource=net:domain:example.com:443)`, y o `no applicable policies` o la regla que hizo match. Una fila permitida en esta captura trae `rule` vacía, así que el log dice que un host pasó, y [check network](#s-sbx-policy-init-allow-deny-and-check-network) dice por qué. `PROXY` acepta cinco valores: `forward`, `forward-bypass`, `transparent`, `network` y `browser-open` {{docs-sbx Monitoring policies}}. [La figura](#fig-3-4) anima ambas peticiones.

El body del 403 nombra `sbx policy approval ls`. Las docs describen `approval ls`, `inspect` y `respond`. Bajo balanced y deny-all, una petición que no hace match con ninguna regla espera tu aprobación en vez de rechazarse de inmediato {{docs-sbx Local policy}}. El árbol de ayuda de v0.47.0 no tiene el comando `sbx policy approval`, mientras que sí existe `sbx policy ls --created-via approval` ([conflicto C16](#s-ref-sources-and-the-conflicts-register)).

## Lo que una regla de host no puede ver

Un deny cubre más que TCP ([conflicto C27](#s-ref-sources-and-the-conflicts-register)). Un post del 2026-05-26 decía que UDP e ICMP están bloqueados y no se pueden permitir {{blog 2026-05-26 B16}}. Desde v0.33.0 un proceso con sandbox no puede resolver un dominio que la política niega, excepto los nombres de loopback, y el ICMP saliente sigue bloqueado {{rel-sbx v0.33.0}}. Desde v0.45.0 UDP sigue la política detrás del setting experimental `feature.udp-egress`, y la resolución DNS se detiene cuando ninguna regla la permite {{rel-sbx v0.45.0}}. El veredicto: un deny cubre TCP, UDP y la búsqueda del nombre mismo, e ICMP no se puede permitir. El `/etc/resolv.conf` del guest es un bind de solo lectura desde el host.

Un allow de host permite toda petición a ese host, con cualquier método, ruta y body. El preset balanced permite `github.com:443` y `**.github.com:443` ([la captura](manuals/docker-sandboxes-101/capture/out/03-policy-balanced.json)). Personal de Docker dijo el 2026-04-07 y el 2026-08-10 que el body de un issue o un gist en un host permitido no se bloquea {{talk 2026-04-07 T05}}.

La respuesta del producto es la regla HTTP. Una entrada `network-policy@2` de un kit puede denegar `hosts: [api.github.com]` con `methods: [DELETE]` {{kitcap network-policy@2}}. Un allow de red es un techo que las reglas HTTP tallan {{docs-sbx HTTP method and path}}, y ni `check network` ni `policy log` evalúan un método o una ruta {{docs-sbx Local policy}}. [La figura](#fig-3-5) pone las dos reglas lado a lado.

Los proxies upstream son un setting aparte: `proxy`, `proxy.sandbox`, `proxy.daemon` y la familia `no_proxy`, con SOCKS5 desde v0.35.0 {{rel-sbx v0.35.0}}. [La tabla de settings](#s-ref-settings-keys-environment-variables-and-paths) lista las keys.

```figure
id: fig-3-4
kind: sequence
title: una petición bloqueada y una permitida a example.com
claim: El primer CONNECT se deniega dentro de TLS por el proxy mismo; una regla de allow después, el mismo CONNECT se vuelve un túnel forward-bypass, y ambos dejan una fila en el log.
caption: Lee de arriba a abajo. Las líneas de vida son curl dentro de m101-policy, el proxy forward, sandboxd con su autorizador, el almacén de políticas y example.com. Las flechas discontinuas en rosa son denegaciones, y las flechas sólidas en verde azulado son escrituras de reglas y del log. De capture/out/09-blocked.txt, 09-policy-log.json, 09-allow.txt, 09-allowed.txt y 09-policy-log-after.json.
```

```figure
id: fig-3-5
kind: comparison
title: un allow de host y una regla HTTP de kit sobre api.github.com
claim: Un allow de host deja pasar cualquier petición a github.com, body incluido, mientras que una entrada network-policy@2 deniega un método en un host y deja abierto el resto.
caption: A la izquierda, el grupo default-code-and-containers del preset balanced y un POST que admite. A la derecha, la entrada de deny de la especificación del kit y el DELETE que detiene. De capture/out/03-policy-balanced.json y research/sources/kit-capabilities.md.
```

```takeaways
- Lee `PROXY` primero: `forward-bypass` significa que no hay inspección, y `transparent` que no hay inyección de credenciales.
- Toma un 403 con body de aprobación como una decisión de política, nunca como una falla de red.
- Espera que un deny cubra TCP, UDP y la búsqueda DNS, y que ICMP siga bloqueado.
- Estrecha una API permitida con una regla HTTP de kit, porque un allow de host deja pasar cualquier body.
```

Sources: help-sbx sbx policy log, sbx policy allow network (research/sources/help-sbx.md); docs-sbx Architecture, Isolation layers, Default security posture, Monitoring policies, Local policy, Network access policies, Policy concepts, Upstream proxy (research/sources/docs-sandboxes.md); kitcap network-policy@2 (research/sources/kit-capabilities.md); rel-sbx v0.33.0, v0.35.0, v0.45.0, v0.47.0 (research/sources/sbx-releases.md); research/conflicts-register.md rows C16, C26, C27, C28; talk T01 (2026-01-14), T05 (2026-04-07), blog B16 (2026-05-26), HN01 (2026-08-10) from research/plan.md; capture/out/04-env.txt, 09-blocked.txt, 09-allowed.txt, 09-allow.txt, 09-policy-log.json, 09-policy-log-after.json, 09-policy-log-deny.json, 09-policy-log.txt, 10-policy-log.json, 03-policy-balanced.json