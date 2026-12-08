# sbx run, sbx create, sbx stop, y sbx rm

> `sbx run` crea una sandbox cuando ninguna existe y se conecta a ella, `sbx create` solo crea, y `stop`, `rm` y `prune` terminan una sandbox de tres formas distintas.

Tienes un repositorio con dos commits y un README, y quieres que un agente de shell trabaje en él y en nada más. La captura lo hace con `sbx create shell $CAPTURE/fixtures/repo --name m101-demo`, donde `$CAPTURE` representa el directorio de captura, y el resto de esta parte reutiliza esa sandbox. Al terminar esta sección puedes nombrar el verbo que crea, conecta, detiene, elimina o poda una sandbox, y qué conserva cada uno.

## El agente y el workspace

**Agente:** el primer argumento posicional de `sbx run` y `sbx create`: o un nombre de agente integrado o una referencia a un sandbox kit {{help-sbx sbx run}}. Los nombres integrados son claude, codex, copilot, cursor, devin, docker-agent, droid, gemini, kiro, opencode y shell. Una referencia a un kit es un directorio, un archivo ZIP, un repositorio git o una referencia OCI. Una ruta relativa debe ser explícita, como `./my-kit` o `../my-kit.zip` {{help-sbx sbx run}}. Así que `sbx run my-kit` busca un agente llamado `my-kit`, y `sbx run ./my-kit` lee un kit, como explica [el descriptor del kit](#s-syntax-docker-sandbox-kit-3-and-kit-yaml).

**Workspace:** el directorio después del agente, montado dentro de la microVM en la misma ruta absoluta. Dentro de `m101-demo`, `pwd` imprime `$CAPTURE/fixtures/repo`, y `mount` lista esa ruta como un mount `virtiofs`. `sbx run` monta el directorio actual cuando no das una ruta. `sbx create` sin una ruta crea una sandbox sin ningún mount.

Ahí el agente trabaja dentro del filesystem del contenedor, no sobre tus archivos {{help-sbx sbx create}}. Las rutas extra siguen a la primera, y `:ro` monta una de ellas en solo lectura. Un argumento de solo lectura puede nombrar un solo archivo: así se deja un camino fuera de alcance en un workspace que la sandbox de otro modo podría escribir {{help-sbx sbx run}}.

```listing
title: el comando create y su resumen
source: capture/out/04-create.txt
lang: text
note: No se corta nada. Las capas de la imagen se enmascaran como <layers>.
---
$ sbx create shell $CAPTURE/fixtures/repo --name m101-demo

sandbox    m101-demo
agent      shell
workspace  $CAPTURE/fixtures/repo (rw)
image      docker/sandbox-templates:shell-docker
cpu        10
memory     32 GiB

Pulling image
  <layers>
✓ Image ready
✓ Created sandbox m101-demo

To connect to this sandbox, run:
  sbx run --name m101-demo
[exit 0]
```

```listing
title: el workspace visto desde dentro
source: capture/out/04-workspace.txt
lang: text
note: El listamiento del directorio y el texto del README se cortan.
---
$ sbx exec m101-demo sh -c 'pwd; echo; ls -la; echo; cat README.md; echo; git log --oneline'
$CAPTURE/fixtures/repo
…
c7dfd56 second
086df68 first
[exit 0]
```

## Nombres y reconexión

**Nombre:** la clave de una sandbox en cada comando posterior, por defecto `<agent>-<workdir>`, el nombre del agente y el nombre del directorio del workspace. Un nombre tiene al menos dos caracteres y empieza con una letra o un número. Contiene solo letras, números, guiones y puntos, y `--cloud` rechaza los puntos. El nombre `default` está reservado {{help-sbx sbx create}}. Desde v0.43.0 el daemon también rechaza un nombre más largo de 63 caracteres o que termine en un guion o un punto {{rel-sbx v0.43.0}}. El plugin de 2025 permitía `_` y `+` en un nombre, y [el conflicto C25](#s-ref-sources-and-the-conflicts-register) registra el cambio.

Dos sandboxes pueden compartir un workspace. La captura crea `m101-demo-2` sobre el mismo `fixtures/repo`, y `sbx ls --json` lista ambas como running. Un post de blog del 2026-03-11 decía que Docker impone una sandbox por workspace {{blog 2026-03-11}}. Una charla del 2026-08-13 ejecuta claude y codex sobre un workspace en dos terminales {{talk 2026-08-13}}, y [S27](#s-ref-sources-and-the-conflicts-register) resuelve que lo deciden los nombres.

`--name` en `sbx run` reconecta a una sandbox existente, y entonces puedes omitir el agente: `sbx run` lo lee del spec de la sandbox existente {{help-sbx sbx run}}. Si además das el agente, `sbx run` lo compara con el almacenado. `sbx create` imprime ese comando de reconexión al final de su salida.

```listing
title: dos sandboxes sobre un workspace
source: capture/out/04-second-sandbox.json
lang: json
note: Cortado al nombre, el estado y el workspace de cada registro. Los puertos de m101-demo pertenecen a la sección siguiente.
---
{
  "sandboxes": [
    {
      "name": "m101-demo",
      …
      "status": "running",
      …
      "workspaces": [
        "$CAPTURE/fixtures/repo"
      ],
      …
    },
    {
      "name": "m101-demo-2",
      …
      "status": "running",
      …
      "workspaces": [
        "$CAPTURE/fixtures/repo"
      ],
      …
    }
  ]
}
```

## Lo que se fija en la creación

Algunas flags actúan en cada conexión, y la mayoría actúa una sola vez, cuando se crea la sandbox. Una reconexión con un `-p` o `--skills` distinto no cambia nada, y la ayuda lo dice flag por flag.

| Flag | Cuándo aplica | Página de ayuda |
|---|---|---|
| `-e KEY=VALUE`, `--env-file FILE` | la sesión del agente en cada conexión, y se guarda en la sandbox cuando este run la crea | `sbx run` |
| `--cpus N`, `-m SIZE` | en la creación, la memoria usa por defecto la mitad de la memoria del host, entre 512 MiB y 32 GiB | `sbx create` |
| `-p PORT`, `--deny-network HOST` | en la creación, y `-p` se ignora al reconectar | `sbx run` |
| `--skills MODE`, `--static-mcp NAMES`, `--profile NAME` | solo en la creación | `sbx run` |
| `-t IMAGE`, `--pull POLICY` | en la creación, y `--pull` es `always`, `missing` o `never`, default `always` | `sbx run` |
| `-d` | imprime el id de la sandbox y sale sin sesión | `sbx run` |
| `--rm` | elimina la sandbox después de que sale la sesión del agente, nuevo en v0.47.0 | `sbx run` |

El Mac de la grabación le dio a `m101-demo` `cpu 10` y `memory 32 GiB`, el límite superior del clamp de memoria. `--rm` no funciona junto con `--detached` {{rel-sbx v0.47.0}}, porque un run detached no tiene sesión que terminar.

## stop, rm y prune

`sbx stop` conserva la sandbox y termina su microVM. La captura imprime `state preserved` con el comando de reinicio. Las docs listan lo que persiste a través de un stop y un reinicio {{docs-sbx usage}}. Esos son los paquetes instalados, las imágenes de Docker, los cambios de configuración, el historial de comandos y los archivos del workspace que no están en un mount. El daemon también detiene una sandbox por su cuenta. Después de que la captura cerró su última sesión y esperó, `sbx ls` mostró `m101-demo` como `stopped`, y `daemon.log` da la razón.

```listing
title: el daemon detiene una sandbox ociosa
source: capture/out/04-auto-stop.txt
lang: text
note: Cortado a la consulta del log y sus dos líneas. Los timestamps se enmascaran como <ts>.
---
$ grep auto-stop daemon.log | grep m101-demo | tail -2
{"time":"<ts>","level":"INFO","msg":"auto-stop grace period expired, stopping runtime","version":"v0.47.0 0411f50ee4700fe7bd37e6e7e3aced563e850ca9","runtime":"m101-demo"}
{"time":"<ts>","level":"INFO","msg":"auto-stopped runtime after last session disconnected","version":"v0.47.0 0411f50ee4700fe7bd37e6e7e3aced563e850ca9","runtime":"m101-demo"}
```

`sbx run -d` contra una sandbox existente la mantiene corriendo después de que las sesiones se desconectan, hasta que la detienes o la eliminas {{docs-sbx release-notes}}. Un kit puede declarar `com.docker.sandbox/long-running@1` para el mismo efecto, como muestran [las capacidades](#s-com-docker-sandbox-capabilities).

`sbx rm` es lo opuesto a stop. Para una sandbox local detiene la sandbox, elimina sus contenedores y limpia sus worktrees de Git. También borra el estado y los secretos de esa sandbox {{help-sbx sbx rm}}. `--force` salta el prompt y elimina una sandbox con una conexión SSH abierta, y `--all` elimina cada sandbox local.

`sbx prune` elimina solo sandboxes detenidas, porque prune nunca elimina una sandbox en marcha {{help-sbx sbx prune}}. `--filter until=168h` conserva todo lo detenido en la última semana, y una sandbox cuyo tiempo de stop el daemon no puede reportar se deja intacta. `--dry-run --json` muestra ambos conjuntos antes de comprometerte.

```listing
title: un dry run después de un stop
source: capture/out/04-prune-dry-run.json
lang: json
note: No se corta nada. m101-demo seguía en marcha.
---
{
  "would_remove": [
    {
      "name": "m101-demo-2",
      "agent": "shell",
      "stopped_at": "<ts>",
      "workspaces": [
        "$CAPTURE/fixtures/repo"
      ]
    }
  ],
  "skipped_unknown_stop": []
}
```

```listing
title: el prune que termina la parte
source: capture/out/04-prune.txt
lang: text
note: El stop de m101-demo antes del prune se corta.
---
$ sbx prune --force
Deleting sandbox m101-demo...
Sandbox 'm101-demo' removed
Deleting sandbox m101-demo-2...
Sandbox 'm101-demo-2' removed
[exit 0]

$ sbx ls --json
{
  "sandboxes": []
}
[exit 0]
```

Tanto `rm` como `prune` eliminan los secretos del scope de la sandbox, que explica [sbx secret](#s-sbx-secret-set-import-and-set-custom). [La figura](#fig-2-1) pone los verbos en las aristas de una máquina de estados.

```figure
id: fig-2-1
kind: state
title: los cuatro estados de una sandbox local
claim: Una sandbox está ausente, en marcha, detenida o eliminada, y cada verbo sbx de esta sección la mueve por exactamente una arista.
caption: Lee de izquierda a derecha. Las flechas ámbar discontinuas son cambios de estado, los nombres son las dos sandboxes de la captura, y la caja discontinua no tiene ninguna microVM en marcha. De capture/out/04-create.txt, 04-stop.txt, 04-auto-stop.txt y 04-prune.txt.
```

```takeaways
- Nombra cada sandbox con `--name`, para que dos agentes sobre un directorio se mantengan separados.
- Fija memoria, puertos, skills y servidores MCP estáticos en la creación, porque una reconexión los ignora.
- Usa `sbx stop` para conservar el estado y `sbx rm` para borrarlo, y corre `sbx prune --dry-run` primero.
```

Sources: help-sbx sbx run, sbx create, sbx stop, sbx rm, sbx prune (research/sources/help-sbx.md); rel-sbx v0.43.0 and v0.47.0 (research/sources/sbx-releases.md); docs-sbx usage and release-notes (research/sources/docs-sandboxes.md); conflicts C25, S27 (research/conflicts-register.md); capture/out/04-create.txt, 04-workspace.txt, 04-guest.txt, 04-ls.json, 04-second-sandbox.txt, 04-second-sandbox.json, 04-stop.txt, 04-auto-stop.txt, 04-prune-dry-run.json, 04-prune.txt