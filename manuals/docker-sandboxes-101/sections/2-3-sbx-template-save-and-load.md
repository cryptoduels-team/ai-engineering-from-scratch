# sbx template save y sbx template load

> Una plantilla es un snapshot en el almacén de imágenes del runtime de sandboxes, que se reutiliza con `--pull never -t TAG`, se exporta como un tar y se carga en otro host.

Pasaste una hora dentro de `m101-demo` instalando una toolchain, y mañana una segunda sandbox necesita las mismas herramientas sin esa hora. La captura deja un archivo marcador en `/opt/marker-from-demo`, guarda la sandbox como `m101-tpl:v1` y crea `m101-from-tpl` desde ella. Al terminar esta sección puedes guardar una plantilla, iniciar una sandbox desde ella y llevarla a otro host como un tar.

## Qué guarda una plantilla

**Plantilla:** un snapshot guardado del sistema de archivos de contenedores de una sandbox, almacenado como imagen. Creas sandboxes nuevas desde ella con `sbx run --pull never -t TAG AGENT [WORKSPACE]` {{help-sbx sbx template}}. Las docs trazan la línea entre imagen y kit. Una plantilla guarda contenido de imagen, y el agent kit sigue aportando las configuraciones del runtime, como credenciales y reglas de red {{docs-sbx Saving a sandbox as a template}}. Los sistemas de archivos montados no están en ella, porque una plantilla guardada no es un respaldo de toda la sandbox {{docs-sbx Saving a sandbox as a template}}.

