# `sbx kit pack`, `sbx kit push --sign` y `sbx kit verify`

> Los comandos `sbx kit` empaquetan, firman, empujan, verifican y muestran la procedencia de artefactos v1 y v2, y `kit add` agrega un mixin a una sandbox en marcha.

Escribiste un mixin v2 que instala `tree` y deja un `HELLO.md` en el workspace. Un colega lo quiere sin clonar tu repositorio, y tu equipo de seguridad quiere saber quién lo firmó. Los comandos `sbx kit` cubren ambas cosas, mientras el kit sea v1 o v2.

Al terminar esta sección puedes validar y empaquetar un kit v2, y describir qué le adjunta `push --sign` al manifiesto. También puedes verificar una firma y agregar un mixin a una sandbox en marcha.

## spec.yaml y files/

**Mixin (v2):** un directorio con un `spec.yaml` cuyo `schemaVersion` es `"2"` y `kind` es `mixin`, más un árbol `files/` opcional {{docs-sbx Use existing kits}}. El kit de captura escribió uno:

```listing
title: el mixin v2 que escribió el kit de captura
source: capture/fixtures/kits/hello-mixin/spec.yaml
lang: yaml
---
schemaVersion: "2"
kind: mixin
name: hello-mixin
description: Installs tree and adds a greeting file to the workspace.
setup:
  install:
    - command: apt-get update && apt-get install -y tree
      user: "0"
      description: Install tree
permissions:
  network:
    allow:
      - example.com
```

`files/workspace/HELLO.md` guarda una línea, y `sbx kit inspect` la reporta como archivo de workspace en modo 420 ([la captura](manuals/docker-sandboxes-101/capture/out/12-inspect.json)). La gramática v2 es la que usan los agentes integrados, y su texto normativo vive en `SPEC-v2.md` de `docker/sbx-kits-contrib` {{docs-sbx Top-level fields}}.

## validate y pack

`sbx kit validate REFERENCE` acepta un directorio, un ZIP o una referencia git, y `--json` reporta un veredicto y advertencias {{help-sbx sbx kit validate}}:

```listing
title: validate y después pack
source: capture/out/12-validate.json
lang: json
---
{
  "reference": "./fixtures/kits/hello-mixin",
  "kind": "directory",
  "valid": true,
  "warnings": []
}
```

```listing
title: el ZIP que escribió pack
source: capture/out/12-pack.txt
lang: text
---
$ sbx kit pack ./fixtures/kits/hello-mixin -o $CAPTURE/work/hello-mixin.zip
Packed artifact to $CAPTURE/work/hello-mixin.zip
[exit 0]

$ zip listing of work/hello-mixin.zip (size, name)
       0  files/
       0  files/workspace/
      22  files/workspace/HELLO.md
     297  spec.yaml
```

