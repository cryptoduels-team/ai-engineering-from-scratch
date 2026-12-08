# sbx settings list

> Cada configuración tiene un valor por defecto, una fuente, un override de usuario y una flag de reinicio; algunas tienen un alias de entorno, y `sbx settings list --json` es la única lista completa.

Tu empresa enruta cada conexión por un proxy, y tu primer `sbx run` no puede traer una plantilla. La solución es una configuración, `proxy`. Las preguntas son dónde fijarla, si el daemon debe reiniciarse y qué valor gana cuando una variable de entorno discrepa. Al terminar esta sección puedes leer un registro de `sbx settings list --json`, cambiar una configuración y saber cuándo se necesita `sbx daemon restart`.

## Un registro

**Configuración:** una clave como `proxy` con un tipo, un valor por defecto, un valor evaluado y una fuente. `sbx settings list --json` imprimió 31 registros en el Mac de la grabación, cada uno con `key`, `type`, `default`, `value`, `source` y `description`, y algunos con `env_var` o `requires_restart`. La fuente es uno de tres valores: `default`, `envvar` u `override` {{help-sbx sbx settings list}}. El tipo es `bool`, `int`, `float`, `string` o `json`, y `sbx settings set KEY VALUE` analiza el valor por ese tipo {{help-sbx sbx settings set}}. Trece de las 31 claves no tienen `env_var`, entre ellas `proxy`, `mcp.forceLocalGateway` y `skills.defaultMode`, así que el entorno no puede fijarlas y solo un override puede.

```listing
title: cinco de los 31 registros
source: capture/out/02-settings.json
lang: json
note: Cortado a kit.trustedSigners, proxy, proxy.sandbox, skills.defaultMode y ssh.defaultAgent, en el orden que los tiene el archivo.
---
[
  …
  {
    "default": [
      {
        "identityRegexp": "^.*@docker\\.com$",
        "issuer": "https://accounts.google.com"
      }
    ],
    "description": "JSON array of trusted signer policies (key-based {\"key\":path} or keyless {\"issuer\":...,\"identity\":...}). Defaults to Docker employee identities (*@docker.com via https://accounts.google.com).",
    "env_var": "DOCKER_SANDBOXES_KIT_TRUSTED_SIGNERS",
    "key": "kit.trustedSigners",
    "source": "default",
    "type": "json",
    …
  },
  …
  {
    "default": "",
    "description": "Upstream proxy for sandbox, daemon, and supported CLI host egress (URL, PAC source, \"system\", or \"direct\"; empty = automatic: HTTP(S)_PROXY if set, otherwise the host OS proxy).",
    "key": "proxy",
    "requires_restart": true,
    "source": "default",
    "type": "string",
    "value": ""
  },
  …
  {
    "default": "",
    "description": "Upstream proxy for sandbox egress only (overrides proxy).",
    "env_var": "DOCKER_SANDBOXES_PROXY",
    "key": "proxy.sandbox",
    "requires_restart": true,
    "source": "default",
    "type": "string",
    "value": ""
  },
  …
  {
    "default": "readonly",
    "description": "Default for an omitted --skills flag or sbx.yaml `skills:` key: \"off\", \"readonly\", or \"readwrite\". Applies to sandboxes created after the change; existing sandboxes' mounts are never retroactively changed.",
    "key": "skills.defaultMode",
    "source": "default",
    "type": "string",
    "value": "readonly"
  },
  …
  {
    "default": "shell",
    "description": "Built-in agent used for SSH auto-created sandboxes.",
    "env_var": "DOCKER_SANDBOXES_SSH_DEFAULT_AGENT",
    "key": "ssh.defaultAgent",
    "requires_restart": true,
    "source": "default",
    "type": "string",
    "value": "shell"
  },
  …
]
```

El registro de `proxy` muestra la forma de un valor. Acepta una URL, una fuente PAC, `system` o `direct`, y una cadena vacía significa automático: `HTTP(S)_PROXY` si está definida, si no el proxy del sistema operativo del host. `proxy.sandbox` lo estrecha solo al egreso de la sandbox, y es la que tiene un alias de entorno, `DOCKER_SANDBOXES_PROXY`.

## Precedencia y reinicio

Una variable de entorno gana sobre un override de usuario {{help-sbx sbx settings set}}, así que un `DOCKER_SANDBOXES_PROXY` exportado le gana a `sbx settings set proxy.sandbox`. Por encima de ambos está la organización. Las restricciones del administrador también se aplican a los overrides guardados, y el daemon rechaza un valor que entre en conflicto con ellas {{help-sbx sbx settings set}}. `sbx settings unset KEY` elimina el override, y la política del administrador sigue en efecto {{help-sbx sbx settings unset}}. Después de eso, el valor viene de la variable de entorno, un valor por defecto remoto o el por defecto integrado {{help-sbx sbx settings unset}}. El valor por defecto remoto es un cuarto origen que la columna SOURCE no nombra.

La mayoría de los cambios surten efecto en unos cinco segundos {{help-sbx sbx settings}}, y el resto necesitan `sbx daemon restart`. La tabla los marca en su columna RESTART, y su pie dice quién necesita el reinicio.

