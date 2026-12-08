---
id: kit-from-a-local-registry
title: A kit from a local registry, three refusals
card: scenarios
kind: incident
level: 2
roles: [agentic-ai-engineer, forward-deployed-ai-engineer]
rounds: [debugging, design-review]
tags: [sandbox, kits, oci, buildx, allowlist]
minutes: 20
lessons: []
manuals: [docker-sandboxes-101#s-syntax-docker-sandbox-kit-3-and-kit-yaml, docker-sandboxes-101#s-sbx-kit-pack-push-sign-and-verify, docker-sandboxes-101#s-ref-sources-and-the-conflicts-register]
practice: []
cheatsheet: []
related: []
updated: 2026-11-03
system:
  version: sbx v0.47.0
  model: none; shell commands inside the sandbox
  hardware: one Mac with the microVM runtime
source:
  - manuals/docker-sandboxes-101/capture/out/28-kit-inspect.txt
  - manuals/docker-sandboxes-101/capture/out/28-kit-inspect-source.txt
  - manuals/docker-sandboxes-101/capture/out/28-buildx.txt
  - manuals/docker-sandboxes-101/capture/out/28-buildx-docker-driver.txt
  - manuals/docker-sandboxes-101/capture/out/13-kit-v3-validate.txt
  - manuals/docker-sandboxes-101/capture/out/12-validate.txt
  - manuals/docker-sandboxes-101/sections/4-1-syntax-docker-sandbox-kit-3-and-kit-yaml.md
  - manuals/docker-sandboxes-101/sections/4-3-sbx-kit-pack-push-sign-and-verify.md
  - manuals/docker-sandboxes-101/sections/r-7-sources-and-the-conflicts-register.md
---

## Situación

Un equipo de plataforma escribe su primer kit v3, un workload de shell con un host permitido, y lo pushea a su propio registry. En el capture un registry local en `localhost:15000` lo sustituye. Tres comandos luego fallan seguidos. `sbx kit inspect` sobre la referencia pusheada dice que el kit no puede instalarse porque su source no está en la allowlist. `sbx kit inspect` sobre el directorio de source intenta construirlo y se detiene con un error de exporter. `sbx kit validate` sobre el mismo directorio dice que el kit es un source kit v3 y el load path no tiene kit builder. Un engineer concluye que los kits v3 no funcionan en este release y propone reescribir el kit como un v2 mixin.

Tienes los tres fallos, los logs de build de dos pushes hechos con dos builders diferentes, y la salida de validate para un v2 mixin del mismo árbol.

## Evidencia

- [las dos configuraciones que sugiere el inspect rechazado, y su exit code](evidence/the-refused-inspect.txt)
- [sbx kit inspect sobre el directorio de source v3](evidence/inspect-of-the-source-directory.txt)
- [el inicio del build con un builder docker-container](evidence/the-driver-that-worked.txt)
- [los pasos de export y push del build docker-container](evidence/what-the-container-driver-exported.txt)
- [el mismo build con el driver default del daemon del host](evidence/what-the-default-driver-exported.txt)
- [sbx kit validate sobre el source kit v3](evidence/validate-on-the-v3-directory.txt)
- [sbx kit validate sobre el v2 mixin](evidence/validate-on-the-v2-mixin.txt)

## Preguntas

1. Tres fallos, una conclusión. Agrupa los fallos por el componente que produjo cada mensaje antes de leer los logs de build.
2. ¿Qué comandos de sbx kit aceptan un kit v3, y cuáles no?
3. Los dos builds usaron drivers diferentes. ¿Qué exportó cada uno, y qué resultado es un kit?
4. ¿Qué protege el rechazo de la allowlist, y cuál de las dos configuraciones sugeridas aplicarías?
5. ¿Cómo llega el kit a un sandbox una vez que las tres causas están arregladas, y qué admite el manual que no capturó?

## Recorrido

1. **Separa las generaciones.** `sbx kit validate` pasa el v2 mixin con `VALID` y rechaza el directorio v3 como un source kit v3 sin builder. El fallo del manual sobre el conflicto C13 es que `validate`, `pack`, `push` y `pull` son tooling v1 y v2. Un kit v3 es una imagen OCI, construida y pusheada con tooling de Docker. Así que el fallo de validate no es un defecto: el comando nunca fue para este kit.
2. **Lee los dos logs de build por el driver.** El build que funcionó corrió en un builder `docker-container`. Su paso de export escribió layers, un manifest, una config, un attestation manifest y un manifest list, luego pusheó el manifest. El otro build corrió en el driver `docker` del daemon del host; su export escribió una imagen, la nombró, y la pusheó con docker, sin manifest list y sin attestation. El manual leyó el registry después: el driver default pusheó un manifest Docker schema 2 sin anotaciones, y una imagen sin la anotación del descriptor no es un kit para ningún consumidor. El segundo push se vio exitoso y produjo algo que ningún sandbox puede usar.
3. **Lee el fallo del source inspect en esa luz.** `sbx kit inspect` sobre el directorio intentó construir el kit con el daemon del host, y el OCI exporter no está soportado para el driver `docker`. El fix es el mismo que en el paso 2: un builder `docker-container`, o el containerd image store que nombra el error.
4. **Lee la regla de admisión.** El rechazo de la referencia pusheada viene de `kit.allowedSources`, que default a `docker.io/` desde v0.34.0, como registra el conflicto C40. El error sugiere dos valores. Añade el prefijo del registry `localhost:15000/m101/`, y no setees `*`: el error mismo dice que permitir cualquier source remoto no está recomendado. La línea del descriptor del buen build nombra el frontend `3.0.0-m.8`, un milestone, así que la versión pineada del frontend también va en el ticket.
5. **Correlo por referencia.** Un workload v3 se consume con `sbx run` o `sbx create` con la referencia en lugar del nombre del agent, y un sandbox no puede mezclar kits v3 con kits v1 o v2. El manual dice claro que ningún capture muestra un sbx corriendo un kit v3, porque el capture kit nunca cambia `sbx settings`. Di eso cuando reportes.

## Resolución

Tres causas, y ninguna es un release roto. Los comandos de artifact `sbx kit` son tooling v1 y v2, así que `validate` sobre un directorio v3 es el comando equivocado. El driver de build `docker` default no puede exportar una imagen OCI, así que el push que hizo no es un kit, y el source inspect falla por la misma razón; un builder `docker-container` exportó el manifest list con las anotaciones del descriptor. El daemon admite kits solo desde los prefijos en `kit.allowedSources`, que es `docker.io/` por default, así que el prefijo del registry del equipo debe añadirse. Con el builder cambiado y el prefijo añadido, el kit corre por referencia. La reescritura a un v2 mixin se retira, y el equipo registra que su propia corrida del kit es la primera medición, porque el manual no tiene ninguna.

## Desvíos

- "Setea kit.allowedSources a * para que todo registry funcione." El error nombra esa opción y aconseja en contra. La allowlist es el único chequeo entre una referencia tipeada y un kit que configura un sandbox.
- "El push con el driver default tuvo éxito, así que la copia del registry está bien." Pusheó una imagen sin la anotación del descriptor. Un consumidor ve una imagen ordinaria, no un kit.
- "Reescribe el kit como un v2 mixin porque validate pasa en ese." El tooling v2 pasó porque ese kit era v2. El kit v3 necesita Buildx, no un formato diferente.
- "Crea el sandbox kit builder y corre validate de nuevo." En el capture el build del source corrió en el daemon del host, y el status del builder leyó not created después de él. El path de validate aún solo nombra artifacts v1 y v2.

## Generaliza

Cuando una cosa nueva falla de tres maneras, nombra el componente detrás de cada mensaje antes de juzgar la cosa. Un chequeo de formato, un exporter de build y una lista de admisión son tres sistemas, y cada uno tiene su propio fix. Un push que devuelve éxito no es prueba de que el artifact tenga la forma que su consumidor necesita. Lee el manifest de vuelta.

## Enseñado en

[La página del descriptor](../../../manuals/docker-sandboxes-101/sections/4-1-syntax-docker-sandbox-kit-3-and-kit-yaml.md) registra los dos builds y el rechazo de la allowlist, [la página de comandos de kit](../../../manuals/docker-sandboxes-101/sections/4-3-sbx-kit-pack-push-sign-and-verify.md) da el tooling v2 y las configuraciones del kit, y [el registro de conflictos](../../../manuals/docker-sandboxes-101/sections/r-7-sources-and-the-conflicts-register.md) falla sobre C13 y C40.