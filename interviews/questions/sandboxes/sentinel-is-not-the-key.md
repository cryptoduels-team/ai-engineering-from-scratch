---
id: sentinel-is-not-the-key
title: The key reads proxy-managed and the agent still works
card: sandboxes
kind: concept
level: 1
roles: [agentic-ai-engineer, applied-ai-engineer, forward-deployed-ai-engineer]
rounds: [screen, debugging]
tags: [sandbox, secrets, proxy, sentinel, credentials]
minutes: 6
lessons: []
manuals: [docker-sandboxes-101#s-sbx-secret-set-import-and-set-custom, docker-sandboxes-101#s-sbx-and-docker-agent]
practice: []
cheatsheet: [docker-sandboxes]
related: [sandboxes/hypervisor-is-the-boundary]
updated: 2026-11-03
---

Un agente dentro de un sandbox imprime su entorno. La variable de clave del proveedor lee `proxy-managed`, y `GH_TOKEN` parece un token real que empieza con `gho_sbxproxymanaged`. El desarrollador había exportado la clave real en `~/.zshrc` y, cuando eso falló, pasó `-e KEY=value`. Explica qué porta el agente, dónde vive el valor real, y cómo una petición aún alcanza al provider con una clave válida.

## Respuesta corta

El agente porta un placeholder, nunca el valor. Existen tres formatos de centinela: `proxy-managed` para claves de provider, un token con forma `gho_sbxproxymanaged000000000000000000000` para `GH_TOKEN`, y `sbx-cs-<rand>` para secrets personalizados. El valor está en el almacén del host, el macOS Keychain, el Windows Credential Manager o el Linux Secret Service, y el proxy del host intercambia el placeholder por el valor después de que la petición salió de la VM, solo en una petición al host al que el secret está ligado. El entorno del host no se lee desde v0.35.0, y `-e` pasa una variable simple, no un secret.

## Respuesta completa

### Tres formas de entrar, y una que no es

`sbx secret set` guarda un valor bajo uno de 13 nombres de servicio, desde `-t`, stdin, `--command` o `--ref`, y `--refresh` fija un tiempo de caché con un valor predeterminado de 55 minutos. `sbx secret import` lee el entorno del host una vez, muestra cada candidato con una previsualización de los últimos 4 caracteres, y guarda lo que aceptes. `sbx secret set-custom` liga un valor a destinos `--host` y a un nombre `--env` propio.

`-e KEY=VALUE` es el cuarto camino y no es un camino de secrets. La variable aterriza en la sesión del agente como texto simple, y un `sbx template save` posterior la copia con todos los demás archivos del filesystem del contenedor.

### Qué vio el receptor en el host

La ejecución grabada ligó un secret personalizado a `host.docker.internal` y `localhost`, inició un receptor en el host en `127.0.0.1:18080`, y envió solicitudes desde adentro con el placeholder en tres lugares. El receptor registró el valor real dentro de `Bearer`, en un encabezado `X-Demo` y como todo el valor de `Authorization`. Así que el intercambio ocurre en HTTP simple y es un reemplazo de subcadena en cualquier parte de la petición al host ligado.

Una cuarta petición fue a un nombre listado en `NO_PROXY`, así que curl se saltó el proxy forward. La ruta transparent la bloqueó y no intercambió nada. El sandbox existente nunca recibió la nueva variable personalizada; un secret personalizado alcanza solo sandboxes nuevos. La remoción es inmediata para sandboxes en ejecución.

### El único camino de credencial que sí cruza

El reenvío de agente SSH está prendido por defecto. El invitado ve `SSH_AUTH_SOCK=/run/ssh-agent.sock` con un gateway en el puerto 3129. La clave privada se queda en el host, y cualquier proceso adentro puede pedirle a ese agente que firme. `ssh.agentForwardingEnabled` lo apaga, seguido de un reinicio del daemon.

## Seguimientos

- **Nivel 1:** ¿Por qué el export en el perfil del shell no cambió nada adentro? Esperado: desde v0.35.0 el entorno del host no se lee; guarda el valor con `sbx secret set` o `sbx secret import`.
- **Nivel 2:** ¿Cuál es el costo de `-e API_KEY=...` más allá de la conveniencia? Esperado: el valor es visible para el agente y para toda plantilla guardada desde ese sandbox, y ningún intercambio de proxy lo protege.
- **Nivel 2:** El placeholder también aparece en un query string de una petición al host ligado. ¿Qué llega? Esperado: el valor real, porque el reemplazo es un intercambio de subcadena en cualquier parte de la petición.
- **Nivel 3:** ¿Por qué ligar un secret personalizado a host exactos en vez de un patrón amplio? Esperado: el proxy llena el placeholder en cualquier petición al host ligado, así que una ligazón amplia deja que el agente entregue el valor a un destino que no intendiste.

## Respuestas equivocadas

- "El agente necesita la key real o la llamada al provider falla." El proxy agrega la clave después de que la petición sale de la VM; la ejecución grabada respondió correctamente con `proxy-managed` adentro.
- "`GH_TOKEN` adentro es un token real filtrado." Es un centinela con forma de token para que las herramientas lo acepten; el valor se queda en el host.
- "Exporta la key en el host y el sandbox la hereda." Ese camino se cerró en v0.35.0; un tutorial que diga lo contrario está desactualizado.

## Enseñado en

La [sección de secrets](../../../manuals/docker-sandboxes-101/sections/3-5-sbx-secret-set-import-and-set-custom.md) registra los centinelas y el log del receptor, y la [primera sección](../../../manuals/docker-sandboxes-101/sections/1-1-sbx-and-docker-agent.md) nombra quién es dueño del almacén y del proxy.