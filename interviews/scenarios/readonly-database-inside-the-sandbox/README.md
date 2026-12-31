---
id: readonly-database-inside-the-sandbox
title: A read-only database on a read-write mount
card: scenarios
kind: incident
level: 3
roles: [agentic-ai-engineer, forward-deployed-ai-engineer]
rounds: [debugging, system-design]
tags: [sandbox, microvm, virtiofs, sqlite, docker-agent, mounts]
minutes: 25
lessons: []
manuals: [docker-sandboxes-101#s-docker-agent-run-sandbox-end-to-end, docker-sandboxes-101#s-docker-agent-run-new-and-doctor, docker-sandboxes-101#s-from-docker-sandbox-and-cagent-to-sbx-and-docker-agent, docker-sandboxes-101#s-ref-sources-and-the-conflicts-register]
practice: []
cheatsheet: []
related: []
updated: 2026-11-03
system:
  version: sbx v0.47.0 and docker-agent v1.149.0 on the host, with the main build of docker-agent inside the template
  model: none; the run stopped before its first model call
  hardware: un Mac con el runtime de microVM
source:
  - manuals/docker-sandboxes-101/capture/out/27-sandbox-run.txt
  - manuals/docker-sandboxes-101/capture/out/27-data-dir-outside.txt
  - manuals/docker-sandboxes-101/capture/out/27-sqlite-probe.txt
  - manuals/docker-sandboxes-101/capture/out/27-inside.txt
  - manuals/docker-sandboxes-101/capture/out/27-inside-run.txt
  - manuals/docker-sandboxes-101/capture/out/27-kit-cache.txt
  - manuals/docker-sandboxes-101/sections/1-2-docker-agent-run-sandbox-end-to-end.md
  - manuals/docker-sandboxes-101/sections/5-1-docker-agent-run-new-and-doctor.md
  - manuals/docker-sandboxes-101/sections/7-3-from-docker-sandbox-and-cagent-to-sbx-and-docker-agent.md
  - manuals/docker-sandboxes-101/sections/r-7-sources-and-the-conflicts-register.md
---

## Situación

Un equipo corre su agent de coding con `--sandbox`, para que sus tools `shell` y `filesystem` actúen dentro de un microVM mientras el modelo se queda en el host. El primer sandboxed run en el Mac de un developer imprime un summary de lanzamiento, jala la imagen del template, crea el sandbox, y sale con código 1 antes de que el agent responda. El error nombra el session store: su migración no pudo crear una tabla, porque la base de datos era read-only. El sandbox aún está listado como running.

El equipo se divide en tres en el canal. Un ingeniero dice que la imagen del template está rota y quiere fijar un tag más viejo. Otro dice que el workspace debió haber sido montado read-only por error. Otro dice que SQLite falta en el guest. Antes del segundo intento, el developer te da la salida del lanzamiento, una segunda ejecución con los directorios de estado en sus valores predeterminados, y un shell dentro de la VM en corrida.

## Evidencia

- [el sandboxed run, sus flags de estado y el summary de lanzamiento](evidence/the-command-and-its-mounts.txt)
- [las últimas cinco líneas del sandboxed run](evidence/the-error-that-ended-the-run.txt)
- [la misma corrida con los directorios de estado en sus defaults](evidence/a-data-directory-outside-the-workspace.txt)
- [una escritura SQLite simple dentro de la VM, luego los mounts del workspace](evidence/a-sqlite-write-and-the-mounts.txt)
- [el auto-kit que docker-agent preparó bajo el workspace](evidence/what-the-staged-kit-holds.txt)
- [la versión del binary del agent dentro de la VM](evidence/the-agent-binary-inside.txt)
- [el mismo archivo de agent arrancado a mano dentro de la VM](evidence/the-run-that-worked-inside.txt)

## Preguntas

1. ¿Dónde estaba el data directory, y qué mount lo sostenía?
2. Tres mounts son read-only en el summary. ¿Alguno de ellos explica el error?
3. ¿Qué añade la probe de SQLite que el mensaje de error no?
4. ¿Por qué la segunda ejecución falló antes de crear nada?
5. El último listado es una ejecución que completó. ¿Qué prueba, y qué no prueba?
6. ¿Cómo correrías este agent en un sandbox en este host hoy, y qué archivarías?

## Recorrido

1. **Lee primero las opciones de estado.** La nota después del comando dice que los directorios de config, data y cache se sientan bajo `.m101/` en el workspace. El error viene del session store, que vive en el data directory, así que el archivo de la base de datos está en el mount del workspace.
2. **Lee las cuatro líneas del workspace.** El workspace es `(rw)`. El directorio del archivo de agent, el kit preparado bajo `.m101/cache/sandbox-kits/<hash>` y `.m101/cfg` son `(ro)`. El data directory no es ninguno de esos tres paths, así que los modos de mount no explican el fallo.
3. **Descarta las opciones de mount con la probe.** Dentro de la VM, una escritura `sqlite3` simple de Python bajo `.m101/probe/` falla con el mismo mensaje `attempt to write a readonly database`. La tabla de mounts en las líneas de abajo lista el workspace como un mount `virtiofs` con `rw`. El kernel reporta el mount como writable, y SQLite aún no puede escribir una base de datos a través de él. La falla se sienta entre SQLite y este mount, no en las configuraciones del sandbox y no en un paquete faltante: la probe importó `sqlite3` y conectó sin error.
4. **Lee por qué los valores predeterminados no son una salida.** La ejecución con los directorios de estado default fue rechazada antes de hacer un sandbox: `--data-dir` debe estar dentro del workspace writable. Así que el launcher fuerza la base de datos al único mount donde, en este host, SQLite no puede escribir.
5. **Separa el kit del store.** El auto-kit preparado contiene un `manifest.json` con `agent_ref` y `built_at`, más `prompt_files` y `skills`. Nada en él configura una base de datos. El template corre `docker-agent version main`, no el release que corre el host, así que el tag de la imagen es un segundo hallazgo para registrar. La probe falla para cualquier programa, sin embargo, así que un build de agent diferente no cambiaría el resultado.
6. **Prueba el path del modelo con la ejecución a mano.** Arrancado dentro de la VM con sus tres directorios de estado bajo `/tmp/m101`, el filesystem propio del guest y no un mount, el mismo archivo de agent respondió con exit 0: el README tiene 1 línea. El proveedor en `host.docker.internal:12434` fue alcanzado a través del proxy. Así que el path del modelo, la allowlist y el archivo de agent están sanos. Solo la ubicación del session store falla.

## Resolución

El session store no pudo escribir porque SQLite no puede escribir una base de datos a través del mount de workspace `virtiofs` en este host, aunque `mount` lo lista como `rw`. El launcher requiere el data directory dentro de ese workspace, así que un lanzamiento `--sandbox` no tiene un lugar soportado para el store en esta máquina. El sandbox mismo funcionó: una ejecución arrancada a mano dentro de la VM, con su estado bajo `/tmp/m101`, completó con la respuesta correcta, y el mismo archivo de agent alcanzó el modelo a través del proxy.

Qué hacer:

1. En cada host nuevo, antes de que el launcher se use con `--sandbox`, prueba una escritura SQLite dentro del workspace desde un shell en la VM, como dice la lista de verificación del manual.
2. Hasta que la regla del data directory cambie, arranca el agent dentro de la VM a mano con `sbx exec`, con `--data-dir` en el filesystem del guest, y mantén el launcher del host para máquinas donde la probe pase.
3. Remueve el sandbox con `sbx rm` cuando termines, porque el launcher lo deja running después del error.
4. Archiva dos open items: el template corre el build `main` y no el release fijado, y la ejecución no imprimió ningún modo de safety, así que el modo que usa un sandboxed run queda desconocido, que es el conflicto C62 en el manual.

## Desvíos

- "El workspace fue montado read-only." El summary lo lista como rw, y la tabla de mounts dentro de la VM coincide. Los tres mounts read-only son el directorio del archivo de agent, el kit preparado y el directorio de config, y la base de datos está bajo ninguno de ellos.
- "Pinea un tag de template más viejo." La probe falla para un script simple de Python sin ningún agent involucrado, así que el build del agent no es la causa. El build main vale un ticket, no un fix.
- "Mueve el data directory al default del host." El launcher rechaza un data directory fuera del workspace writable, antes de crear nada.
- "SQLite falta en el guest." La probe importó el módulo y abrió la base de datos. Falló en la primera escritura.

## Generaliza

Cuando un programa reporta un error de permiso en un path que el sistema lista como writable, repite la operación con el programa más pequeño que la realice, en el mismo path, fuera del producto. Un fallo ahí mueve la falla de las configuraciones del producto a la capa debajo de él, y un pass la restringe al producto. Luego checa si el producto te da una manera de esquivar esa capa, y si no, escribe la regla exacta que te bloquea.

## Enseñado en

El [end to end run del manual](../../../manuals/docker-sandboxes-101/sections/1-2-docker-agent-run-sandbox-end-to-end.md) registra este fallo y la probe, [la página de la ejecución](../../../manuals/docker-sandboxes-101/sections/5-1-docker-agent-run-new-and-doctor.md) explica las flags de estado, y [el registro de conflictos](../../../manuals/docker-sandboxes-101/sections/r-7-sources-and-the-conflicts-register.md) mantiene abierto el conflicto C62.