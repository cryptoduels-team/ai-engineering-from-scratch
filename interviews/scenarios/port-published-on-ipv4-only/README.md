---
id: port-published-on-ipv4-only
title: A published port that answered on one loopback
card: scenarios
kind: incident
level: 1
roles: [agentic-ai-engineer, forward-deployed-ai-engineer]
rounds: [screen, debugging]
tags: [sandbox, ports, ipv6, loopback]
minutes: 15
lessons: []
manuals: [docker-sandboxes-101#s-sbx-exec-cp-and-ports, docker-sandboxes-101#s-ref-sources-and-the-conflicts-register]
practice: []
cheatsheet: []
related: []
updated: 2026-11-03
system:
  version: sbx v0.47.0
  model: none; shell commands inside the sandbox
  hardware: un Mac con el runtime de microVM
source:
  - manuals/docker-sandboxes-101/capture/out/05-ports.txt
  - manuals/docker-sandboxes-101/capture/out/05-ports-curl.txt
  - manuals/docker-sandboxes-101/capture/out/05-ports-ls.txt
  - manuals/docker-sandboxes-101/capture/out/05-ports-tcp.txt
  - manuals/docker-sandboxes-101/capture/out/05-ports-unpublish.txt
  - manuals/docker-sandboxes-101/sections/2-2-sbx-exec-cp-and-ports.md
  - manuals/docker-sandboxes-101/sections/r-7-sources-and-the-conflicts-register.md
---

## Situación

Un developer sirve un sitio estático desde dentro de un sandbox en el puerto 8080 y lo publica al host con `sbx ports m101-demo --publish 18081:8080`. Un browser en el host abre la página. Un test harness en el mismo host reporta que no pudo conectarse, y su log muestra que intentó `::1`. El developer sospecha que el servidor dentro del sandbox escucha en una interfaz solo y empieza a editar su configuración.

Tienes el comando de publish y su listado, la misma URL obtenida en ambas direcciones de loopback, el listado en `sbx ls`, un segundo publish con un protocolo nombrado, y las llamadas de unpublish.

## Evidencia

- [un puerto publicado sin protocolo, y el listado](evidence/publish-and-list.txt)
- [la misma URL en las dos direcciones de loopback](evidence/two-loopbacks.txt)
- [el binding en la columna PORTS de sbx ls](evidence/the-ports-column.txt)
- [un publish con el protocolo nombrado, y el listado JSON](evidence/a-dual-stack-publish.txt)
- [dos llamadas de unpublish y el listado vacío](evidence/unpublish.txt)

## Preguntas

1. ¿Qué lado rechazó la conexión, el servidor en el sandbox o el binding del host? ¿Qué en el listado lo dice?
2. ¿Qué bindea un publish sin protocolo, y desde qué release?
3. ¿Cómo publicas para que respondan ambos loopbacks?
4. La opción -p en sbx run no ayudó en un re-attach. ¿Por qué?
5. ¿Cómo remueves un binding, y cómo chequeas que se fue?

## Recorrido

1. **Lee la columna de protocolo.** El publish respondió `Published 127.0.0.1:18081 -> 8080/tcp4`, y el listado muestra una fila con la dirección de host `127.0.0.1` y el protocolo `tcp4`. El binding del host es solo IPv4. Al servidor de adentro nunca se le pidió nada.
2. **Confirma con los dos fetches.** `127.0.0.1:18081` devuelve 200. `[::1]:18081` falla al conectar y curl sale con 7. El lado que falla es el loopback del host donde nada escucha.
3. **Nombra la regla.** Sin protocolo, publicar usa `tcp4`, así que el lado del host es `127.0.0.1` solo. El manual fecha el cambio a v0.42.0: un puerto publicado ya no escucha en `::1` a menos que nombres el protocolo. El plugin de 2025 bindeaba ambos loopbacks, que es lo que registra el conflicto C39. `sbx ls` muestra el mismo binding en su columna `PORTS`.
4. **Publica para ambas familias.** `--publish 8080/tcp` bindea `127.0.0.1` y `[::1]` en puertos de host efímeros, y `sbx ports --json` lista tres records: el primer binding `tcp4` y dos `tcp`, uno por dirección. Nombra un puerto de host en la spec cuando el harness necesite uno fijo.
5. **Remueve lo que ya no necesitas.** `--unpublish 18081:8080` y `--unpublish <port>:8080/tcp` remueven cada uno su mapeo, y el listado JSON termina vacío. `-p` en `sbx run` aplica solo en la creación, así que los cambios posteriores van a través de `sbx ports`.

## Resolución

El servidor estaba bien. El binding del host era `tcp4`, así que solo `127.0.0.1` escuchaba, y la conexión del harness a `::1` no encontró listener. Publicar `8080/tcp` con un puerto de host fijo le da un binding a ambos loopbacks, y el harness conecta. Las ediciones dentro del sandbox se revierten.

## Desvíos

- "Bindea el servidor dentro del sandbox a todas las interfaces." El lado guest ya respondía a través del mapeo IPv4. El listener faltante estaba en el loopback del host.
- "Pasa -p 18081:8080/tcp en el próximo sbx run." En un sandbox existente la opción es ignorada. Usa sbx ports.
- "Apaga IPv6 en el test harness." Funciona, y esconde una regla de binding que el próximo harness va a volver a chocar.

## Generaliza

Cuando un client alcanza un servicio y otro no, compara las direcciones que cada uno usó antes de tocar el servicio. Un mapeo de puerto tiene su propia familia de direcciones, y un listado que la imprime ahorra una hora de ediciones en el lugar equivocado.

## Enseñado en

[La página de ports](../../../manuals/docker-sandboxes-101/sections/2-2-sbx-exec-cp-and-ports.md) da la regla de `tcp4` y la tabla de protocolos, y [el registro de conflictos](../../../manuals/docker-sandboxes-101/sections/r-7-sources-and-the-conflicts-register.md) registra el cambio como C39.