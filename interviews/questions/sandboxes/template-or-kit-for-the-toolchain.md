---
id: template-or-kit-for-the-toolchain
title: Share an hour of installs as a template or as a kit
card: sandboxes
kind: tradeoff
level: 2
roles: [agentic-ai-engineer, forward-deployed-ai-engineer]
rounds: [system-design, design-review]
tags: [sandbox, template, kit, snapshot, secrets]
minutes: 8
lessons: []
manuals: [docker-sandboxes-101#s-sbx-template-save-and-load, docker-sandboxes-101#s-sbx-cloud-run-move-and-ttl]
practice: []
cheatsheet: [docker-sandboxes]
related: [sandboxes/sentinel-is-not-the-key]
updated: 2026-11-03
---

Un compañero pasó una hora instalando una toolchain dentro de un sandbox y quiere que todos arranquen desde ahí mañana. Una opción es `sbx template save` y un tar; la otra es un kit que declara los pasos de instalación. Compara las dos, y nombra qué porta una plantilla que un kit nunca porta.

## Respuesta corta

Una plantilla es una snapshot del filesystem del contenedor guardada como imagen, reutilizada con `sbx run --pull never -t TAG AGENT` y llevada a otro host como un tar OCI a través de `sbx template load`; es rápida y exacta, y son bytes que nadie revisa. Un kit declara comandos de instalación, archivos, host y credenciales, así que es legible, firmable y se re-resuelve en la creación, y una plantilla no retiene ninguno de esos ajustes de runtime. La plantilla sí retiene todo archivo que un agente escribió adentro, incluyendo cualquier key escrita a disco, que es por lo que las credenciales pertenecen a `sbx secret` y no a un sandbox guardado.

## Respuesta completa

### Qué guarda una plantilla y qué deja fuera

Los filesystems montados no están en ella: el workspace del host y el almacén del engine están excluidos, así que una plantilla guardada no es un backup de todo el sandbox. Todo lo demás en el filesystem del contenedor sí está. Los archivos de configuración del agente, como el archivo de ajustes del agente, se reescriben cada vez que se crea un sandbox, así que las ediciones ahí tampoco sobreviven. El kit sigue suministrando los ajustes de runtime, las credenciales y las reglas de red; la plantilla suministra solo contenido de imagen.

### La mecánica que trastabilla a la gente

`sbx template save SANDBOX TAG` necesita un sandbox detenido; el intento grabado sobre uno en ejecución imprimió `cannot save a running sandbox`. La imagen va al almacén propio del runtime de sandboxes, que es separado del almacén del daemon del host, así que `docker image inspect` en el host no encuentra nada y `sbx template ls` es el comando correcto. El tar exportado tenía 24 entradas en layout OCI, y `sbx template load FILE` lo importa en otro host sin registro de por medio. Nombra el agente para el que se construyó la plantilla cuando la reutilices; una plantilla construida para un agente y corrida como otro imprime una advertencia de que el sandbox puede fallar.

### El mismo intercambio en `sbx move`

Mover un sandbox al cloud captura el filesystem como una imagen de plantilla y la sube. Las reglas de red del kit y el entorno local viajan dentro de la imagen. El bind mount del host, los secrets en el almacén, las reglas de política local, los bindings de puerto del host y los procesos en ejecución se quedan atrás. Los archivos de credenciales escritos por un sign-in interactivo son archivos ordinarios, así que viajan salvo que los elimines primero. Mover la vuelta a local puede preparar hasta 32 GiB en el directorio temporal del host.

### La decisión

| Necesidad | Escoge |
|---|---|
| bytes exactos, hoy, un equipo | plantilla, con secrets mantenidos fuera de los archivos |
| revisión, firma, re-resolución, política | kit |
| una política o una credencial | kit, porque una plantilla no puede expresarlo |

## Seguimientos

- **Nivel 2:** `sbx template save` en el sandbox en ejecución falló. ¿Cuál es la secuencia? Esperado: `sbx stop`, luego guardar con `--output` para el tar, luego `sbx run --pull never -t TAG AGENT` con el mismo agente.
- **Nivel 2:** El `docker image ls` del host no lista la plantilla. ¿Dónde está? Esperado: en el almacén de imágenes del runtime de sandboxes, que el daemon del host no comparte; usa `sbx template ls`.
- **Nivel 3:** Un agente hizo sign-in a un servicio interactivamente dentro del sandbox. ¿Qué pasa con esa credencial en `sbx move` o `template save`? Esperado: es un archivo en el filesystem del contenedor y viaja en la imagen salvo que se elimine antes.
- **Nivel 3:** Un colega quiere los mismos host permitidos que el autor de la plantilla. ¿La plantilla le da eso? Esperado: no; las reglas de red vienen de un kit o una política, y una plantilla porta solo contenido de imagen.

## Respuestas equivocadas

- "Una plantilla es un backup del sandbox." Los workspaces montados y el almacén del engine están excluidos.
- "La plantilla porta los host permitidos." El kit porta los ajustes de runtime; la plantilla porta bytes.
- "Las keys de adentro son seguras porque el entorno muestra `proxy-managed`." El centinela es seguro; un valor que un agente escribió en un archivo se copia con el archivo.

## Enseñado en

La [sección de plantillas](../../../manuals/docker-sandboxes-101/sections/2-3-sbx-template-save-and-load.md) registra el guardado rechazado, el almacén separado y el tar, y la [sección del cloud](../../../manuals/docker-sandboxes-101/sections/7-1-sbx-cloud-run-move-and-ttl.md) lista qué lleva `sbx move`.