Eso excluye los workspaces del host y el almacén de Docker en `/var/lib/docker`. Todo lo demás en el sistema de archivos del contenedor sí está en ella, incluida cualquier clave que un agente escriba en un archivo. Mejor guarda las credenciales en [sbx secret](#s-sbx-secret-set-import-and-set-custom) y en el proxy. Los archivos de configuración del agente, como `/home/agent/.claude/settings.json`, se escriben de nuevo cada vez que se crea una sandbox {{docs-sbx Limitations}}, así que un cambio ahí tampoco sobrevive.

Cada agente integrado arranca desde `docker/sandbox-templates:<variant>`, y `m101-demo` trajo `docker/sandbox-templates:shell-docker`. Una variante con sufijo `-docker` incluye Docker Engine, así que puedes compilar y ejecutar contenedores dentro de la sandbox {{docs-sbx Choose a template}}. Por eso `docker version` responde dentro de `m101-demo`. Con `platform.images.useDHI` activado, la plantilla por defecto `docker/sandbox-templates:claude-code-docker` cambia a `dhi/sbx-templates:claude-code-docker` {{docs-sbx platform.images.useDHI}}, y el tag se mantiene igual.

## sbx template save

`sbx template save SANDBOX TAG` necesita una sandbox detenida. La captura lo intenta en `m101-demo` en marcha, lee `cannot save a running sandbox`, la detiene y guarda `m101-tpl:v1`. La imagen va al almacén de imágenes del runtime de sandboxes {{help-sbx sbx template save}}. Ese almacén es separado del almacén de imágenes del daemon de Docker en el host {{docs-sbx Load a template}}. El `docker sandbox save` del plugin de 2025 cargaba la imagen en el daemon del host por defecto, y `--output` era la vía hacia un archivo, como registra [el conflicto C32](#s-ref-sources-and-the-conflicts-register).

```listing
title: un guardado rechazado, una detención y un guardado
source: capture/out/07-template-save.txt
lang: text
note: El exec que crea el archivo marcador se corta. El directorio de la captura se enmascara como $CAPTURE.
---
$ sbx template save m101-demo m101-tpl:v1 --output $CAPTURE/work/m101-tpl.tar
Sandbox m101-demo is running and must be stopped before saving. Stop it now? (y/N): error: cannot save a running sandbox; stop it first with:
  try: sbx stop m101-demo
[exit 1]

$ sbx stop m101-demo
Sandbox 'm101-demo' stopped; state preserved. Restart with: sbx run --name m101-demo
[exit 0]

$ sbx template save m101-demo m101-tpl:v1 --output $CAPTURE/work/m101-tpl.tar
Snapshotting image in sandbox ...
Exporting image to $CAPTURE/work/m101-tpl.tar ...
Exported to $CAPTURE/work/m101-tpl.tar

Save complete. To use the image as a template:
    sbx run --pull never -t docker.io/library/m101-tpl:v1 AGENT [WORKSPACE]
[exit 0]
```

`sbx template ls --json` lista entonces tres imágenes: la base `docker.io/docker/sandbox-templates:shell-docker`, la nueva `docker.io/library/m101-tpl:v1` con flavor `shell`, y `docker.io/sandboxes-swap/m101-demo:bf19e491`. La última es una imagen que el runtime conserva para la sandbox detenida, y desaparece cuando se elimina toda sandbox. Cada registro tiene `id`, `repository`, `tag`, `flavor`, `created_at` y `size`, y la captura enmascara el id, así que este manual no afirma su formato.

```listing
title: la plantilla en el almacén de imágenes
source: capture/out/07-template-ls.json
lang: json
note: Cortado al registro de m101-tpl:v1.
---
{
  "images": [
    …
    {
      "id": "<id>",
      "repository": "docker.io/library/m101-tpl",
      "tag": "v1",
      "flavor": "shell",
      "created_at": "<ts>",
      "size": "<n>"
    },
    …
  ]
}
```

## Reutilizar con --pull never -t

Reutilizar es `sbx run --pull never -t TAG AGENT [WORKSPACE]`, y el help explica la flag: `--pull never` usa la imagen guardada y no intenta un registry {{help-sbx sbx template save}}. La captura usa `sbx create --pull never -t m101-tpl:v1 shell --name m101-from-tpl`, lee `Checking image` en lugar de `Pulling image`, y encuentra `/opt/marker-from-demo` dentro de la sandbox nueva. Nombra el agente para el que se construyó la plantilla. Un run de plantilla de Claude con `codex` imprime una advertencia de que la sandbox puede no funcionar correctamente {{docs-sbx Limitations}}.

```listing
title: una sandbox desde la plantilla, con el archivo marcador
source: capture/out/07-template-run.txt
lang: text
note: El sbx ls entre los dos comandos se corta.
---
$ sbx create --pull never -t m101-tpl:v1 shell --name m101-from-tpl

sandbox    m101-from-tpl
agent      shell
workspace  none · no workspace bind mount
image      m101-tpl:v1
cpu        10
memory     32 GiB

Checking image
✓ Image ready
✓ Created sandbox m101-from-tpl
…
$ sbx exec m101-from-tpl sh -c 'ls -l /opt/marker-from-demo'
-rw-r--r-- 1 root root 0 <date> /opt/marker-from-demo
[exit 0]
```

`sbx template inspect` funciona solo en la nube en v1, y necesita `--cloud` {{help-sbx sbx template inspect}}. El intento local en la captura sale con 1 y una pista para ejecutar `docker image inspect -- m101-tpl:v1`. Ese comando lee el almacén del daemon del host, que el runtime no comparte, así que usa `sbx template ls` para una plantilla local. `sbx template rm m101-tpl:v1 --force` imprime `Removed: m101-tpl:v1`, y `sbx reset` también limpia las imágenes en caché.

## Exportar y cargar

`--output FILE` en el guardado también escribe un tar. `work/m101-tpl.tar` tiene 24 entradas y empieza con `blobs/sha256/`, el layout de una imagen OCI. En el otro host, `sbx template load FILE` carga la imagen desde el archivo tar al almacén de imágenes del runtime de sandboxes {{help-sbx sbx template load}}, y `sbx run --pull never -t m101-tpl:v1 shell` arranca desde ella. La captura no cargó el tar en una segunda máquina, así que [la figura](#fig-2-2) dibuja ese paso desde el help text. La misma ruta importa una imagen que compilaste tú mismo: `docker image save` escribe el tar, y `sbx template load` lo importa. Así, ningún registry necesita servir la imagen cuando se crea la sandbox {{docs-sbx Load a template}}.

```figure
id: fig-2-2
kind: flow
title: de una sandbox detenida a una plantilla, un tar y una sandbox nueva
claim: Una plantilla se mueve desde una sandbox detenida al almacén de imágenes del runtime, sale como un tar y entra en una sandbox nueva con --pull never -t.
caption: Lee de izquierda a derecha y luego hacia abajo. Las flechas teal sólidas son escrituras durables en un almacén o un archivo. La flecha ink sólida es la llamada create, y la flecha olive discontinua es una copia que haces fuera de sbx. Los pasos sólidos vienen de las capturas de la plantilla. La carga en otro host no está registrada y sigue el help text de sbx template load.
```

En la nube, `sbx --cloud template load FILE NAME` necesita `--cpus` y `--memory-mib` que juntos nombran una forma facturable {{help-sbx sbx template load}}. Las formas van de micro, 1 vCPU y 2048 MiB, a xl, 16 vCPU y 32768 MiB. `--capture-mode all` agrega memoria y un checkpoint de la microVM a la captura de disco. El Tier C no se registró, así que este manual no muestra ningún listing de nube, y [sbx --cloud](#s-sbx-cloud-run-move-and-ttl) cita el help text en su lugar.

```takeaways
- Detén la sandbox y luego ejecuta `sbx template save SANDBOX TAG --output FILE`.
- Arranca desde una plantilla con `--pull never -t TAG` y el agente para el que se construyó la plantilla.
- Guarda los secretos en `sbx secret set`, porque una plantilla copia cada archivo del sistema de archivos del contenedor.
- Carga un tar con `sbx template load`, ya que el almacén del runtime es separado del daemon del host.
```

Sources: help-sbx sbx template, sbx template save, sbx template load, sbx template inspect, sbx template rm (research/sources/help-sbx.md); docs-sbx usage, Saving a sandbox as a template, Load a template, Template caching, Choose a template, platform.images.useDHI (research/sources/docs-sandboxes.md); conflict C32 (research/conflicts-register.md); capture/out/04-create.txt, 04-guest.txt, 07-template-save.txt, 07-template-ls.json, 07-template-ls.txt, 07-template-run.txt, 07-template-inspect.txt, 07-template-rm.txt, 07-template-tar-head.txt, 99-final-state.txt