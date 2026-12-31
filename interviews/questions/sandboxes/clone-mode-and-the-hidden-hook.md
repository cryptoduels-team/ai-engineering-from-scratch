---
id: clone-mode-and-the-hidden-hook
title: A clean diff and a new pre-commit hook
card: sandboxes
kind: debug
level: 2
roles: [agentic-ai-engineer, applied-ai-engineer, forward-deployed-ai-engineer]
rounds: [debugging, system-design]
tags: [sandbox, workspace, clone-mode, git, supply-chain]
minutes: 8
lessons: []
manuals: [docker-sandboxes-101#s-clone-and-run-sandbox-source]
practice: []
cheatsheet: [docker-sandboxes, coding-agents]
related: [sandboxes/hypervisor-is-the-boundary]
updated: 2026-11-03
---

Dejas que un agente trabaje en un repositorio durante la noche en un sandbox con el mount de workspace por defecto. En la mañana `git diff` está limpio y un archivo nuevo está en `.git/hooks/pre-commit`. Explica cómo el agente escribió un archivo que ningún diff muestra, qué modo de workspace lo previene, y cómo los commits del agente llegan hasta ti aun en ese modo.

## Respuesta corta

El mount por defecto es la ruta del host montada lectura-escritura dentro de la VM en la misma ruta absoluta, así que el agente puede editar cualquier cosa en el árbol, incluyendo hooks de Git, configuración de CI, scripts de `package.json` y ajustes del agente, y un hook bajo `.git/hooks` nunca aparece en `git diff`. `--clone` en la creación ejecuta al agente sobre un clon privado mientras el repositorio del host entra a la VM solo lectura en `/run/sandbox/source`, así que un push de vuelta se rechaza. Los commits llegan a casa a través de un git daemon en la VM que `sbx` publica en un puerto de loopback y registra como el remote `sandbox-<name>` en el repositorio del host, así que haces fetch de ese remote antes de eliminar el sandbox.

## Respuesta completa

### Tres modos de workspace

| Modo | Qué ve el agente | Qué puede cambiar en el host |
|---|---|---|
| mount directo | el directorio del host en la misma ruta, `virtiofs`, lectura-escritura | todo en el árbol, hooks incluidos |
| mountless | el directorio de trabajo de la plantilla, `/home/agent/workspace` | nada |
| `--clone` | un clon privado en la misma ruta sobre su propio volumen ext4, `origin` en `/run/sandbox/source` | nada; el mount de origen es solo lectura |

Las rutas extra siguen la primera, y `:ro` hace que una sea solo lectura, incluso un solo archivo. `sbx run` sin ruta monta el directorio actual, que es la trampa de la pregunta.

### Qué mostró la ejecución de clon registrada

Dentro, `touch /run/sandbox/source/x` falló con `Read-only file system`, y un `git push` a `origin` terminó con `remote unpack failed`. El git daemon escucha en 9418 dentro, y la CLI escribe dos refspecs de fetch en el `.git/config` del host, así que un fetch actualiza `refs/remotes/sandbox-<name>/<branch>` y `refs/sandboxes/<name>/<branch>`. `sbx rm` quita el remote y el daemon e imprime el comando de recuperación, y la copia `refs/sandboxes` del fetch anterior sobrevivió a la remoción. `sbx stop` detiene el daemon, y un reinicio asigna un puerto nuevo y reescribe la URL del remote.

### Qué no hace el modo clon

Detiene escrituras, no lecturas. Un `.env` sin trackear bajo el repositorio es legible dentro del clon, así que mantén los secrets fuera de un repositorio que clones dentro de un sandbox. El flag reemplazó a `--branch` en v0.31.0 y es un no-op en re-attach, así que la decisión se toma en `sbx create`.

## Seguimientos

- **Nivel 2:** ¿Puedes cambiar un sandbox existente al modo clon? Esperado: no; el modo se fija en la creación y el flag no hace nada en re-attach, así que elimina y recrea.
- **Nivel 3:** El agente hizo commit en `main` dentro. ¿Dónde está ese commit en el host después de un fetch? Esperado: en `refs/remotes/sandbox-<name>/main` y `refs/sandboxes/<name>/main`, no en el `main` propio del host.
- **Nivel 3:** Hiciste fetch una vez y luego eliminaste el sandbox. ¿Qué puedes recuperar? Esperado: los commits fetchados; `refs/sandboxes/<name>/<branch>` sobrevive y `git branch <local> refs/sandboxes/<name>/<branch>` lo recupera. Los commits hechos después del último fetch se van con el clon, así que haz fetch antes de `sbx rm`.
- **Nivel 4:** ¿Qué riesgo deja abierto el modo clon, y cómo lo cierras? Esperado: la lectura; archivos sin trackear como `.env` son visibles a través del mount de solo lectura, así que mantenlos fuera del repositorio o monta una ruta más estrecha.

## Respuestas equivocadas

- "`git status` habría mostrado el hook." Los archivos bajo `.git/` no son parte del árbol de trabajo; ni `status` ni `diff` los listan.
- "Monta el repositorio `:ro` y deja que el agente haga commit." Un mount de solo lectura bloquea también los commits propios del agente; el modo clon le da un clon escribible y mantiene el host en solo lectura.
- "Usa `--branch` para que el agente trabaje en una rama." Ese flag fue removido y ahora falla con una sugerencia de usar `--clone`.

## Enseñado en

La [sección del modo clon](../../../manuals/docker-sandboxes-101/sections/3-2-clone-and-run-sandbox-source.md) registra el push rechazado, los dos refspecs y las refs sobrevivientes.