---
id: cloud-sandbox-clock-and-bill
title: A build that takes a day, on a sandbox that lives an hour
card: sandboxes
kind: estimate
level: 3
roles: [agentic-ai-engineer, forward-deployed-ai-engineer, applied-ai-engineer]
rounds: [system-design, screen]
tags: [sandbox, cloud, ttl, cost, capacity]
minutes: 8
lessons: []
manuals: [docker-sandboxes-101#s-sbx-cloud-run-move-and-ttl]
practice: []
cheatsheet: [docker-sandboxes]
related: [sandboxes/template-or-kit-for-the-toolchain]
updated: 2026-11-03
---

Un build toma cerca de un día de tiempo real, y lo quieres en un sandbox cloud porque cerrar la laptop termina las ejecuciones locales. Estima qué pasa si aceptas todos los valores predeterminados, luego ajusta el reloj y la forma, y da la orden de magnitud de la factura con tu razonamiento a la vista.

## Respuesta corta

Con los defaults el sandbox es la forma `small`, 2 vCPU y 4096 MiB, con un TTL de una hora desde la creación y sin `--on-timeout`, así que el servidor lo detiene si puede reanudarlo y lo elimina si no, y el build muere después de una hora. Ajusta `--ttl` hasta el techo de 24 horas desde la creación con `--on-timeout stop`, extiende con `sbx --cloud ttl +2h` si hace falta, y elige `xl`, 16 vCPU y 32768 MiB, a $1.12 por hora en el blog de lanzamiento. Un día en esa forma es un poco más de un día de horas por aproximadamente un dólar, así que menos de treinta dólares, bien dentro del crédito promocional de $250, y un sandbox detenido no se cobra por cómputo.

## Respuesta completa

### Las formas

| Forma | vCPU | Memoria | Precio por hora, blog de lanzamiento |
|---|---|---|---|
| `micro` | 1 | 2048 MiB | $0.07 |
| `small`, el valor predeterminado | 2 | 4096 MiB | $0.14 |
| `medium` | 4 | 8192 MiB | $0.28 |
| `large` | 8 | 16384 MiB | $0.56 |
| `xl` | 16 | 32768 MiB | $1.12 |

El par `--cpus` y `--memory` debe nombrar una de las cinco formas. Los precios vienen del blog de lanzamiento y el árbol de docs no imprime ninguno, así que la factura es una estimación, no una cotización. El blog mide cómputo por segundo, y los docs solo confirman que un sandbox detenido no se cobra por cómputo.

### El reloj

El TTL es de una hora por defecto y como máximo 24 horas desde la creación. `ttl +2h` extiende bajo ese techo y nunca acorta. `--on-timeout` elige `stop`, `restart` o `delete`; `restart` necesita un `--ttl` de al menos una hora, y un sandbox respaldado por volumen debe usar `delete`. Un sandbox detenido reporta `stopped`, y su reloj reinicia al reanudarse. Así que un trabajo más largo que el techo necesita un checkpoint: guarda una plantilla o deja que el trabajo aterrice en un volumen, que es una snapshot tomada cuando el sandbox sale, donde el último sandbox en salir la sobreescribe.

### Cuotas y qué se mueve

Una cuenta empieza con 10 sandboxes concurrentes, 50 sandboxes almacenados, 100 volúmenes, 100 secrets y 3 imágenes en preparación. `sbx move NAME --to cloud` captura el filesystem como una imagen y arranca un sandbox nuevo con un id nuevo; el proceso de build no se mueve, así que el agente corre el build de nuevo. Las reglas de red del kit y el entorno local viajan dentro de la imagen. Los secrets, el mount del host, las reglas de política local, los bindings de puerto del host y los procesos en ejecución se quedan atrás, y los archivos de credenciales escritos por un sign-in interactivo viajan salvo que se eliminen primero. El cloud tiene su propio almacén de secrets y políticas, rechaza reglas de método HTTP y perfiles de governance, y un puerto publicado se vuelve una URL HTTPS pública que necesita su propia autenticación. Necesitas `sbx` 0.45.1 o posterior y un plan pay-as-you-go.

## Seguimientos

- **Nivel 3:** Resulta que el build necesita más de un día. ¿Qué haces? Esperado: dividirlo con un checkpoint, un guardado de plantilla o un volumen, porque el TTL no puede pasar 24 horas desde la creación.
- **Nivel 3:** Moviste el sandbox de la laptop a mitad del build. ¿El build continúa en el cloud? Esperado: no; solo viaja el filesystem, el proceso se queda atrás, y el agente lo vuelve a correr.
- **Nivel 4:** ¿Qué archivos eliminarías antes del move? Esperado: archivos de credenciales de sign-ins interactivos, porque las snapshots copian archivos ordinarios y el almacén de secrets no viaja.
- **Nivel 4:** ¿Por qué tu factura es una estimación en vez de una cifra que citas a finanzas? Esperado: los precios vienen de un blog y no de los docs, la medición por segundo es una afirmación del blog, y solo la regla de detenido-no-cobrado está en la documentación.

## Respuestas equivocadas

- "El TTL por defecto es un día." Es una hora; el día es el techo.
- "Acorta el TTL con una extensión negativa." `ttl` solo extiende y nunca acorta.
- "`sbx move` lleva el build en ejecución." Lleva la imagen del filesystem, y el proceso se pierde.

## Enseñado en

La [sección del cloud](../../../manuals/docker-sandboxes-101/sections/7-1-sbx-cloud-run-move-and-ttl.md) lista las formas, las reglas del TTL, las cuotas y lo que `sbx move` deja atrás.