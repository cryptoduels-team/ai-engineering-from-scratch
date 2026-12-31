---
id: hypervisor-is-the-boundary
title: The agent has sudo and a Docker Engine, so where is the wall
card: sandboxes
kind: concept
level: 1
roles: [agentic-ai-engineer, applied-ai-engineer, forward-deployed-ai-engineer]
rounds: [screen, system-design]
tags: [sandbox, microvm, isolation, docker-engine, boundary]
minutes: 6
lessons: []
manuals: [docker-sandboxes-101#s-sbx-diagnose-and-the-microvm-boundary, docker-sandboxes-101#s-sbx-mcp-add-load-and-static-mcp]
practice: []
cheatsheet: [docker-sandboxes]
related: [protocols/roots-are-not-a-sandbox]
updated: 2026-11-03
---

Dentro de un sandbox de Docker el agente corre como uid 1000 en los grupos `sudo` y `docker`, y `docker version` responde con un servidor. Un compañero concluye que el sandbox no es más seguro que un contenedor corriendo como root. ¿Dónde está el muro, y qué es propiedad del agente dentro de él?

## Respuesta corta

El muro es la línea del hypervisor bajo el kernel invitado, no el usuario adentro. La documentación lo dice claro: el agente es un usuario no root con derechos de sudo dentro de la VM, la frontera del hypervisor aísla al agente, y la separación de privilegios dentro de la VM no lo hace. Todo por debajo de esa línea pertenece al agente, incluyendo un Docker Engine privado cuyas imágenes nunca aparecen en `docker ps` en el host, y el host no ofrece ninguna API de Docker al sandbox en absoluto.

## Respuesta completa

### Cinco capas, leídas desde adentro

`sbx diagnose` nombra la plataforma: `kern.hv_support is 1` es virtualización por hardware, y el invitado corre sobre el hypervisor del host. Desde adentro, `uname`, `id`, `docker version` y `mount` muestran un kernel invitado en `aarch64` con páginas de 16 KiB (`getconf PAGESIZE` imprime 16384), usuario `agent` con uid 1000, un servidor Docker Engine con su propio containerd, y el workspace como un mount `virtiofs` en la misma ruta absoluta que en el host.

La documentación nombra cinco capas de aislamiento: hypervisor, red, Docker Engine, workspace y credencial. El engine de adentro es del agente. Las imágenes que construye viven en la VM, y el agente no puede alcanzar al daemon en tu host. Tampoco hay API de Moby desde el host, así que los clientes REST que esperan una no funcionan, y `sbx exec` es la entrada.

### Las puertas a través del muro

Cuenta las líneas del entorno invitado que cruzan la línea:

| Puerta | La línea del invitado |
|---|---|
| mount | `host on <workspace> type virtiofs (rw,...)`, más un bind de solo lectura de `/etc/resolv.conf` |
| red | `HTTPS_PROXY` apuntando a `gateway.docker.internal:3128` |
| secret | una variable de clave del proveedor fijada al centinela `proxy-managed` |
| MCP | `MCP_GATEWAY_URL` apuntando a `mcp-gateway.docker.internal/mcp` |
| SSH agent | `SSH_AUTH_SOCK=/run/ssh-agent.sock` reenviado a través de `gateway.docker.internal:3129` |

Cada puerta es un lugar donde la política del host aplica. Nada de lo que el agente hace con sudo cambia cuáles puertas existen.

### Qué acierta el compañero

Dentro de la VM, el agente es dueño del filesystem, el engine y todo proceso. Un build que asume páginas de 4 KiB falla en este invitado. La VM tiene límites propios: la memoria por defecto es la mitad de la memoria del host, acotada entre 512 MiB y 32 GiB, y `--cpus 0` significa todos los CPUs del host, como máximo 16 en Linux arm64. Nada de eso es un control; es un presupuesto.

### Una cosa que no está adentro

Un servidor MCP registrado en el host con `--command` corre en el host con los permisos de tu usuario del host, fuera de la frontera del engine y fuera de la política de red. Solo un servidor que el agente inicie dentro de la VM está sujeto a las reglas del sandbox.

## Seguimientos

- **Nivel 1:** El agente corre `docker build` y el `docker ps` del host no muestra nada. ¿Por qué? Esperado: el engine y su almacén de imágenes viven dentro de la VM; el daemon del host es un engine distinto.
- **Nivel 2:** Una herramienta compilada dentro falla con un error de tamaño de página. ¿Qué tiene de diferente el invitado? Esperado: el kernel invitado usa páginas de 16 KiB, que `getconf PAGESIZE` reporta como 16384, y `sbx diagnose` compara el tamaño de bloque de `mkfs.erofs` contra él.
- **Nivel 2:** Nombra cada ruta por la que algo del host entra a la VM. Esperado: el mount del workspace, el proxy para la red, los centinelas de secrets, la URL del gateway MCP y el agente SSH reenviado.
- **Nivel 3:** ¿Qué servidor MCP registrado no queda cubierto por el muro? Esperado: uno agregado con `--command`, que corre en el host como tu usuario y no está bajo la política de red.

## Respuestas equivocadas

- "Sudo adentro significa root en mi laptop." El usuario adentro es un usuario invitado; el hypervisor es el control, y los docs dicen que la separación de privilegios adentro no lo es.
- "El sandbox comparte mi daemon de Docker." Cada sandbox corre su propio Docker Engine, y el host no ofrece API a la VM.
- "No necesita cuenta porque corre sin Docker Desktop." `sbx` corre sin Desktop y aun así se niega a crear un sandbox sin un sign-in; el FAQ da las razones.

## Enseñado en

La [sección de la frontera microVM](../../../manuals/docker-sandboxes-101/sections/3-1-sbx-diagnose-and-the-microvm-boundary.md) lee el invitado desde adentro y nombra las cinco puertas, y la [sección MCP](../../../manuals/docker-sandboxes-101/sections/3-6-sbx-mcp-add-load-and-static-mcp.md) muestra el único servidor que corre en el host.