En `pack`, el directorio debe traer un `spec.yaml` válido y puede traer un directorio `files/` {{help-sbx sbx kit pack}}. El mismo ZIP valida con `kind: "zip"` ([la captura](manuals/docker-sandboxes-101/capture/out/12-validate-zip.json)). Un directorio v3 falla ambos comandos, como mostró [la sección del descriptor](#s-syntax-docker-sandbox-kit-3-and-kit-yaml). [La figura](#fig-4-3) dibuja todo el camino, con las etapas que el kit de captura no ejecutó en cajas discontinuas.

```figure
id: fig-4-3
kind: flow
title: de spec.yaml a un artefacto firmado y dentro de una sandbox
claim: Un kit v2 se valida y se empaqueta en el host, se firma y se empuja con dos referrers, se verifica desde el registry y se consume con create o kit add.
caption: Lee fila por fila. Las cajas sólidas vienen de las capturas de validate, pack, run y kit-add. Las cajas discontinuas siguen el texto de ayuda de sbx kit sign, push, verify y provenance, que no se ejecutaron.
```

## sign, push --sign y pull

El kit de captura no ejecutó ninguno de estos tres, porque no tiene registry ni identidad de firma. La fuente es el texto de ayuda. `sbx kit sign` es keyless por defecto, con un token OIDC del proveedor de CI o un inicio de sesión en el navegador. Nunca lee un token de `SIGSTORE_ID_TOKEN`, así que un proceso que pueda fijar una variable de entorno no puede elegir el token {{help-sbx sbx kit sign}}. Con `--key` firma con una llave privada PEM sin cifrar. Para un directorio local, escribe un bundle de firma detached en `kit.sig.bundle` junto a `spec.yaml` {{help-sbx sbx kit sign}}.

`sbx kit push DIRECTORY REFERENCE` elige la forma del artefacto según `schemaVersion`: un ZIP para `"1"`, una capa tar+gzip con el spec en el blob de config para `"2"` {{help-sbx sbx kit push}}. Con `--sign`, el push firma el manifiesto y adjunta el bundle de Sigstore al kit como referrer OCI {{help-sbx sbx kit push}}. Cada push también adjunta una attestation de procedencia SLSA como referrer OCI {{help-sbx sbx kit push}}, y esa procedencia se firma solo con `--sign` {{help-sbx sbx kit push}}. `--tlog-upload=false` mantiene un kit privado fuera del log de Rekor. En `pull`, el registry debe soportar HTTPS {{help-sbx sbx kit pull}}.

El mismo comando firma por referencia una imagen v3 publicada. Un kit v3 que compartas como directorio de fuentes o como referencia Git no se puede firmar {{docs-sbx Sign and verify kits}}.

## verify, provenance y los settings que admiten un kit

`sbx kit verify` toma `--key PUB` para una llave, o `--certificate-identity` con `--certificate-oidc-issuer` para una firma keyless. `--insecure-ignore-tlog` acepta una firma keyless privada, y la flag no cambia nada en una verificación con llave {{help-sbx sbx kit verify}}. `sbx kit provenance REFERENCE` imprime la attestation, y la reporta como `VERIFIED` solo cuando verifica y su sujeto coincide con el digest del kit {{help-sbx sbx kit provenance}}.

Seis settings deciden qué acepta una sandbox, todos en su default en el host de la grabación:

```listing
title: los settings de kit en sus defaults
source: capture/out/02-settings.txt
lang: text
note: La columna de descripción se corta.
---
kit.allowExtractedAgents             true                               bool     default             Admit the pinned kit references that replace fo…
kit.allowLocalKits                   true                               bool     default             Allow installing kits from local directories or…
kit.allowedSources                   ["docker.io/"]                     json     default             JSON array of allowed kit source prefixes (e.g.…
kit.ignoreTransparencyLog            false                              bool     default             Verify keyless kit signatures without requiring…
kit.requireSignature                 false                              bool     default             Require a valid signature from a trusted signer…
kit.trustedSigners                   [{"identityRegexp":"^.*@docker\…   json     default             JSON array of trusted signer policies (key-base…
```

Cuando `kit.requireSignature` es `true`, `sbx` rechaza kits sin firmar, firmas que no coinciden con `kit.trustedSigners` y kits ZIP {{docs-sbx Require signed kits}}. La política `kit.trustedSigners` default confía en identidades de empleados de Docker que terminan en `@docker.com`, atestiguadas por el issuer de Google {{docs-sbx kit.trustedSigners}}. [La tabla de settings](#s-ref-settings-keys-environment-variables-and-paths) lista la variable de entorno de cada key.

## kit add y el builder

`sbx kit add SANDBOX REFERENCE` recrea el contenedor con el mixin agregado, y conserva los volúmenes que poseen los kits, como el estado de sesión del agente, a través del cambio {{help-sbx sbx kit add}}. La captura muestra el caso aceptado y el rechazado:

```listing
title: kit add acepta env-mixin y rechaza hello-mixin
source: capture/out/12-kit-add.txt
lang: text
---
$ sbx kit add m101-demo ./fixtures/kits/env-mixin
Recreating sandbox "m101-demo" to apply augmented kit list...
  Swap container m101-demo-swap-<id> started (id=<sha256>).
Kit "env-mixin" added to sandbox "m101-demo"
[exit 0]

$ sbx exec m101-demo sh -c 'env | grep M101_FROM_KIT'
M101_FROM_KIT=yes
[exit 0]
```

```listing
title: se rechaza un mixin con files
source: capture/out/12-kit-add-files.txt
lang: text
---
$ sbx kit add m101-demo ./fixtures/kits/hello-mixin
error: kit "hello-mixin" declares files, which the kit-add recreate flow does not yet apply; recreate the sandbox from scratch via `sbx rm` + `sbx create --kit` to use this kit
[exit 1]
```

Las sandboxes creadas antes de la etiqueta que informa del recreate se rechazan con un error {{help-sbx sbx kit add}}, y `long-running@1` no se puede agregar de esta forma {{rel-sbx v0.47.0}}. `sbx create shell --kit ./fixtures/kits/hello-mixin` aplicó el mismo mixin completo: un comando de instalación, un archivo de workspace y una regla de allow ([las capturas](manuals/docker-sandboxes-101/capture/out)).

Los builds en formato de fuente de kits v3 corren en una sandbox de builder compartida llamada `sbx-kit-builder`, que `sbx` crea en el primer uso {{help-sbx sbx kit builder}}. `sbx kit builder status` la reporta, y `history` delega en `docker buildx history`:

```listing
title: el builder antes de cualquier build
source: capture/out/13-kit-builder-status.txt
lang: text
---
$ sbx kit builder status
Builder:      not created (the first source-form kit build creates it)
Builder kit:  docker.io/docker/sbx-kit-builder:1
Kit registry: 127.0.0.1:5411 — reachable
[exit 0]
```

```takeaways
- Corre `sbx kit validate` antes de `pack` o `push`, con los mismos valores de `--kit-arg` que usarás en create.
- Empuja con `--sign`, y verifica con la llave o la identidad y el issuer que esperas.
- Fija `kit.trustedSigners` antes de `kit.requireSignature`, o solo pasan las identidades propias de Docker.
- Usa `sbx kit add` para variables, comandos y allows, y recrea para un mixin que declare files.
```

Sources: help-sbx sbx kit add, builder, pack, provenance, pull, push, sign, validate, verify (research/sources/help-sbx.md); docs-sbx Kits v2, Build and distribute kits, kit settings (research/sources/docs-sandboxes.md); rel-sbx v0.47.0 (research/sources/sbx-releases.md); research/conflicts-register.md row C13; capture/fixtures/kits/hello-mixin/spec.yaml, capture/fixtures/kits/env-mixin/spec.yaml; capture/out/02-settings.txt, 12-inspect.json, 12-validate.json, 12-validate-zip.json, 12-pack.txt, 12-run-kit.txt, 12-policy-kit.txt, 12-kit-add.txt, 12-kit-add-files.txt, 13-kit-builder-status.txt