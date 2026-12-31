---
id: published-port-answers-ipv4-only
title: The port that answers on one loopback and refuses the other
card: sandboxes
kind: debug
level: 2
roles: [agentic-ai-engineer, applied-ai-engineer]
rounds: [debugging, coding]
tags: [sandbox, ports, exec, cp, networking]
minutes: 6
lessons: []
manuals: [docker-sandboxes-101#s-sbx-exec-cp-and-ports]
practice: []
cheatsheet: [docker-sandboxes]
related: [sandboxes/hypervisor-is-the-boundary]
updated: 2026-11-03
---

Publicas `18081:8080` con `sbx ports`. Un cliente en el host que se conecta a `[::1]:18081` recibe una conexión rechazada, mientras `127.0.0.1:18081` responde 200. Explica el valor predeterminado, escribe la spec que lo arregla, y nombra los otros dos verbos de `sbx` cuyas reglas difieren de sus contrapartes de `docker`.

## Respuesta corta

Sin un protocolo en la spec, el comando de publish usa `tcp4`, así que el binding del host es `127.0.0.1` solo; eso cambió en v0.42.0, y el `curl` grabado a `::1` falló con exit 7. Publica `8080/tcp` para bindear ambos loopbacks, cada uno en un puerto de host efímero, y unpublish sin protocolo quita cualquiera de las dos formas. Los otros dos verbos son `sbx exec`, que corre como el usuario `agent`, arranca un sandbox detenido y no tiene modo detached, y `sbx cp`, que necesita un lado escrito como `SANDBOX:PATH` y rechaza una copia entre dos sandboxes.

## Respuesta completa

### La tabla de familias de direcciones

| `PROTOCOL` | Binding del host cuando se omite `HOST_IP` |
|---|---|
| ninguno | `127.0.0.1` como `tcp4`, o `tcp6` en `::1` cuando `HOST_IP` es una dirección IPv6 |
| `tcp`, `udp` | `127.0.0.1` y `::1`, o `127.0.0.1` solo cuando el sandbox es solo IPv4 |
| `tcp4`, `udp4` | `127.0.0.1` |
| `tcp6`, `udp6` | `::1` |

`sbx ports SANDBOX --json` lista cada binding como `host_ip`, `host_port`, `sandbox_port` y `protocol`, y `sbx ls` los imprime en su columna `PORTS`. `-p` en `sbx run` aplica solo en la creación y se ignora en re-attach, así que los cambios posteriores pasan por `sbx ports`. Publicar arranca primero un sandbox detenido. En el cloud un puerto publicado recibe una URL pública y UDP se rechaza.

### exec y cp

`sbx exec` corre el comando como uid 1000 en los grupos `sudo` y `docker`, en el directorio de workspace, y `-u root` es como la ayuda instala paquetes. `-d` aparece en la ayuda solo para decir que el exec detached no está soportado, y con `--cloud` las banderas `-d`, `--user` y `--privileged` se rechazan en vez de ignorarse. Adentro, `SANDBOX_NAME` y `SANDBOX_ID` nombran el sandbox y `WORKSPACE_DIR` nombra el mount.

`sbx cp SRC DST` toma un lado sandbox como `SANDBOX:PATH` y un lado host. La copia grabada de un sandbox a otro salió con 1 y `copying between sandboxes is not supported`, así que tal copia pasa por el host en dos pasos. Una ruta de sandbox es una ruta de contenedor, así que un archivo bajo `/tmp` queda fuera del mount de workspace y desaparece con el sandbox. Copy-out tenía historial de seguridad: la versión v0.38.0 corrigió CVE-2026-17106, una falla que dejaba escapar un copy-out de su destino.

## Seguimientos

- **Nivel 2:** Haces re-attach con `-p 18081:8080` en un sandbox creado sin él, y no se publica nada. ¿Por qué? Esperado: `-p` aplica solo en la creación; usa `sbx ports --publish` en el sandbox existente.
- **Nivel 3:** `sbx cp a:/tmp/x b:/tmp/x` falla. ¿Cómo mueves el archivo? Esperado: dos copias a través de una ruta del host, porque la copia sandbox-a-sandbox no está soportada.
- **Nivel 3:** ¿Por qué `--cloud` rechaza `--privileged` en vez de ignorarlo? Esperado: una bandera ignorada en silencio dejaría que un script crea que corrió con privilegios; el rechazo mantiene honesto el comportamiento local y cloud.
- **Nivel 4:** Bindeaste `8080/tcp` y luego hiciste unpublish de `8080` sin protocolo. ¿Qué queda? Esperado: nada; unpublish sin protocolo quita tanto la forma default como la forma dual-stack.

## Respuestas equivocadas

- "IPv6 está apagado dentro de la VM." La familia del binding es una elección del lado del host hecha por el protocolo en la spec.
- "Unpublish debe repetir el protocolo con el que publicaste." Quita el mapeo en ambos casos sin él.
- "`sbx exec -d` corre el comando en background." El exec detached no está soportado; la bandera existe en la ayuda para decirlo.

## Enseñado en

La [sección de exec, cp y ports](../../../manuals/docker-sandboxes-101/sections/2-2-sbx-exec-cp-and-ports.md) registra el binding `tcp4`, los dos resultados de `curl` y la copia rechazada.