---
id: blocked-host-reads-as-timeout
title: The host that timed out in 90 bytes
card: sandboxes
kind: debug
level: 2
roles: [agentic-ai-engineer, forward-deployed-ai-engineer, ai-evaluation-reliability-engineer]
rounds: [debugging, coding]
tags: [sandbox, network-policy, proxy, policy-log, tls]
minutes: 8
lessons: []
manuals: [docker-sandboxes-101#s-sbx-policy-log-and-the-proxy, docker-sandboxes-101#s-sbx-policy-init-allow-deny-and-check-network]
practice: []
cheatsheet: [docker-sandboxes, sandbox-policy]
related: [sandboxes/deny-wins-and-the-two-scopes]
updated: 2026-11-03
---

Tu agente reporta que `example.com` sobre HTTPS tuvo timeout dentro del sandbox, y que `npm install` falla con un error de conexión. El sandbox no conserva historial de shell. Muestra cómo descubres qué regla decidió, y demuestra que esto fue una decisión de política y no una falla de red.

## Respuesta corta

No hubo timeout: el proxy aceptó el `CONNECT`, y luego respondió dentro de la sesión TLS con `403 Forbidden` y un cuerpo de 90 bytes que dice `Approval required for example.com:443`. Corre `sbx policy log SANDBOX --json` y lee la fila `blocked_hosts`: `proxy_type`, el texto de `rule` y `reason`. Luego corre `sbx policy check network --sandbox NAME example.com:443 --json` y lee `deny_kind`, donde `implicit` significa que ninguna regla coincidió y el valor predeterminado negó, y `explicit` nombra la regla de deny. Agrega un allow en el scope correcto, o quita primero el deny.

## Respuesta completa

### Qué muestra curl

Con `-I`, la petición imprime dos líneas de estado. `HTTP/1.1 200 OK` es el proxy aceptando el túnel. `HTTP/1.1 403 Forbidden` con `Content-Length: 90` llega dentro de TLS, bajo la autoridad certificadora propia del proxy, en la que el invitado confía porque `PROXY_CA_CERT_B64` se fusiona en `/etc/ssl/certs/ca-certificates.crt`. El agente leyó el cuerpo como un fallo y lo llamó timeout.

Después de `sbx policy allow network --sandbox NAME example.com`, la misma petición recibe `HTTP/1.0 200 Connection established` y luego `HTTP/2 200` del origen. El log lo clasifica como `forward-bypass`: un túnel sin inspección y sin inyección de credenciales. El proxy termina TLS solo cuando tiene que hablar, en un host bloqueado o un host con una credencial ligada.

### Leyendo el log

Cada fila de `blocked_hosts` lleva `host`, `vm_name`, `proxy_type`, `rule`, `reason`, `last_seen`, `since` y `count_since`. El texto de `rule` nombra la operación, `op(action=net:connect:tcp, resource=net:domain:example.com:443)`, y ya sea `no applicable policies` o la regla que coincidió. Una fila permitida puede llevar un `rule` vacío, así que el registro indica que un host pasó y `check network` dice por qué. `PROXY` toma cinco valores: `forward`, `forward-bypass`, `transparent`, `network` y `browser-open`.

### Cuando npm no puede resolver el host

Un deny cubre más que TCP. Desde v0.33.0 un proceso sandboxed no puede resolver un dominio que la política niega, exceptuando nombres de loopback, y desde v0.45.0 el DNS se detiene cuando ninguna regla permite el host. El ICMP saliente sigue bloqueado y no se puede permitir. La tarjeta hasta ahora muestra una denegación solo para `example.com`, y `registry.npmjs.org:443` está en la lista de allow por defecto `balanced`, así que busca primero el host de npm en `blocked_hosts`. Si una fila lo nombra, el error de conexión de npm es la búsqueda fallando, lo que parece una falla de red y es una decisión de política. Si ninguna fila lo nombra, busca otra causa.

### El bypass que no lo es

Una petición a un nombre listado en `NO_PROXY` se salta el proxy forward y abre una conexión TCP simple. La ruta transparent la atrapa, la bloquea, y el log registra `transparent`. Ambas rutas hacen cumplir la misma política.

## Seguimientos

- **Nivel 2:** Una fila permitida muestra un campo `rule` vacío. ¿Qué comando te dice qué regla lo admitió? Esperado: `sbx policy check network` con el mismo contexto; el log registra que un host pasó y el check nombra la regla.
- **Nivel 2:** ¿La resolución de nombres está fuera de la política? Esperado: no; un dominio negado no resuelve, y desde v0.45.0 la búsqueda misma se detiene cuando ninguna regla lo permite.
- **Nivel 3:** `deny_kind` es `explicit`. ¿Qué cambia en la corrección? Esperado: existe un deny para ese host en ese scope, y la CLI rechaza un allow que entre en conflicto con él, así que quita primero el deny o cambia de scope.
- **Nivel 3:** ¿Por qué `curl -I` imprime un 200 antes del 403? Esperado: el 200 es el túnel siendo aceptado, y el 403 es la respuesta propia del proxy dentro de la sesión TLS que terminó.

## Respuestas equivocadas

- "La red es inestable, reintenta con un timeout más largo." El proxy respondió al instante con un cuerpo que nombra el comando de aprobación; nada esperó.
- "Pon el host en `NO_PROXY` para que la petición rodee el proxy." La ruta transparent atrapa la conexión directa y la bloquea; el log la muestra como `transparent`.
- "La librería TLS del agente está rota porque el certificado es desconocido." El invitado confía en la CA del proxy a propósito; así es como el 403 llega dentro de TLS.

## Enseñado en

La [sección del proxy](../../../manuals/docker-sandboxes-101/sections/3-4-sbx-policy-log-and-the-proxy.md) registra las peticiones bloqueadas y permitidas y las filas del log, y la [sección de política](../../../manuals/docker-sandboxes-101/sections/3-3-sbx-policy-init-allow-deny-and-check-network.md) muestra los dos tipos de denegación de `check network`.