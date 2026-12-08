# `# syntax=docker/sandbox-kit:3` y kit.yaml

> Un kit v3 es una imagen OCI común cuya anotación del manifiesto lleva un descriptor YAML estricto, que sbx resuelve al crear la sandbox.

Tu equipo quiere que cada sandbox de Codex traiga las mismas tres herramientas, los mismos dos hosts permitidos y las mismas instrucciones. Un kit declara las herramientas, los hosts y las credenciales en un solo archivo, y ese archivo viaja como una imagen.

Al terminar esta sección puedes leer un descriptor v3 línea por línea y decir qué escribe el frontend en la imagen. También puedes distinguir qué comandos lo construyen, lo inspeccionan y lo ejecutan.

## Una imagen, una anotación

**Kit:** una imagen OCI cuya anotación del manifiesto `vnd.docker.sandbox.kit.descriptor` lleva las declaraciones del kit, mientras sus capas llevan el contenido {{kitspec §1}}. Las herramientas estándar pueden tirar un kit, inspeccionarlo y usarlo en `FROM`. Un engine que no lee la anotación lo ejecuta como una imagen común {{kitspec §1}}.

**Workload:** un kit cuyas capas son un root filesystem y cuya config de imagen lleva el comando de lanzamiento. Una composición tiene exactamente uno {{kitspec §1}}.

**Mixin:** un kit cuyas capas son un overlay aplicado sobre el filesystem de un workload, cero o más por composición {{kitspec §1}}. Un tercer `kind`, `set`, existe solo mientras escribes el kit. Al publicar se convierte en `workload` o `mixin` a partir de los kits que lista {{kitspec §4}}.

## El descriptor, línea por línea

El kit de captura escribió un descriptor v3: un workload de shell con una receta inline y una sola concesión de red:

```listing
title: el descriptor v3 que escribió el kit de captura
source: capture/fixtures/kits/hello-kit/kit.yaml
lang: yaml
---
# syntax=docker/sandbox-kit:3
schemaVersion: "3"
kind: workload
displayName: hello-kit
description: A shell workload with one network grant, in the v3 descriptor form.
version: "1.0.0"
licenses: [Apache-2.0]
build: |
  FROM docker/sandbox-templates:shell
  COPY HELLO.md /home/agent/HELLO.md
capabilities:
  - type: com.docker.sandbox/network-policy@2
    config:
      runtime:
        allow:
          - example.com
```

La primera línea del descriptor, `# syntax=docker/sandbox-kit:3`, selecciona el frontend {{kitspec §1.1}}. `schemaVersion` debe ser exactamente la cadena `"3"`, y `kind` es `workload`, `mixin` o `set` {{kitspec §4}}. `displayName`, `description`, `version` y `licenses` son metadatos de display opcionales. No existe el campo `name`, porque la identidad es la referencia con la que se consume un kit {{kitspec §1}}.

El campo `build:` guarda texto plano de Dockerfile {{kitspec §3.2}}. `capabilities` es una lista de entradas con `type` y `config` {{kitspec §7}}. Aquí una entrada `network-policy@2` permite `example.com` en la fase `runtime`, el estado estable del agente {{kitcap network-policy@2}}.