```listing
title: las dos notas bajo la tabla de configuraciones
source: capture/out/02-settings.txt
lang: text
note: Cortado a las dos líneas después de la tabla.
---
Some fields were truncated; use --no-trunc or --json to see them in full.

RESTART=yes: existing daemon-side consumers require `sbx daemon restart`. Supported CLI clients and new sandboxes use their current proxy settings immediately.
```

Quince claves llevan `"requires_restart": true` en el Mac de la grabación: las cuatro claves `proxy*`, las tres claves `no_proxy*`, las seis claves `ssh.*`, `tls.allowNegativeSerial` y `mcp.forceLocalGateway`. Las otras dieciséis aplican dentro de los cinco segundos. Algunas de ellas, como `skills.defaultMode` y `sandbox.disk.dockerVolume`, dicen en su descripción que solo las sandboxes creadas después del cambio ven el valor nuevo.

## Dónde discrepan la CLI y las docs

La página de configuraciones de las docs y la CLI listan claves distintas, y [la tabla de configuraciones](#s-ref-settings-keys-environment-variables-and-paths) imprime solo las claves que devolvió la CLI. Cuatro claves están en la CLI y no en las docs: `ssh.autoCreate`, `ssh.defaultAgent` con valor por defecto `shell`, `ssh.defaultTemplate` y `ssh.workspaceRoot`, como registra [el conflicto C20](#s-ref-sources-and-the-conflicts-register). Cuatro claves están en las docs y no en la salida de la CLI: `feature.model`, `feature.sandbox-gpu`, `feature.udp-egress` y `diagnostics.autoUploadErrorCooldownInDays`, como registra [el conflicto C19](#s-ref-sources-and-the-conflicts-register). La última tiene un valor por defecto documentado de 1 {{docs-sbx diagnostics.autoUploadErrorCooldownInDays}}. La captura ejecutó `sbx settings get` solo en `skills.defaultMode` y `kit.allowedSources`, así que lo que `get` responde para una clave `feature.*` está abierto.

Un valor por defecto discrepa. Las docs te dicen que ejecutes `sbx settings set platform.allowExperimentalFeatures true` antes de `feature.model` {{docs-sbx Enable model selection}}, lo que implica `false`. La captura imprime `true` con fuente `default`, como registra [el conflicto C18](#s-ref-sources-and-the-conflicts-register).

```listing
title: la flag experimental como la reporta la CLI
source: capture/out/02-settings-experimental.json
lang: json
note: No se corta nada.
---
{
  "default": true,
  "description": "Allow experimental features.",
  "env_var": "DOCKER_SANDBOXES_ALLOW_EXPERIMENTAL_FEATURES",
  "key": "platform.allowExperimentalFeatures",
  "source": "default",
  "type": "bool",
  "value": true
}
```

La misma brecha cubre comandos. La descripción de `model.providers` nombra `sbx run --model <model> --provider <id>`, y las docs muestran `sbx run --name <SANDBOX_NAME> --model <MODEL_NAME> --provider <PROVIDER_ID>` {{docs-sbx configuration/models}}, pero `sbx run --help` en v0.47.0 no lista ninguna de las dos flags. El help text de los secretos menciona mounts que agregas después con `sbx mount` {{help-sbx sbx secret set}}, y el árbol de help no tiene página de `sbx mount`. `sbx ssh proxy`, `sbx policy approval` y `--usb` se nombran en las fuentes que lista [el conflicto C16](#s-ref-sources-and-the-conflicts-register), y ninguno tiene página de help tampoco. Este manual documenta lo que imprime `--help`, y [la tabla de comandos](#s-ref-sbx-commands) es esa lista.

## Los valores por defecto del kit

Seis claves `kit.*` deciden qué kits acepta una sandbox, y las seis imprimen `default` como su fuente. `kit.allowedSources` es `["docker.io/"]`, y `kit.allowLocalKits` y `kit.allowExtractedAgents` son `true`. `kit.requireSignature` y `kit.ignoreTransparencyLog` son `false`, y `kit.trustedSigners` confía en cualquier identidad `@docker.com` a través de `https://accounts.google.com`. [La firma de kits](#s-sbx-kit-pack-push-sign-and-verify) muestra qué hace una comprobación de firma con ellas.

```takeaways
- Lee `sbx settings list --json`, porque la tabla trunca los valores y las docs listan un conjunto de claves distinto.
- Exporta un alias de entorno solo cuando deba ganarle a todo `sbx settings set`.
- Ejecuta `sbx daemon restart` después de cualquier cambio en `proxy*`, `no_proxy*`, `ssh.*`, `tls.*` o `mcp.forceLocalGateway`.
- Comprueba `sbx settings get --json KEY` antes de confiar en un valor por defecto documentado.
```

Sources: help-sbx sbx settings, sbx settings list, sbx settings set, sbx settings unset, sbx secret set (research/sources/help-sbx.md); docs-sbx configuration/settings, configuration/models (research/sources/docs-sandboxes.md); conflicts C16, C18, C19, C20 (research/conflicts-register.md); research/sources/probes/sbx-settings-list.txt; capture/out/02-settings.json, 02-settings.txt, 02-settings-get.txt, 02-settings-experimental.json