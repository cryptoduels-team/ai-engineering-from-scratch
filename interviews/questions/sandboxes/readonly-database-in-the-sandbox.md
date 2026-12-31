---
id: readonly-database-in-the-sandbox
title: Three failures in one sandboxed agent run
card: sandboxes
kind: debug
level: 3
roles: [agentic-ai-engineer, forward-deployed-ai-engineer]
rounds: [debugging, coding]
tags: [sandbox, agent-runtime, virtiofs, sqlite, allowlist]
minutes: 10
lessons: []
manuals: [docker-sandboxes-101#s-docker-agent-run-sandbox-end-to-end, docker-sandboxes-101#s-sbx-and-docker-agent]
practice: []
cheatsheet: [docker-sandboxes, agent-harness]
related: [sandboxes/blocked-host-reads-as-timeout, sandboxes/sentinel-is-not-the-key]
updated: 2026-11-03
---

`docker-agent run --sandbox agent.yaml` imprime un resumen de lanzamiento, crea la VM, y muere con `Error: creating session store: migration failed even after database reset: failed to create migrations table: attempt to write a readonly database (1032)`. Un intento anterior fue rechazado por `--data-dir` apuntando al directorio home, y la primer llamada al modelo del día devolvió `403 Blocked by network policy`. Explica las tres, y di qué debía decirte el resumen de lanzamiento antes de la ejecución.

## Respuesta corta

Tres causas, ninguna de ellas el archivo de agente. Con `--sandbox`, se rechaza un directorio de datos fuera del workspace, porque solo el workspace es escribible desde la VM. El 403 significa que el host del modelo no estaba en la allowlist persistente: `docker-agent sandbox allow localhost:12434` lo arregla, y el puerto es `localhost` porque el proxy reescribe `host.docker.internal` a `localhost` antes de comprobar la regla. La base readonly es SQLite fallando al escribir a través del mount de workspace `virtiofs` en este host, aunque `mount` lo lista `rw`; una escritura directa de Python `sqlite3` en el mismo mount falla igual, y la VM queda corriendo después del error, así que la eliminas tú mismo.

## Respuesta completa

### Lee primero el resumen de lanzamiento

El resumen nombra todo en lo que la ejecución confiará: `Models gateway: none configured`, el host del catálogo en la allowlist para el proxy, la allowlist de usuarios con los host que agregaste, y luego el nombre del sandbox, los mounts con sus modos, la imagen, y los recursos. En la ejecución grabada el workspace era `rw`, y el directorio del archivo de agente, el kit preparada bajo `.m101/cache/sandbox-kits/<hash>` y el directorio de configuración eran `ro`. La imagen era `docker/docker-agent-sbx-templates:latest`, con `cpu 10` y `memory 32 GiB`. Cada falla posterior se explica por una de esas filas.

### El directorio de datos

El kit de captura mantiene el runtime fuera de `~/.cagent` con `--data-dir`, `--cache-dir` y `--config-dir`. Con `--sandbox`, el rechazo dice `--data-dir must be inside the sandbox's writable workspace`, así que los tres fueron bajo `.m101/` en el workspace. Eso puso la base de sesiones sobre el mount, que es de donde viene la tercera falla.

### El host del modelo y el proxy

Dentro de la VM, `127.0.0.1` es la VM, así que el proveedor del archivo de agente apunta a `host.docker.internal:12434`. La petición sale por `HTTP_PROXY` en `gateway.docker.internal:3128`, porque ese host no está en `NO_PROXY`, y el proxy del sandbox traduce el nombre a `localhost`. La regla por lo tanto debe decir `localhost:12434`. La allowlist dentro de la VM se lee vacía, porque los host permitidos llegan como reglas de proxy en el host, no como una lista adentro. Las claves del proveedor adentro leen `proxy-managed`.

### La base readonly

El directorio de datos está sobre el mount del workspace, listado como `rw`. SQLite no pudo crear allí su tabla de migraciones, y una sonda de Python `sqlite3` en el mismo mount falló idénticamente, así que la falla es la ruta de escritura a través de `virtiofs` en este host, no el agente. La captura probó el resto de la ruta iniciando a mano el mismo archivo de agente dentro de la VM con estado bajo `/tmp/m101`: la llamada al modelo salió por el proxy y la respuesta fue correcta. El runtime sale con el error y no detiene ni elimina la VM; `sbx ls` aún la muestra `running`, y `sbx rm --force` la termina. Una ejecución posterior desde el mismo workspace reutiliza la VM salvo que el conjunto de mounts haya cambiado.

## Seguimientos

- **Nivel 3:** ¿Por qué `127.0.0.1:12434` en el archivo de agente falla adentro mientras funciona en el host? Esperado: el loopback dentro de la VM es la VM; usa `host.docker.internal`, y permite `localhost:12434` porque el proxy reescribe el nombre.
- **Nivel 3:** Permitiste un host y el agente adentro imprime una allowlist vacía. ¿Falta la regla? Esperado: no; la regla vive en el proxy del host, y la lista dentro de la VM no es donde ocurre la ejecución.
- **Nivel 4:** ¿Cómo pruebas que el error de SQLite es el mount? Esperado: una escritura de Python `sqlite3` en el mismo mount falla idénticamente, `mount` aún muestra `rw`, y el mismo agente corre con estado bajo `/tmp` adentro.
- **Nivel 4:** ¿Qué deja atrás la ejecución fallida, y qué la limpia? Esperado: una VM corriendo que el runtime ni detiene ni elimina; haz `sbx rm` del sandbox, o espera que la siguiente corrida la reutilice.

## Respuestas equivocadas

- "El workspace es solo lectura, así que cambia sus permisos." El mount es `rw`; la falla es la ruta de escritura de SQLite a través del mount, que una sonda directa reproduce.
- "Apunta `--data-dir` al directorio home como sugiere la ayuda." Con `--sandbox` eso se rechaza; solo el workspace es escribible.
- "Permite `host.docker.internal:12434`." El proxy traduce el nombre a `localhost` antes del chequeo, así que la regla debe nombrar `localhost`.

## Enseñado en

La [sección de corrida end-to-end](../../../manuals/docker-sandboxes-101/sections/1-2-docker-agent-run-sandbox-end-to-end.md) registra las tres fallas y el resumen de lanzamiento, y la [primera sección](../../../manuals/docker-sandboxes-101/sections/1-1-sbx-and-docker-agent.md) nombra las dos rutas de lanzamiento.