La decodificación es estricta: un campo que el parser no conoce es un error en cualquier parte del documento {{kitspec §1.2}}. La razón es de política. Una clave mal escrita que el parser ignorara sería una política que falta sin ningún aviso {{kitspec §1.2}}. [La figura](#fig-4-1) pone el archivo junto al manifiesto que empujó el build.

```figure
id: fig-4-1
kind: structure
title: un descriptor v3 y el manifiesto de imagen que lo lleva
claim: El frontend copia el descriptor de hello-kit en una anotación del manifiesto, deriva seis anotaciones más de sus campos y registra su propia release en built-by.
caption: Lee de izquierda a derecha. La columna izquierda es el kit.yaml del kit hello, y cada nota dice en qué se convierte esa fila. La columna derecha es el index y el manifiesto arm64 que devolvió el registry local, a partir de las capturas del index y del manifiesto. Las líneas verde azulado son las escrituras del frontend.
```

## Lo que publica el frontend

`docker buildx build ./my-kit -f ./my-kit/my-kit.yaml -t docker.io/<NAMESPACE>/my-kit:1.0.0 --push` construye y publica un kit {{docs-sbx Publish an image}}. El kit de captura lo corrió contra un registry local con un builder `docker-container` (`28-builder.txt`, `28-buildx.txt`), y el registry devolvió este manifiesto:

```listing
title: las anotaciones del manifiesto de hello-kit
source: capture/out/28-manifest.json
lang: json
note: La config, las capas y la mayor parte del descriptor se cortan. El registry guarda el descriptor como una cadena JSON, y el kit de captura lo decodifica y conserva cinco de sus 402 entradas de provides.
---
  "mediaType": "application/vnd.oci.image.manifest.v1+json",
…
  "annotations": {
    "org.opencontainers.image.description": "A shell workload with one network grant, in the v3 descriptor form.",
    "org.opencontainers.image.licenses": "Apache-2.0",
    "org.opencontainers.image.title": "hello-kit",
    "org.opencontainers.image.version": "1.0.0",
    "vnd.docker.sandbox.kit.built-by": "{\"name\":\"docker/sandbox-kit\",\"version\":\"3.0.0-m.8\",\"revision\":\"129be2ff45e8f9463450eb3cf04ddcb52c2b76e5\"}",
    "vnd.docker.sandbox.kit.capabilities": "com.docker.sandbox/network-policy@2",
    "vnd.docker.sandbox.kit.descriptor": {
      "schemaVersion": "3",
…
      "provides": [
        "deb/adduser@3.153",
…
        "... 397 more derived provides entries"
      ],
…
    "vnd.docker.sandbox.kit.schema-version": "3"
```

La anotación del descriptor guarda el descriptor publicado como JSON compacto {{kitspec §9.3}}, con el texto de `build:` conservado. Para un workload, el frontend también lee la base de datos de paquetes y agrega una entrada `deb/` por cada paquete instalado {{kitspec §9.6}}. `schema-version` y `capabilities` repiten dos campos, y las keys `org.opencontainers.image.*` copian los campos de display {{kitspec §9.3}}. El build preparó las fuentes en `/usr/share/sandbox/kit/kit`, después del stem de `kit.yaml` {{kitspec §10}}.

## Qué comandos aceptan un kit v3

El conflicto [C13](#s-ref-sources-and-the-conflicts-register) pregunta qué generación acepta cada comando, y las capturas lo resuelven:

```listing
title: la herramienta v2 rechaza el directorio v3
source: capture/out/13-kit-v3-validate.txt
lang: text
---
$ sbx kit validate ./fixtures/kits/hello-kit
error: kit ./fixtures/kits/hello-kit is a v3 source kit and this load path has no kit builder configured; artifact validation failed
[exit 1]
```

```listing
title: inspect construye un v3 de fuente con el daemon Docker del host
source: capture/out/13-kit-v3-inspect.txt
lang: text
note: El enlace de documentación al final del error se corta. 28-kit-inspect-source.txt repite el mismo error.
---
$ sbx kit inspect ./fixtures/kits/hello-kit --json
   → build kit ./fixtures/kits/hello-kit (sbx-kit-src:kit-<id>)
error: build kit ./fixtures/kits/hello-kit: exit status 1 ERROR: failed to build: OCI exporter is not supported for the docker driver. Switch to a different driver, or turn on the containerd image store, and try again. …
[exit 1]
```

El veredicto: `sbx kit validate`, `pack`, `push` y `pull` son herramienta v1 y v2. `pack` también rechazó el directorio, por falta de un `spec.yaml` (`13-kit-v3-pack.txt`). La documentación coincide: usa Buildx para kits v3, porque `sbx kit pack`, `push` y `pull` son para kits v1 y v2 {{docs-sbx Publish an image}}.

Un kit v3 se consume con `sbx run` y `--kit`, ya que `sbx run` y `sbx create` aceptan una referencia a un kit en el lugar del nombre del agente {{rel-sbx v0.42.0}}. El hello-kit empujado nunca llegó a una sandbox, porque `kit.allowedSources` usa por defecto `["docker.io/"]` ([C40](#s-ref-sources-and-the-conflicts-register), `02-settings.txt`) {{rel-sbx v0.34.0}}:

```listing
title: sbx rechaza un kit de fuera de docker.io
source: capture/out/28-run-kit.txt
lang: text
note: El consejo después del valor de la lista de permitidos y la segunda sugerencia se cortan. 28-kit-inspect.txt muestra el mismo rechazo para sbx kit inspect.
---
$ sbx create localhost:15000/m101/hello-kit:v1 fixtures/repo-kit --name m101-v3
error: resolve kits: kit "localhost:15000/m101/hello-kit:v1": kit "localhost:15000/m101/hello-kit:v1" cannot be installed — its source is not in your allowlist; current kit.allowedSources: docker.io/; …
  try: sbx settings set kit.allowedSources '["docker.io/","localhost:15000/m101/"]'
…
[exit 1]
```

El kit de captura nunca cambia `sbx settings`, así que ninguna captura muestra a sbx ejecutando un kit v3. Dos reglas limitan la mezcla. Una sandbox no puede combinar kits v3 con kits v1 o v2 {{docs-sbx Version compatibility}}. Los nombres de agente integrados, como `claude` y `codex`, seleccionan kits v2 {{docs-sbx Version compatibility}}. Docker publica sus workloads v3 como `docker/sbx-kit-*`, como `docker.io/docker/sbx-kit-codex:0.155.1` {{docs-sbx Run a kit}}.

## Dónde se contradicen el run y las páginas

Cinco resultados del run contradicen la especificación o la documentación, y las filas [C113 a C117](#s-ref-sources-and-the-conflicts-register) del registro las cubren. La tabla imprime ambas partes:

| Dice la página | Muestra la captura | Archivos |
|---|---|---|
| `docker buildx build -f kit.yaml --push` publica el kit {{docs-sbx Publish an image}} | el driver `docker` default de Desktop 4.94.0 empujó un manifiesto de esquema Docker 2 sin anotaciones | `28-buildx-docker-driver.txt`, `28-manifest-docker-driver.json` |
| el frontend copia las cuatro al index de la imagen siempre que el export produzca uno {{kitspec §9.3}} | el index trae un manifiesto de attestation y sin anotaciones, y el manifiesto arm64 lleva las ocho | `28-index.json`, `28-manifest.json` |
| el `docker/sandbox-kit:3` flotante nunca se mueve en un milestone (el README de la especificación) | `:3` resolvió al milestone `3.0.0-m.8` del 2026-10-02 | `28-buildx.txt` |
| durante el desarrollo, `sbx` toma un directorio de fuentes local en su lugar {{docs-sbx Publish an image}} | `sbx kit inspect` del directorio falló: el OCI exporter no está soportado para el driver `docker` | `13-kit-v3-inspect.txt`, `28-kit-inspect-source.txt` |
| los builds en formato de fuente corren en una sandbox de builder compartida llamada `sbx-kit-builder` {{help-sbx sbx kit builder}} | ese build corrió en el daemon Docker del host, y el estado del builder registrado después dice "not created" | `13-kit-v3-inspect.txt`, `13-kit-builder-status.txt` |

Una imagen sin la anotación del descriptor no es un kit para ningún consumidor {{kitspec §10}}, así que construye con un builder `docker-container`. Un consumidor que no encuentra anotación en el index lee el manifiesto de la plataforma {{kitspec §9.3}}. La especificación se llama a sí misma experimental, con una versión final apuntada a Q4 2026.

El tamaño default de un volumen de kit sigue en disputa ([C12](#s-ref-sources-and-the-conflicts-register)). Las notas de v0.39.0 dicen 512 MB {{rel-sbx v0.39.0}}, las notas de investigación dicen 20 GiB, y este manual imprime ambas. `kit-tck validate` juzga un artefacto publicado, `kit-tck inspect` lo vuelve a leer, y este manual no corrió ninguno de los dos. [La sección 7.4](#s-kit-tck-diagnose-and-the-claims-this-manual-checked) lista en cambio las afirmaciones que sí verificó.

```takeaways
- Empieza todo descriptor v3 con la línea de syntax y `schemaVersion: "3"`, y escribe las capabilities como lista.
- Construye kits v3 con un builder `docker-container`, porque el driver `docker` default descarta las anotaciones.
- Agrega el prefijo del registry a `kit.allowedSources` antes de correr un kit de fuera de Docker Hub.
- Ejecuta un workload v3 por su referencia, agrega mixins v3 con `--kit` y nunca mezcles generaciones.
```

Sources: kitspec §1, §1.1, §1.2, §3.2, §4, §7, §9.3, §9.6, §10 (research/sources/SPEC-v3-at-v3.0.0-m.8.md); kitcap network-policy@2 (research/sources/kit-capabilities.md); research/sources/kit-spec-extras.md (README and RELEASES.md of docker/sandbox-kit-spec, for the frontend tag and the milestone dates); docs-sbx Kits, Use kits, Build and distribute kits (research/sources/docs-sandboxes.md); help-sbx sbx kit builder (research/sources/help-sbx.md); rel-sbx v0.34.0, v0.39.0, v0.42.0 (research/sources/sbx-releases.md); research/conflicts-register.md rows C12, C13, C40, and C113 to C117; capture/README.md (the findings of K28); capture/fixtures/kits/hello-kit/kit.yaml; capture/out/02-settings.txt, 13-kit-v3-validate.txt, 13-kit-v3-pack.txt, 13-kit-v3-inspect.txt, 13-kit-builder-status.txt, 28-builder.txt, 28-buildx.txt, 28-buildx-docker-driver.txt, 28-manifest.json, 28-manifest-docker-driver.json, 28-index.json, 28-kit-inspect-source.txt, 28-kit-inspect.txt, 28-run-kit.txt