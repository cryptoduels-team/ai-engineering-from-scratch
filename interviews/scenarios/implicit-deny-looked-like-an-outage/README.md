---
id: implicit-deny-looked-like-an-outage
title: An implicit deny that looked like an outage
card: scenarios
kind: incident
level: 2
roles: [agentic-ai-engineer, forward-deployed-ai-engineer]
rounds: [debugging, system-design]
tags: [sandbox, network-policy, proxy, deny, agent-failure-modes]
minutes: 20
lessons: [phases/14-agent-engineering/26-failure-modes-agentic]
manuals: [docker-sandboxes-101#s-sbx-policy-init-allow-deny-and-check-network, docker-sandboxes-101#s-sbx-policy-log-and-the-proxy]
practice: []
cheatsheet: []
related: []
updated: 2026-11-03
system:
  version: sbx v0.47.0
  model: none; shell commands inside the sandbox
  hardware: un Mac con el runtime de microVM
source:
  - manuals/docker-sandboxes-101/capture/out/09-blocked.txt
  - manuals/docker-sandboxes-101/capture/out/09-check-verbose.json
  - manuals/docker-sandboxes-101/capture/out/09-policy-log.txt
  - manuals/docker-sandboxes-101/capture/out/09-allow.txt
  - manuals/docker-sandboxes-101/capture/out/09-allowed.txt
  - manuals/docker-sandboxes-101/capture/out/09-blocked-by-rule.txt
  - manuals/docker-sandboxes-101/capture/out/09-deny-conflict.txt
  - manuals/docker-sandboxes-101/sections/3-3-sbx-policy-init-allow-deny-and-check-network.md
  - manuals/docker-sandboxes-101/sections/3-4-sbx-policy-log-and-the-proxy.md
---

## Situación

Se le pide a un agent de shell en un sandbox que obtenga una página de `example.com` como primer paso de una tarea más grande. Reporta que la red está caída dentro del sandbox y le pide al operador que repare la conexión. El operador pega el comando del agent en `sbx exec` y recibe una respuesta en menos de un segundo, así que nada hizo timeout. El sandbox fue creado con el preset balanced y ninguna regla propia.

La primera sospecha del equipo es un proxy roto, porque la respuesta lleva dos líneas de status que discrepan. La segunda sospecha es un fallo de DNS. Tienes los dos solicitudes que corrió el operador, el policy check para ese host, el policy log, y los comandos que cambiaron las reglas después.

## Evidencia

- [un request HEAD y un request GET a example.com desde dentro de m101-policy](evidence/what-the-agent-saw.txt)
- [la decisión para example.com desde sbx policy check network](evidence/check-network-before-any-rule.txt)
- [el policy log de m101-policy](evidence/the-policy-log.txt)
- [una regla allow scoped al sandbox y el policy list después de ella](evidence/one-allow-rule-later.txt)
- [el request HEAD después de la regla allow](evidence/the-same-request-after-the-allow.txt)
- [el request GET después de que una regla deny reemplazó la allow](evidence/an-explicit-deny-reads-differently.txt)
- [una regla deny añadida mientras la regla allow aún existe](evidence/a-deny-against-an-existing-allow.txt)

## Preguntas

1. El request HEAD imprimió dos líneas de status y salió con 0. ¿Qué componente envió cada línea, y por qué el exit code es 0?
2. El check dice implicit y no nombra ninguna regla. ¿Qué decidió la solicitud?
3. El registro muestra dos hosts permitidos con paths de proxy diferentes. ¿Qué te dice forward-bypass?
4. Después de la regla allow, ¿qué cambió en la primera línea de status del mismo request?
5. Un deny explícito da un cuerpo diferente. ¿Cómo distingues los dos deny desde dentro del sandbox y desde el host?
6. ¿Por qué la regla deny fue rechazada la primera vez, y cuál es el orden correcto de operaciones?

## Recorrido

1. **Lee el request HEAD línea por línea.** `HTTP/1.1 200 OK` es el forward proxy aceptando el `CONNECT`. El `HTTP/1.1 403 Forbidden` debajo llegó dentro de la sesión TLS, con un cuerpo de texto plano de 90 bytes, bajo un certificado en el que el sandbox confía. curl imprimió ambos y salió con 0 porque recibió una respuesta completa. El GET muestra el cuerpo: se requiere una aprobación para `example.com:443`. Nada fue lento y nada fue inalcanzable. Un proxy respondió con una decisión.
2. **Pregúntale al autorizador.** `sbx policy check network` corre el mismo autorizador que el proxy, sin enviar nada. Para este host en el contexto del sandbox devuelve `allowed: false`, `deny_kind: implicit`, la razón `No matching allow rule (default deny)`, y ninguna regla. El preset balanced lista 194 hosts, y `example.com` no es uno de ellos. La solicitud no coincidió con ninguna regla y se denegó por defecto.
3. **Lee el registro.** La fila bloqueada nombra el host, el path de proxy `forward`, el texto de la regla `no applicable policies for op(...)` y la misma razón. Dos filas permitidas muestran lo que el preset admite: un host de paquetes sobre `forward`, y un host de descargas sobre `forward-bypass`, un túnel que el proxy no inspecciona. El registro indica qué pasó, y el check dice por qué.
4. **Añade la regla estrecha.** `sbx policy allow network --sandbox m101-policy example.com` añade una regla en el scope local para ese sandbox solo, y `policy ls` entonces cuenta 195 hosts. El mismo request HEAD ahora comienza con `HTTP/1.0 200 Connection established`, y el `HTTP/2 200` del origen sigue. El proxy tuneliza la conexión y ya no habla.
5. **Compara los dos deny.** Con una regla deny en vez de la allow, el cuerpo del GET lee `Blocked by local rule for example.com:443`. El implícito pide una aprobación. En el host, el check reporta `deny_kind: explicit` con el id de la regla para el segundo caso, e `implicit` para el primero.
6. **Cuida el orden.** El deny para `example.com` fue rechazado mientras la allow para el mismo host existía en el mismo scope, y el error nombró la regla allow. Quita la allow primero, luego añade el deny. Deny gana en el tiempo de evaluación, pero el CLI no almacena la pareja.

## Resolución

No hubo caída. `example.com` no está en la lista allow del preset balanced, que tiene 194 hosts. El proxy denegó la conexión como un default implícito y respondió dentro de TLS con un 403 y un mensaje de aprobación. Una regla allow scoped al sandbox convirtió el mismo request en un 200 tunelizado desde el origen. El reporte del agent estaba equivocado de la manera que predice la lección sobre failure modes: leyó un status code y reportó una causa que no había comprobado.

Arreglos:

1. Cambia las instrucciones del agent para que un 403 con un cuerpo de aprobación se reporte como una decisión de política, con el host y el puerto, para que el operador pueda añadir una regla.
2. Corre `sbx policy check network --sandbox NAME host:port --json` antes de tocar la red, y lee `deny_kind` y `rule`.
3. Añade reglas con `--sandbox` para un agent, y mantén la política global para los hosts que todo agent necesita. Antes de añadir un deny en un scope, quita cualquier allow para ese host en ese scope.

## Desvíos

- "Reinicia el daemon, el proxy devuelve dos codes diferentes." Ambas líneas son el proxy haciendo su trabajo: la primera acepta el túnel, la segunda rechaza el host. Un reinicio no cambia ninguna regla.
- "Es DNS, porque example.com no resuelve." El request llegó al proxy con el nombre de host, y el proxy denegó el host por política. El cuerpo, el check y el log nombran todos el host y el puerto.
- "Permite example.com globalmente para que esto termine." Una regla global admite el host para cada sandbox. El scope local existe para la necesidad de un agent.
- "Añade una regla deny ahora para que el agent no pueda intentar de nuevo." El deny entra en conflicto con la allow en el mismo scope y es rechazado, y la tarea del agent necesitaba el host. Arregla el reporte, no el host.

## Generaliza

Un agent que reporta un fallo te da una afirmación, no un diagnóstico. Reproduce la llamada fuera del agent, lee la respuesta completa y no solo la primera línea de status, y pídele la decisión a la capa de política antes de buscar una falla en la red. Un deny con un cuerpo es una respuesta. Un tiempo de espera es una falla.

## Enseñado en

[La página de policy](../../../manuals/docker-sandboxes-101/sections/3-3-sbx-policy-init-allow-deny-and-check-network.md) explica los scopes y `check network`, [la página del proxy](../../../manuals/docker-sandboxes-101/sections/3-4-sbx-policy-log-and-the-proxy.md) lee el 403 y el log, y [la lección de failure modes](../../../phases/14-agent-engineering/26-failure-modes-agentic/) nombra el modo donde un agent reporta una causa que no chequeó.