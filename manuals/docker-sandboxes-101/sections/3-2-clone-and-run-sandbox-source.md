# --clone y /run/sandbox/source

> El modo bind le da al agente tus archivos, los modos `:ro` y mountless le dan menos, y `--clone` le da un clon privado cuyos commits regresan por un git remote.

Dejaste a un agente trabajar en un repositorio toda la noche. En la mañana `git diff` está limpio, y un archivo nuevo se posa en `.git/hooks/pre-commit`, donde ningún diff lo muestra nunca. Los tres modos de workspace deciden cuánto de tu árbol puede escribir el agente. Con `--clone` puede no escribir ninguno.

Al terminar esta sección puedes elegir un modo de workspace para un repositorio y traer los commits de un agente desde una sandbox en modo clone.

## Tres modos de workspace

**Mount directo:** el path del workspace montado dentro de la VM en la misma ruta absoluta, lectura y escritura {{help-sbx sbx create claude}}. En `m101-demo`, el `pwd` del agente es `$CAPTURE/fixtures/repo`, la misma cadena que en el host. `git log` lista los commits del host `c7dfd56 second` y `086df68 first` ([la captura](manuals/docker-sandboxes-101/capture/out/04-workspace.txt)).

El mount es virtiofs, como mostró [el límite de la microVM](#s-sbx-diagnose-and-the-microvm-boundary), y la sincronización de archivos del plugin heredado desapareció ([el conflicto C5](#s-ref-sources-and-the-conflicts-register)). Las rutas extra siguen a la primera, y `:ro` hace una de solo lectura. Un argumento de solo lectura puede nombrar un solo archivo. Eso mantiene un path fuera de alcance en un workspace que la sandbox puede escribir por lo demás {{help-sbx sbx create claude}}.

**Mountless:** sin path en `sbx create`, así que la VM no tiene bind mount del host. El agente trabaja en el directorio de trabajo de la plantilla, `/home/agent/workspace` en las plantillas de Docker {{docs-sbx Workspace isolation}}. `m101-policy` se creó así, y `sbx create` imprimió `workspace none · no workspace bind mount` ([la captura](manuals/docker-sandboxes-101/capture/out/09-create.txt)). `sbx run` sin un path monta el directorio actual en su lugar, de lo que advierte [sbx run, create, stop y rm](#s-sbx-run-create-stop-and-rm).

El modo directo necesita un paso de revisión. Las docs listan lo que el agente puede editar, como hooks de Git, configuración de CI, scripts de `package.json` y `.claude/settings.json`. Advierten que los hooks no aparecen en `git diff` {{docs-sbx Workspace isolation}}. Un Docker Captain describió este canal encubierto el 2026-05-26, y es la razón de que exista el modo clone {{blog 2026-05-26 B16}}.

## Modo clone

**--clone:** una flag en la creación que ejecuta al agente sobre un clon privado del repositorio Git del host dentro del contenedor. El repositorio del host se monta solo lectura {{help-sbx sbx create}}. Reemplazó a `--branch` en v0.31.0, y `--branch` ahora falla con `--branch is no longer supported; use --clone instead` {{rel-sbx v0.31.0}} ([el conflicto C6](#s-ref-sources-and-the-conflicts-register)). La flag es un no-op cuando te re-conectas a una sandbox existente en modo clone {{help-sbx sbx run}}. La captura creó `m101-clone` con ella:

```listing
title: crear una sandbox en modo clone
source: capture/out/08-clone-create.txt
lang: text
note: El pull de la imagen y la segunda fila del sbx ls se cortan.
---
$ sbx create --clone shell $CAPTURE/fixtures/repo-clone --name m101-clone
✓ Git repository detected: $CAPTURE/fixtures/repo-clone
…
  Git daemon: git://127.0.0.1:<port>/repo-clone
  Remote: sandbox-m101-clone
✓ Created sandbox m101-clone
  mount  $CAPTURE/fixtures/repo-clone → /run/sandbox/source (ro, source)
…
SANDBOX      AGENT   STATUS    PORTS                        WORKSPACE
m101-clone   shell   running   127.0.0.1:<port>->9418/tcp4   $CAPTURE/fixtures/repo-clone
```

Dentro, tres hechos destacan ([la captura](manuals/docker-sandboxes-101/capture/out/08-clone-inside.txt)). El clon se sienta en la misma ruta, `$CAPTURE/fixtures/repo-clone`, en `/dev/vde`, un volumen ext4, y su `origin` es `/run/sandbox/source`. El mount de origen es `host on /run/sandbox/source type virtiofs (ro,nosuid,nodev,relatime)`, y `touch /run/sandbox/source/x` falla con `Read-only file system`. Un commit hecho dentro, `81e11df from sandbox`, tampoco se puede empujar a `origin`: `git push` termina con `remote unpack failed: unable to create temporary object directory` ([la captura](manuals/docker-sandboxes-101/capture/out/08-clone-commit.txt)). Las docs nombran el límite: el modo clone evita que el agente cambie tu repositorio del host {{docs-sbx Clone mode}}. Leerlo sigue siendo posible, así que un `.env` sin seguimiento bajo el repositorio se puede leer dentro.

## Recuperar los commits

El git-daemon en la VM escucha en 9418, y sbx lo publica en un puerto de loopback. La CLI luego escribe un remote en el `.git/config` del repositorio del host:

```listing
title: el remote de la sandbox en el host, antes y después de un fetch
source: capture/out/08-clone-host.txt
lang: text
note: Las líneas de configuración core.*, la salida de ls-remote y la advertencia del fetch se cortan.
---
$ git -C $CAPTURE/fixtures/repo-clone remote -v
sandbox-m101-clone	git://127.0.0.1:<port>/repo-clone (fetch)
sandbox-m101-clone	git://127.0.0.1:<port>/repo-clone (push)
…
file:.git/config	remote.sandbox-m101-clone.fetch=+refs/heads/*:refs/remotes/sandbox-m101-clone/*
file:.git/config	remote.sandbox-m101-clone.fetch=+refs/heads/*:refs/sandboxes/m101-clone/*
…
$ git -C $CAPTURE/fixtures/repo-clone fetch sandbox-m101-clone
…
   c7dfd56..81e11df  main       -> sandbox-m101-clone/main
   c7dfd56..81e11df  main       -> refs/sandboxes/m101-clone/main
…
81e11df from sandbox
c7dfd56 second
086df68 first
```

Dos refspecs de fetch significan que un fetch actualiza dos lugares: `refs/remotes/sandbox-m101-clone/main` y `refs/sandboxes/m101-clone/main`. `sbx rm` elimina el remote y el daemon, e imprime el comando de recuperación `git branch <local-name> refs/sandboxes/m101-clone/<branch>`. En la captura, `refs/sandboxes/m101-clone/main` sobrevivió a la eliminación ([la captura](manuals/docker-sandboxes-101/capture/out/08-clone-rm.txt)). `sbx stop` detiene el daemon, y un reinicio asigna un puerto nuevo y reescribe la URL del remote {{docs-sbx Use Git with sandboxes}}. La advertencia de `/root/.config/git/attributes` en la salida del fetch viene del usuario del daemon dentro de la VM y no cambia nada. `sbx kit add` mantiene el clon en un volumen de workspace con nombre {{help-sbx sbx kit add}}, que es el device ext4 de arriba, y `sbx rm` limpia los worktrees de Git {{help-sbx sbx rm}}.

[La figura](#fig-3-2) sigue un commit desde el clon hasta los refs del host.

```figure
id: fig-3-2
kind: flow
title: un commit desde el clon hasta el host
claim: El repositorio del host entra a la VM solo lectura en /run/sandbox/source, el agente hace commits a un clon privado, y git-daemon sirve ese clon de vuelta como un remote del host.
caption: Lee desde el repositorio del host hacia el clon y de vuelta hacia abajo hasta los refs del host. Las flechas teal sólidas son el fetch que escribe dos refs. La flecha rose discontinua es el push que el mount de solo lectura rechaza. De capture/out/08-clone-inside.txt, 08-clone-commit.txt y 08-clone-host.txt.
```

```takeaways
- Usa `--clone` para cualquier agente al que no confiarías `.git/hooks` y scripts de build.
- Decide el modo en `sbx create`, porque `--clone` no se le puede agregar a una sandbox existente.
- Haz fetch de `sandbox-<name>` antes de `sbx rm`, o recupera ramas desde `refs/sandboxes/<name>/*`.
- Mantén `.env` fuera de un repositorio clonado, porque el mount de solo lectura aún lo expone.
```

Sources: help-sbx sbx create, sbx create claude, sbx run, sbx rm, sbx kit add (research/sources/help-sbx.md); docs-sbx Isolation layers, Architecture, Use Git with sandboxes, Usage (research/sources/docs-sandboxes.md); rel-sbx v0.31.0 (research/sources/sbx-releases.md); research/conflicts-register.md rows C5, C6; blog B16 (2026-05-26) from research/plan.md; capture/out/04-workspace.txt, 08-clone-create.txt, 08-clone-inside.txt, 08-clone-commit.txt, 08-clone-host.txt, 08-clone-rm.txt, 09-create.txt